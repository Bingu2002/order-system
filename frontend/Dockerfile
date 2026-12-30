# ---- Part 1 of 2: build the React app into plain files (dist/) ----
FROM node:22-alpine AS build
WORKDIR /app

# Install packages first, so Docker can reuse this step when only code changes
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# The browser calls "/api/..." on the same site; nginx passes it to the API.
# (Vite fixes this value into the built files.)
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---- Part 2 of 2: serve the built files with nginx (small, fast web server) ----
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80