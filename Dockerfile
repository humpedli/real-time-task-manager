FROM node:26-bookworm-slim AS dependencies
WORKDIR /app
ENV NX_DAEMON=false
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

FROM dependencies AS web-build
ARG PRIMEUI_LICENSE_KEY
RUN npx nx build web --configuration=production

FROM dependencies AS api-build
RUN npx nx build api --configuration=production

FROM nginx:alpine AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/dist/apps/web/browser/ /usr/share/nginx/html/
EXPOSE 80

FROM node:26-bookworm-slim AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=api-build /app/dist/apps/api/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=api-build /app/dist/apps/api/main.js ./
USER node
EXPOSE 3000
CMD ["node", "main.js"]
