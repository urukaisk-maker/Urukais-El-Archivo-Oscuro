# URUKAIS — EL ARCHIVO OSCURO · API
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Dependencias primero (mejor aprovechamiento de la caché de Docker)
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

# Código fuente
COPY src ./src

# Usuario sin privilegios
RUN addgroup -S archivo && adduser -S archivo -G archivo
USER archivo

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/salud >/dev/null 2>&1 || exit 1

CMD ["node", "src/server.js"]