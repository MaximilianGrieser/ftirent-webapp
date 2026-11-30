#!/bin/sh
# Prueft den laufenden Stack ueber die Weboberflaeche/API (lokal oder in der CI):
#   sh scripts/smoke-test.sh [Basis-URL]   (Standard http://localhost:8080)
# Legt Testdaten an (Marke, Kunde, Fahrzeug, Vermietung) und markiert sie am Ende wieder als geloescht.
set -eu
BASE=${1:-http://localhost:8080}
USER_NAME=${SMOKE_USER:-fti_max}
PASS=${SMOKE_PASSWORD:-fti_max}
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT
fail() { echo "FAIL $*"; exit 1; }
# req <Methode> <Pfad> [JSON] -> Body in $BODY, Status in $CODE
req() {
  out=$(curl -s -b "$JAR" -c "$JAR" -X "$1" -H 'Content-Type: application/json' ${3:+--data "$3"} -w '\n%{http_code}' "$BASE$2")
  CODE=$(echo "$out" | tail -n1); BODY=$(echo "$out" | sed '$d')
}
expect() { [ "$CODE" = "$1" ] || fail "$2: Status $CODE (erwartet $1): $BODY"; echo "OK   $2"; }
id_of() { echo "$BODY" | sed -n 's/^{"id":\([0-9]*\).*/\1/p'; }

for i in $(seq 1 60); do curl -sf "$BASE/api/health" >/dev/null && break; sleep 2; done
req GET /api/health;                  expect 200 "API erreichbar"
req GET /api/meta;                    expect 401 "ohne Anmeldung gesperrt"
req POST /api/auth/login '{"username":"root","password":"root"}'; expect 401 "root darf sich nicht anmelden"
req POST /api/auth/login "{\"username\":\"$USER_NAME\",\"password\":\"falsch\"}"; expect 401 "falsches Passwort abgelehnt"
req POST /api/auth/login "{\"username\":\"$USER_NAME\",\"password\":\"$PASS\"}"; expect 200 "Anmeldung als $USER_NAME"

TAG=$(date +%s)
req POST /api/e/geschlecht '{"bezeichnung":"Smoke"}';               expect 201 "Geschlecht anlegen"; G=$(id_of)
req POST /api/e/marke "{\"bezeichnung\":\"Smoke $TAG\"}";            expect 201 "Marke anlegen"; MA=$(id_of)
req POST /api/e/modell "{\"marke_id\":$MA,\"bezeichnung\":\"Test\"}"; expect 201 "Modell anlegen"; MO=$(id_of)
req POST /api/e/getriebe '{"bezeichnung":"Smoke"}';                 expect 201 "Getriebe anlegen"; GE=$(id_of)
req POST /api/e/kategorie '{"bezeichnung":"Smoke"}';                expect 201 "Kategorie anlegen"; KA=$(id_of)
req POST /api/e/kunde "{\"vorname\":\"Smoke\",\"nachname\":\"Test\",\"geburtsdatum\":\"1990-01-01\",\"geschlecht_id\":$G}"; expect 201 "Kunde anlegen"; K=$(id_of)
FZ="{\"kennzeichen\":\"SM-$TAG\",\"modell_id\":$MO,\"baujahr\":\"2020-01-01\",\"tagespreis\":\"45,50\",\"getriebe_id\":$GE,\"kategorie_id\":$KA,\"werkstatt\":false}"
req POST /api/e/fahrzeug "$FZ";                                     expect 201 "Fahrzeug anlegen"; F=$(id_of)
req POST /api/e/fahrzeug "$FZ";                                     expect 409 "doppeltes Kennzeichen abgelehnt"
req POST /api/e/vermietung "{\"kunde_id\":$K,\"fahrzeug_id\":$F,\"von\":\"2030-01-01T10:00\",\"bis\":\"2030-01-05T10:00\"}"; expect 201 "Vermietung anlegen"; V=$(id_of)
req POST /api/e/vermietung "{\"kunde_id\":$K,\"fahrzeug_id\":$F,\"von\":\"2030-01-03T10:00\",\"bis\":\"2030-01-08T10:00\"}"; expect 422 "ueberschneidende Vermietung abgelehnt"
req POST /api/e/vermietung "{\"kunde_id\":$K,\"fahrzeug_id\":$F,\"von\":\"2030-02-05T10:00\",\"bis\":\"2030-02-01T10:00\"}"; expect 422 "bis vor von abgelehnt"
req PUT /api/e/kunde/$K "{\"vorname\":\"Smoke2\",\"nachname\":\"Test\",\"geburtsdatum\":\"1990-01-01\",\"geschlecht_id\":$G}"; expect 200 "Kunde aendern"
req GET /api/stats;                                                 expect 200 "Uebersicht"
req GET '/api/protokoll?limit=5';                                   expect 200 "Protokoll lesen"
echo "$BODY" | grep -q "\"sql_user\":\"$USER_NAME@" || fail "Protokoll enthaelt nicht den SQL-User $USER_NAME: $BODY"
echo "OK   Trigger schreibt SQL-User $USER_NAME ins Protokoll"

# Aufraeumen: als geloescht markieren (wie in der Oberflaeche)
for p in vermietung/$V fahrzeug/$F kunde/$K kategorie/$KA getriebe/$GE modell/$MO marke/$MA geschlecht/$G; do
  req DELETE /api/e/$p; expect 204 "loeschen $p"
done
req POST /api/e/marke/$MA/restore;  expect 200 "Wiederherstellen"
req DELETE /api/e/marke/$MA;        expect 204 "erneut loeschen"
req POST /api/auth/logout;          expect 204 "Abmelden"
req GET /api/meta;                  expect 401 "nach Abmeldung gesperrt"
echo "Alle Pruefungen bestanden."
