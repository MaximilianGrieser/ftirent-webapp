# MySQL mit dem ftirent-Schema. Die Skripte in init/ laufen nur beim allerersten Start
# (leeres Daten-Volume): 01 Schema + Trigger, 02 Benutzer + Rechte.
FROM mysql:8.4
ENV TZ=Europe/Berlin
COPY init/ /docker-entrypoint-initdb.d/
