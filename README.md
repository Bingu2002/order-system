# Order Tracker -- Cloud-Based Order Processing System

A cloud-based order processing system built with **React, AWS, Docker,
and Kubernetes**.

Customers can place orders through a web dashboard. The system saves
each order, sends it to a queue, and processes it in the background.
Customers and operators can track the order status and download a PDF
receipt when processing is complete.

**Live demo:** https://bingu2002.github.io/order-system/

------------------------------------------------------------------------

## 1. Main Features

-   **Place orders:** Customers can create orders containing one or more
    products.
-   **Background processing:** Orders are accepted by the API and
    processed separately by a worker.
-   **Order tracking:** Follow an order from `RECEIVED` to its final
    status.
-   **Inventory and payment checks:** The worker checks product
    availability and simulated payment results.
-   **PDF receipts:** Download a receipt showing the order details and
    its final status.
-   **Operator dashboard:** View order statistics, charts, recent
    activity, and a searchable list of orders.
-   **Automatic retries:** Failed processing attempts are retried.
    Messages that continue to fail are moved to a dead-letter queue.
-   **Multiple deployment options:** Run the system using AWS, Docker
    Compose, or Kubernetes.

------------------------------------------------------------------------

## 2. Technologies Used

  Part                      Technology
  ------------------------- ------------------------------------------
  Frontend                  React and Vite
  PDF receipts              jsPDF
  API                       AWS API Gateway and AWS Lambda (Node.js)
  Background processing     Amazon SQS and AWS Lambda
  Database                  Amazon DynamoDB
  Monitoring                Amazon CloudWatch
  Local AWS services        moto
  Containers                Docker and Docker Compose
  Container orchestration   Kubernetes (minikube)
  CI/CD                     GitHub Actions
  Frontend hosting          GitHub Pages

------------------------------------------------------------------------

## 3. How the System Works

The system uses a queue to separate order submission from order
processing.

1.  The customer submits an order through the React dashboard.
2.  The API validates the order and calculates the total using prices
    stored on the server.
3.  The API saves the order in DynamoDB with the status `RECEIVED`.
4.  The API sends a message to Amazon SQS and returns an acceptance
    response.
5.  The worker receives the message from the queue.
6.  The worker changes the order status to `PROCESSING`.
7.  The worker checks product stock and the simulated payment result.
8.  The worker updates the order to `CONFIRMED` or `REJECTED`.
9.  The dashboard displays the updated status. A PDF receipt can be
    downloaded.

### Order Statuses

  -----------------------------------------------------------------------
  Status                              Meaning
  ----------------------------------- -----------------------------------
  `RECEIVED`                          The order has been accepted and
                                      saved. It is waiting for
                                      processing.

  `PROCESSING`                        The worker is currently processing
                                      the order.

  `CONFIRMED`                         The stock and simulated payment
                                      checks have passed.

  `REJECTED`                          The order could not be completed,
                                      for example because of insufficient
                                      stock or a declined simulated
                                      payment.

  `FAILED_TO_QUEUE`                   The order was saved, but the queue
                                      message could not be sent.

  `FAILED`                            Processing failed after the retry
                                      attempts. The message is sent to
                                      the dead-letter queue.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 4. System Architecture

The main parts of the system are:

-   **React dashboard:** Provides the customer and operator interface.
-   **API Gateway and Order API Lambda:** Receive requests, validate
    orders, calculate totals, save orders, and send queue messages.
-   **Amazon SQS:** Holds orders until a worker is ready to process
    them.
-   **Order Worker Lambda:** Checks stock and simulated payment results,
    then updates the order.
-   **DynamoDB:** Stores order and product information.
-   **CloudWatch:** Stores application logs and metrics.

The queue helps the system handle busy periods because orders can wait
for processing instead of making customers wait for the worker.

------------------------------------------------------------------------

## 5. Running the Project

You can run the project in three ways.

### Option 1: Run with Docker Compose

**Requirements:** Docker Desktop.

From the project root folder, run:

``` bash
docker compose up --build
```

After the containers start, open:

``` text
http://localhost:5173
```

