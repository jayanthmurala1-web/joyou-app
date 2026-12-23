import { test } from "node:test";
import assert from "node:assert/strict";
import { decrypt, encrypt, pkceOk, randomToken, redirectUriAllowed, sha256 } from "./oauth-core.ts";

test("PKCE S256 accepts the right verifier only", () => {
  const verifier = randomToken() + "abcdefghij"; // 53 chars
  const challenge = sha256(verifier);
  assert.equal(pkceOk(verifier, challenge), true);
  assert.equal(pkceOk(verifier + "x", challenge), false);
  assert.equal(pkceOk("short", sha256("short")), false);
  assert.equal(pkceOk(verifier, "wrong"), false);
});

test("redirect URIs: https or loopback http only", () => {
  assert.equal(redirectUriAllowed("https://claude.ai/api/mcp/auth_callback"), true);
  assert.equal(redirectUriAllowed("http://localhost:53123/callback"), true);
  assert.equal(redirectUriAllowed("http://127.0.0.1:9000/cb"), true);
  assert.equal(redirectUriAllowed("http://evil.com/cb"), false);
  assert.equal(redirectUriAllowed("javascript:alert(1)"), false);
  assert.equal(redirectUriAllowed("https://x.com/cb#frag"), false);
  assert.equal(redirectUriAllowed("not a url"), false);
});

test("encrypt/decrypt round-trips and detects tampering", () => {
  process.env.TOKEN_ENC_KEY = Buffer.alloc(32, 7).toString("base64url");
  const sealed = encrypt("gho_secret");
  assert.notEqual(sealed, "gho_secret");
  assert.equal(decrypt(sealed), "gho_secret");
  const [iv, tag, body] = sealed.split(".");
  // Flip the first char: the last one can sit on unused padding bits.
  const flipped = (body[0] === "A" ? "B" : "A") + body.slice(1);
  assert.throws(() => decrypt([iv, tag, flipped].join(".")));
});
