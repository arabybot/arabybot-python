# PostgreSQL with arabic

The official `postgres` image with one extension added. Customer lists from Arab countries hold the same person several times: `أحمد علي`, `احمد على`, `أحْمَد  علي`. The phone numbers next to them are `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧` and `+20 100 123 4567`. The extension gives each of them one form.

```
docker run -d --name db -e POSTGRES_PASSWORD=change-me -p 127.0.0.1:5432:5432 arabybot/postgres-arabic:18
```

The extension is already created in the first database:

```sql
SELECT arabic_normalize(name) AS person, arabic_phone(phone, 'EG') AS phone, count(*) AS orders
FROM orders
GROUP BY 1, 2;
```

- `arabic_phone('٠١٠٠ ١٢٣ ٤٥٦٧', 'EG')` gives `+201001234567`, for the 22 Arab countries.
- `arabic_whatsapp_link(phone, 'EG', 'أهلًا')` gives the address that opens the chat.
- All functions are immutable, so an index, a generated column and a `CHECK` can use them.

In another database, run `CREATE EXTENSION arabic;` once. Tags: `18` (also `latest`) and `17`, each on Alpine. Everything else, volumes and variables included, works as [the official image](https://hub.docker.com/_/postgres) says.

- [Every function](https://github.com/arabybot/pg-arabic/blob/main/doc/arabic.md)
- [Ten ways to search Arabic names in PostgreSQL, measured](https://arabybot.com/reports/arabic-search-postgresql?lang=en)
- [Phone number checker for the Arab countries](https://arabybot.com/tools/arab-phone-number-checker?lang=en)

Made by [ArabyBot](https://arabybot.com/?lang=en), a platform for customer messages in Arabic on WhatsApp, Instagram, Messenger and TikTok. Built every week from [arabybot/containers](https://github.com/arabybot/containers), so the base image keeps its security fixes. Also at `ghcr.io/arabybot/postgres-arabic`.
