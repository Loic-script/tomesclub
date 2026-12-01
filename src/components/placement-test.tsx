"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type CSSProperties, type ReactNode } from "react";
import {
  LEVEL_NAMES,
  LEVELS,
  businessAdvice,
  generalModule,
  weakSections,
  type PlacementAnswers,
  type PlacementOutcome,
  type PublicSection,
} from "@/lib/placement-shared";

// Le test de niveau d'anglais, en plein écran : accueil, 8 parties, puis le résultat.
// Les bonnes réponses ne sont pas ici : le serveur note le test (onSubmit).

type Props = {
  firstName: string;
  sections: PublicSection[];
  /** Premier passage : le test est obligatoire avant le premier cours. */
  firstTime: boolean;
  onSubmit: (answers: PlacementAnswers) => Promise<PlacementOutcome>;
};

const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function PlacementTest({ firstName, sections, firstTime, onSubmit }: Props) {
  const total = sections.length;
  // -1 = accueil ; 0..total-1 = une partie ; total = résultat
  const [step, setStep] = useState(-1);
  const [picks, setPicks] = useState<(number | null)[][]>(() => sections.map((s) => (s.questions ?? []).map(() => null)));
  const [texts, setTexts] = useState<string[]>(() => sections.map(() => ""));
  const [result, setResult] = useState<PlacementOutcome | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  // Nouvelle étape : on remonte en haut, et la voix de l'écoute s'arrête.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, [step]);

  function restart() {
    setPicks(sections.map((s) => (s.questions ?? []).map(() => null)));
    setTexts(sections.map(() => ""));
    setResult(null);
    setError("");
    setStep(-1);
  }

  function finish() {
    setError("");
    startTransition(async () => {
      try {
        const outcome = await onSubmit({ picks, texts });
        setResult(outcome);
        setStep(total);
      } catch {
        setError("We could not save your test. Check your connection and try again.");
      }
    });
  }

  const progress = step < 0 ? 0 : Math.min(step, total) / total;

  return (
    <div className="min-h-dvh bg-[#f8f2f1] text-[#211a26]">
      <TestHeader step={step} sections={sections} progress={progress} />

      <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:pt-8">
        {step === -1 && (
          <Intro firstName={firstName} sections={sections} firstTime={firstTime} onStart={() => setStep(0)} />
        )}

        {step >= 0 && step < total && (
          <SectionView
            key={step}
            index={step}
            total={total}
            section={sections[step]}
            picks={picks[step]}
            text={texts[step]}
            onPick={(question, option) =>
              setPicks((all) => all.map((row, n) => (n === step ? row.map((v, j) => (j === question ? option : v)) : row)))
            }
            onText={(value) => setTexts((all) => all.map((t, n) => (n === step ? value : t)))}
            onBack={() => setStep(step - 1)}
            onNext={() => (step < total - 1 ? setStep(step + 1) : finish())}
            pending={pending}
            error={error}
          />
        )}

        {step === total && result && <Results firstName={firstName} result={result} onRetake={restart} />}
      </main>
    </div>
  );
}

/* ---------- L'en-tête : titre, barre de progression, étapes ---------- */

