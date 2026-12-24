# The pages are the same for every processor, so they are built on the one at hand. Builders without BuildKit leave
# BUILDPLATFORM empty.
FROM --platform=${BUILDPLATFORM:-linux/amd64} node:22-slim AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
# The running server needs one package.
RUN mkdir -p /out/node_modules && cp -rL node_modules/ws /out/node_modules/ws

FROM node:22-slim
WORKDIR /app
# The public server that containers at home tell their address. Empty unless whoever builds the image names one.
ARG PUBLIC_SERVER=
ENV NODE_ENV=production PORT=5173 PUBLIC_SERVER=$PUBLIC_SERVER
COPY package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /app/packages/kit ./packages/kit
COPY --from=build /app/apps/server ./apps/server
COPY --from=build /app/apps/web/dist ./apps/web/dist
USER node
EXPOSE 5173
HEALTHCHECK --interval=30s --timeout=3s CMD ["node", "-e", "fetch('http://localhost:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/server/src/main.ts"]
