// Set JOYOU_LOCAL=1 when Joyou runs on the user's own computer. Local mode turns off login (one built-in user), so it must never
// run on a public server. It also unlocks features that need the user's machine (local models, ChatGPT sign-in).
export const isLocalMode = () => {
  const on = process.env.JOYOU_LOCAL === "1";
  if (on && process.env.VERCEL) throw new Error("JOYOU_LOCAL=1 turns off login and must never be set on Vercel. Remove it from the environment.");
  return on;
};

/** Local mode answers only to this computer. Stops other devices on the network (and DNS-rebinding pages) from using the login-free app. */
export const isLocalHost = (host: string | null) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "");
