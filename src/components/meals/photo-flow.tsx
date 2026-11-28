"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { fmt, t } from "@/i18n";
import type { AiMealEstimate } from "@/lib/ai/meal-schema";
import { prepareImage } from "@/lib/meals/prepare-image";
import type { MealType } from "@/lib/meals/schema";
import { MealEditor } from "./meal-editor";

const m = t.meals;
type ErrorKey = keyof typeof m.errors;

interface EstimateResponse {
  status: "ok" | "not_food" | "invalid_output" | "error";
  estimateId: string | null;
  photoId: string;
  estimate: AiMealEstimate | null;
  remaining: number;
}

type State =
  | { step: "pick" }
  | { step: "working"; message: string }
  | { step: "review"; data: EstimateResponse }
  | { step: "manual"; photoId: string | null; estimateId: string | null };

const TIMEOUT_MS = 90_000;

export function PhotoFlow({
  initialRemaining,
  defaultMealType,
  startManual,
}: {
  initialRemaining: number;
  defaultMealType: MealType;
  startManual: boolean;
}) {
  const [state, setState] = useState<State>(
    startManual ? { step: "manual", photoId: null, estimateId: null } : { step: "pick" },
  );
  const [remaining, setRemaining] = useState(initialRemaining);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const prepared = useRef<{ blob: Blob; width: number; height: number } | null>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    setState({ step: "working", message: m.preparing });
    try {
      prepared.current = await prepareImage(file);
      setPreview(URL.createObjectURL(prepared.current.blob));
      setState({ step: "pick" });
    } catch {
      prepared.current = null;
      setError("imageRead");
      setState({ step: "pick" });
    }
  }

  async function analyze() {
    if (!prepared.current) return fileRef.current?.click();
    setError(null);
    if (typeof navigator !== "undefined" && !navigator.onLine) return setError("offline");
    setState({ step: "working", message: m.analyzing });

    const body = new FormData();
    body.append("photo", prepared.current.blob, "comida.jpg");
    body.append("note", note);
    body.append("width", String(prepared.current.width));
    body.append("height", String(prepared.current.height));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch("/api/meals/estimate", {
        method: "POST",
        body,
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as Partial<EstimateResponse> & {
        error?: string;
      };
      if (!res.ok) {
        const key = (json.error ?? "server_error") as ErrorKey;
        setError(key in m.errors ? key : "server_error");
        if (json.error === "daily_limit") setRemaining(0);
        setState({ step: "pick" });
        return;
      }
      const data = json as EstimateResponse;
      setRemaining(data.remaining);
      if (data.status === "ok") {
        setState({ step: "review", data });
      } else {
        // Not food / unusable answer / AI error: friendly message + manual entry with the photo kept.
        setError(data.status);
        setState({ step: "manual", photoId: data.photoId, estimateId: data.estimateId });
      }
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === "AbortError"
          ? "timeout"
          : navigator.onLine
            ? "server_error"
            : "offline",
      );
      setState({ step: "pick" });
    } finally {
      clearTimeout(timer);
    }
  }

  const errorBox = error ? (
    <Alert kind="error">
      {m.errors[error]}
      {error === "unauthorized" ? (
        <>
          {" "}
          <Link href="/ingresar?next=/comida/nueva" className="font-semibold underline">
            {t.auth.login.submit}
          </Link>
        </>
      ) : null}
    </Alert>
  ) : null;

  if (state.step === "review") {
    return (
      <>
        <h2 className="text-lg font-semibold">{m.reviewTitle}</h2>
        <p className="text-sm text-stone-700">{m.reviewIntro}</p>
        <MealEditor
          estimate={state.data.estimate}
          photoId={state.data.photoId}
          estimateId={state.data.estimateId}
          note={note}
          defaultMealType={defaultMealType}
          photoUrl={preview}
        />
      </>
    );
  }

  if (state.step === "manual") {
    return (
      <>
        {errorBox}
        <h2 className="text-lg font-semibold">{m.manualTitle}</h2>
        <p className="text-sm text-stone-700">{m.manualIntro}</p>
        <MealEditor
          estimate={null}
          photoId={state.photoId}
          estimateId={state.estimateId}
          note={note}
          defaultMealType={defaultMealType}
          photoUrl={preview}
        />
      </>
    );
  }

  const working = state.step === "working";
  return (
    <div className="flex flex-col gap-4">
      {errorBox}
      <p className="text-sm text-stone-700" aria-live="polite">
        {remaining > 0 ? fmt(m.remaining, { n: remaining }) : m.remainingNone}
      </p>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium" id="photo-label">
          {m.photoLabel}
        </span>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          <img
            src={preview}
            alt="Vista previa de tu foto"
            className="max-h-72 w-full rounded-xl object-cover"
          />
        ) : null}
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-emerald-800 bg-white px-4 py-3 font-semibold text-emerald-900 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-700">
          {preview ? m.changePhoto : m.takePhoto}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            aria-labelledby="photo-label"
            aria-describedby="photo-hint"
            className="sr-only"
            disabled={working}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        <p id="photo-hint" className="text-sm text-stone-600">
          {m.photoHint}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="meal-note" className="text-sm font-medium">
          {m.noteLabel} <span className="font-normal text-stone-600">({t.app.optional})</span>
        </label>
        <textarea
          id="meal-note"
          value={note}
          maxLength={300}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
          aria-describedby="meal-note-hint"
          className="rounded-lg border border-stone-400 bg-white px-3 py-2"
        />
        <p id="meal-note-hint" className="text-sm text-stone-600">
          {m.noteHint}
        </p>
      </div>

      {working ? (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-950">
          {state.message}
        </p>
      ) : null}

      <button
        type="button"
        onClick={analyze}
        disabled={working || !preview || remaining <= 0}
        className="min-h-12 rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {m.analyze}
      </button>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setState({ step: "manual", photoId: null, estimateId: null });
        }}
        className="min-h-11 rounded-lg border border-stone-400 bg-white px-4 py-2 font-medium"
      >
        {t.today.addManual}
      </button>
    </div>
  );
}
