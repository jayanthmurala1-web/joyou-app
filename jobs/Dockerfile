FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
EXPOSE 8787
# The API. The collector runs as a second container from this same image (see joyou's docker-compose.yml).
CMD ["node", "src/api/dev.ts"]
