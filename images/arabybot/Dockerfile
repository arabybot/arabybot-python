# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:alpine AS build
ARG TARGETOS TARGETARCH TARGETVARIANT
ADD https://github.com/arabybot/arabybot-go.git#v1.1.0 /src
WORKDIR /src
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH GOARM=${TARGETVARIANT#v} go build -trimpath -ldflags='-s -w' -o /arabybot ./cmd/arabybot

FROM gcr.io/distroless/static-debian12:nonroot
LABEL org.opencontainers.image.title="arabybot" \
      org.opencontainers.image.description="Send WhatsApp messages from a script, cron or a pipeline" \
      org.opencontainers.image.vendor="ArabyBot" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.url="https://arabybot.com/integrations/command-line" \
      org.opencontainers.image.source="https://github.com/arabybot/containers"
COPY --from=build /arabybot /arabybot
ENTRYPOINT ["/arabybot"]
