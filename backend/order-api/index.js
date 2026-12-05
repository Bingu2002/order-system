import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { validateOrder } from "./validate.js";
import { calculateTotal } from "./calculateTotal.js";
import { makeResponse } from "./response.js";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

// Created once, outside the handler, so warm invocations reuse it.
// The Lambda runtime already includes the AWS SDK v3, so no npm install needed.
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sqs = new SQSClient({});
const QUEUE_URL = process.env.QUEUE_URL;

// Table names come from environment variables, set in the Lambda console
const ORDERS_TABLE = process.env.ORDERS_TABLE;
const PRODUCTS_TABLE = process.env.PRODUCTS_TABLE;

// Read all products and turn them into { P100: {price, stock, ...}, ... },
// the same shape validateOrder and calculateTotal already expect.
async function loadProducts() {
  const result = await db.send(new ScanCommand({ TableName: PRODUCTS_TABLE }));
  const products = {};
  for (const p of result.Items) {
    products[p.productId] = p;
  }
  return products;
}

// POST /orders
async function createOrder(event) {
  // 1. Parse the JSON body; bad JSON is the caller's mistake -> 400
  let body;
  try {
    body = JSON.parse(event.body || "null");
  } catch {
    return makeResponse(400, { message: "Body must be valid JSON" });
  }

  // 2. Validate against the real product data
  const products = await loadProducts();
  const check = validateOrder(body, products);
  if (!check.valid) {
    return makeResponse(400, { message: "Invalid order", errors: check.errors });
  }

  // 3. Build the order. The total is calculated HERE, never taken from the client.
  const now = new Date().toISOString();
  const order = {
    orderId: `ord_${randomUUID()}`,
    customerName: body.customerName.trim(),
    items: body.items,
    total: calculateTotal(body.items, products),
    paymentMode: body.paymentMode || "SIMULATED_APPROVED",
    status: "RECEIVED",
    createdAt: now,
    updatedAt: now,
    processingAttempts: 0,
  };

  // 4. Save it
  await db.send(new PutCommand({ TableName: ORDERS_TABLE, Item: order }));

  
  // Send a message so the worker can process this order later.
  // The message is tiny: just the ID. The worker reads the full order from DynamoDB.
  try {
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: QUEUE_URL,
        MessageBody: JSON.stringify({ orderId: order.orderId, type: "OrderSubmitted" }),
      })
    );
  } catch (err) {
    // The order is saved but not queued (the "dual-write gap" from your guide).
    // Record that clearly so it is never silently lost.
    console.error(JSON.stringify({ event: "enqueue_failed", orderId: order.orderId, error: err.message }));
    await db.send(
      new UpdateCommand({
        TableName: ORDERS_TABLE,
        Key: { orderId: order.orderId },
        UpdateExpression: "SET #s = :s, updatedAt = :t",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":s": "FAILED_TO_QUEUE", ":t": new Date().toISOString() },
      })
    );
    return makeResponse(502, {
      orderId: order.orderId,
      status: "FAILED_TO_QUEUE",
      message: "Order saved but could not be queued. Please retry.",
    });
  }

  // 5. 202 = accepted for processing, not finished yet
  return makeResponse(202, {
    orderId: order.orderId,
    status: order.status,
    message: "Order accepted for processing.",
  });
}

// GET /orders/{orderId}
async function getOrder(event) {
  const orderId = event.pathParameters.orderId;
  const result = await db.send(
    new GetCommand({ TableName: ORDERS_TABLE, Key: { orderId } })
  );
  if (!result.Item) {
    return makeResponse(404, { message: "Order not found" });
  }
  return makeResponse(200, result.Item);
}

// GET /orders (simple admin list; a Scan is fine at this small scale)
async function listOrders() {
  const result = await db.send(
    new ScanCommand({ TableName: ORDERS_TABLE, Limit: 20 })
  );
  return makeResponse(200, { orders: result.Items });
}

// Entry point. API Gateway (HTTP API) puts the route in event.routeKey,
// for example "POST /orders".
export async function handler(event) {
  try {
    switch (event.routeKey) {
      case "POST /orders":
        return await createOrder(event);
      case "GET /orders/{orderId}":
        return await getOrder(event);
      case "GET /orders":
        return await listOrders();
      case "GET /health":
        return makeResponse(200, { status: "ok" });
      default:
        return makeResponse(404, { message: "Route not found" });
    }
  } catch (err) {
    // Log the real error for you (CloudWatch); show the client a safe message
    console.error(JSON.stringify({ event: "unhandled_error", error: err.message }));
    return makeResponse(500, { message: "Internal server error" });
  }
}