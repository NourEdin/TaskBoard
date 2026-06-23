FROM node:20-bookworm-slim AS base

WORKDIR /app

COPY package.json package-lock.json* ./
COPY prisma ./prisma
RUN npm ci

FROM base AS dev

# Playwright Chromium system libraries for E2E inside the dev container
RUN apt-get update \
  && npx playwright install-deps chromium \
  && rm -rf /var/lib/apt/lists/*

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]

FROM base AS production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
