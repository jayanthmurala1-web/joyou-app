"use client";
import { useEffect, useRef } from "react";

// Ticking a filter (or choosing a country) applies it at once (no hunting for an "Apply" button). Renders nothing; listens on its parent form.
export default function AutoApply() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onChange = (e: Event) => { const t = e.target as HTMLInputElement; if (t.type === "checkbox" || t.tagName === "SELECT") form.requestSubmit(); };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, []);
  return <span ref={ref} hidden />;
}
