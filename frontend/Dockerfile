# Build stage - sử dụng Node alpine nhẹ
FROM node:20-alpine AS builder

# Build args cho Vite env vars (phải khai báo trước FROM builder để dùng được)
ARG VITE_API_BASE_URL
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID

WORKDIR /app

# Copy package files trước để tận dụng cache layer
COPY package*.json ./

# Cài dependencies (npm ci nhanh hơn và deterministic)
RUN npm ci

# Copy source code
COPY . .

# Set env vars cho Vite build time (VITE_* sẽ được embed vào bundle)
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY} \
    VITE_FIREBASE_AUTH_DOMAIN=${VITE_FIREBASE_AUTH_DOMAIN} \
    VITE_FIREBASE_PROJECT_ID=${VITE_FIREBASE_PROJECT_ID} \
    VITE_FIREBASE_APP_ID=${VITE_FIREBASE_APP_ID}

# Build production
RUN npm run build

# Production stage - nginx alpine siêu nhẹ (~20MB)
FROM nginx:alpine AS production

# Copy custom nginx config cho SPA (hỗ trợ client-side routing)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets từ builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose port 80
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

# Chạy nginx foreground
CMD ["nginx", "-g", "daemon off;"]