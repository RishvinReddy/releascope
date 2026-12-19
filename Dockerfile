# ==============================================================================
# DeployPulse — Multi-Stage Production Dockerfile
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build & Dependencies
# ------------------------------------------------------------------------------
FROM node:24-bookworm-slim AS builder

WORKDIR /app

# Install native compilation dependencies required by better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy root manifests and workspace package manifests for deterministic caching
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/backend/package*.json ./packages/backend/
COPY packages/frontend/package*.json ./packages/frontend/

# Reproducible installation of all dependencies from package-lock.json
RUN npm ci

# Copy TypeScript configurations and source trees
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY packages/backend ./packages/backend
COPY packages/frontend ./packages/frontend

# Build all monorepo packages (shared -> backend -> frontend)
RUN npm run build

# Prune development dependencies across all workspaces
RUN npm prune --omit=dev

# ------------------------------------------------------------------------------
# Stage 2: Minimal Production Runtime
# ------------------------------------------------------------------------------
FROM node:24-bookworm-slim AS runner

LABEL maintainer="DeployPulse Engineering Team" \
      description="DeployPulse — Intelligent Deployment Failure Analyzer" \
      version="1.0.0"

WORKDIR /app

# Install curl for reliable container health check
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Production environment variables
ENV NODE_ENV=production \
    PORT=3001 \
    DATABASE_PATH=/app/data/deploypulse.sqlite \
    FRONTEND_DIST_PATH=/app/packages/frontend/dist

# Create dedicated persistent data directory with explicit non-root ownership and write permissions
RUN mkdir -p /app/data && chown -R node:node /app && chmod 775 /app/data

# Copy root package manifests and pruned production dependencies
COPY --chown=node:node package*.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules

# Copy compiled artifacts and package manifests (no TypeScript sources or dev tools)
COPY --chown=node:node packages/shared/package*.json ./packages/shared/
COPY --chown=node:node --from=builder /app/packages/shared/dist ./packages/shared/dist

COPY --chown=node:node packages/backend/package*.json ./packages/backend/
COPY --chown=node:node --from=builder /app/packages/backend/dist ./packages/backend/dist

COPY --chown=node:node packages/frontend/package*.json ./packages/frontend/
COPY --chown=node:node --from=builder /app/packages/frontend/dist ./packages/frontend/dist

# Switch to standard unprivileged non-root user (UID 1000)
USER node

# Expose backend application port
EXPOSE 3001

# Declare persistent data volume mount point for SQLite storage
VOLUME ["/app/data"]

# Container healthcheck targeting the application health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3001/api/health || exit 1

# Production entrypoint
CMD ["node", "packages/backend/dist/server.js"]
