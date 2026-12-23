# DETRO conversion server using LibreDWG (open source, GPL-3.0).
# Writes R2000 DWG only (see README). For production-grade DWG use Dockerfile.oda.
FROM node:20-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends build-essential curl xz-utils ca-certificates python3 perl pkg-config \
 && rm -rf /var/lib/apt/lists/*
ARG LIBREDWG_VERSION=0.13.3
RUN curl -fsSL https://ftp.gnu.org/gnu/libredwg/libredwg-${LIBREDWG_VERSION}.tar.xz | tar -xJ \
 && cd libredwg-${LIBREDWG_VERSION} \
 && ./configure --prefix=/opt/libredwg --disable-bindings --disable-werror \
 && make -j"$(nproc)" && make install

FROM node:20-bookworm-slim
COPY --from=build /opt/libredwg /opt/libredwg
ENV PATH=/opt/libredwg/bin:$PATH LD_LIBRARY_PATH=/opt/libredwg/lib CONVERTER=libredwg PORT=8080
WORKDIR /app
COPY server.js package.json ./
USER node
EXPOSE 8080
CMD ["node","server.js"]