function TestHeader({ step, sections, progress }: { step: number; sections: PublicSection[]; progress: number }) {
  const current = useRef<HTMLLIElement>(null);
  // L'étape en cours reste visible dans la liste qui défile (téléphone).
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [step]);

  return (
    <header className="sticky top-0 z-20 border-b-4 border-accent bg-[linear-gradient(135deg,#4a0620,#7a082e_45%,#9c0b3b)] text-white shadow-[0_12px_30px_-18px_rgba(74,6,32,0.9)]">
      <div className="mx-auto w-full max-w-3xl px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-accent ring-1 ring-white/20">
            <CapIcon className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-extrabold leading-tight sm:text-2xl">English Placement Test</p>
            <p className="text-[13px] text-white/75">Level test · A1 to C2 and Business English</p>
          </div>
          <Link
            href="/home"
            aria-label="Leave the test"
            title="Leave the test"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/85 ring-1 ring-white/15 transition hover:bg-white/20 hover:text-white"
          >
            <CloseIcon className="size-5" />
          </Link>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Test progress">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent to-[#ffc56b] transition-[width] duration-500 ease-out"
            style={{ width: `${progress * 100}%` }}
          />
        </div>

        {step >= 0 && step < sections.length && (
          <ol className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [mask-image:linear-gradient(90deg,transparent,#000_14px,#000_calc(100%-14px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {sections.map((s, n) => {
              const done = n < step;
              const now = n === step;
              return (
                <li
                  key={s.name}
                  ref={now ? current : undefined}
                  aria-current={now ? "step" : undefined}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[12px] font-semibold transition-colors duration-300 ${
                    now ? "bg-white text-brand" : done ? "bg-white/15 text-white" : "bg-white/5 text-white/55"
                  }`}
                >
                  <span
                    className={`flex size-5 items-center justify-center rounded-full text-[10px] font-bold ${
                      now ? "bg-brand text-white" : done ? "bg-accent text-[#4a0620]" : "bg-white/15"
                    }`}
                  >
                    {done ? <CheckIcon className="size-3" /> : n + 1}
                  </span>
                  {s.name}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </header>
  );
}

/* ---------- L'accueil ---------- */

function Intro({
  firstName,
  sections,
  firstTime,
  onStart,
}: {
  firstName: string;
  sections: PublicSection[];
  firstTime: boolean;
  onStart: () => void;
}) {
  const questions = sections.reduce((sum, s) => sum + (s.questions?.length ?? 1), 0);
  const facts = [
    { value: String(sections.length), label: "sections" },
    { value: String(questions), label: "questions & tasks" },
    { value: "30", label: "minutes, about" },
    { value: "A1–C2", label: "all levels" },
  ];
  return (
    <div className="space-y-4">
      <section className="anim-rise overflow-hidden rounded-[1.75rem] bg-white shadow-[0_24px_50px_-30px_rgba(74,6,32,0.45)] ring-1 ring-[#efe2e4]" style={rise(60)}>
        <div className="relative isolate p-5 sm:p-7">
          <span aria-hidden className="absolute -right-16 -top-16 -z-10 size-48 rounded-full bg-[#fbe7e1] blur-2xl" />
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-accent">Welcome · Bienvenue</p>
          <h1 className="mt-1.5 font-display text-[1.9rem] font-extrabold leading-tight tracking-tight text-[#211a26] sm:text-4xl">
            Hello {firstName}, let’s find your level
          </h1>
          <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-[#5d5563]">
            This test has {sections.length} sections: {sections.map((s) => s.name).join(", ")}. Questions go from A1 (easy) to
            C2 (very advanced). Do not use a dictionary. If you do not know, choose the answer that seems best.
          </p>

          {firstTime && (
            <p className="mt-4 flex items-start gap-3 rounded-2xl bg-[#fff4e8] p-3.5 text-[14px] font-medium leading-snug text-[#7a3d0c] ring-1 ring-accent/30">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                <InfoIcon className="size-3.5" />
              </span>
              This test is required before your first course. It sets your level and the course path that fits you.
            </p>
          )}

          <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {facts.map((f, i) => (
              <li key={f.label} className="anim-rise rounded-2xl bg-[#faf4f3] p-3.5 ring-1 ring-[#f0e3e5]" style={rise(160 + i * 70)}>
                <p className="font-display text-2xl font-extrabold text-brand">{f.value}</p>
                <p className="text-[12px] font-semibold text-[#6b6270]">{f.label}</p>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={onStart}
            className="group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand px-7 py-3.5 text-[15px] font-bold text-white shadow-[0_16px_30px_-14px_rgba(156,11,59,0.8)] transition duration-300 hover:-translate-y-0.5 hover:bg-brand-dark active:scale-[0.98] sm:w-auto"
          >
            Start the test
            <ArrowIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
      </section>

      <section className="anim-rise rounded-[1.75rem] bg-white p-5 ring-1 ring-[#efe2e4] sm:p-6" style={rise(220)}>
        <h2 className="font-display text-lg font-bold">What you will do</h2>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2">
          {sections.map((s, n) => (
            <li key={s.name} className="flex items-center gap-3 rounded-2xl bg-[#faf4f3] px-3 py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <SectionIcon kind={s.kind} business={s.business} className="size-4" />
              </span>
              <span className="min-w-0 flex-1 text-[14px] font-semibold">
                {n + 1}. {s.name}
              </span>
              <span className="text-[12px] font-semibold text-[#8a8190]">{s.minutes} min</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13px] leading-relaxed text-[#6b6270]">
          Full-length version: 125 minutes. This online version has 6 questions per section, about 30 minutes. Listening uses your
          device’s voice and speaking uses your microphone (Chrome or Edge works best); you can always type instead.
        </p>
      </section>
    </div>
  );
}

/* ---------- Une partie du test ---------- */

function SectionView({
  index,
  total,
  section,
  picks,
  text,
  onPick,
  onText,
  onBack,
  onNext,
  pending,
  error,
}: {
  index: number;
  total: number;
  section: PublicSection;
  picks: (number | null)[];
  text: string;
  onPick: (question: number, option: number) => void;
  onText: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
  pending: boolean;
  error: string;
}) {
  const answered = picks.filter((p) => p !== null).length;
  const isLast = index === total - 1;
  const free = section.kind === "write" || section.kind === "speak";
  return (
    <div>
      <div className="anim-rise mb-5 flex flex-wrap items-end justify-between gap-3" style={rise(40)}>
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-accent">
            Section {index + 1} / {total}
          </p>
          <h1 className="mt-1 font-display text-[2rem] font-extrabold leading-none tracking-tight">{section.name}</h1>
          <p className="mt-2 text-[14px] text-[#6b6270]">Suggested time in the full test: {section.minutes} min</p>
        </div>
        {!free && (
          <span className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold text-brand ring-1 ring-[#efe2e4]">
            {answered} / {picks.length} answered
          </span>
        )}
      </div>

      {free ? (
        <FreeTask kind={section.kind} task={section.task ?? ""} text={text} onText={onText} />
      ) : (
        <ol className="space-y-3">
          {(section.questions ?? []).map((q, j) => (
            <li key={q.prompt} className="anim-rise" style={rise(80 + j * 60)}>
              <QuestionCard
                number={j + 1}
                kind={section.kind}
                prompt={q.prompt}
                options={q.options}
                passage={q.passage}
                name={`q${index}_${j}`}
                picked={picks[j]}
                onPick={(option) => onPick(j, option)}
              />
            </li>
          ))}
        </ol>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-3 text-[14px] font-semibold text-red-700 ring-1 ring-red-200">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {index > 0 && (
          <button
            type="button"
            onClick={onBack}
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-bold text-brand ring-1 ring-brand/30 transition hover:bg-[#fdf1f3] disabled:opacity-50"
          >
            <ArrowIcon className="size-4 rotate-180" />
            Back
          </button>
        )}
        <button
          type="button"
          onClick={onNext}
          disabled={pending}
          className="group inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-[15px] font-bold text-white shadow-[0_16px_30px_-14px_rgba(156,11,59,0.8)] transition duration-300 hover:-translate-y-0.5 hover:bg-brand-dark active:scale-[0.98] disabled:translate-y-0 disabled:opacity-70 sm:flex-none"
        >
          {pending ? "Scoring your test..." : isLast ? "See my results" : "Next section"}
          {!pending && <ArrowIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" />}
        </button>
      </div>
    </div>
  );
}

/** Une question à choix (avec le texte à lire, ou le bouton pour écouter). */
function QuestionCard({
  number,
  kind,
  prompt,
  options,
  passage,
  name,
  picked,
  onPick,
}: {
  number: number;
  kind: PublicSection["kind"];
  prompt: string;
  options: string[];
  passage?: string;
  name: string;
  picked: number | null;
  onPick: (option: number) => void;
}) {
  return (
    <fieldset className="rounded-[1.5rem] bg-white p-4 shadow-[0_14px_30px_-26px_rgba(74,6,32,0.6)] ring-1 ring-[#efe2e4] sm:p-5">
      <legend className="sr-only">Question {number}</legend>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a90a0]">Item {number}</p>

      {kind === "read" && passage && (
        <blockquote className="mb-3 rounded-2xl border-l-4 border-accent bg-[#fdf3ee] px-4 py-3 text-[15px] leading-relaxed text-[#3b3240]">
          {passage}
        </blockquote>
      )}
      {kind === "listen" && passage && <ListenButton text={passage} />}

      <p className="mb-3 text-[16px] font-bold leading-snug">{prompt}</p>
      <div className="grid gap-2">
        {options.map((option, k) => {
          const on = picked === k;
          return (
            <label
              key={option}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-3 text-[15px] ring-1 transition duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                on ? "bg-[#fbecef] font-semibold text-brand ring-brand" : "bg-[#fbf8f8] ring-[#ece1e3] hover:bg-[#f8eef0] hover:ring-brand/40"
              }`}
            >
              <input type="radio" name={name} checked={on} onChange={() => onPick(k)} className="sr-only" />
              <span
                aria-hidden
                className={`flex size-5 shrink-0 items-center justify-center rounded-full ring-2 transition ${
                  on ? "bg-brand ring-brand" : "bg-white ring-[#d9cbd0]"
                }`}
              >
                {on && <CheckIcon className="size-3 text-white" />}
              </span>
              {option}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ---------- Écoute : la voix de l'appareil lit le texte ---------- */

const noSubscribe = () => () => {};

function ListenButton({ text }: { text: string }) {
  const canSpeak = useSyncExternalStore(noSubscribe, () => "speechSynthesis" in window, () => true);
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(false);

  function play() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.9;
    u.onend = () => setPlaying(false);
    u.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(u);
  }

  if (!canSpeak) {
    return (
      <p className="mb-3 rounded-2xl bg-[#fdf3ee] px-4 py-3 text-[15px] text-[#3b3240]">
        <span className="mb-1 block text-[12px] font-semibold text-[#8a8190]">Audio is not available here. Read the text:</span>
        {text}
      </p>
    );
  }
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={play}
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-bold ring-1 transition ${
          playing ? "bg-brand text-white ring-brand" : "bg-white text-brand ring-brand/35 hover:bg-[#fdf1f3]"
        }`}
      >
        <span className={`flex size-6 items-center justify-center rounded-full ${playing ? "bg-white/20" : "bg-brand text-white"}`}>
          {playing ? <WaveIcon className="size-3.5" /> : <PlayIcon className="size-3" />}
        </span>
        {playing ? "Playing..." : "Play audio"}
      </button>
      <button type="button" onClick={() => setShown((s) => !s)} className="text-[13px] font-semibold text-[#8a8190] underline-offset-2 hover:underline">
        {shown ? "Hide the text" : "Can’t hear? Show the text"}
      </button>
      {shown && <p className="w-full rounded-2xl bg-[#fdf3ee] px-4 py-3 text-[15px] text-[#3b3240]">{text}</p>}
    </div>
  );
}

/* ---------- Écrit et oral ---------- */

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function FreeTask({ kind, task, text, onText }: { kind: PublicSection["kind"]; task: string; text: string; onText: (v: string) => void }) {
  const speaking = kind === "speak";
  const canListen = useSyncExternalStore(noSubscribe, () => recognitionCtor() !== null, () => false);
  const [recording, setRecording] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const latest = useRef(text);
  useEffect(() => {
    latest.current = text;
  }, [text]);
  // On quitte la page : le micro s'arrête.
  useEffect(() => () => rec.current?.stop(), []);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  function toggleMic() {
    if (recording) {
      rec.current?.stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      let add = "";
      for (let i = e.resultIndex; i < e.results.length; i++) add += e.results[i][0].transcript + " ";
      const next = (latest.current ? latest.current.trimEnd() + " " : "") + add.trim();
      latest.current = next;
      onText(next);
    };
    r.onend = () => setRecording(false);
    r.onerror = () => setRecording(false);
    rec.current = r;
    try {
      r.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  }

  return (
    <section className="anim-rise rounded-[1.5rem] bg-white p-4 shadow-[0_14px_30px_-26px_rgba(74,6,32,0.6)] ring-1 ring-[#efe2e4] sm:p-5" style={rise(80)}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <SectionIcon kind={kind} className="size-5" />
        </span>
        <p className="text-[16px] font-bold leading-snug">{task}</p>
      </div>

      {speaking &&
        (canListen ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-bold transition ${
                recording ? "bg-red-600 text-white shadow-[0_0_0_6px_rgba(220,38,38,0.15)]" : "bg-brand text-white hover:bg-brand-dark"
              }`}
            >
              {recording ? <StopIcon className="size-4" /> : <MicIcon className="size-4" />}
              {recording ? "Stop" : "Start speaking"}
            </button>
            <span className="text-[13px] text-[#6b6270]">
              {recording ? "Listening... speak in English." : "Your speech is turned into text below. You can correct it before continuing."}
            </span>
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-[#faf4f3] p-3 text-[13px] text-[#6b6270]">
            Speech recognition is not available in this browser. Type what you would say.
          </p>
        ))}

      <textarea
        value={text}
        onChange={(e) => onText(e.target.value)}
        aria-label="Your answer"
        placeholder={speaking ? "Your answer appears here (or type it)..." : "Write your email here..."}
        className="mt-4 min-h-44 w-full resize-y rounded-2xl bg-[#fbf8f8] p-4 text-[15px] leading-relaxed text-[#211a26] outline-none ring-1 ring-[#ece1e3] transition placeholder:text-[#a89fad] focus:bg-white focus:ring-2 focus:ring-brand"
      />
      <p className="mt-2 text-[13px] font-semibold text-[#8a8190]">
        {words} word{words === 1 ? "" : "s"}
        {!speaking && " · aim for 60 to 100"}
      </p>
    </section>
  );
}

