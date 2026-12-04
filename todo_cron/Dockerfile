# Small image with curl that runs the script once and exits.
FROM alpine:3.20
RUN apk add --no-cache curl
COPY create_todo.sh /usr/local/bin/create_todo.sh
USER nobody
CMD ["/usr/local/bin/create_todo.sh"]
