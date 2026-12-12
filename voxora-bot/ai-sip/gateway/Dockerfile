FROM node:20-alpine

# Set working directory
WORKDIR /usr/src/app

# Copy package descriptors
COPY package*.json ./

# Install dependencies (only production)
RUN npm install --omit=dev

# Copy application source code
COPY . .

# Expose HTTP API and WebSocket port
EXPOSE 5000

# Run the application
CMD ["node", "app.js"]
