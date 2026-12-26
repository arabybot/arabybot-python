import { loadEnv, defineConfig } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

module.exports = defineConfig({
  admin: { disable: true },
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: { storeCors: "http://localhost:8000", adminCors: "http://localhost:9000", authCors: "http://localhost:9000", jwtSecret: "test", cookieSecret: "test" },
  },
  plugins: [
    {
      resolve: "medusa-notification-whatsapp",
      options: {
        messages: {
          placed: {
            template: process.env.PLACED_TEMPLATE || "order_confirmed",
            variables: order => [
              order.shipping_address.first_name,
              order.display_id,
              new Intl.NumberFormat("en", { style: "currency", currency: order.currency_code }).format(order.total),
            ],
            when: order => order.email !== "quiet@example.com",
          },
          shipped: { template: "order_shipped", variables: (order, shipment) => [order.display_id, shipment.labels[0].tracking_number] },
          delivered: { template: "order_delivered", variables: order => [order.display_id], language: "ar" },
          canceled: { template: "order_canceled", variables: order => [order.display_id] },
        },
      },
    },
  ],
  modules: [
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          { resolve: "@medusajs/medusa/notification-local", id: "local", options: { channels: ["feed"] } },
          { resolve: "medusa-notification-whatsapp/providers/whatsapp", id: "whatsapp", options: { channels: ["whatsapp"], apiKey: process.env.ARABYBOT_SEND_KEY, language: "en" } },
        ],
      },
    },
  ],
})
