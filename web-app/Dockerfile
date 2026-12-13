# Build context: the repository root, because the web app type-checks against backend/src/types.ts
FROM node:24-alpine AS build
WORKDIR /app/web-app
COPY web-app/package.json web-app/package-lock.json ./
RUN npm ci
COPY backend/src/types.ts /app/backend/src/types.ts
COPY web-app/ ./
# nginx proxies /api to the backend: one origin, no CORS
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
# Where nginx forwards /api (overridden on Cloud Run)
ENV BACKEND_URL=http://backend:3001
COPY web-app/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/web-app/dist /usr/share/nginx/html
