FROM node:24-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci
FROM deps AS catalog
COPY catalog catalog
RUN npm run catalog
FROM deps AS build
COPY tsconfig.json next.config.mjs ./
COPY src src
COPY public public
COPY scripts scripts
COPY catalog/build.mts catalog/
RUN npm run check && npm run build
FROM deps AS runtime
ENV NODE_ENV=production DATA_ROOT=/data PORT=8080
RUN mkdir /data && chown 10001 /data
COPY --from=catalog /app/foods.db .
COPY --from=build /app/.next .next
COPY next.config.mjs .
COPY public public
COPY scripts scripts
COPY tests tests
USER 10001
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
