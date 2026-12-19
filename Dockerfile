# Build stage: compile the server ahead of time with Bun 1.5.
# bun compile only targets the platform it runs on, so each architecture is
# built natively (CI uses separate amd64 and arm64 runners). The amd64 oven/bun
# image ships the x64-baseline build, which keeps older NAS CPUs supported.
FROM oven/bun:1.5.0 AS build

WORKDIR /src

COPY package.json tsconfig.json ./
COPY index.ts config.ts types.ts ./
COPY calibre ./calibre
COPY koreader ./koreader
COPY server ./server
COPY util ./util

RUN bun compile --production index.ts --outfile /out/bun-opds-server

# Runtime stage: the compiled executable only needs glibc.
FROM debian:trixie-slim AS runtime

COPY --from=build /out/bun-opds-server /usr/local/bin/bun-opds-server

ENV HOST=0.0.0.0 \
    PORT=8787 \
    CALIBRE_ROOT=/books \
    BASE_URL=http://localhost:8787 \
    FEED_LIMIT=100 \
    REFRESH_MS=600000

EXPOSE 8787

CMD ["/usr/local/bin/bun-opds-server"]
