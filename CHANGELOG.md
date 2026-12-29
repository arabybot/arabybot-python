# Changelog

## 1.0.0

- `Route::whatsappLogin()`: a login with a code on WhatsApp, with its pages in English and Arabic.
- `Route::whatsappLoginApi()`: the same for a mobile app, with a Sanctum token.
- `WhatsAppOtp::send()`, `resend()` and `check()` for a page of your own.
- Limits by number, by visitor and by country before a code is sent.
- `WhatsAppOtp::fake()` for tests.
