# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:alpine AS build
ARG TARGETOS TARGETARCH TARGETVARIANT
ADD https://github.com/arabybot/arabybot-go.git#v1.1.0 /src
WORKDIR /src
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH GOARM=${TARGETVARIANT#v} go build -trimpath -ldflags='-s -w' -o /alertmanager-whatsapp ./cmd/alertmanager-whatsapp

FROM gcr.io/distroless/static-debian12:nonroot
LABEL org.opencontainers.image.title="alertmanager-whatsapp" \
      org.opencontainers.image.description="Prometheus Alertmanager and Grafana alerts on WhatsApp" \
      org.opencontainers.image.vendor="ArabyBot" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.url="https://arabybot.com/integrations/prometheus" \
      org.opencontainers.image.source="https://github.com/arabybot/containers"
COPY --from=build /alertmanager-whatsapp /alertmanager-whatsapp
EXPOSE 9094
ENTRYPOINT ["/alertmanager-whatsapp", "-listen", "0.0.0.0:9094"]
