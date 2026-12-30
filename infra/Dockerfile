# A tiny image that runs setup-aws.sh with the official AWS CLI.
# Docker Compose runs it once at start-up; Kubernetes runs it as a Job.
FROM amazon/aws-cli:latest

COPY setup-aws.sh /setup-aws.sh
RUN chmod +x /setup-aws.sh

# The aws-cli image normally starts "aws"; we start our script instead
ENTRYPOINT ["/setup-aws.sh"]