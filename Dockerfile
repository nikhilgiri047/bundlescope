FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY static ./static
EXPOSE 8150
CMD ["node", "src/cli.js", "serve", "--port", "8150", "--host", "0.0.0.0"]