To run the end-to-end smoke test:

``` bash
node scripts/smoke-test.mjs
```

To stop the containers:

``` bash
docker compose down
```

The local data is removed when the Docker Compose environment is brought
down.

Docker Compose starts the local AWS simulator, setup process, API,
worker, and frontend.

### Option 2: Run with Kubernetes

**Requirements:** Docker, minikube, and kubectl.

Start minikube:

``` bash
minikube start --kubernetes-version=v1.34.1
```

Build the project images:

``` bash
minikube image build -t order-setup:local infra
minikube image build -t order-api:local backend/order-api
minikube image build -t order-worker:local backend/order-worker
minikube image build -t frontend:local frontend
```

Apply the Kubernetes configuration:

``` bash
kubectl apply -f k8s/
```

Open the frontend using port forwarding:

``` bash
kubectl port-forward -n order-system svc/frontend 8080:80
```

Then visit:

``` text
http://localhost:8080
```

Kubernetes runs multiple API replicas and can replace failed containers.
You can also increase the number of worker replicas:

``` bash
kubectl scale deployment order-worker -n order-system --replicas=3
```

### Option 3: Run with AWS

The deployed backend uses AWS Lambda, API Gateway, SQS, and DynamoDB.
The frontend is hosted on GitHub Pages.

To run the frontend locally against the deployed API:

``` bash
cd frontend
npm install
npm run dev
```

Set the API URL in `frontend/.env`:

``` text
VITE_API_URL=https://<api-id>.execute-api.ap-southeast-2.amazonaws.com
```

The AWS backend must already be configured and deployed for this option
to work.

------------------------------------------------------------------------

## 6. API Endpoints

  -----------------------------------------------------------------------
  Method                  Endpoint                Purpose
  ----------------------- ----------------------- -----------------------
  `POST`                  `/orders`               Create an order and
                                                  send it for processing.

  `GET`                   `/orders/{orderId}`     Get the details of one
                                                  order.

  `GET`                   `/orders`               Get the recent orders
                                                  for the operator
                                                  dashboard.

  `GET`                   `/health`               Check whether the API
                                                  is available.
  -----------------------------------------------------------------------

### Example: Create an Order

Request:

``` json
{
  "customerName": "Nimali Perera",
  "items": [
    { "productId": "P100", "quantity": 2 },
    { "productId": "P101", "quantity": 3 }
  ],
  "paymentMode": "SIMULATED_APPROVED"
}
```

Example response:

``` json
{
  "orderId": "ord_<generated id>",
  "status": "RECEIVED",
  "message": "Order accepted for processing."
}
```

The API responds with `202 Accepted`. The order is processed in the
background, so the final status may be different from `RECEIVED`.

------------------------------------------------------------------------

## 7. Sample Products

The project uses a simulated product catalogue.

  Product ID   Product       Price (LKR)   Available Stock
  ------------ ----------- ------------- -----------------
  P100         Notebook            1,500                 8
  P101         Pen Pack              400               120
  P102         Backpack            6,500                15
  P103         Desk Lamp           3,200                 2

The Desk Lamp has limited stock and can be used to test an out-of-stock
order.

------------------------------------------------------------------------

## 8. Testing

The project includes unit tests, end-to-end tests, and a load-test
script.

  ---------------------------------------------------------------------------------------------
  Test type               Command or method                             Purpose
  ----------------------- --------------------------------------------- -----------------------
  Backend unit tests      Run `node --test` in each backend folder      Test validation, order
                                                                        calculations, API
                                                                        responses, and worker
                                                                        behaviour.

  End-to-end test         `node scripts/smoke-test.mjs`                 Test the order flow
                                                                        through the API, queue,
                                                                        worker, and database.

  Load test               `node scripts/send-orders.mjs 20 <api-url>`   Send multiple orders to
                                                                        test processing
                                                                        performance.

  Automated checks        GitHub Actions                                Run project checks when
                                                                        changes are pushed.
  ---------------------------------------------------------------------------------------------

The end-to-end test checks that the API is available, valid orders are
processed, server-side totals are used, invalid orders are rejected, and
order listing works.