/* ---------- Le résultat ---------- */

function Results({ firstName, result, onRetake }: { firstName: string; result: PlacementOutcome; onRetake: () => void }) {
  const weak = weakSections(result);
  return (
    <div className="space-y-4">
      <section className="anim-rise relative isolate overflow-hidden rounded-[1.75rem] bg-[linear-gradient(140deg,#4a0620,#7a082e_50%,#9c0b3b)] p-6 text-white shadow-[0_30px_60px_-30px_rgba(74,6,32,0.9)] sm:p-8" style={rise(40)}>
        <span aria-hidden className="absolute -right-20 -top-20 -z-10 size-64 rounded-full bg-accent/30 blur-3xl" />
        <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-accent">Results for {firstName}</p>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <span className="pt-pop flex size-28 shrink-0 items-center justify-center rounded-full bg-white font-display text-5xl font-extrabold text-brand shadow-[0_0_0_10px_rgba(255,255,255,0.12)]">
            {result.level}
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-white/75">General English level</p>
            <p className="font-display text-3xl font-extrabold leading-tight">{LEVEL_NAMES[result.level]}</p>
            <p className="mt-1 text-[14px] text-white/80">Your course starts with {generalModule(result.level)}.</p>
          </div>
        </div>
      </section>

      <section className="anim-rise rounded-[1.75rem] bg-white p-5 ring-1 ring-[#efe2e4] sm:p-6" style={rise(140)}>
        <h2 className="font-display text-lg font-bold">Your level in each section</h2>
        <ul className="mt-3 divide-y divide-[#f1e7e9]">
          {result.sections.map((s, i) => {
            const n = s.level === null ? -1 : LEVELS.indexOf(s.level);
            return (
              <li key={s.name} className="flex items-center gap-3 py-2.5">
                <span className="w-36 shrink-0 text-[14px] font-semibold sm:w-44">{s.name}</span>
                <span className="w-24 shrink-0 text-[13px] font-bold text-brand">{s.level ?? <span className="font-medium text-[#9a90a0]">Not answered</span>}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#f1e7e9]">
                  <span
                    className="pt-grow block h-full rounded-full bg-gradient-to-r from-brand to-accent"
                    style={{ width: `${((n + 1) / 6) * 100}%`, animationDelay: `${250 + i * 80}ms` }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="anim-rise rounded-[1.75rem] bg-white p-5 ring-1 ring-[#efe2e4] sm:p-6" style={rise(220)}>
        <h2 className="font-display text-lg font-bold">Recommendation</h2>
        <div className="mt-3 space-y-2.5">
          <Advice title="General English">Start with {generalModule(result.level)}.</Advice>
          <Advice title="Business English">{businessAdvice(result.business)}</Advice>
          {weak.length > 0 && <Advice title="To strengthen">{weak.join(", ")}.</Advice>}
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-[#6b6270]">
          Writing and speaking are scored automatically from length, variety and connectors. This is an indication only. A teacher
          should confirm the level in a short interview.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/course"
            className="group inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-[15px] font-bold text-white shadow-[0_16px_30px_-14px_rgba(156,11,59,0.8)] transition duration-300 hover:-translate-y-0.5 hover:bg-brand-dark sm:flex-none"
          >
            Go to my course
            <ArrowIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-bold text-brand ring-1 ring-brand/30 transition hover:bg-[#fdf1f3]"
          >
            Retake the test
          </button>
        </div>
      </section>
    </div>
  );
}

function Advice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <p className="rounded-2xl border-l-4 border-accent bg-[#fdf6f2] px-4 py-3 text-[15px] leading-snug">
      <b className="font-bold">{title}: </b>
      {children}
    </p>
  );
}

/* ---------- Icônes ---------- */

type IconProps = { className?: string };
const svg = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function CapIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="m2 9 10-5 10 5-10 5z" />
      <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
      <path d="M22 9v6" />
    </svg>
  );
}
function CloseIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
function CheckIcon({ className }: IconProps) {
  return (
    <svg {...svg} strokeWidth={3.2} className={className}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}
function ArrowIcon({ className }: IconProps) {
  return (
    <svg {...svg} strokeWidth={2.4} className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
function InfoIcon({ className }: IconProps) {
  return (
    <svg {...svg} strokeWidth={2.6} className={className}>
      <path d="M12 11v6M12 7h.01" />
    </svg>
  );
}
function PlayIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
    </svg>
  );
}
function WaveIcon({ className }: IconProps) {
  return (
    <svg {...svg} strokeWidth={2.6} className={className}>
      <path d="M4 10v4M8 6v12M12 9v6M16 5v14M20 10v4" />
    </svg>
  );
}
function MicIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
function StopIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
    </svg>
  );
}
function SectionIcon({ kind, business, className }: { kind: PublicSection["kind"]; business?: boolean; className?: string }) {
  if (business)
    return (
      <svg {...svg} className={className}>
        <rect x="3" y="7" width="18" height="13" rx="3" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
      </svg>
    );
  if (kind === "read")
    return (
      <svg {...svg} className={className}>
        <path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z" />
      </svg>
    );
  if (kind === "listen")
    return (
      <svg {...svg} className={className}>
        <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
        <rect x="3" y="14" width="4" height="6" rx="1.5" />
        <rect x="17" y="14" width="4" height="6" rx="1.5" />
      </svg>
    );
  if (kind === "write")
    return (
      <svg {...svg} className={className}>
        <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
        <path d="m13.5 6.5 4 4" />
      </svg>
    );
  if (kind === "speak") return <MicIcon className={className} />;
  return (
    <svg {...svg} className={className}>
      <path d="M4 6h16M4 12h10M4 18h7" />
    </svg>
  );
}
