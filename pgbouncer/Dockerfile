# PgBouncer 1.24.0
FROM alpine:3.22
RUN apk add --no-cache pgbouncer
COPY pgbouncer.ini users.txt /etc/repro/
USER nobody
ENTRYPOINT ["pgbouncer", "/etc/repro/pgbouncer.ini"]
