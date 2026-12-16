FROM node:25-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:25-alpine
WORKDIR /app
ENV NODE_ENV=production
# Listen on all interfaces, so the frontend container can reach the API
ENV HOST=0.0.0.0
COPY --from=build /app/dist dist/
COPY --from=build /app/node_modules node_modules/
COPY --from=build /app/db db/
COPY package.json .sequelizerc ./
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
