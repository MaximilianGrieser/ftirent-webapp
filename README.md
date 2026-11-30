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
- **Kollisionen beim Bearbeiten** (optimistisches Sperren): Wer einen Datensatz öffnet, bekommt dessen Stand (`_version`, ein Hash über alle Spalten). Beim Speichern, Löschen oder Wiederherstellen prüft die API in einer Transaktion (`SELECT … FOR UPDATE`), ob der Datensatz noch genau so aussieht, sonst HTTP 409 mit dem aktuellen Stand. Keine Schemaänderung nötig.
  - **Automatisch zusammenführen:** Hat jemand nur Felder geändert, die man selbst nicht angefasst hat, werden die eigenen Änderungen auf den neuen Stand gelegt und gespeichert (Hinweis in der Liste).
  - **Konfliktansicht:** Haben beide dasselbe Feld geändert, zeigt das Formular je Feld *beim Öffnen / deine Eingabe / jetzt gespeichert* und man wählt pro Feld. Die eigenen Eingaben gehen dabei nicht verloren; Verwerfen nur auf ausdrücklichen Klick.
  - **Wer, wann:** Die Meldung und der Kopf des Formulars zeigen, wer den Datensatz zuletzt über die Webapp geändert hat und wann.
  - **Bearbeitet gerade:** Beim Öffnen erscheint ein Hinweis, wenn jemand anderes (oder man selbst in einem anderen Tab) denselben Datensatz offen hat (Heartbeat alle 15 s, verfällt nach 45 s).
  - „Wer/wann“ und „bearbeitet gerade“ liegen nur im Speicher der API und beginnen nach einem Neustart leer; die Tabelle `protokoll` kennt keine Datensatz-ID.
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
Images `ftirent-web`, `ftirent-api`, `ftirent-db` nach ghcr.io, `deploy/docker-compose.prod.yml` per SCP nach `/home/deploy/ftirent` auf den VPS (wie beim Tradebot), dort `docker compose up -d`. Auf dem VPS ist nichts von Hand einzurichten.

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

### Auf dem VPS
Nichts von Hand: Der Ordner `/home/deploy/ftirent` entsteht beim ersten Kopieren, das MySQL-Root-Passwort erzeugt der erste Deploy selbst (`.env` dort, danach unverändert). Voraussetzung: kies-tankstelle läuft (Netz `kies-tankstelle_default`) und der Caddy-Eintrag für `fti-rent.kies-tankstelle.de` ist ausgerollt.

Status und Logs ohne SSH: Logs in Dozzle (`docker.kies-tankstelle.de`) oder GitHub → Actions → *Diagnose* → *Run workflow* (Container-Status, Netzwerke, Caddy- und App-Logs).

### Hinweise
- Die Skripte in `db/init` laufen nur beim allerersten Start mit leerem Volume. Spätere Schemaänderungen brauchen ein SQL-Skript, das ein Workflow auf dem VPS ausführt (gibt es noch nicht).
- Die Benutzer haben Benutzername = Passwort (aus `02_users.sql`). Da die Seite öffentlich erreichbar ist, sollten die Passwörter geändert werden (`ALTER USER 'fti_max'@'%' IDENTIFIED BY '…';`), ebenfalls über einen Workflow, da es keinen SSH-Zugang gibt.
