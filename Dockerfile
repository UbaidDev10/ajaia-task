# Railway-friendly image: compile better-sqlite3 for Linux (avoids native segfaults).
FROM node:20-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm ci

COPY server ./server

RUN npm rebuild better-sqlite3 --build-from-source --workspace=server \
  && npm run build --workspace=server

ENV NODE_ENV=production
EXPOSE 4000

CMD ["npm", "run", "start", "--workspace=server"]
