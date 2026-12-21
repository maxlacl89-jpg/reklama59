FROM node:22-alpine AS build
WORKDIR /build/app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY app/src/ ./src/
COPY app/index.html app/tsconfig*.json app/vite*.config.ts app/tailwind.config.js app/postcss.config.js ./
RUN npm run build:local

FROM nginx:1.28-alpine
COPY --chmod=0644 local/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /build/local/client/ /srv/client/
COPY --chmod=0644 app/src/fonts/*-OFL.txt /srv/client/assets/
COPY --chmod=0755 app/public/ /srv/media/
