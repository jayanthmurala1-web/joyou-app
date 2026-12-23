#!/bin/sh
# Creates the encryption key once (kept in the /data volume) so nobody has to generate one by hand.
set -e
if [ -z "$TOKEN_ENC_KEY" ]; then
  f=/data/token.key
  if [ ! -s "$f" ]; then
    node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" > "$f"
    chmod 600 "$f"
    echo "Joyou: created a new encryption key in the data volume. Back that volume up: without it, saved AI keys and connections cannot be read."
  fi
  TOKEN_ENC_KEY="$(cat "$f")"
  export TOKEN_ENC_KEY
fi
exec "$@"
