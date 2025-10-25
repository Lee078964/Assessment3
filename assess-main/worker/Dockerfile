FROM node:24-alpine

# if you need ffmpeg
RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY . .
CMD ["node", "worker/index.mjs"]
