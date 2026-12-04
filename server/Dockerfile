# Build from the repo root so /shared is in the context:
#   fly deploy --config server/fly.toml --dockerfile server/Dockerfile
FROM node:22-slim
WORKDIR /srv
COPY shared ./shared
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
WORKDIR /srv/server
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["npx", "tsx", "src/index.ts"]
