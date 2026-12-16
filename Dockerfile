FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY client/package*.json ./client/
RUN npm ci --prefix client
COPY server/package*.json ./server/
RUN npm ci --prefix server
COPY client ./client
COPY server ./server
RUN npm run --prefix client build && npm run --prefix server build && npm prune --prefix server --omit=dev

FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5080
WORKDIR /app
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/node_modules ./server/node_modules
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/client/dist ./client/dist
USER node
EXPOSE 5080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 5080) + '/api/v1/health/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "server/dist/server.js"]
