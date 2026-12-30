# Order Worker as a container: Node.js + your Lambda code + a queue poller
FROM node:22-alpine

WORKDIR /app

# Lambda includes the AWS SDK for you; a normal container does not,
# so install it here (without changing package.json)
COPY package.json ./
RUN npm install --no-save --omit=dev \
      @aws-sdk/client-dynamodb@3 @aws-sdk/lib-dynamodb@3 @aws-sdk/client-sqs@3 \
    && npm cache clean --force

# Your code (tests and zips are skipped by .dockerignore)
COPY . .

# Don't run as the all-powerful root user
USER node

CMD ["node", "local-poller.js"]