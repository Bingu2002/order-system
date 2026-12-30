# Cloud-Based Order Processing and Tracking System

## About the Project

This project is a web-based order management system. Customers can create orders, follow the order progress, and download a PDF receipt after the order has been completed. An operator can also view and manage orders from the dashboard.

The system uses a React frontend and a Node.js backend. It is designed around AWS services such as Lambda, DynamoDB, and SQS. Docker Compose and a local AWS simulator (Moto) are included so the project can also be run on a computer without deploying it to AWS.

## Main Features

- Create an order with a customer name and one or more products.
- Choose a simulated payment result (approved or declined).
- View the order status as it moves through the system.
- See order totals, status information, and recent activity.
- Search and filter the order list.
- View orders on an operator pipeline board.
- Download a PDF receipt when an order reaches a final status (Confirmed or Rejected).
- Demonstrate processing failures, retries, and the dead-letter queue.

> **Note:** Payments and stock checks are simulated. This project does not charge a real payment card or connect to a real payment provider.

## Dashboard Tabs

The frontend has four main tabs:

1. **Overview** – Shows order statistics, a status summary, recent activity, and a short list of orders.
2. **Order desk** – Allows the user to create an order and follow its progress. The order details and receipt are shown here.
3. **Pipeline board** – Shows orders as they move through the processing stages for the operator.
4. **All orders** – Displays the order list, with options to search and filter orders.

## How Order Processing Works

1. A customer creates an order in the React frontend.
2. The Order API checks the customer details, products, and quantities.
3. The API calculates the total using the product prices stored on the server.
4. The order is saved in the DynamoDB `Orders` table with the status `RECEIVED`.
5. A message containing the order ID is sent to the SQS processing queue.
6. The Order Worker reads the message and changes the order status to `PROCESSING`.
7. The worker checks product stock and the simulated payment result.
8. The order is updated to `CONFIRMED` or `REJECTED`.
9. The frontend displays the final result and enables the PDF receipt download.

If processing fails, the queue retries the message. After five failed attempts, the message is moved to the dead-letter queue (DLQ) for inspection.

## Technologies Used

| Technology | Purpose |
|---|---|
| React | Builds the user interface |
| Vite | Runs and builds the frontend |
| Node.js | Runs the backend services |
| AWS Lambda | Runs the Order API and Order Worker in AWS |
| Amazon DynamoDB | Stores orders and product information |
| Amazon SQS | Sends orders to the background worker |
| Amazon CloudWatch | Collects AWS logs and metrics |
| Docker Compose | Starts the project services locally |
| Moto | Provides local versions of AWS services for testing |
| jsPDF | Creates downloadable PDF receipts |

## Order Statuses

| Status | Meaning |
|---|---|
| `RECEIVED` | The API accepted and saved the order. |
| `PROCESSING` | The worker is checking the order. |
| `CONFIRMED` | Stock is available and the simulated payment is approved. |
| `REJECTED` | Stock is insufficient or the simulated payment is declined. |
| `FAILED` | Order processing failed. |
| `FAILED_TO_QUEUE` | The order was saved, but the API could not send it to the queue. |

## Run the Project Locally

### Requirements

- Docker Desktop (or Docker Engine) with Docker Compose
- Git (optional, if you are cloning the project)

### Start the application

1. Open a terminal in the main `order-system` project folder (the folder containing `docker-compose.yml`).
2. Run:

   ```bash
   docker compose up --build
   ```

3. Wait for the services to start.
4. Open the frontend in your browser:

   **http://localhost:5173**

The local API is available at `http://localhost:3000`, and its health endpoint is `http://localhost:3000/health`. The local Moto AWS simulator uses port `5000`.

### Stop the application

Press `Ctrl + C` in the terminal, then run:

```bash
docker compose down
```

The local data is removed when the containers are taken down. Orders created during a local run are for testing and demonstration.

## Run Tests

The backend contains Node.js tests for order validation, total calculation, API responses, and worker rules.

To run the Order API tests:

```bash
cd backend/order-api
npm test
```

To run the Order Worker tests:

```bash
cd backend/order-worker
npm test
```

## Project Structure

```text
order-system/
├── backend/
│   ├── order-api/       # Creates and retrieves orders
│   └── order-worker/    # Processes orders from the queue
├── frontend/            # React dashboard and PDF receipt feature
├── infra/               # Local AWS resource setup
├── k8s/                 # Kubernetes configuration files
├── scripts/             # Helper and test scripts
├── docker-compose.yml   # Starts the local application
├── learning-log.md      # Project learning notes
└── README.md            # Project documentation
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/orders` | Creates and queues a new order |
| `GET` | `/orders` | Returns a list of recent orders |
| `GET` | `/orders/{orderId}` | Returns details of one order |
| `GET` | `/health` | Checks whether the API is running |

## Important Notes

- The order total is calculated by the backend. A total entered or changed in the browser is not trusted.
- The PDF receipt download becomes available only after the order has a final status (`CONFIRMED` or `REJECTED`).
- The payment and inventory checks are examples for demonstration, not real transactions.
- The local setup uses simulated AWS services. It does not deploy resources to an AWS account.
- Do not add real AWS access keys or other secret values to the source code or repository.

## Possible Future Improvements

- Add customer accounts and order history.
- Send email or SMS updates when an order status changes.
- Connect a real payment provider in a secure way.
- Improve order searching for larger amounts of data.
- Add automated deployment and monitoring features.
