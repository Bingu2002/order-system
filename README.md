# 🛒 Order Tracker: Cloud-Based Order Processing System

**A serverless, event-driven order system on AWS.** Customers place orders through a React dashboard. The API accepts them instantly, a queue absorbs the load, and a background worker checks stock and payment and decides each order's fate. Every step is visible live.

[![CI](https://github.com/Bingu2002/order-system/actions/workflows/ci.yml/badge.svg)](https://github.com/Bingu2002/order-system/actions/workflows/ci.yml)
[![Deploy frontend](https://github.com/Bingu2002/order-system/actions/workflows/deploy.yml/badge.svg)](https://github.com/Bingu2002/order-system/actions/workflows/deploy.yml)
![AWS](https://img.shields.io/badge/AWS-Lambda%20%7C%20SQS%20%7C%20DynamoDB-FF9900?logo=amazonwebservices&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-minikube-326CE5?logo=kubernetes&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)

### 🔗 [Live demo → bingu2002.github.io/order-system](https://bingu2002.github.io/order-system/)

Click **Order desk → Multi-item cart** and watch the order travel through the queue and the worker, then download its receipt as a PDF.

![Order desk: build an order, watch its journey, get a stamped receipt](docs/screenshots/order-desk.png)

---

## 📌 Contents

- [The problem](#-the-problem)
- [Features](#-features)
- [Architecture](#%EF%B8%8F-architecture)
- [Order lifecycle](#-order-lifecycle)
- [Run it three ways](#-run-it-three-ways)
- [CI/CD](#-cicd)
- [Results](#-results)
- [API](#-api)
- [Reliability decisions](#%EF%B8%8F-reliability-decisions)
- [Project structure](#-project-structure)
- [Configuration and security](#-configuration-and-security)
- [Deploying to AWS](#%EF%B8%8F-deploying-to-aws)
- [Testing](#-testing)
- [Cost](#-cost)
- [Limitations and next steps](#-limitations-and-next-steps)

---

## 🎯 The problem

An online shop needs to **accept orders quickly**, **record them reliably**, **process them in the background**, **track every order's status**, and **survive temporary failures without losing a single order**.

Processing an order inside the web request makes customers wait, and one slow step blocks everything. This project separates *accepting* an order from *processing* it, with a queue in between.

---

## ✨ Features

| | |
|---|---|
| ⚡ **Instant response** | The API saves the order and answers `202 Accepted` in milliseconds; processing happens in the background |
| 📬 **Queue-based processing** | Amazon SQS sits between the API and the worker, so traffic spikes wait in the queue instead of failing |
| 🔁 **Automatic retries + dead-letter queue** | A failing order is retried 5 times, then parked in a DLQ for inspection; nothing is silently lost |
| 🛡️ **Duplicate-safe worker** | A conditional DynamoDB update means a message delivered twice is processed once |
| 🧮 **Server-side pricing** | Totals are calculated from the server's own prices; whatever the browser sends is ignored |
| 🗺️ **Live order journey** | An animated track shows each order moving Received → Processing → Confirmed / Rejected |
| 🧾 **Stamped receipt + PDF** | Finished orders get a paper-style receipt with a Confirmed/Rejected stamp, downloadable as a PDF |
| 🧑‍💼 **Operator dashboard** | KPIs, status charts, a live activity feed, a Kanban pipeline board and a searchable order table |
| 🐳 **Runs anywhere** | The same code runs on AWS Lambda, in Docker Compose, and on Kubernetes |
| ✅ **Tested on every push** | GitHub Actions runs unit tests, lint, a full Docker end-to-end test, then deploys the site |

<table>
  <tr>
    <td><img src="docs/screenshots/overview.png" alt="Overview tab with KPIs, charts and activity feed"></td>
    <td><img src="docs/screenshots/pipeline-board.png" alt="Pipeline board with orders in each status column"></td>
  </tr>
  <tr>
    <td align="center"><b>Overview</b>: KPIs, status mix, rejection reasons, live activity</td>
    <td align="center"><b>Pipeline board</b>: every order as a card, moving column by column</td>
  </tr>
</table>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U([👤 Customer / Operator]) --> FE[React dashboard<br/>GitHub Pages]
    FE -->|HTTPS| APIGW[API Gateway<br/>HTTP API]
    APIGW --> API[λ Order API]
    API -->|save RECEIVED| DB[(DynamoDB<br/>Orders + Products)]
    API -->|send message| Q[[SQS<br/>OrderProcessingQueue]]
    Q -->|trigger, batch size 1| W[λ Order Worker]
    W -->|check stock + payment<br/>set CONFIRMED / REJECTED| DB
    Q -.->|after 5 failed attempts| DLQ[[SQS<br/>OrderProcessingDLQ]]
    API & W -.-> CW[CloudWatch<br/>logs + metrics]
```

**Fast path (synchronous, what the customer waits for):**
validate the input → calculate the total on the server → save the order as `RECEIVED` → send a message to SQS → return `202 Accepted`.

**Background path (asynchronous):**
the worker receives the message → claims the order (`RECEIVED` → `PROCESSING`) → checks stock and payment → sets `CONFIRMED` or `REJECTED` with a reason.

### Tech stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite, jsPDF (receipts), hosted on GitHub Pages |
| API | AWS API Gateway (HTTP API) + Lambda (Node.js) |
| Processing | Amazon SQS + Lambda worker, with a dead-letter queue |
| Data | Amazon DynamoDB (`Orders`, `Products`) |
| Monitoring | Amazon CloudWatch (structured JSON logs) |
| Security | IAM: one least-privilege role per Lambda |
| Containers | Docker, Docker Compose, nginx |
| Orchestration | Kubernetes (minikube) |
| Local AWS | [moto](https://github.com/getmoto/moto) (free, open-source DynamoDB + SQS imitation) |
| CI/CD | GitHub Actions |

---

## 🔄 Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: API saves order
    RECEIVED --> PROCESSING: worker claims it
    PROCESSING --> CONFIRMED: stock ✓ payment ✓
    PROCESSING --> REJECTED: out of stock / payment declined
    RECEIVED --> FAILED_TO_QUEUE: SQS send failed
    PROCESSING --> FAILED: 5 failed attempts → DLQ
    CONFIRMED --> [*]
    REJECTED --> [*]
```

| Status | Meaning |
|---|---|
| `RECEIVED` | Accepted and stored by the API, waiting in the queue |
| `PROCESSING` | The worker has claimed the order |
| `CONFIRMED` | Stock and (simulated) payment checks passed |
| `REJECTED` | Not enough stock, or (simulated) payment declined; the reason is saved |
| `FAILED_TO_QUEUE` | Saved, but the queue message could not be sent |
| `FAILED` | Processing failed after retries; see the DLQ |

---

## 🚀 Run it three ways

The **same Lambda code** runs in all three. Only the surroundings change.

| | Where | Needs | Best for |
|---|---|---|---|
| **1. AWS** | The cloud | AWS account | The real, deployed system |
| **2. Docker Compose** | Your laptop | Docker Desktop | Development and offline demos |
| **3. Kubernetes** | Your laptop (minikube) | Docker + minikube + kubectl | Scaling and self-healing demos |

### 1️⃣ AWS (live)

The backend runs on Lambda, SQS and DynamoDB; the frontend is on GitHub Pages. See [Deploying to AWS](#%EF%B8%8F-deploying-to-aws).

To run only the frontend on your machine against the AWS API:

```bash
cd frontend
npm install
# frontend/.env  →  VITE_API_URL=https://<api-id>.execute-api.ap-southeast-2.amazonaws.com
npm run dev
```

### 2️⃣ Docker Compose (no AWS account needed)

```bash
docker compose up --build        # start everything
node scripts/smoke-test.mjs      # check every path works
docker compose down              # stop (local data is wiped)
```

Open **http://localhost:5173**. Five containers start:

| Container | What it does |
|---|---|
| `aws-local` | moto, imitating DynamoDB + SQS |
| `setup` | Creates the tables, queues (with DLQ) and products, then exits |
| `order-api` | The Order API Lambda code behind a small web server (`local-server.js`) |
| `order-worker` | The Order Worker Lambda code reading the queue (`local-poller.js`) |
| `frontend` | The dashboard, served by nginx, which also forwards `/api` to the API |

`local-server.js` does API Gateway's job (HTTP request → Lambda event) and `local-poller.js` does the SQS trigger's job (message → Lambda event, delete on success, retry on failure). **The Lambda handlers themselves are unchanged.**

Test the retry → dead-letter path safely: `FORCE_FAIL=true docker compose up` (PowerShell: `$env:FORCE_FAIL="true"; docker compose up`).

### 3️⃣ Kubernetes (minikube)

```bash
minikube start --kubernetes-version=v1.34.1
minikube image build -t order-setup:local infra
minikube image build -t order-api:local backend/order-api
minikube image build -t order-worker:local backend/order-worker
minikube image build -t frontend:local frontend
kubectl apply -f k8s/
kubectl port-forward -n order-system svc/frontend 8080:80   # → http://localhost:8080
```

What Kubernetes adds:

- **2 API replicas** behind one Service, with readiness and liveness health checks
- **Init containers** that wait until the queue exists before starting the API and worker
- **A Job** that creates the tables and queues once
- **ConfigMap + Secret** to keep settings out of the images
- **Self-healing:** deleted or crashed pods are replaced automatically
- **Scaling:** `kubectl scale deployment order-worker -n order-system --replicas=3`

---

## 🔧 CI/CD

Two GitHub Actions workflows run on every push:

```mermaid
flowchart LR
    P([git push]) --> CI & CD
    subgraph CI [ci.yml: quality checks]
        T[Backend unit tests<br/>29 tests] --> I
        L[Frontend lint + build] --> I
        I[Docker end-to-end:<br/>start stack + smoke test]
    end
    subgraph CD [deploy.yml: publish]
        B[Build React app<br/>with the AWS API URL] --> GP[GitHub Pages]
    end
```

- **`ci.yml`**: the integration job builds all images, starts the whole system with Docker Compose and runs the smoke test through the frontend container. A broken change shows a red ✗ before anyone sees it.
- **`deploy.yml`**: builds the frontend with the API address stored as a repository variable (`VITE_API_URL`) and publishes it to GitHub Pages.

---

## 📊 Results

**Scaling the worker on Kubernetes**: 20 orders, each with a 1-second simulated processing delay:

| Worker replicas | Time for 20 orders |
|---|---|
| 1 | **22.8 s** |
| 3 | **9.2 s** (≈ 2.5× faster) |

No code changed: one `kubectl scale` command, and the three workers shared the queue automatically, because SQS gives each message to only one worker. That's the payoff of putting a queue between the API and the worker. (The speed-up was a little under 3× because the two new workers were still starting when the test began.)

**Self-healing:** deleting all worker pods mid-run → Kubernetes recreated them within seconds, and no orders were lost, because each message stays in SQS until it's processed.

**End-to-end smoke test**, run in CI, Docker Compose and Kubernetes:

```
PASS  API is healthy
PASS  Normal order is CONFIRMED  (Stock available and payment approved)
PASS  Total is calculated by the server  (total 4200)
PASS  Out-of-stock order is REJECTED  (Insufficient stock for P103: needed 3, available 2)
PASS  Invalid order gets 400  (customerName is required; items[0].quantity must be an integer from 1 to 10)
PASS  Order list works
```

---

## 📡 API

| Method and path | Purpose | Result |
|---|---|---|
| `POST /orders` | Create an order and queue it | `202` with `orderId` |
| `GET /orders/{orderId}` | Get one order | `200`, or `404` if unknown |
| `GET /orders` | List recent orders (operator view) | `200` |
| `GET /health` | Availability check | `200` |

<details>
<summary><b>Example request and response</b></summary>

```json
POST /orders
{
  "customerName": "Nimali Perera",
  "items": [
    { "productId": "P100", "quantity": 2 },
    { "productId": "P101", "quantity": 3 }
  ],
  "paymentMode": "SIMULATED_APPROVED"
}
```

```json
202 Accepted
{
  "orderId": "ord_<generated id>",
  "status": "RECEIVED",
  "message": "Order accepted for processing."
}
```

</details>

<details>
<summary><b>Products (simulated catalogue)</b></summary>

| ID | Product | Price (LKR) | Stock |
|---|---|---|---|
| P100 | Notebook | 1,500 | 8 |
| P101 | Pen Pack | 400 | 120 |
| P102 | Backpack | 6,500 | 15 |
| P103 | Desk Lamp | 3,200 | 2 (handy for testing "out of stock") |

</details>

---

## 🛡️ Reliability decisions

- **Retries and DLQ:** a message that fails 5 times moves to `OrderProcessingDLQ` for inspection, instead of retrying forever or disappearing.
- **Visibility timeout:** at least 6× the worker Lambda timeout, so a slow message isn't handed to a second worker while the first is still working on it.
- **Idempotency:** SQS delivers *at least once*, so the worker claims an order with a conditional DynamoDB update (`RECEIVED` → `PROCESSING`). A duplicate message finds the order already claimed and does nothing.
- **Dual-write gap:** if the DynamoDB write succeeds but the SQS send fails, the order is marked `FAILED_TO_QUEUE` and can be retried, so it's never stuck invisibly.
- **Graceful shutdown (containers):** on `SIGTERM`, the local worker finishes its current order before exiting, so scaling down or redeploying doesn't drop work.

---

## 📁 Project structure

```
order-system/
├─ frontend/                 React + Vite dashboard (+ Dockerfile, nginx.conf)
├─ backend/
│   ├─ order-api/            Create and read orders (Lambda) + local-server.js for containers
│   └─ order-worker/         Process orders from SQS (Lambda) + local-poller.js for containers
├─ infra/                    Creates tables, queues and products in the local fake AWS
├─ k8s/                      Kubernetes manifests (namespace, config, deployments, services, job)
├─ scripts/
│   ├─ smoke-test.mjs        End-to-end check of every order path
│   └─ send-orders.mjs       Load test for the scaling demo
├─ docs/screenshots/         Images used in this README
├─ .github/workflows/
│   ├─ ci.yml                Tests, lint, Docker end-to-end test
│   └─ deploy.yml            Publishes the frontend to GitHub Pages
├─ docker-compose.yml        The whole system on one machine
├─ learning-log.md
└─ README.md
```

---

## 🔐 Configuration and security

Variable **names** only. Values are never committed.

| Variable | Used by | Purpose |
|---|---|---|
| `ORDERS_TABLE` | Order API, Worker | DynamoDB orders table name |
| `PRODUCTS_TABLE` | Order API, Worker | DynamoDB products table name |
| `QUEUE_URL` | Order API | SQS queue URL |
| `VITE_API_URL` | Frontend | API Gateway base URL (a GitHub Actions variable for deployment) |

- Each Lambda has its **own execution role** with only the permissions it needs (specific table and queue ARNs).
- **No AWS keys** in the source code, the frontend or this repository. The keys in the Docker and Kubernetes files (`test` / `test`) are fake values that only the local moto service accepts.
- CORS on API Gateway is set for the dashboard's origins (GitHub Pages, plus localhost for development).
- Logs contain order IDs and status changes, not secrets or unnecessary personal data.

---

## ☁️ Deploying to AWS

**Backend** (region `ap-southeast-2`):

1. Create the `Orders` and `Products` DynamoDB tables (partition keys `orderId` and `productId`).
2. Create `OrderProcessingDLQ`, then `OrderProcessingQueue` with the DLQ attached (max receives = 5).
3. Create the Order API Lambda and its role; set `ORDERS_TABLE`, `PRODUCTS_TABLE`, `QUEUE_URL`.
4. Create the Order Worker Lambda and its role; add the SQS trigger (batch size 1).
5. Create the HTTP API with the routes above; in **CORS**, allow `https://bingu2002.github.io` and `http://localhost:5173`.

**Frontend** (GitHub Pages, automatic):

1. **Settings → Pages → Source:** GitHub Actions.
2. **Settings → Secrets and variables → Actions → Variables:** add `VITE_API_URL` = the API's invoke URL.
3. Push to `main`. `deploy.yml` builds and publishes the site.

---

## 🧪 Testing

| Level | What | How |
|---|---|---|
| Unit | Validation, totals, responses, worker rules (29 tests) | `node --test` in each backend folder |
| End-to-end | Real orders through API → queue → worker → database | `node scripts/smoke-test.mjs` |
| Load | Many orders at once, timed | `node scripts/send-orders.mjs 20 <api-url>` |
| Automated | All of the above on every push | GitHub Actions (`ci.yml`) |

| Scenario | Expected behaviour |
|---|---|
| Valid order | `202`; the worker later sets the final status |
| Missing name or items | `400`; no queue message |
| Invalid quantity (0, negative, more than 10) | `400` with a clear message |
| Insufficient stock | Worker sets `REJECTED` with a reason |
| Payment declined | Worker sets `REJECTED` |
| Worker error | Message retried after the visibility timeout |
| Repeated worker failure | Message lands in the DLQ |
| Duplicate message | No duplicate status change |
| Unknown `orderId` | `404` |

---

## 💰 Cost

Designed to run for **free**:

- **AWS:** only serverless services (Lambda, SQS, DynamoDB, API Gateway) at demo traffic. No EC2, NAT Gateway, load balancers, RDS or EKS. Recommended: API Gateway throttling and an AWS budget alert to guard against surprises.
- **Docker, moto, minikube:** free, and run on a laptop.
- **GitHub Actions + GitHub Pages:** free tiers.

---

## 🧭 Limitations and next steps

**Known limitations**

- Payment and inventory are **simulated**; there's no real payment provider, and stock isn't decremented.
- The operator order list uses a **table scan** (latest 20), which is fine only at small scale.
- Single region, no user accounts or authentication.

**Future improvements**

- 🔎 A customer-based index (GSI) instead of scans
- 📧 SNS email notifications when an order is confirmed or rejected
- 📦 Transactional outbox pattern to close the dual-write gap completely
- 🧱 Infrastructure as code (AWS SAM or CDK) for one-command deployment
- 📈 Autoscaling the Kubernetes worker on queue length (KEDA)
- 🔐 Authentication for the operator views

---

<p align="center">Built by <b>Bingusari Dissanayaka</b> · AWS · Docker · Kubernetes · React</p>
