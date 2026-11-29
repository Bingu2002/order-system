# Cloud-Based Order Processing & Tracking System

A serverless, event-driven order system built on AWS. An API accepts an order, stores it, places it on a queue, and a background worker processes it and updates its status.

> **Status:** In progress. Local logic (validation, totals, worker rules) first, then AWS deployment.

## Problem Statement

Accept customer orders quickly, record them reliably, process them asynchronously, track their lifecycle, and handle temporary failures without losing visibility of any order.

## Architecture

```
React app
   |
   v
API Gateway (HTTP API)
   |
   v
Lambda: Order API ----> DynamoDB (Orders)
   |
   v
SQS: OrderProcessingQueue ----(5 failed receives)----> SQS: OrderProcessingDLQ
   |
   v
Lambda: Order Worker ----> DynamoDB (update status)

CloudWatch collects logs and metrics from both Lambdas.
```

**Request path (synchronous):** validate input, calculate the total on the server, save the order as `RECEIVED`, send a message to SQS, return `202 Accepted`.

**Background path (asynchronous):** the worker receives the message, claims the order, checks simulated stock and payment, then sets `CONFIRMED` or `REJECTED`.

## AWS Services

| Service | Role |
|---|---|
| API Gateway (HTTP API) | Public HTTPS endpoints |
| Lambda | Order API and Order Worker (Node.js) |
| DynamoDB | `Orders` and `Products` tables |
| SQS | Main queue and dead-letter queue |
| IAM | One least-privilege role per Lambda |
| CloudWatch | Logs, metrics, optional alarm |

## Order Lifecycle

| Status | Meaning |
|---|---|
| `RECEIVED` | Accepted and stored by the API |
| `PROCESSING` | Worker has claimed the order |
| `CONFIRMED` | Simulated stock and payment checks passed |
| `REJECTED` | Insufficient stock or simulated payment declined |
| `FAILED` | Processing failed after retries (see the DLQ) |

## API Endpoints

| Method and path | Purpose | Result |
|---|---|---|
| `POST /orders` | Create an order and queue it | `202` with `orderId` |
| `GET /orders/{orderId}` | Get one order | `200`, or `404` if unknown |
| `GET /orders` | List recent orders (admin view) | `200` |
| `GET /health` | Availability check | `200` |

**Example request**

```json
{
  "customerName": "Sample Customer",
  "items": [{ "productId": "P100", "quantity": 2 }],
  "paymentMode": "SIMULATED_APPROVED"
}
```

**Example response**

```json
{
  "orderId": "<generated id>",
  "status": "RECEIVED",
  "message": "Order accepted for processing."
}
```

The server calculates the total from its own product prices. A total sent by the browser is ignored.

## Reliability Decisions

- **Retries and DLQ:** a message that fails 5 times moves to `OrderProcessingDLQ` for inspection.
- **Visibility timeout:** at least 6 times the worker Lambda timeout.
- **Idempotency:** SQS delivers at least once, so the worker claims an order with a conditional DynamoDB update (`RECEIVED` to `PROCESSING`). A duplicate message finds the order already claimed and does nothing.
- **Dual-write gap:** if the DynamoDB write succeeds but the SQS send fails, the order is marked as failed to queue and can be retried.

## Project Structure

```
order-system/
  frontend/              React + Vite app
  backend/
    order-api/           Create and retrieve orders
    order-worker/        SQS-triggered processing
  tests/
  docs/
  README.md
  learning-log.md
```

## Run Locally

**Requirements:** Node.js LTS, Git, AWS CLI v2 (for deployment only).

```bash
# Backend logic tests
cd backend/order-api
node --test

# Frontend
cd frontend
npm install
npm run dev
```

## Configuration

Names only. Never commit values.

| Variable | Used by | Purpose |
|---|---|---|
| `ORDERS_TABLE` | Order API, Worker | DynamoDB orders table name |
| `PRODUCTS_TABLE` | Order API, Worker | DynamoDB products table name |
| `QUEUE_URL` | Order API | SQS queue URL |
| `VITE_API_URL` | Frontend | API Gateway base URL |

## Security

- Each Lambda has its own execution role with only the permissions it needs (specific table and queue ARNs).
- No AWS keys in source code, the frontend, or this repository. Local credentials live in the AWS CLI profile outside the repo.
- Logs contain order IDs and status changes, not secrets or unnecessary personal data.

## Deploy to AWS

1. Create the `Orders` and `Products` DynamoDB tables.
2. Create the DLQ, then the main queue with the DLQ attached (max receives = 5).
3. Create the Order API Lambda and its role; set environment variables.
4. Create the Order Worker Lambda and its role; add the SQS trigger (batch size 1).
5. Create the HTTP API with the routes above and enable CORS.
6. Set `VITE_API_URL` in the frontend and run it.

_Deployment details and screenshots to be added once built._

## Test Scenarios

| Test | Expected behaviour |
|---|---|
| Valid order | `202`; worker later sets the final status |
| Missing name or items | `400`; no queue message |
| Invalid quantity (0, negative, too large) | `400` with a clear message |
| Insufficient stock | Worker sets `REJECTED` with a reason |
| Payment declined | Worker sets `REJECTED` |
| Worker error | Message retried after the visibility timeout |
| Repeated worker failure | Message lands in the DLQ |
| Duplicate message | No duplicate status change |
| Unknown `orderId` | `404` |

## Cost Notes

Built on the AWS Free account plan using a small number of test orders. No EC2, NAT Gateway, load balancers, or RDS. Resources are deleted after the demo.

## Known Limitations

- Payment and inventory are simulated; no real payment provider.
- Admin order list uses a table scan, which is fine only at small scale.
- Single region, single table, no user accounts.

## Future Improvements

- Customer-based index instead of scans
- SNS email notifications
- Transactional outbox pattern to close the dual-write gap
- AWS SAM template for repeatable deployment
- CI checks with GitHub Actions