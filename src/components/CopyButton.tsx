"use client";
import { useState } from "react";

export default function CopyButton({ text, className, label = "Copy message" }: { text: string; className?: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={className} onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); }}>{done ? "Copied" : label}</button>;
}
