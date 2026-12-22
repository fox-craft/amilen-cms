ARG NODE_IMAGE=node:22-bookworm-slim

FROM ${NODE_IMAGE} AS base
ENV STRAPI_TELEMETRY_DISABLED=true
RUN mkdir -p /app && chown node:node /app
WORKDIR /app
USER node

FROM base AS deps
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Local development: hot reload and the Content-Type Builder.
FROM deps AS development
ENV NODE_ENV=development
COPY --chown=node:node . .
EXPOSE 1337
CMD ["npm", "run", "develop"]

FROM deps AS build
COPY --chown=node:node . .
# NODE_ENV is set only after npm ci, otherwise build tools would be skipped.
RUN NODE_ENV=production npm run build && npm prune --omit=dev --no-audit --no-fund

FROM base AS production
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/package.json /app/tsconfig.json /app/favicon.png ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/database ./database
COPY --from=build --chown=node:node /app/scripts ./scripts
COPY --from=build --chown=node:node /app/dist ./dist
EXPOSE 1337
CMD ["node", "node_modules/@strapi/strapi/bin/strapi.js", "start"]
