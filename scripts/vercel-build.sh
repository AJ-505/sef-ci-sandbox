#!/bin/sh
set -eu

if [ "${VERCEL_ENV:-}" = production ]; then
  exec pnpm exec convex deploy --cmd 'pnpm run build' --cmd-url-env-var-name VITE_CONVEX_URL
fi

exec pnpm run build
