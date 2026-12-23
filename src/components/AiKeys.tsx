"use client";
import { useEffect, useState } from "react";
import { Badge, btn, btnGhost, input } from "./ui";

type Provider = "gemini" | "openai" | "claude" | "compatible" | "chatgpt";
type State = { active?: Provider; local?: boolean; keys: { provider: Provider; last4: string; model: string | null; baseUrl: string | null; account: string | null }[] };
const NAMES: Record<Provider, string> = { gemini: "Google Gemini", openai: "OpenAI (ChatGPT)", claude: "Anthropic (Claude)", compatible: "Local model or other server", chatgpt: "ChatGPT" };
const HELP: Record<Provider, string> = {
  gemini: "Get a key at aistudio.google.com/api-keys. It has a free tier with limits.",
  openai: "Get a key at platform.openai.com/api-keys. Billed per use, separate from a ChatGPT subscription.",
  claude: "Get a key at console.anthropic.com. Billed per use, separate from a Claude subscription.",
  compatible: "Ollama, LM Studio or any server that speaks the OpenAI API. Example address: http://localhost:11434/v1. A key is only needed if your server asks for one.",
  chatgpt: "",
};

// Add your own AI key. It is checked with a real call, saved encrypted, and never shown again (only the last 4 characters).
export default function AiKeys() {
  const [s, setS] = useState<State | null>(null);
  const [provider, setProvider] = useState<Provider>("gemini");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { fetch("/api/me/ai-keys").then(r => r.json()).then(setS).catch(() => setError("Couldn't load your AI keys.")); }, []);

  const save = async () => {
    setBusy(true); setError("");
    const res = await fetch("/api/me/ai-keys", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider, key, model, ...(provider === "compatible" && { baseUrl }) }) }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(body?.error ?? "Couldn't save the key. Try again.");
    setS(body); setKey(""); setModel(""); setBaseUrl(""); // clear the key from the page as soon as it is saved
  };
  // ChatGPT sign-in: open OpenAI's page, then watch for the connection to appear (the app saves it when OpenAI sends you back).
  const chatgpt = async () => {
    setBusy(true); setError("");
    const res = await fetch("/api/me/ai-keys/chatgpt", { method: "POST" }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (!res?.ok) { setBusy(false); return setError(body?.error ?? "Couldn't start the sign-in."); }
    window.open(body.url, "_blank", "noopener");
    for (let i = 0; i < 150; i++) { // up to 5 minutes
      await new Promise(r => setTimeout(r, 2000));
      const next: State | null = await fetch("/api/me/ai-keys").then(r => r.json()).catch(() => null);
      if (next?.keys.some(k => k.provider === "chatgpt")) { setS(next); setBusy(false); return; }
    }
    setBusy(false); setError("Sign-in didn't finish. Try again.");
  };
  const remove = async (p: Provider) => {
    const res = await fetch(`/api/me/ai-keys?provider=${p}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setS(await fetch("/api/me/ai-keys").then(r => r.json()));
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-sage">Use your own AI account for Joyou&apos;s assistant. Your key is tested, then saved encrypted. Joyou never shows it again.</p>
      {s?.keys.map(k => (
        <div key={k.provider} className="flex flex-wrap items-center justify-between gap-2 rounded-xl ring-1 ring-paper/[0.08] px-3 py-2">
          <span><b>{NAMES[k.provider]}</b>{k.last4 && <> · key ending <code>{k.last4}</code></>}{k.account && <> · {k.account}</>}{k.baseUrl && <> · {k.baseUrl}</>}{k.model && <> · {k.model}</>}</span>
          <span className="flex items-center gap-2">
            {s.active === k.provider && <Badge tone="green">In use</Badge>}
            <button className={btnGhost} onClick={() => remove(k.provider)}>Remove</button>
          </span>
        </div>
      ))}
      <div className="space-y-2">
        <select className={input} value={provider} onChange={e => setProvider(e.target.value as Provider)} aria-label="AI provider">
          {(Object.keys(NAMES) as Provider[]).filter(p => s?.local || (p !== "compatible" && p !== "chatgpt")).map(p => <option key={p} value={p}>{NAMES[p]}</option>)}
        </select>
        <p className="text-xs text-sage">{HELP[provider]}</p>
        {provider === "chatgpt" ? <>
          <p className="text-xs text-sage">Use your ChatGPT Plus or Pro plan instead of an API key. Opens OpenAI&apos;s sign-in page in a new tab. Experimental.</p>
          <button className={btn} disabled={busy} onClick={chatgpt}>{busy ? "Waiting for sign-in…" : "Sign in with ChatGPT"}</button>
        </> : <>
        {provider === "compatible" && <input className={input} placeholder="Server address, e.g. http://localhost:11434/v1" value={baseUrl} onChange={e => setBaseUrl(e.target.value)} aria-label="Server address" />}
        <input className={input} type="password" autoComplete="off" spellCheck={false} placeholder={provider === "compatible" ? "API key (only if your server needs one)" : "Paste your API key"} value={key} onChange={e => setKey(e.target.value)} aria-label="API key" />
        <input className={input} placeholder={provider === "compatible" ? "Model name (required), e.g. llama3.1" : "Model (optional, leave empty for the default)"} value={model} onChange={e => setModel(e.target.value)} aria-label="Model" />
        <button className={btn} disabled={busy || (provider === "compatible" ? !baseUrl.trim() : !key.trim())} onClick={save}>{busy ? "Testing…" : "Test and save"}</button>
        </>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
      </div>
      <p className="text-xs text-sage">Claude and Gemini subscriptions can&apos;t be used here, only API keys. That is the providers&apos; rule, not ours.</p>
    </div>
  );
}
