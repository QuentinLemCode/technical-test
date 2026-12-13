# Build context: the repository root (see docker-compose.yml)
FROM node:24-alpine AS build
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/tsconfig.json backend/tsconfig.app.json ./
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev

# One image for the API (default command) and the import job (`node dist/importJob.js`)
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
RUN mkdir -p pokemons-markdown && chown -R node:node pokemons-markdown
USER node
EXPOSE 3001
CMD ["node", "dist/index.js"]
