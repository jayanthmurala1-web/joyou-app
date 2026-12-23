"use client";
import { useEffect } from "react";

// If the login expires while a page is open, any /api call answers 401. Send the user to sign in
// (and back to this page) instead of showing "Couldn't connect".
export default function SessionGuard() {
  useEffect(() => {
    const orig = window.fetch;
    window.fetch = async (input, init) => {
      const res = await orig(input, init);
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (res.status === 401 && new URL(url, location.href).pathname.startsWith("/api/") && new URL(url, location.href).origin === location.origin)
        location.assign(`/sign-in?redirect_url=${encodeURIComponent(location.pathname + location.search)}`);
      return res;
    };
    return () => { window.fetch = orig; };
  }, []);
  return null;
}
