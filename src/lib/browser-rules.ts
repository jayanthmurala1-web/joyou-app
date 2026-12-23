import type { Category } from "./tool-filter";

// Safety rules for the AI-controlled remote browser. Pure functions so they're unit-tested.

// value: what the field holds now (file inputs: the chosen file name); checked: checkbox/radio state.
export type El = { ref: number; tag: string; type: string; text: string; label?: string; value?: string; checked?: boolean };

// Clicks that submit, send, pay or delete count as "send": blocked unless the user allowed sending.
const FINAL = /\b(submit|apply|send|post|publish|confirm|pay|purchase|buy|checkout|order|delete|remove|sign ?up|register|place)\b/i;
// Fail closed: a button only counts as "write" if its label is a known-harmless word. Unknown or non-English
// labels ("Weiter", "Envoyer") need "send", since we can't tell what they do.
const SAFE_BUTTON = /^(next|back|previous|continue|add( another| more)?|upload( \w+)?|attach( \w+)?|show (more|less)|more|less|expand|collapse|close|cancel|edit|search|filter|sort|open|view|select|choose( file)?|browse|accept( all)?( cookies)?|ok|got it)$/i;
const FIELD = new Set(["text", "email", "tel", "url", "number", "date", "search", "checkbox", "radio", "file", "option", "select-one", "select-multiple", "textarea"]);
export function clickCategory(el: Pick<El, "tag" | "type" | "text">): Category {
  if (FINAL.test(el.text)) return "send";
  if (el.tag === "a" || el.type === "link" || el.tag === "select" || el.tag === "textarea" || FIELD.has(el.type)) return "write";
  return SAFE_BUTTON.test(el.text.trim()) ? "write" : "send";
}

// The AI never types passwords or card numbers; the user does that in the live view.
const SECRET = /pass(word)?|pwd|card|cvv|cvc|ssn|social security|otp|one-time|2fa|verification code|pin\b/i;
export const isSecretField = (el: Pick<El, "type" | "text">) => el.type === "password" || SECRET.test(el.text);

/** Hide what's typed in password/card/code fields from the AI and from the Ready list. */
export const hideSecrets = (els: El[]): El[] => els.map(e => (isSecretField(e) && e.value ? { ...e, value: "(hidden)" } : e));

/** Submit, Apply, Pay... In an application tab Joyou never presses these, whatever the permissions: the user does. */
export const isFinalClick = (el: Pick<El, "text">) => FINAL.test(el.text);

/** Agree / consent / certify boxes are legal statements by the user. In an application tab the user ticks them, not the AI. */
export const isConsentClick = (el: Pick<El, "type" | "text">) => el.type === "checkbox" && /\b(agree|consent|certif\w*|accept|acknowledg\w*|terms|privacy|policy|authori[sz]\w*|declare|attest)\b/i.test(el.text);

/** What the form holds now, for the user's "Ready to submit" check. Secrets and empty fields are left out. */
export function filledFields(els: El[]): { label: string; value: string }[] {
  return hideSecrets(els).flatMap(e => {
    if (isSecretField(e) || !["input", "textarea", "select"].includes(e.tag)) return [];
    if (e.type === "checkbox" || e.type === "radio") return e.checked ? [{ label: e.label || e.text || e.type, value: "Yes" }] : [];
    if (["submit", "button", "image", "reset"].includes(e.type)) return [];
    return e.value?.trim() ? [{ label: e.label || e.text || e.type, value: e.value.slice(0, 200) }] : [];
  });
}

/** Only open normal web pages. */
export function checkUrl(raw: string): string {
  const u = new URL(raw);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Only http(s) pages can be opened.");
  return u.toString();
}
