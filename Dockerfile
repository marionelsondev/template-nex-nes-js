# syntax=docker/dockerfile:1
#
# Three images of the same monorepo (used by the profile `app` of docker-compose.yml):
#   migrate  applies the migrations and ends. The only one that receives the address of the owner.
#   api      the compiled API with its production dependencies.
#   web      the Next.js standalone server: only what it traced, without pnpm.

# Pinned by digest. This is the only place to change it.
FROM node:26.15.0-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f AS runtime

# --- base: pnpm, in the version of `packageManager` ------------------------------------------------
FROM runtime AS base
# The migration engine of Prisma looks for libssl, which the slim image does not have.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
# No NODE_ENV here: `next build` needs to choose it, and pnpm would leave out what the build uses.
ENV CI=true \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1 \
    CHECKPOINT_DISABLE=1
WORKDIR /repo
COPY package.json ./
RUN corepack enable && corepack install

# Only what `pnpm install` reads, so the dependencies are not installed again at every change of
# code. The schema is here because the postinstall of the API runs `prisma generate`.
FROM base AS manifests
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
COPY apps/web/package.json apps/web/
COPY packages/config/package.json packages/config/
COPY packages/shared/package.json packages/shared/
COPY packages/ui-tokens/package.json packages/ui-tokens/
COPY e2e/package.json e2e/

FROM manifests AS deps
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter "api..." --filter "web..."

FROM deps AS build-api
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter "api..." build

FROM deps AS build-web
# `next build` records where /api/* goes: the name of the service in the network of the compose.
ARG API_INTERNAL_URL=http://api:3401
ENV API_INTERNAL_URL=${API_INTERNAL_URL} \
    NEXT_OUTPUT=standalone
COPY packages packages
COPY apps/web apps/web
RUN pnpm --filter "web..." build

FROM manifests AS api-deps
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --store-dir /pnpm/store --filter "api..."

# --- migrate ---------------------------------------------------------------------------------------
# From `base` and not from `runtime`: the migration engine needs openssl.
FROM base AS migrate
COPY --from=api-deps /repo ./
WORKDIR /repo/apps/api
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

# --- api -------------------------------------------------------------------------------------------
FROM runtime AS api
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=api-deps /repo ./
COPY --from=build-api /repo/packages/shared/dist packages/shared/dist
COPY --from=build-api /repo/apps/api/dist apps/api/dist
WORKDIR /repo/apps/api
USER node
EXPOSE 3401
HEALTHCHECK --interval=30s --timeout=3s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.API_PORT ?? 3401}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]

# --- web -------------------------------------------------------------------------------------------
FROM runtime AS web
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3400
WORKDIR /app
# The standalone output mirrors the monorepo (outputFileTracingRoot): the server is in apps/web.
COPY --from=build-web /repo/apps/web/.next/standalone ./
COPY --from=build-web /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build-web /repo/apps/web/public apps/web/public
USER node
EXPOSE 3400
HEALTHCHECK --interval=30s --timeout=3s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3400/login').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
