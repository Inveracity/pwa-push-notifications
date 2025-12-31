FROM oven/bun:latest

WORKDIR /app

COPY build/ /app/

CMD ["bun", "index.js"]

