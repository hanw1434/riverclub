FROM node:24-alpine
WORKDIR /app
COPY . .
RUN npm run build && mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=3789 ROOM_DB=/data/rooms.sqlite
EXPOSE 3789
CMD ["node","server.mjs"]
