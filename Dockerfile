FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node backend ./backend
COPY --chown=node:node frontend ./frontend
RUN npm run build && mkdir -p /app/data && chown -R node:node /app/data /app/frontend/dist
USER node
ENV HOST=0.0.0.0 PORT=3000 DB_PATH=/app/data/vakeelnow.sqlite
EXPOSE 3000
CMD ["node","backend/src/demo.mjs"]
