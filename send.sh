#!/bin/sh
cd /home/me/report && . ./key.env
day=$(date +%F)
gnuplot week.gp && cp week.png "/var/www/html/charts/$day.png"

curl -s https://app.arabybot.com/api/v1/messages/template \
  -H "Authorization: Bearer $ARABYBOT_SEND_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"to\":\"201001234567\",\"template\":\"weekly_chart\",\"language\":\"ar\",
       \"header\":\"https://example.com/charts/$day.png\",\"reference\":\"chart-$day\"}"
