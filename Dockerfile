# Goonj — multi-stage build on Node 22.
#   deps      install dependencies once (cached on the lockfile)
#   migrator  runs migrations + seed (used by the `migrate` compose service)
#   builder   builds the Next.js standalone server
#   runner    slim runtime image (used by the `web` compose service)

FROM node:22-alpine AS base
RUN npm install -g pnpm@12.11.2 && apk add --no-cache libc6-compat openssl
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml prisma.config.ts ./
# The postinstall hook runs `prisma generate`, which needs the schema.
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile

FROM base AS migrator
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm prisma generate
CMD ["pnpm", "db:setup"]

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm prisma generate && pnpm next build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
