// npm install amqplib
import amqp from 'amqplib'

const connection = await amqp.connect(process.env.RABBITMQ_URL)
const channel = await connection.createConfirmChannel()
await channel.assertQueue('whatsapp', { durable: true, arguments: { 'x-queue-type': 'quorum' } })
channel.sendToQueue('whatsapp', Buffer.from(JSON.stringify({
  to: '201001234567',
  template: 'order_shipped',
  language: 'en',
  variables: ['Sara', '1042'],
  reference: 'order-1042-shipped',
})), { persistent: true })
await channel.waitForConfirms()
await connection.close()
