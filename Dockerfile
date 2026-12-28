# Nothing is installed from npm: the site is this folder and Node.
FROM node:26-alpine
# Railway builds this file too: see railway.json
ENV NODE_ENV=production XC_DATA=/data PORT=8080 HOST=0.0.0.0
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
RUN mkdir -p /data /copies && chown node:node /data /copies
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=15s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.ts"]
