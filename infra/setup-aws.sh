#!/bin/sh
# Creates the same AWS resources you made by hand in the AWS console,
# but inside the local fake AWS (moto). Runs once when the stack starts.
#
# Every command goes to $AWS_ENDPOINT_URL (the local fake AWS),
# never to your real AWS account.
set -e

# "awsl" = the aws command, always pointed at the local fake AWS
awsl() {
  aws --endpoint-url "$AWS_ENDPOINT_URL" "$@"
}

echo "Setting up local AWS at $AWS_ENDPOINT_URL ..."

# 1. Wait until the fake AWS answers
until awsl dynamodb list-tables > /dev/null 2>&1; do
  echo "  waiting for local AWS..."
  sleep 1
done

# 2. DynamoDB tables (same names and keys as on AWS)
awsl dynamodb create-table \
  --table-name Orders \
  --attribute-definitions AttributeName=orderId,AttributeType=S \
  --key-schema AttributeName=orderId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST > /dev/null || echo "  Orders table already exists"

awsl dynamodb create-table \
  --table-name Products \
  --attribute-definitions AttributeName=productId,AttributeType=S \
  --key-schema AttributeName=productId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST > /dev/null || echo "  Products table already exists"

# 3. The four products (same data as backend/order-api/products.js)
put_product() {
  awsl dynamodb put-item --table-name Products --item \
    "{\"productId\":{\"S\":\"$1\"},\"name\":{\"S\":\"$2\"},\"price\":{\"N\":\"$3\"},\"stock\":{\"N\":\"$4\"}}"
}
put_product P100 "Notebook" 1500 8
put_product P101 "Pen Pack" 400 120
put_product P102 "Backpack" 6500 15
put_product P103 "Desk Lamp" 3200 2

# 4. Dead-letter queue first, then the main queue pointing at it.
#    A message that fails 5 times moves to the DLQ (same rule as on AWS).
#    Visibility timeout is short (10 s) so retries are quick to watch locally.
awsl sqs create-queue --queue-name OrderProcessingDLQ > /dev/null
DLQ_URL=$(awsl sqs get-queue-url --queue-name OrderProcessingDLQ --query QueueUrl --output text)
DLQ_ARN=$(awsl sqs get-queue-attributes --queue-url "$DLQ_URL" \
  --attribute-names QueueArn --query Attributes.QueueArn --output text)

cat > /tmp/queue-attributes.json <<EOF
{
  "VisibilityTimeout": "10",
  "RedrivePolicy": "{\"deadLetterTargetArn\":\"$DLQ_ARN\",\"maxReceiveCount\":\"5\"}"
}
EOF
awsl sqs create-queue --queue-name OrderProcessingQueue \
  --attributes file:///tmp/queue-attributes.json > /dev/null

echo "Local AWS ready: tables Orders + Products, queues OrderProcessingQueue + OrderProcessingDLQ"