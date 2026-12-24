"use client";

import { Mic, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toHinglish } from "@/lib/hinglish";
import { SECONDARY } from "../../styles";
import { ErrorText } from "./section";

// ─── Speak to type ───────────────────────────────────────────────────────────

const LANGUAGES = {
  // Hindi recognition copes best with mixed speech; toHinglish() respells it
  hinglish: { label: "Hinglish", code: "hi-IN" },
  hindi: { label: "हिन्दी", code: "hi-IN" },
  english: { label: "English", code: "en-IN" },
} as const;
type Language = keyof typeof LANGUAGES;

/** TypeScript has no types for this one yet. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

const recognizer = () => {
  if (typeof window === "undefined") return undefined;
  const w = window as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const USE_NOTE = "Speak-to-type does not work in this browser. Please record a voice note instead.";
const BLOCKED = "The microphone is blocked. Allow it in your browser's site settings and try again.";
const NO_MIC = "No microphone was found.";
const SPEECH_ERRORS: Record<string, string> = {
  "not-allowed": BLOCKED,
  "audio-capture": NO_MIC,
  "no-speech": "We didn't hear anything. Please try again.",
};

/** `write` gets the whole new text of the field that is being spoken into. */
export function useSpeech(write: (field: string, text: string) => void) {
  const [field, setField] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("hinglish");
  const [error, setError] = useState<string | null>(null);
  const session = useRef<{ recognition: Recognition; ending: boolean } | null>(null);

  /** At once: whatever was still being worked out is dropped. */
  const cancel = useCallback(() => {
    const current = session.current;
    session.current = null;
    current?.recognition.abort();
    setField(null);
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = (target: string, before: string) => {
    cancel();
    setError(null);
    const Recognizer = recognizer();
    // Brave has the API but blocks the service behind it
    if (!Recognizer || "brave" in navigator) return setError(USE_NOTE);
    const recognition = new Recognizer();
    const mine = { recognition, ending: false };
    let base = before.trim();
    let text = base;
    let heard = false;
    recognition.lang = LANGUAGES[language].code;
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      if (session.current !== mine) return;
      const said = Array.from(results, (r) => r[0].transcript).join("").trim();
      if (!said) return;
      heard = true;
      text = [base, language === "hinglish" ? toHinglish(said) : said].filter(Boolean).join(" ");
      write(target, text);
    };
    recognition.onerror = (e) => {
      if (session.current !== mine || e.error === "aborted") return;
      mine.ending = true;
      // Silence after a sentence is just the end of it
      if (e.error !== "no-speech" || text === before.trim()) {
        setError(SPEECH_ERRORS[e.error] ?? USE_NOTE);
      }
    };
    // One sentence at a time: Android repeats itself in continuous mode
    recognition.onend = () => {
      if (session.current !== mine) return;
      if (heard && !mine.ending) {
        base = text;
        heard = false;
        try {
          recognition.start();
          return;
        } catch {
          // Could not go on listening: finish below
        }
      }
      session.current = null;
      setField(null);
    };
    session.current = mine;
    setField(target);
    try {
      recognition.start();
    } catch {
      cancel();
      setError(USE_NOTE);
    }
  };

  /** Keeps the last words, which arrive a moment later. */
  const finish = () => {
    if (!session.current) return;
    session.current.ending = true;
    session.current.recognition.stop();
  };

  return { field, language, error, start, finish, cancel, setLanguage };
}
type Speech = ReturnType<typeof useSpeech>;

export function SpeakButton({
  speech,
  field,
  label,
  value,
  disabled,
}: {
  speech: Speech;
  field: string;
  label: string;
  value: string;
  disabled: boolean;
}) {
  const on = speech.field === field;
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={on}
      aria-label={`Speak to type: ${label}`}
      title={on ? "Stop" : "Speak to type"}
      onClick={() => (on ? speech.finish() : speech.start(field, value))}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg disabled:opacity-60 ${
        on ? "animate-pulse bg-red-600 text-white" : "text-[#2563EB] hover:bg-blue-50"
      }`}
    >
      {on ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
    </button>
  );
}

export function SpeechLanguage({ speech, disabled }: { speech: Speech; disabled: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#666666]">
        <span role="status">
          {speech.field ? "Listening… speak now" : "Tap a mic to speak instead of typing, in"}
        </span>
        <div role="group" aria-label="Language you speak" className="flex gap-1">
          {(Object.keys(LANGUAGES) as Language[]).map((id) => (
            <button
              key={id}
              type="button"
              disabled={disabled}
              aria-pressed={speech.language === id}
              onClick={() => {
                speech.cancel();
                speech.setLanguage(id);
              }}
              className={`min-h-9 rounded-full px-3 font-medium ${
                speech.language === id
                  ? "bg-blue-50 text-blue-700"
                  : "text-[#666666] hover:text-[#111111]"
              }`}
            >
              {LANGUAGES[id].label}
            </button>
          ))}
        </div>
      </div>
      <ErrorText>{speech.error}</ErrorText>
    </div>
  );
}

// ─── Voice notes ─────────────────────────────────────────────────────────────

const MAX_SECONDS = 30;
/** Best first: every phone plays mp4. Chrome on Linux and Firefox only record the others. */
const FORMATS = [
  { mime: "audio/mp4;codecs=mp4a.40.2", ext: "m4a" },
  { mime: "audio/webm;codecs=opus", ext: "webm" },
  { mime: "audio/mp4", ext: "m4a" },
  { mime: "audio/ogg;codecs=opus", ext: "ogg" },
];

export function VoiceRecorder({
  disabled,
  onRecording,
  onFile,
}: {
  disabled: boolean;
  onRecording: (recording: boolean) => void;
  onFile: (file: File) => void;
}) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const discard = useRef(false);
  const mounted = useRef(true);
  const count = useRef(1);
  /** Files may be added while recording, so use the newest callback */
  const deliver = useRef(onFile);
  useEffect(() => {
    deliver.current = onFile;
  }, [onFile]);
  useEffect(() => {
    mounted.current = true;
    // Also runs when the client looks at another page: what was said is kept
    return () => {
      mounted.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  const start = async () => {
    setError(null);
    const format =
      typeof MediaRecorder === "undefined"
        ? undefined
        : FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime));
    if (!format || !navigator.mediaDevices) {
      return setError("Recording does not work in this browser. Please attach a file instead.");
    }
    setStarting(true);
    onRecording(true);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return onRecording(false);
      }
      const live = stream;
      const chunks: Blob[] = [];
      const active = new MediaRecorder(live, {
        mimeType: format.mime,
        audioBitsPerSecond: 48_000,
      });
      const began = Date.now();
      const timer = setInterval(() => {
        const passed = Math.floor((Date.now() - began) / 1000);
        setSeconds(Math.min(passed, MAX_SECONDS));
        if (passed >= MAX_SECONDS && active.state === "recording") active.stop();
      }, 250);
      active.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      active.onstop = () => {
        clearInterval(timer);
        live.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        setSeconds(null);
        onRecording(false);
        if (discard.current || chunks.length === 0) return;
        const name = `voice-note-${count.current++}.${format.ext}`;
        deliver.current(new File(chunks, name, { type: format.mime.split(";")[0] }));
      };
      discard.current = false;
      recorder.current = active;
      active.start();
      setSeconds(0);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      onRecording(false);
      setError(e instanceof DOMException && e.name === "NotFoundError" ? NO_MIC : BLOCKED);
    } finally {
      setStarting(false);
    }
  };
  const stop = (drop: boolean) => {
    discard.current = drop;
    recorder.current?.stop();
  };

  return (
    <div className="space-y-1">
      {seconds === null ? (
        <button
          type="button"
          disabled={disabled || starting}
          onClick={start}
          className={`${SECONDARY} w-full sm:w-auto`}
        >
          <Mic aria-hidden className="h-4 w-4 text-[#2563EB]" /> Record a voice note
          <span className="text-[12px] text-[#666666]">up to {MAX_SECONDS}s</span>
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-11 items-center gap-2 font-medium tabular-nums">
            <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
            Recording 0:{String(seconds).padStart(2, "0")} / 0:{MAX_SECONDS}
          </span>
          <button type="button" onClick={() => stop(false)} className={SECONDARY}>
            <Square aria-hidden className="h-4 w-4 fill-current text-red-600" /> Stop and attach
          </button>
          <button type="button" onClick={() => stop(true)} className={SECONDARY}>
            Discard
          </button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
