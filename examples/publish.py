# pip install pika
import json
import os

import pika

connection = pika.BlockingConnection(pika.URLParameters(os.environ["RABBITMQ_URL"]))
channel = connection.channel()
channel.queue_declare("whatsapp", durable=True, arguments={"x-queue-type": "quorum"})
channel.basic_publish("", "whatsapp", json.dumps({
    "to": "201001234567",
    "template": "order_shipped",
    "language": "en",
    "variables": ["Sara", "1042"],
    "reference": "order-1042-shipped",
}), pika.BasicProperties(delivery_mode=2))
connection.close()
