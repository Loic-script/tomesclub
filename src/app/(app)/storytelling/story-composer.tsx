"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { pauseStories, StoryPlayer } from "@/components/story-player";
import { canRecord, createRecorder, microphoneMessage, openMicrophone, readAudio, uploadStory, type AudioInfo } from "@/lib/story-recorder";
import { formatClock, MAX_STORY_BYTES, MAX_STORY_SECONDS, MAX_STORY_TITLE, MIN_STORY_SECONDS } from "@/lib/stories-shared";

// « Create a podcast » : un titre, puis enregistrer ou choisir un fichier, écouter, et publier.

type Phase =
  | "idle" // rien encore, ou un son prêt à publier
  | "asking" // le navigateur demande le micro
  | "recording"
  | "paused"
  | "reading" // on lit le son (durée et dessin)
  | "sending";

/** L'enregistrement en cours. */
type Session = { recorder: MediaRecorder; seconds: number; keep: boolean };

/** Le son prêt à publier. */
type Take = { blob: Blob; url: string; info: AudioInfo };

const ACCEPT = "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.webm";
const MAX_MINUTES = MAX_STORY_SECONDS / 60;

export function StoryComposer({ limitMessage }: { limitMessage: string | null }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [take, setTake] = useState<Take | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [sent, setSent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  const session = useRef<Session | null>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const filePicker = useRef<HTMLInputElement>(null);

  const live = phase === "recording" || phase === "paused";
  const busy = phase !== "idle";

  // Le temps de l'enregistrement ; à 10 minutes, il s'arrête tout seul.
  useEffect(() => {
    if (phase !== "recording") return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const running = session.current;
      if (running) {
        running.seconds += (now - last) / 1000;
        setElapsed(running.seconds);
        if (running.seconds >= MAX_STORY_SECONDS) endRecording(running, true);
      }
      last = now;
    }, 200);
    return () => clearInterval(timer);
  }, [phase]);

  // L'écran du téléphone reste allumé : s'il s'éteint, le micro peut se couper.
  useEffect(() => {
    if (phase !== "recording" || !("wakeLock" in navigator)) return;
    const lock = navigator.wakeLock.request("screen").catch(() => null);
    return () => void lock.then((held) => held?.release());
  }, [phase]);

  // Une histoire pas encore publiée : le navigateur demande avant de fermer la page.
  const unsaved = busy || take !== null;
  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  // On change de menu pendant l'enregistrement : il s'arrête, et on garde ce qui est dit.
  useEffect(
    () => () => {
      if (session.current) endRecording(session.current, true);
    },
    [],
  );

  function replaceTake(next: Take | null) {
    if (take) URL.revokeObjectURL(take.url);
    setTake(next);
  }

  async function startRecording() {
    pauseStories();
    setError(null);
    setPublished(false);
    if (!canRecord()) {
      setError("This browser can't record. Upload an audio file instead.");
      return;
    }
    setPhase("asking");
    try {
      const mic = await openMicrophone();
      const recorder = createRecorder(mic);
      const chunks: Blob[] = [];
      const running: Session = { recorder, seconds: 0, keep: true };
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        for (const track of mic.getTracks()) track.stop();
        session.current = null;
        setStream(null);
        if (running.keep) void receive(new Blob(chunks, { type: recorder.mimeType }));
        else setPhase("idle");
      };
      // Le micro est débranché, ou pris par un appel : on garde ce qui est dit
      for (const track of mic.getAudioTracks()) track.onended = () => endRecording(running, true);
      replaceTake(null);
      session.current = running;
      recorder.start();
      setElapsed(0);
      setStream(mic);
      setPhase("recording");
    } catch (reason) {
      setError(microphoneMessage(reason));
      setPhase("idle");
    }
  }

  function togglePause() {
    const recorder = session.current?.recorder;
    if (!recorder) return;
    if (recorder.state === "recording") {
      recorder.pause();
      setPhase("paused");
    } else if (recorder.state === "paused") {
      recorder.resume();
      setPhase("recording");
    }
  }

  function pickFile(file: File | undefined) {
    if (!file) return;
    pauseStories();
    setError(null);
    setPublished(false);
    if (file.size > MAX_STORY_BYTES) {
      setError(`This file is too big (${MAX_STORY_BYTES / 1024 / 1024} MB maximum).`);
      return;
    }
    void receive(file);
  }

  /** Un son arrive (enregistré ou choisi) : on le lit, on le vérifie, puis on peut l'écouter. */
  async function receive(blob: Blob) {
    setPhase("reading");
    const info = await readAudio(blob, MAX_STORY_SECONDS);
    setPhase("idle");
    if (!info) setError("This file can't be played here. Choose an MP3, M4A, WAV or OGG file.");
    else if (info.durationSec > MAX_STORY_SECONDS + 1) setError(`This audio is ${formatClock(info.durationSec)} long. The maximum is ${MAX_MINUTES} minutes.`);
    else if (info.durationSec < MIN_STORY_SECONDS) setError("This story is too short. Record a little more.");
    else if (info.silent) setError("We can't hear anything. Check your microphone, then record again.");
    else {
      const durationSec = Math.min(MAX_STORY_SECONDS, Math.max(MIN_STORY_SECONDS, Math.round(info.durationSec)));
      replaceTake({ blob, url: URL.createObjectURL(blob), info: { ...info, durationSec } });
    }
  }

  async function publish() {
    if (!take) return;
    if (!title.trim()) {
      setError("Give your story a title first.");
      titleField.current?.focus();
      return;
    }
    pauseStories();
    setError(null);
    setSent(0);
    setPhase("sending");
    const problem = await uploadStory({ title: title.trim(), audio: take.blob, durationSec: take.info.durationSec, peaks: take.info.peaks }, setSent);
    setPhase("idle");
    if (problem) {
      setError(problem);
      return;
    }
    replaceTake(null);
    setTitle("");
    setPublished(true);
    router.refresh();
  }

  if (limitMessage && !busy && !take) {
    return (
      <Shell>
        {published && <PublishedNote />}
        <p className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-medium text-white/85">{limitMessage}</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <label className="block">
        <span className="flex items-baseline justify-between gap-3 text-xs font-semibold text-white/75">
          Story title
          <span className="tabular-nums text-white/55">
            {title.length}/{MAX_STORY_TITLE}
          </span>
        </span>
        <input
          ref={titleField}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setError(null);
            setPublished(false);
          }}
          maxLength={MAX_STORY_TITLE}
          disabled={phase === "sending"}
          placeholder="My first day at university"
          className="mt-1.5 h-12 w-full rounded-2xl border border-white/20 bg-black/25 px-4 text-base font-medium text-white outline-none transition placeholder:text-white/40 focus:border-accent focus:ring-2 focus:ring-accent/40 disabled:opacity-60"
        />
      </label>

      {live && stream ? (
        <div className="anim-fade mt-4 rounded-2xl bg-black/25 p-4">
          <div className="flex items-center justify-between gap-3">
            <span role="status" className="flex items-center gap-2 text-sm font-bold text-white">
              <span aria-hidden className={`size-2.5 rounded-full ${phase === "recording" ? "game-blink bg-red-500" : "bg-white/40"}`} />
              {phase === "recording" ? "Recording" : "Paused"}
            </span>
            <span className="font-display text-xl font-extrabold tabular-nums text-white">
              {formatClock(elapsed)} <span className="text-sm font-bold text-white/55">/ {formatClock(MAX_STORY_SECONDS)}</span>
            </span>
          </div>
          <LiveMeter stream={stream} paused={phase === "paused"} />
          <div className="mt-4 grid grid-cols-[auto_1fr_1.4fr] gap-2">
            <button
              type="button"
              onClick={() => session.current && endRecording(session.current, false)}
              aria-label="Cancel the recording"
              title="Cancel"
              className="flex size-12 items-center justify-center rounded-2xl bg-white/10 text-white/80 outline-none transition hover:bg-white/20 hover:text-white focus-visible:ring-2 focus-visible:ring-white active:scale-95"
            >
              <Icon>
                <path d="M6 6l12 12M18 6 6 18" />
              </Icon>
            </button>
            <button
              type="button"
              onClick={togglePause}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/15 px-3 text-sm font-bold text-white outline-none transition hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white active:scale-95"
            >
              {phase === "paused" ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => session.current && endRecording(session.current, true)}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-accent to-brand px-3 text-sm font-bold text-white shadow-lg shadow-black/30 outline-none transition focus-visible:ring-2 focus-visible:ring-white active:scale-95"
            >
              <span aria-hidden className="size-3.5 rounded-[4px] bg-white" />
              Finish
            </button>
          </div>
        </div>
      ) : (
        <>
          {phase === "reading" && (
            <p role="status" className="anim-fade mt-4 flex items-center gap-3 rounded-2xl bg-black/25 p-4 text-sm font-semibold text-white/85">
              <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-white/25 border-t-white" />
              Preparing your story…
            </p>
          )}

          {take && (
            <div className="anim-fade mt-4">
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-white/75">Listen before you publish</p>
                <button
                  type="button"
                  onClick={() => replaceTake(null)}
                  disabled={busy}
                  className="-my-2 rounded-full px-2 py-2 text-xs font-semibold text-white/70 underline-offset-2 transition hover:text-white hover:underline disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
              <StoryPlayer key={take.url} src={take.url} durationSec={take.info.durationSec} peaks={take.info.peaks} title="your recording" />
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2">
            <ActionButton onClick={startRecording} disabled={busy} look="bg-gradient-to-br from-accent to-brand text-white" label={phase === "asking" ? "Allow the mic…" : take ? "Record again" : "Record audio"}>
              <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" />
              <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3M8.5 21.5h7" />
            </ActionButton>
            <ActionButton onClick={() => filePicker.current?.click()} disabled={busy} look="bg-gradient-to-br from-[#5a5fe0] to-navy text-white" label={take ? "Upload another" : "Upload audio"}>
              <path d="M12 15.5V4M7.5 8.2 12 3.8l4.5 4.4M4.5 15v3.2A1.8 1.8 0 0 0 6.3 20h11.4a1.8 1.8 0 0 0 1.8-1.8V15" />
            </ActionButton>
            <ActionButton
              onClick={publish}
              disabled={busy || !take}
              look={take ? "bg-gradient-to-br from-[#ffcf5a] to-[#f5a524] text-[#2a1238]" : "bg-white/10 text-white/60"}
              label={phase === "sending" ? (sent < 1 ? `${Math.round(sent * 100)}%` : "Saving…") : "Publish"}
            >
              <path d="M20.5 3.5 10 14M20.5 3.5l-6.3 17-4.2-6.5-6.5-4.2Z" />
            </ActionButton>
          </div>
          <input
            ref={filePicker}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(event) => {
              pickFile(event.target.files?.[0]);
              // Le même fichier peut être choisi une deuxième fois
              event.target.value = "";
            }}
          />

          {phase === "sending" && (
            <div role="progressbar" aria-label="Sending your story" aria-valuenow={Math.round(sent * 100)} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full origin-left rounded-full bg-gradient-to-r from-accent to-[#ffcf5a] transition-transform duration-300" style={{ transform: `scaleX(${sent})` }} />
            </div>
          )}
          {published ? (
            <PublishedNote />
          ) : (
            !error &&
            !take &&
            phase === "idle" && <p className="mt-3 text-center text-xs font-medium text-white/65">Up to {MAX_MINUTES} minutes. You can listen before you publish.</p>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="anim-fade mt-3 rounded-2xl bg-red-500/20 px-4 py-3 text-sm font-semibold text-red-100 ring-1 ring-red-300/30">
          {error}
        </p>
      )}
    </Shell>
  );
}

/** Arrête l'enregistrement. keep = false : on jette ce qui est dit. */
function endRecording(running: Session, keep: boolean) {
  running.keep = keep;
  if (running.recorder.state !== "inactive") running.recorder.stop();
}

/** La carte. */
function Shell({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-t-[2rem] bg-[linear-gradient(150deg,#5b2068,#341547_55%,#24103a)] p-4 pb-5 text-white shadow-[0_24px_45px_-18px_rgba(0,0,0,0.85)] sm:rounded-3xl sm:p-5 sm:ring-1 sm:ring-white/20">
      {/* Le podcast ne coûte jamais de ticket. La pastille reste à gauche : à droite, il y a la flèche du menu */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <h2 className="font-display text-xl font-extrabold leading-tight">Create a podcast</h2>
        <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">Free</span>
      </div>
      <p className="mb-4 mt-0.5 text-sm font-medium text-white/75">Add a title and share your voice. No ticket needed!</p>
      {children}
    </section>
  );
}

function PublishedNote() {
  return (
    <p role="status" className="anim-fade my-3 flex items-center gap-2.5 rounded-2xl bg-emerald-400/20 px-4 py-3 text-sm font-semibold text-emerald-100 ring-1 ring-emerald-300/30">
      <Icon>
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </Icon>
      Published. Members can listen to your story now.
    </p>
  );
}

function ActionButton({ onClick, disabled, look, label, children }: { onClick: () => void; disabled: boolean; look: string; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-[4.75rem] flex-col items-center justify-center gap-1.5 rounded-2xl px-1.5 py-3 text-center text-[13px] font-bold leading-tight shadow-lg shadow-black/25 outline-none transition hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-white active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-70 ${look}`}
    >
      <Icon>{children}</Icon>
      {label}
    </button>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0" aria-hidden>
      {children}
    </svg>
  );
}

const METER_BARS = 40;

/** La voix en direct : les barres avancent de droite à gauche. Si elles ne bougent pas, le micro n'entend rien. */
function LiveMeter({ stream, paused }: { stream: MediaStream; paused: boolean }) {
  const [levels, setLevels] = useState<number[]>(() => Array(METER_BARS).fill(0));

  useEffect(() => {
    if (paused) return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const strength = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
      setLevels((before) => [...before.slice(1), Math.min(1, (strength * 5) ** 0.7)]);
    }, 90);
    return () => {
      clearInterval(timer);
      void context.close();
    };
  }, [stream, paused]);

  return (
    <div aria-hidden className="mt-3 flex h-14 items-center gap-[3px]">
      {levels.map((level, index) => (
        <span
          key={index}
          className="h-full min-w-0 flex-1 origin-center rounded-full bg-gradient-to-b from-[#ffcf5a] via-accent to-[#ff6f91]"
          style={{ transform: `scaleY(${Math.max(0.07, level)})`, opacity: 0.4 + (index / METER_BARS) * 0.6 }}
        />
      ))}
    </div>
  );
}
