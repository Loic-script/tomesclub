import { encodePeaks, STORY_BARS } from "@/lib/stories-shared";

// Enregistrer et lire un son dans le navigateur (pas de React ici).

/** 64 kbit/s : une voix claire, et environ 0,5 Mo par minute. */
const VOICE_BITS = 64_000;

/** Les formats d'enregistrement, du plus compatible (lu partout, même sur iPhone) au moins compatible. */
const RECORD_TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];

export const canRecord = (): boolean => typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

/** Demande le micro. */
export const openMicrophone = (): Promise<MediaStream> =>
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });

export function createRecorder(stream: MediaStream): MediaRecorder {
  const mimeType = RECORD_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
  return new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: VOICE_BITS });
}

/** Pourquoi le micro ne marche pas, et quoi faire. */
export function microphoneMessage(error: unknown): string {
  const name = (error as Error)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Your microphone is blocked. Allow it in your browser settings for this site, then try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No microphone found. Plug one in, or upload an audio file.";
  if (name === "NotReadableError" || name === "AbortError") return "Another app is using your microphone. Close it, then try again.";
  return "The microphone did not start. Try again, or upload an audio file.";
}

/** La durée lue par le lecteur du navigateur. null = il ne sait pas lire ce fichier. Infinity = durée inconnue. */
function playerDuration(blob: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const finish = (value: number | null) => {
      clearTimeout(timer);
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 15_000);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

/** Le son décodé (petite qualité : seulement pour le dessin et la durée). null = impossible. */
async function decode(blob: Blob): Promise<AudioBuffer | null> {
  // 8000 mesures par seconde suffisent ; certains navigateurs refusent, on remonte alors.
  for (const rate of [8000, 22050, 44100]) {
    try {
      return await new OfflineAudioContext(1, 1, rate).decodeAudioData(await blob.arrayBuffer());
    } catch {
      // On essaie la qualité suivante.
    }
  }
  return null;
}

/** 48 barres : la force du son dans chaque morceau de l'histoire. */
function peaksOf(buffer: AudioBuffer): string {
  const samples = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(samples.length / STORY_BARS));
  const levels = Array.from({ length: STORY_BARS }, (_, bar) => {
    let sum = 0;
    const from = bar * size;
    const to = Math.min(samples.length, from + size);
    for (let i = from; i < to; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / Math.max(1, to - from));
  });
  const loudest = Math.max(...levels);
  // Presque aucun son : une ligne basse, pas un faux dessin
  return encodePeaks(loudest < 0.001 ? levels.map(() => 0) : levels.map((level) => (level / loudest) ** 0.7));
}

export type AudioInfo = { durationSec: number; peaks: string; silent: boolean };

/**
 * La durée et le dessin du son. null = ce navigateur ne sait pas lire ce fichier.
 * `maxSeconds` : au-delà, on ne décode pas (un très long fichier prendrait trop de mémoire).
 */
export async function readAudio(blob: Blob, maxSeconds: number): Promise<AudioInfo | null> {
  const known = await playerDuration(blob);
  if (known === null) return null;
  if (Number.isFinite(known) && known > maxSeconds + 1) return { durationSec: known, peaks: "", silent: false };
  const buffer = await decode(blob);
  if (buffer) {
    const peaks = peaksOf(buffer);
    return { durationSec: buffer.duration, peaks, silent: /^0+$/.test(peaks) };
  }
  // Lisible, mais pas décodable : des barres toutes pareilles
  return Number.isFinite(known) ? { durationSec: known, peaks: "c".repeat(STORY_BARS), silent: false } : null;
}

/** Envoie l'histoire, avec l'avancement (0 à 1). Rend un message d'erreur, ou null quand elle est publiée. */
export function uploadStory(input: { title: string; audio: Blob; durationSec: number; peaks: string }, onProgress: (done: number) => void): Promise<string | null> {
  const query = new URLSearchParams({ title: input.title, duration: String(input.durationSec), peaks: input.peaks });
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/stories?${query}`);
    request.setRequestHeader("Content-Type", input.audio.type || "application/octet-stream");
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      const body = request.response as { id?: string; error?: string } | null;
      resolve(request.status < 300 && body?.id ? null : (body?.error ?? "Your story was not published. Try again."));
    };
    request.onerror = () => resolve("No connection. Your story is still here: try again.");
    request.send(input.audio);
  });
}
