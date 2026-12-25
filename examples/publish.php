<?php
// composer require php-amqplib/php-amqplib

require 'vendor/autoload.php';

use PhpAmqpLib\Connection\AMQPStreamConnection;
use PhpAmqpLib\Message\AMQPMessage;
use PhpAmqpLib\Wire\AMQPTable;

$connection = new AMQPStreamConnection('localhost', 5672, 'guest', 'guest');
$channel = $connection->channel();
$channel->queue_declare('whatsapp', false, true, false, false, false, new AMQPTable(['x-queue-type' => 'quorum']));
$channel->basic_publish(new AMQPMessage(json_encode([
    'to' => '201001234567',
    'template' => 'order_shipped',
    'language' => 'en',
    'variables' => ['Sara', '1042'],
    'reference' => 'order-1042-shipped',
]), ['delivery_mode' => AMQPMessage::DELIVERY_MODE_PERSISTENT]), '', 'whatsapp');
$connection->close();
