# syntax=docker/dockerfile:1
ARG PG=18
FROM scratch AS source
ADD https://github.com/arabybot/pg-arabic.git#v1.0.0 /

FROM postgres:${PG}-alpine
LABEL org.opencontainers.image.title="PostgreSQL with arabic" \
      org.opencontainers.image.description="PostgreSQL with functions for Arabic text and phone numbers" \
      org.opencontainers.image.vendor="ArabyBot" \
      org.opencontainers.image.licenses="PostgreSQL AND MIT" \
      org.opencontainers.image.url="https://github.com/arabybot/pg-arabic" \
      org.opencontainers.image.source="https://github.com/arabybot/containers"
COPY --from=source /arabic.control /sql/arabic--1.0.0.sql /usr/local/share/postgresql/extension/
COPY <<EOF /docker-entrypoint-initdb.d/10-arabic.sql
CREATE EXTENSION IF NOT EXISTS arabic;
EOF
