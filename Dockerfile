FROM node:20-bookworm-slim AS base

WORKDIR /app

COPY package.json package-lock.json* ./
COPY prisma ./prisma
RUN npm ci

FROM base AS dev

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]

FROM base AS production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
