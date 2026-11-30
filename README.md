# FTIrent Verwaltung

Weboberfläche zur Verwaltung der Datenbank `ftirent` (Autovermietung: Kunden, Fahrzeuge, Vermietungen und Stammdaten).
Alles läuft in Docker-Containern; online unter **https://fti-rent.kies-tankstelle.de**.

| Teil | Ordner | Container |
|---|---|---|
| Weboberfläche (Angular 22) | `frontend/` | `web` (nginx, liefert die App aus und leitet `/api` an das Backend) |
| API (Node.js, Express) | `backend/` | `api` |
| Datenbank (MySQL 8.4) | `db/` | `db` (Schema, Trigger und Benutzer aus `db/init`) |

## Funktionen
- **Anmeldung mit den Datenbank-Benutzern** aus `db/init/02_users.sql` (z. B. `fti_max`). Die API verbindet sich pro Sitzung mit genau diesem MySQL-Benutzer. Dadurch gelten die Rechte der Datenbank (Protokoll nur lesen), und die Trigger tragen den richtigen SQL-User in `protokoll` ein. Nur Benutzer mit `fti_`-Präfix dürfen sich anmelden (nicht `root`), Anmeldeversuche sind begrenzt (20 pro 15 Minuten und IP). Sitzungen laufen nach 8 Stunden ohne Aktivität ab und gehen bei einem Neustart der API verloren.
- **Übersicht:** laufende und kommende Vermietungen mit Preis, Anzahl Fahrzeuge/Kunden/Werkstatt.
- **Vermietungen, Kunden, Fahrzeuge, Marken, Modelle, Kategorien, Getriebe, Geschlechter:** Liste mit Suche und Sortierung, anlegen, bearbeiten, löschen und wiederherstellen.
- **Löschen** setzt die Spalte `deleted = 1` (wie im Schema vorgesehen), unter *Gelöscht* lässt sich ein Datensatz wiederherstellen.
- **Regeln für Vermietungen:** *bis* nach *von*, keine Überschneidung mit einer anderen Vermietung desselben Fahrzeugs, keine neue Vermietung für Fahrzeuge in der Werkstatt. Preis = angefangene Tage × Tagespreis.
- **Protokoll:** Änderungen aus der Tabelle `protokoll` (nur lesend).

Welche Tabellen und Spalten die App kennt, steht an einer Stelle: `backend/src/entities.js`. Listen und Formulare im Frontend werden daraus erzeugt.

## Lokal starten (Docker Desktop)
```powershell
docker compose up --build
```
Dann http://localhost:8080 öffnen und mit `fti_max` / `fti_max` anmelden (oder einem anderen Benutzer aus `db/init/02_users.sql`).

- Lokal wird die Datenbank beim ersten Start zusätzlich mit Beispieldaten aus `db/seed/03_demo.sql` gefüllt (auf dem VPS nicht).
- Nach Änderungen am Code: `docker compose up --build` (baut nur die geänderten Container neu).
- Datenbank komplett neu aufsetzen (löscht alle lokalen Daten): `docker compose down -v`, danach wieder `docker compose up --build`.
- MySQL Workbench o. ä.: Host `127.0.0.1`, Port `3308`, Benutzer `root`, Passwort `root` (nur lokal erreichbar).
- Andere Ports, falls belegt: `$env:WEB_PORT=8081; docker compose up --build` (analog `DB_PORT`).
- Automatischer Test des laufenden Stacks (Git Bash oder WSL): `sh scripts/smoke-test.sh`

Frontend mit automatischem Neuladen entwickeln: Stack wie oben laufen lassen, dann `cd frontend; npm install; npm start` und http://localhost:4200 öffnen. `/api` wird an http://localhost:8080 weitergeleitet (`frontend/proxy.conf.json`).

## Tests
```powershell
cd backend;  npm ci; npm test                       # Prüfregeln der API
cd frontend; npm ci; npx ng test --watch=false      # Formatierung/Preisberechnung
```
Die CI (`.github/workflows/ci.yml`) führt zusätzlich den ganzen Stack mit `docker compose` aus und prüft ihn mit `scripts/smoke-test.sh`.

## Deployment
Wie bei kies-tankstelle: Push auf `main` → Workflow *CI* → bei Erfolg Workflow *Deploy*:
Images `ftirent-web`, `ftirent-api`, `ftirent-db` nach ghcr.io, `deploy/docker-compose.prod.yml` per SCP nach `/opt/ftirent` auf den VPS, dort `docker compose up -d`.

Der Container `web` hängt zusätzlich im Docker-Netz von kies-tankstelle (`kies-tankstelle_default`, Alias `fti-rent-web`).
Der Caddy von kies-tankstelle leitet `fti-rent.kies-tankstelle.de` dorthin weiter und holt das HTTPS-Zertifikat.
Dozzle (`docker.kies-tankstelle.de`) zeigt die Logs der Container `ftirent-web-1`, `ftirent-api-1`, `ftirent-db-1`; Grafana zeigt CPU/RAM der Container (cAdvisor) und meldet per Telegram, wenn die Seite nicht erreichbar ist (Blackbox-Probe, siehe PR in kies-tankstelle).

### GitHub-Secrets (Repository → Settings → Secrets and variables → Actions)
| Secret | Inhalt |
|---|---|
| `VPS_HOST` | IP oder Hostname des Strato-VPS (gleicher Wert wie bei kies-tankstelle) |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | privater SSH-Schlüssel des Benutzers `deploy` (gleicher wie bei kies-tankstelle) |
| `FTIRENT_SMOKE_USER`, `FTIRENT_SMOKE_PASSWORD` | optional: ein Datenbank-Benutzer, mit dem der Deploy-Workflow die Anmeldung prüft |

`GITHUB_TOKEN` stellt GitHub selbst bereit (Images pushen, ghcr-Login auf dem VPS). Die ghcr-Pakete können privat bleiben.

### Einmalig auf dem VPS (als root)
```sh
mkdir -p /opt/ftirent && chown deploy:deploy /opt/ftirent
```
Das MySQL-Root-Passwort erzeugt der erste Deploy selbst (`/opt/ftirent/.env`, danach unverändert). Voraussetzung: kies-tankstelle läuft (Netz `kies-tankstelle_default`) und der Caddy-Eintrag für `fti-rent.kies-tankstelle.de` ist ausgerollt.

### Hinweise
- Die Skripte in `db/init` laufen nur beim allerersten Start mit leerem Volume. Spätere Schemaänderungen müssen auf dem VPS per SQL nachgezogen werden (`docker compose -f docker-compose.prod.yml exec db mysql -uroot -p ftirent`).
- Die Benutzer haben Benutzername = Passwort (aus `02_users.sql`). Da die Seite öffentlich erreichbar ist, sollten die Passwörter auf dem VPS geändert werden, z. B. `ALTER USER 'fti_max'@'%' IDENTIFIED BY '…';`.
- Backup der Datenbank: `docker compose -f docker-compose.prod.yml exec db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --triggers ftirent' > ftirent.sql`
