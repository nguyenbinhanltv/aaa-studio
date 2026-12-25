# The Studio on a server (docs/planning/deploy.md). One image, two programs: `studio` (default) and `landing`.
# tools/host-image.mjs decides what goes in, and stops when a private model would.
FROM --platform=$BUILDPLATFORM node:24.24.0-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY apps/package.json apps/package-lock.json apps/
COPY apps/docs/package.json apps/docs/package-lock.json apps/docs/
RUN npm ci --ignore-scripts --no-audit --no-fund && npm --prefix apps ci --ignore-scripts --no-audit --no-fund && npm --prefix apps/docs ci --ignore-scripts --no-audit --no-fund
COPY . .
# The public address, e.g. https://studio.example: the front page and the docs name it to search engines. Without one it names none.
ARG AAA_SITE
RUN node tools/host-image.mjs /out

FROM node:24.24.0-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
LABEL org.opencontainers.image.source="https://github.com/nguyenbinhanltv/aaa-studio" \
      org.opencontainers.image.description="AAA Studio: the public front page, and the Studio for one person behind a login"
WORKDIR /app
COPY --from=build /out ./
ENV NODE_ENV=production
USER 10001:10001
ENTRYPOINT ["node", "server.mjs"]
CMD ["studio"]
