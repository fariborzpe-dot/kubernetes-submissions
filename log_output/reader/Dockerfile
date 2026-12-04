FROM node:22-alpine
WORKDIR /usr/src/app
COPY index.js .
RUN mkdir -p files data cache && chown -R node:node /usr/src/app
USER node
CMD ["node", "index.js"]
