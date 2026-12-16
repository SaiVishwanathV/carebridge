# Stage 1: Build shared-types and frontend Vite bundle
FROM node:22-alpine AS builder

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy source and build shared-types before frontend
COPY packages/shared-types ./packages/shared-types
COPY frontend ./frontend

ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm --workspace=packages/shared-types run build \
  && npm --workspace=frontend run build

# Stage 2: Serve static SPA bundle via Nginx on port 8080
FROM nginx:1.27-alpine AS runner

RUN printf 'server {\n\
    listen 8080;\n\
    server_name _;\n\
    root /usr/share/nginx/html;\n\
    index index.html;\n\
\n\
    location / {\n\
        try_files $uri $uri/ /index.html;\n\
    }\n\
\n\
    location ~* \\.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$ {\n\
        expires 1y;\n\
        add_header Cache-Control "public, immutable";\n\
        try_files $uri =404;\n\
    }\n\
}\n' > /etc/nginx/conf.d/default.conf

COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
