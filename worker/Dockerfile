FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npm install --no-save --package-lock=false playwright@1.62.1
COPY public ./public
COPY api ./api
COPY scripts ./scripts
COPY server ./server
COPY worker/render.mjs ./worker/render.mjs
ENV CHROMIUM_PATH=/usr/bin/chromium
USER node
CMD ["node","worker/render.mjs"]
