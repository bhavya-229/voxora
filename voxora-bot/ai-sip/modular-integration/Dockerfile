FROM node:20-alpine

# Set working directory
WORKDIR /usr/src/app

# Copy package descriptors
COPY package*.json ./

# Install production dependencies only
RUN npm install --omit=dev

# Copy application source code
COPY . .

# Expose HTTP port
EXPOSE 5006

# Run the application
CMD ["node", "Router.js"]
