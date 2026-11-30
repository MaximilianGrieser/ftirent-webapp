-- Beispieldaten, nur fuer die lokale Entwicklung (docker-compose.yml bindet diese Datei ein).
-- Auf dem VPS wird sie nicht geladen.
USE `ftirent`;

INSERT INTO `geschlecht` (`bezeichnung`) VALUES ('maennlich'), ('weiblich'), ('divers');
INSERT INTO `getriebe` (`bezeichnung`) VALUES ('Schaltgetriebe'), ('Automatik');
INSERT INTO `kategorie` (`bezeichnung`) VALUES ('Kleinwagen'), ('Kompaktklasse'), ('Mittelklasse'), ('SUV'), ('Transporter');
INSERT INTO `marke` (`bezeichnung`) VALUES ('Volkswagen'), ('BMW'), ('Opel'), ('Mercedes-Benz');
INSERT INTO `modell` (`marke_id`, `bezeichnung`) VALUES
  (1, 'Golf'), (1, 'Polo'), (1, 'Transporter'), (2, '3er'), (2, 'X3'), (3, 'Corsa'), (4, 'C-Klasse');

INSERT INTO `fahrzeug` (`modell_id`, `baujahr`, `kennzeichen`, `tagespreis`, `getriebe_id`, `kategorie_id`, `werkstatt`) VALUES
  (1, '2021-03-01', 'KA-FT 101', 49.00, 1, 2, 0),
  (2, '2022-06-01', 'KA-FT 102', 39.00, 1, 1, 0),
  (3, '2020-01-01', 'KA-FT 103', 89.00, 1, 5, 0),
  (4, '2023-02-01', 'KA-FT 104', 79.00, 2, 3, 0),
  (5, '2023-09-01', 'KA-FT 105', 99.00, 2, 4, 1),
  (6, '2019-11-01', 'KA-FT 106', 35.00, 1, 1, 0),
  (7, '2024-04-01', 'KA-FT 107', 95.00, 2, 3, 0);

INSERT INTO `kunde` (`vorname`, `nachname`, `geburtsdatum`, `geschlecht_id`) VALUES
  ('Anna', 'Schmidt', '1990-04-12', 2),
  ('Ben', 'Mueller', '1985-09-30', 1),
  ('Chris', 'Weber', '2000-01-15', 3),
  ('Dana', 'Fischer', '1978-07-03', 2);

INSERT INTO `vermietung` (`kunde_id`, `fahrzeug_id`, `von`, `bis`) VALUES
  (1, 1, NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 2 DAY),
  (2, 4, NOW() + INTERVAL 3 DAY, NOW() + INTERVAL 7 DAY),
  (3, 2, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 15 DAY);
