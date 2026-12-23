// Only follow same-site paths, so ?redirect_url can't bounce people to another site after sign-in.
export function safeDest(raw: string | null, origin?: string): string {
  if (!raw) return "/start";
  try {
    const u = new URL(raw, "https://x.invalid");
    return u.origin === "https://x.invalid" || u.origin === origin ? u.pathname + u.search : "/start";
  } catch { return "/start"; }
}
