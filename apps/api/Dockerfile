FROM node:22-alpine AS base
RUN apk add --no-cache openssl && npm install -g pnpm@12.29.0
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/config/package.json packages/config/
COPY packages/api-types/package.json packages/api-types/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY packages/config packages/config
COPY packages/api-types packages/api-types
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm build:shared && pnpm prisma:generate && pnpm --filter @task-manager/api build

FROM base
ENV NODE_ENV=production
COPY --from=build /app /app
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
