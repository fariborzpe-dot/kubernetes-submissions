FROM node:22-alpine
WORKDIR /usr/src/app
# Install only production dependencies (the Postgres client "pg") from the lock file.
COPY package*.json ./
RUN npm ci --omit=dev
COPY index.js .
USER node
CMD ["node", "index.js"]
