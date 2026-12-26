# Imagen que se despliega en Azure. Lleva solo la aplicación compilada y los datos ficticios:
# .dockerignore decide qué puede entrar y la comprobación «Imagen» de GitHub lo verifica.

FROM node:26-slim AS compilacion
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Las dependencias van antes que el código: si no cambian, se reutiliza este paso.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN SALIDA_AUTONOMA=1 npm run build

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=compilacion --chown=node:node /app/.next/standalone ./
COPY --from=compilacion --chown=node:node /app/.next/static ./.next/static
# Sin permisos de administrador dentro del contenedor.
USER node
EXPOSE 3000
CMD ["node", "server.js"]
