import { ApiError, GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from "@google/genai";

const MAIN = "gemini-3.5-flash", LITE = "gemini-3.5-flash-lite", LAST = "gemini-3.1-flash-lite";
const PAUSE_MS = 5 * 60_000;
let liteUntil = 0; // shortcut: one flag per process; make it per key if one user's quota ever slows other users

/** Overloaded, over quota or silent: worth trying another model. A wrong key or a bad request is not. */
export const isBusy = (e: unknown) => (e instanceof ApiError && [429, 500, 503, 504].includes(e.status)) || (e instanceof Error && /timed? ?out|abort/i.test(`${e.name} ${e.message}`));

/** Runs `call` on the main model; if it is busy, uses the lighter ones and stays on them for 5 minutes. */
export async function withFallback<T>(call: (model: string, timeout: number) => Promise<T>, now = Date.now): Promise<T> {
  if (now() >= liteUntil) {
    // On 2026-11-19 and 2026-12-23 Flash returned 503s or hung for minutes while Flash-Lite answered in seconds.
    try { return await call(MAIN, 30_000); } catch (e) { if (!isBusy(e)) throw e; liteUntil = now() + PAUSE_MS; }
  }
  try { return await call(LITE, 40_000); } catch (e) { if (!isBusy(e)) throw e; }
  return call(LAST, 40_000);
}

/** One Gemini call. A model the user chose is used as is; otherwise the default, with the fallback above. */
export function geminiCall(apiKey: string | undefined, params: Omit<GenerateContentParameters, "model">, model?: string): Promise<GenerateContentResponse> {
  const call = (m: string, timeout: number) => new GoogleGenAI({ apiKey, httpOptions: { timeout } }).models.generateContent({ ...params, model: m });
  return model ? call(model, 60_000) : withFallback(call);
}
