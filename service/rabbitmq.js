const amqp = require("amqplib");
require("dotenv").config();

let connection, channel;
const RABBIT_URL = process.env.RABBIT_URL

async function connect() {
  try {
    if (connection && channel) return;
    connection = await amqp.connect(RABBIT_URL);
    channel = await connection.createChannel();
    console.log("Connected to RabbitMQ");
  } catch (err) {
    console.error("RabbitMQ connect error:", err.message || err);
    throw err;
  }
}

async function subscribeToQueue(queueName, callback) {
  try {
    await connect();
    await channel.assertQueue(queueName);
    await channel.consume(
      queueName,
      (message) => {
        try {
          if (!message) return;
          const content = message.content.toString();
          callback(content, message);
          channel.ack(message);
        } catch (handlerErr) {
          console.error("Error in message handler:", handlerErr.message || handlerErr);
          if (message && channel) {
            try {
              channel.nack(message, false, false);
            } catch (nackErr) {
              console.error("Failed to nack message:", nackErr.message || nackErr);
            }
          }
        }
      },
      { noAck: false }
    );
  } catch (err) {
    console.error("subscribeToQueue error:", err.message || err);
    throw err;
  }
}

async function publishToQueue(queueName, data) {
  try {
    await connect();
    await channel.assertQueue(queueName);
    const payload = Buffer.isBuffer(data) ? data : Buffer.from(typeof data === "string" ? data : JSON.stringify(data));
    const ok = channel.sendToQueue(queueName, payload);
    if (!ok) {
      await new Promise((resolve) => channel.once("drain", resolve));
    }
  } catch (err) {
    console.error("publishToQueue error:", err.message || err);
    throw err;
  }
}

module.exports = {
  subscribeToQueue,
  publishToQueue,
  connect,
};