------------------------------------------------------------------------

## 9. Reliability and Error Handling

The system includes several features to help process orders reliably:

-   **Message retries:** Failed messages are retried up to five times.
-   **Dead-letter queue:** Messages that continue to fail are moved to
    `OrderProcessingDLQ` for inspection.
-   **Duplicate protection:** The worker uses a conditional DynamoDB
    update so that a duplicate message does not process an order that
    has already been claimed.
-   **Queue separation:** The API can accept orders without waiting for
    the full processing operation.
-   **Container shutdown handling:** The local worker attempts to finish
    its current order before shutting down.

------------------------------------------------------------------------

## 10. CI/CD

The project uses GitHub Actions for automated checks and frontend
deployment.

-   **CI workflow (`ci.yml`):** Runs backend unit tests, frontend
    linting and build checks, and a Docker-based end-to-end test.
-   **Deployment workflow (`deploy.yml`):** Builds the frontend using
    the configured API URL and publishes it to GitHub Pages.

The frontend deployment uses the GitHub Actions variable `VITE_API_URL`.

------------------------------------------------------------------------

## 11. Configuration and Security

The project uses the following environment variables:

  Variable           Purpose
  ------------------ -------------------------------------------
  `ORDERS_TABLE`     Name of the DynamoDB orders table.
  `PRODUCTS_TABLE`   Name of the DynamoDB products table.
  `QUEUE_URL`        URL of the SQS order-processing queue.
  `VITE_API_URL`     Base URL of the API used by the frontend.

AWS permissions are assigned through separate IAM roles for the Lambda
functions. Real AWS credentials should not be stored in the source code
or frontend. The `test` credentials used by the local Docker and
Kubernetes setup are dummy values for the local moto service.

------------------------------------------------------------------------

## 12. Performance Demonstration

A Kubernetes worker-scaling test processed 20 orders with a one-second
simulated processing delay:

    Number of worker replicas   Processing time
  --------------------------- -----------------
                            1      22.8 seconds
                            3       9.2 seconds

Using three worker replicas reduced the processing time in this test.
The workers shared the queue, allowing orders to be processed in
parallel.

------------------------------------------------------------------------

## 13. Limitations and Future Improvements

### Current Limitations

-   Payment processing is simulated. The system does not connect to a
    real payment provider.
-   Stock availability is checked, but stock is not actually reduced
    after an order.
-   The operator order list uses a database table scan, which is
    suitable only for a small demonstration.
-   The system does not currently include user accounts or
    authentication.
-   The deployment is configured for one AWS region.

### Possible Future Improvements

-   Add a real payment provider.
-   Update product stock after successful orders.
-   Add email notifications when an order is confirmed or rejected.
-   Add authentication for operator pages.
-   Improve order searching using a DynamoDB index.
-   Use infrastructure-as-code tools such as AWS SAM or CDK.
-   Add automatic Kubernetes worker scaling based on queue length.

------------------------------------------------------------------------

## 14. Project Structure

``` text
order-system/
├── frontend/                 # React and Vite dashboard
├── backend/
│   ├── order-api/            # API Lambda and local API server
│   └── order-worker/         # Worker Lambda and local queue poller
├── infra/                    # Local database, queue, and product setup
├── k8s/                      # Kubernetes configuration files
├── scripts/
│   ├── smoke-test.mjs        # End-to-end test
│   └── send-orders.mjs       # Load-test script
├── docs/
│   └── screenshots/          # Project screenshots
├── .github/
│   └── workflows/            # CI and deployment workflows
├── docker-compose.yml        # Docker Compose configuration
├── learning-log.md            # Project learning notes
└── README.md                  # Project documentation
```

------------------------------------------------------------------------

## 15. Live Demo

Visit the deployed application:

**https://bingu2002.github.io/order-system/**

Open **Order desk → Multi-item cart** to create an order, follow its
processing status, and download the receipt as a PDF.

------------------------------------------------------------------------

**Project:** Order Tracker -- Cloud-Based Order Processing System\
**Technologies:** React, AWS, Docker, Kubernetes, and GitHub Actions
