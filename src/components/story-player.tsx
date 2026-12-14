"use client";

import { useEffect, useRef, useState } from "react";
import { decodePeaks, formatClock } from "@/lib/stories-shared";

// Le lecteur d'une histoire : bouton lecture, dessin du son (on touche pour avancer), temps, et muet.

/** Une seule histoire joue à la fois : la nouvelle met l'ancienne en pause. */
let current: HTMLAudioElement | null = null;

/** Coupe l'histoire en cours (ex : quand on commence à enregistrer). */
export function pauseStories() {
  current?.pause();
}

/** Les couleurs des barres déjà écoutées, de gauche à droite. */
const STOPS = [
  [150, 146, 255],
  [201, 125, 255],
  [255, 111, 163],
  [247, 148, 74],
  [255, 200, 87],
];
function barColor(position: number): string {
  const scaled = Math.min(0.9999, Math.max(0, position)) * (STOPS.length - 1);
  const index = Math.floor(scaled);
  const mix = STOPS[index].map((value, i) => Math.round(value + (STOPS[index + 1][i] - value) * (scaled - index)));
  return `rgb(${mix.join(" ")})`;
}

export function StoryPlayer({ src, durationSec, peaks, title }: { src: string; durationSec: number; peaks: string; title: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const levels = decodePeaks(peaks);
  const progress = durationSec > 0 ? Math.min(1, time / durationSec) : 0;

  // La carte disparaît (autre page, histoire supprimée) : le son s'arrête avec elle.
  useEffect(() => {
    const element = audio.current;
    return () => {
      element?.pause();
      if (current === element) current = null;
    };
  }, []);

  async function toggle() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) {
      element.pause();
      return;
    }
    if (current !== element) current?.pause();
    current = element;
    if (failed) element.load();
    setFailed(false);
    setWaiting(true);
    try {
      await element.play();
    } catch (error) {
      // AbortError : le membre a déjà appuyé sur pause, ce n'est pas une panne
      if ((error as Error).name !== "AbortError") setFailed(true);
      setWaiting(false);
    }
  }

  function seek(seconds: number) {
    setTime(seconds);
    if (audio.current) audio.current.currentTime = seconds;
  }

  return (
    <div className="neu-inset rounded-2xl p-3">
      {/* Le temps total vient de la base : rien n'est téléchargé avant d'appuyer sur lecture */}
      <audio
        ref={audio}
        src={src}
        preload="none"
        muted={muted}
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          setWaiting(false);
        }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          seek(0);
        }}
        onError={() => {
          setFailed(true);
          setPlaying(false);
          setWaiting(false);
        }}
      />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${title}` : `Play ${title}`}
          className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-lg shadow-black/30 outline-none transition hover:scale-105 focus-visible:ring-2 focus-visible:ring-white active:scale-95"
        >
          {waiting && <span aria-hidden className="absolute inset-0 animate-spin rounded-full border-2 border-white/25 border-t-white" />}
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-6" aria-hidden>
            {playing ? <path d="M8 5.5h2.6v13H8zM13.4 5.5H16v13h-2.6z" /> : <path d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L9.7 4.9a.8.8 0 0 0-1.2.7Z" />}
          </svg>
        </button>

        <div className="min-w-0 flex-1">
          {/* Le dessin du son. Par-dessus, un curseur invisible : souris, doigt et clavier */}
          <div className="relative rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/70">
            <div aria-hidden className="flex h-9 items-center gap-[2px]">
              {levels.map((level, index) => {
                const position = index / Math.max(1, levels.length - 1);
                const played = progress > 0 && position <= progress;
                return (
                  <span
                    key={index}
                    className={`min-w-0 flex-1 rounded-full transition-colors duration-200 ${played ? "" : "bg-white/30"}`}
                    style={{ height: `${Math.max(10, level * 100)}%`, background: played ? barColor(position) : undefined }}
                  />
                );
              })}
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, durationSec)}
              step={1}
              value={Math.min(time, durationSec)}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label={`Position in ${title}`}
              aria-valuetext={`${formatClock(time)} of ${formatClock(durationSec)}`}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tabular-nums text-white/75">
              {formatClock(Math.min(time, durationSec))} <span className="text-white/45">/ {formatClock(durationSec)}</span>
            </span>
            <button
              type="button"
              onClick={() => setMuted((value) => !value)}
              aria-pressed={muted}
              aria-label="Mute"
              className="-m-2 flex size-9 items-center justify-center rounded-full text-white/60 outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-accent/70"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden>
                <path d="M4 9.5v5h3.2l4.8 4v-13l-4.8 4Z" fill="currentColor" />
                {muted ? <path d="m16 9.5 5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
              </svg>
            </button>
          </div>
        </div>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-200">
          This story did not load. Check your connection and press play again.
        </p>
      )}
    </div>
  );
}
