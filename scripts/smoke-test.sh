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
ver_of() { echo "$BODY" | sed -n 's/.*"_version":"\([^"]*\)".*/\1/p'; }
# ver <Pfad> -> aktuelle Version eines Datensatzes
ver() { req GET "$1"; ver_of; }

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
KV=$(ver /api/e/kunde/$K)
req PUT /api/e/kunde/$K "{\"vorname\":\"Smoke2\",\"nachname\":\"Test\",\"geburtsdatum\":\"1990-01-01\",\"geschlecht_id\":$G,\"_version\":\"$KV\"}"; expect 200 "Kunde aendern"
# Kollision: Fahrzeug in zwei "Fenstern" geoeffnet, das erste speichert, das zweite darf nicht mehr speichern
FV=$(ver /api/e/fahrzeug/$F)
FZ2=$(echo "$FZ" | sed "s/\"tagespreis\":\"45,50\"/\"tagespreis\":\"55\"/; s/}$/,\"_version\":\"$FV\"}/")
req PUT /api/e/fahrzeug/$F "$FZ2";                                  expect 200 "Fahrzeug aendern (Fenster 1)"
req PUT /api/e/fahrzeug/$F "$FZ2";                                  expect 409 "Fahrzeug mit veraltetem Stand abgelehnt (Fenster 2)"
echo "$BODY" | grep -q '"tagespreis":55' || fail "409 liefert nicht den aktuellen Stand: $BODY"
echo "$BODY" | grep -q "\"lastChange\":{\"user\":\"$USER_NAME\"" || fail "409 nennt nicht, wer zuletzt geaendert hat: $BODY"
echo "OK   409 liefert aktuellen Stand und letzte Aenderung"
# "Wer bearbeitet gerade?": zwei Tabs melden sich an, der zweite sieht den ersten
req POST /api/e/fahrzeug/$F/editing '{"clientId":"smoketab-1"}';   expect 200 "Bearbeitung anmelden (Tab 1)"
req POST /api/e/fahrzeug/$F/editing '{"clientId":"smoketab-2"}';   expect 200 "Bearbeitung anmelden (Tab 2)"
echo "$BODY" | grep -q "\"user\":\"$USER_NAME\",\"sameUser\":true" || fail "Tab 2 sieht Tab 1 nicht: $BODY"
echo "OK   anderer Tab wird als Bearbeiter gemeldet"
req DELETE '/api/e/fahrzeug/'$F'/editing?clientId=smoketab-1';     expect 204 "Bearbeitung abmelden (Tab 1)"
req POST /api/e/fahrzeug/$F/editing '{"clientId":"smoketab-2"}';   expect 200 "Bearbeitung erneut melden (Tab 2)"
echo "$BODY" | grep -q '"others":\[\]' || fail "Tab 1 ist nach Abmelden noch gemeldet: $BODY"
echo "OK   abgemeldeter Tab verschwindet"
req PUT /api/e/fahrzeug/$F "$FZ";                                   expect 428 "Speichern ohne Version abgelehnt"
req DELETE "/api/e/fahrzeug/$F?version=$FV";                        expect 409 "Loeschen mit veraltetem Stand abgelehnt"
req GET /api/stats;                                                 expect 200 "Uebersicht"
req GET '/api/protokoll?limit=5';                                   expect 200 "Protokoll lesen"
echo "$BODY" | grep -q "\"sql_user\":\"$USER_NAME@" || fail "Protokoll enthaelt nicht den SQL-User $USER_NAME: $BODY"
echo "OK   Trigger schreibt SQL-User $USER_NAME ins Protokoll"

# Aufraeumen: als geloescht markieren (wie in der Oberflaeche)
for p in vermietung/$V fahrzeug/$F kunde/$K kategorie/$KA getriebe/$GE modell/$MO marke/$MA geschlecht/$G; do
  v=$(ver /api/e/$p); req DELETE "/api/e/$p?version=$v"; expect 204 "loeschen $p"
done
v=$(ver /api/e/marke/$MA)
req POST /api/e/marke/$MA/restore "{\"_version\":\"$v\"}"; expect 200 "Wiederherstellen"
req POST /api/e/marke/$MA/restore "{\"_version\":\"$v\"}"; expect 409 "doppeltes Wiederherstellen mit altem Stand abgelehnt"
v=$(ver /api/e/marke/$MA); req DELETE "/api/e/marke/$MA?version=$v"; expect 204 "erneut loeschen"
req POST /api/auth/logout;          expect 204 "Abmelden"
req GET /api/meta;                  expect 401 "nach Abmeldung gesperrt"
echo "Alle Pruefungen bestanden."
