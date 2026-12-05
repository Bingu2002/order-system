import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { checkStock, simulatePayment } from "./rules.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const ORDERS_TABLE = process.env.ORDERS_TABLE;
const PRODUCTS_TABLE = process.env.PRODUCTS_TABLE;

// One JSON object per log line, easy to search in CloudWatch
function log(event, fields) {
  console.log(JSON.stringify({ event, ...fields }));
}

async function loadProducts() {
  const result = await db.send(new ScanCommand({ TableName: PRODUCTS_TABLE }));
  const products = {};
  for (const p of result.Items) products[p.productId] = p;
  return products;
}

async function processOrder(orderId) {
  const now = () => new Date().toISOString();

  // 1. CLAIM the order. The condition makes duplicate messages harmless:
  //    it only succeeds if the order exists and is not already finished.
  let order;
  try {
    const claimed = await db.send(
      new UpdateCommand({
        TableName: ORDERS_TABLE,
        Key: { orderId },
        UpdateExpression: "SET #s = :processing, updatedAt = :now ADD processingAttempts :one",
        ConditionExpression: "attribute_exists(orderId) AND #s IN (:received, :processing)",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: {
          ":processing": "PROCESSING",
          ":received": "RECEIVED",
          ":now": now(),
          ":one": 1,
        },
        ReturnValues: "ALL_NEW",
      })
    );
    order = claimed.Attributes;
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      log("skipped_duplicate_or_missing", { orderId });
      return; // returning normally deletes the message from the queue
    }
    throw err; // unexpected error: let SQS retry
  }

  // 2. Business rules (your tested functions)
  const products = await loadProducts();
  const stock = checkStock(order, products);
  let status, reason;
  if (!stock.ok) {
    status = "REJECTED";
    reason = stock.reason;
  } else {
    const payment = simulatePayment(order);
    status = payment.approved ? "CONFIRMED" : "REJECTED";
    reason = payment.approved ? "Stock available and payment approved" : payment.reason;
  }

  // 3. FINALIZE, only if the order is still PROCESSING
  try {
    await db.send(
      new UpdateCommand({
        TableName: ORDERS_TABLE,
        Key: { orderId },
        UpdateExpression: "SET #s = :final, #r = :reason, updatedAt = :now",
        ConditionExpression: "#s = :processing",
        ExpressionAttributeNames: { "#s": "status", "#r": "reason" },
        ExpressionAttributeValues: {
          ":final": status,
          ":reason": reason,
          ":processing": "PROCESSING",
          ":now": now(),
        },
      })
    );
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      log("skipped_already_finalized", { orderId });
      return;
    }
    throw err;
  }

  log("status_changed", { orderId, from: "PROCESSING", to: status, reason });
}

export async function handler(event) {
  for (const record of event.Records) {
    const { orderId } = JSON.parse(record.body);
    log("message_received", { orderId, receiveCount: record.attributes.ApproximateReceiveCount });

    // Test switch for the DLQ demo: set FORCE_FAIL=true in the Lambda settings
    if (process.env.FORCE_FAIL === "true") {
      throw new Error("Forced failure for testing");
    }

    await processOrder(orderId);
  }
}