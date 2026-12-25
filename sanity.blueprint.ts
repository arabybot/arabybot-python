import {defineBlueprint, defineDocumentFunction} from '@sanity/blueprints'

export default defineBlueprint({
  resources: [
    // The team reads on WhatsApp that a story is live.
    defineDocumentFunction({
      name: 'story-is-live',
      src: 'functions/whatsapp-alert',
      timeout: 120,
      event: {
        on: ['create'],
        filter: '_type == "post"',
        projection: `{
          "id": _id,
          "rev": _rev,
          "variables": [title, "https://www.example.com/blog/" + slug.current]
        }`,
      },
      env: {WHATSAPP_TEMPLATE: 'story_is_live', WHATSAPP_LANGUAGE: 'en', WHATSAPP_TO: '201001234567, 966501234567'},
    }),

    // A guest reads that the booking is confirmed, on the phone given with the booking.
    defineDocumentFunction({
      name: 'booking-confirmed',
      src: 'functions/whatsapp-alert',
      timeout: 120,
      event: {
        on: ['update'],
        filter: '_type == "booking" && delta::changedAny(status) && status == "confirmed"',
        projection: `{
          "id": _id,
          "rev": _rev,
          "to": phone,
          "language": language,
          "variables": [guest, date, time]
        }`,
      },
      env: {WHATSAPP_TEMPLATE: 'booking_confirmed', WHATSAPP_LANGUAGE: 'ar'},
    }),
  ],
})
