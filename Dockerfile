# Joyou for self-hosting (local mode: no login, answers on this computer only). Build: docker compose build
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-time placeholders only (the app refuses to load without them). The real values come from docker-compose at run time.
ENV DOCKER_BUILD=1 NEXT_TELEMETRY_DISABLED=1 JOYOU_LOCAL=1 \
    MONGODB_URI=mongodb://build TOKEN_ENC_KEY=build APP_URL=http://localhost:3000 JOBS_API_URL=http://localhost:8787
RUN npm run build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY docker/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh && chmod +x /entrypoint.sh && mkdir /data && chown node:node /data
USER node
EXPOSE 3000 1455
ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "server.js"]
