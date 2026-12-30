// local-poller.js — runs the Order Worker Lambda as a long-running process.
//
// On AWS, the SQS trigger reads a message, wraps it in { Records: [...] }
// and calls handler(event). If the handler succeeds, AWS deletes the message;
// if it throws, the message comes back after the visibility timeout and,
// after 5 failures, moves to the dead-letter queue.
// This file copies that behaviour, so index.js does not need any change.
//
// Used only by Docker / Kubernetes. Lambda never runs this file.
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
} from "@aws-sdk/client-sqs";
import { handler } from "./index.js";

const sqs = new SQSClient({});
const QUEUE_URL = process.env.QUEUE_URL;

// Optional pause before each order, to make processing visible in demos
// (e.g. watching several workers share the queue in Kubernetes). 0 = off.
const DELAY_MS = Number(process.env.PROCESSING_DELAY_MS) || 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let running = true; // set to false when the container is asked to stop

function log(event, fields = {}) {
  console.log(JSON.stringify({ event, ...fields }));
}

async function pollOnce() {
  // Long polling: wait up to 10 s for a message (batch size 1, like on AWS)
  const { Messages = [] } = await sqs.send(
    new ReceiveMessageCommand({
      QueueUrl: QUEUE_URL,
      MaxNumberOfMessages: 1,
      WaitTimeSeconds: 10,
      MessageSystemAttributeNames: ["ApproximateReceiveCount"],
    })
  );

  for (const msg of Messages) {
    // The same shape the SQS trigger gives the Lambda
    const event = {
      Records: [
        {
          messageId: msg.MessageId,
          receiptHandle: msg.ReceiptHandle,
          body: msg.Body,
          attributes: msg.Attributes || {},
          eventSource: "aws:sqs",
        },
      ],
    };

    try {
      if (DELAY_MS) await sleep(DELAY_MS);
      await handler(event);
      // Success: remove the message so it is not processed again
      await sqs.send(new DeleteMessageCommand({ QueueUrl: QUEUE_URL, ReceiptHandle: msg.ReceiptHandle }));
    } catch (err) {
      // Failure: leave the message. SQS makes it visible again after the
      // visibility timeout, and moves it to the DLQ after 5 attempts.
      log("handler_failed", { messageId: msg.MessageId, error: err.message });
    }
  }
}

async function main() {
  log("worker_started", { queue: QUEUE_URL, delayMs: DELAY_MS });
  while (running) {
    try {
      await pollOnce();
    } catch (err) {
      // e.g. the queue is not created yet: wait and try again
      log("poll_error", { error: err.message });
      await sleep(2000);
    }
  }
  log("worker_stopped");
}

// Docker / Kubernetes send SIGTERM before stopping the container.
// We finish the current message, then exit (a "graceful shutdown").
process.on("SIGTERM", () => {
  log("shutdown_requested");
  running = false;
});

main();