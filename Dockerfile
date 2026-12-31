FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS deps
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS runner
RUN apk upgrade --no-cache
LABEL org.opencontainers.image.source="https://github.com/pio10439/az-pocket-link"
WORKDIR /src
ARG APP_VERSION=dev
ARG GIT_SHA=unknown
ENV APP_VERSION=${APP_VERSION}
ENV GIT_SHA=${GIT_SHA}
ENV NODE_ENV=production
COPY --chown=node:node --from=deps /src/node_modules ./node_modules
COPY --chown=node:node ./src ./src
COPY --chown=node:node migrations ./migrations
RUN rm -rf \
  /usr/local/lib/node_modules/npm \
  /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm \
  /usr/local/bin/npx \
  /usr/local/bin/yarn \
  /usr/local/bin/corepack \
  /opt/yarn-v1.22.22
COPY --chown=node:node package.json /src/package.json
USER node
EXPOSE 3000
CMD [ "node", "src/server.js" ]