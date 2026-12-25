# Changelog

## 1.0.0 (2026-12-25)

- Takes messages from a queue and sends templates and texts on WhatsApp.
- Tries again on passing faults, puts aside what can never be sent, and pauses while the account cannot send.
- Answers publishers who set `reply_to`.
