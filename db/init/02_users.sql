-- =====================================================================
-- Benutzeranlage fuer die Datenbank `ftirent`
-- 10 User mit Benutzername = Passwort
-- Alle Tabellen: SELECT
-- `protokoll`: nur SELECT (kein Schreibzugriff, wird per Trigger befuellt)
-- Alle anderen Tabellen: SELECT, INSERT, UPDATE, DELETE
-- =====================================================================

CREATE USER IF NOT EXISTS 'fti_lehrer'@'%' IDENTIFIED BY 'fti_lehrer';
CREATE USER IF NOT EXISTS 'fti_ardit'@'%'  IDENTIFIED BY 'fti_ardit';
CREATE USER IF NOT EXISTS 'fti_fabio'@'%'  IDENTIFIED BY 'fti_fabio';
CREATE USER IF NOT EXISTS 'fti_jacek'@'%'  IDENTIFIED BY 'fti_jacek';
CREATE USER IF NOT EXISTS 'fti_luis'@'%'   IDENTIFIED BY 'fti_luis';
CREATE USER IF NOT EXISTS 'fti_samule'@'%' IDENTIFIED BY 'fti_samule';
CREATE USER IF NOT EXISTS 'fti_simo'@'%'   IDENTIFIED BY 'fti_simo';
CREATE USER IF NOT EXISTS 'fti_tim'@'%'    IDENTIFIED BY 'fti_tim';
CREATE USER IF NOT EXISTS 'fti_xoan'@'%'   IDENTIFIED BY 'fti_xoan';
CREATE USER IF NOT EXISTS 'fti_max'@'%'    IDENTIFIED BY 'fti_max';

-- ---------------------------------------------------------------------
-- Rechte je User
-- geschlecht, kunde, marke, modell, getriebe, kategorie, fahrzeug, vermietung:
--   SELECT, INSERT, UPDATE, DELETE
-- protokoll: nur SELECT
-- ---------------------------------------------------------------------

-- fti_lehrer -----------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_lehrer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_lehrer'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_lehrer'@'%';

-- fti_ardit --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_ardit'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_ardit'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_ardit'@'%';

-- fti_fabio --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_fabio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_fabio'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_fabio'@'%';

-- fti_jacek --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_jacek'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_jacek'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_jacek'@'%';

-- fti_luis --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_luis'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_luis'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_luis'@'%';

-- fti_samule --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_samule'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_samule'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_samule'@'%';

-- fti_simo --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_simo'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_simo'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_simo'@'%';

-- fti_tim --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_tim'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_tim'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_tim'@'%';

-- fti_xoan --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_xoan'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_xoan'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_xoan'@'%';

-- fti_max --------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`geschlecht`  TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kunde`       TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`marke`       TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`modell`      TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`getriebe`    TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`kategorie`   TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`fahrzeug`    TO 'fti_max'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `ftirent`.`vermietung`  TO 'fti_max'@'%';
GRANT SELECT ON `ftirent`.`protokoll` TO 'fti_max'@'%';

FLUSH PRIVILEGES;
