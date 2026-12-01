# Node 22 includes built-in node:sqlite (no better-sqlite3 native addon).
FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm ci

COPY server ./server

RUN npm run build --workspace=server

ENV NODE_ENV=production
EXPOSE 4000

CMD ["npm", "run", "start", "--workspace=server"]
