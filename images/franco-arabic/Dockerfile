# syntax=docker/dockerfile:1
FROM node:24-alpine
LABEL org.opencontainers.image.title="franco-arabic" \
      org.opencontainers.image.description="Franco Arabic (Arabizi) written in Arabic letters" \
      org.opencontainers.image.vendor="ArabyBot" \
      org.opencontainers.image.licenses="MIT AND CC-BY-SA-4.0" \
      org.opencontainers.image.url="https://arabybot.com/tools/franco-to-arabic" \
      org.opencontainers.image.source="https://github.com/arabybot/containers"
ADD https://github.com/arabybot/franco-arabic.git#1.1.0 /app
USER node
ENTRYPOINT ["node", "/app/cli.js"]
