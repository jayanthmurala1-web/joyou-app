# Security

## Report a problem

Please don't open a public issue. Use **Security → Report a vulnerability** on this GitHub repository, or write to the contact address on Joyou's privacy page.

Include the steps to reproduce it and what an attacker could do. Never include real user data or working keys.

Only the latest version gets fixes.

## If you run Joyou yourself

- Local mode has **no login**. Keep it on `127.0.0.1`, and don't put it behind a tunnel or public proxy.
- Never set `JOYOU_LOCAL` on a public server.
- Keep `TOKEN_ENC_KEY` secret and backed up. It protects saved AI keys and access tokens.
- Connect only MCP servers you trust.
