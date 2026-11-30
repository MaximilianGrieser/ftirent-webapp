SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP SCHEMA IF EXISTS `ftirent`;
CREATE SCHEMA `ftirent` DEFAULT CHARACTER SET utf8mb4;
USE `ftirent`;

-- ---------------------------------------------------------------------
-- Tabelle geschlecht
-- ---------------------------------------------------------------------
CREATE TABLE `geschlecht` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `bezeichnung` VARCHAR(255) NULL,
  `deleted`     TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle kunde
-- ---------------------------------------------------------------------
CREATE TABLE `kunde` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `vorname`       VARCHAR(255) NOT NULL,
  `nachname`      VARCHAR(255) NOT NULL,
  `geburtsdatum`  DATE NOT NULL,
  `geschlecht_id` INT NOT NULL,
  `deleted`       TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `fk_kunde_geschlecht_idx` (`geschlecht_id`),
  CONSTRAINT `fk_kunde_geschlecht`
    FOREIGN KEY (`geschlecht_id`) REFERENCES `geschlecht` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle marke
-- ---------------------------------------------------------------------
CREATE TABLE `marke` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `bezeichnung` VARCHAR(255) NULL,
  `deleted`     TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle modell
-- ---------------------------------------------------------------------
CREATE TABLE `modell` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `marke_id`    INT NOT NULL,
  `bezeichnung` VARCHAR(255) NULL,
  `deleted`     TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `fk_modell_marke1_idx` (`marke_id`),
  CONSTRAINT `fk_modell_marke1`
    FOREIGN KEY (`marke_id`) REFERENCES `marke` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle getriebe
-- ---------------------------------------------------------------------
CREATE TABLE `getriebe` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `bezeichnung` VARCHAR(45) NOT NULL,
  `deleted`     TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle kategorie
-- ---------------------------------------------------------------------
CREATE TABLE `kategorie` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `bezeichnung` VARCHAR(45) NULL,
  `deleted`     TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle fahrzeug
-- ---------------------------------------------------------------------
CREATE TABLE `fahrzeug` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `modell_id`    INT NOT NULL,
  `baujahr`      DATE NOT NULL,
  `kennzeichen`  VARCHAR(15) NOT NULL,
  `tagespreis`   DECIMAL(10,2) NOT NULL,
  `getriebe_id`  INT NOT NULL,
  `kategorie_id` INT NOT NULL,
  `werkstatt`    TINYINT NOT NULL DEFAULT 0,
  `deleted`      TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `uq_fahrzeug_kennzeichen` (`kennzeichen`),
  INDEX `fk_fahrzeug_modell1_idx` (`modell_id`),
  INDEX `fk_fahrzeug_getriebe1_idx` (`getriebe_id`),
  INDEX `fk_fahrzeug_kategorie1_idx` (`kategorie_id`),
  CONSTRAINT `fk_fahrzeug_modell1`
    FOREIGN KEY (`modell_id`) REFERENCES `modell` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_fahrzeug_getriebe1`
    FOREIGN KEY (`getriebe_id`) REFERENCES `getriebe` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_fahrzeug_kategorie1`
    FOREIGN KEY (`kategorie_id`) REFERENCES `kategorie` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle vermietung
-- ---------------------------------------------------------------------
CREATE TABLE `vermietung` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `kunde_id`    INT NOT NULL,
  `fahrzeug_id` INT NOT NULL,
  `von`         DATETIME NOT NULL,
  `bis`         DATETIME NOT NULL,
  `deleted`     TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `fk_vermietung_kunde1_idx` (`kunde_id`),
  INDEX `fk_vermietung_fahrzeug1_idx` (`fahrzeug_id`),
  CONSTRAINT `fk_vermietung_kunde1`
    FOREIGN KEY (`kunde_id`) REFERENCES `kunde` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_vermietung_fahrzeug1`
    FOREIGN KEY (`fahrzeug_id`) REFERENCES `fahrzeug` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tabelle protokoll (Log-Tabelle)
-- Keine FK mehr auf `user` (Tabelle entfernt) - stattdessen wird der
-- aktuell angemeldete SQL-User per Trigger automatisch eingetragen.
-- ---------------------------------------------------------------------
CREATE TABLE `protokoll` (
  `id`        INT NOT NULL AUTO_INCREMENT,
  `tabelle`   VARCHAR(255) NOT NULL,
  `art`       VARCHAR(10) NOT NULL,
  `zeitpunkt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sql_user`  VARCHAR(150) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- Trigger: protokoll wird bei jeder Aenderung an den Fachtabellen
-- automatisch mit Tabellenname, Art der Aenderung, Zeitpunkt und dem
-- aktuellen SQL-User (USER()) befuellt.
-- =====================================================================
DELIMITER $$

-- geschlecht ------------------------------------------------------------
CREATE TRIGGER `trg_geschlecht_ai` AFTER INSERT ON `geschlecht`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('geschlecht', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_geschlecht_au` AFTER UPDATE ON `geschlecht`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('geschlecht', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_geschlecht_ad` AFTER DELETE ON `geschlecht`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('geschlecht', 'DELETE', USER());
END$$

-- kunde -------------------------------------------------------------
CREATE TRIGGER `trg_kunde_ai` AFTER INSERT ON `kunde`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('kunde', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_kunde_au` AFTER UPDATE ON `kunde`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('kunde', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_kunde_ad` AFTER DELETE ON `kunde`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('kunde', 'DELETE', USER());
END$$

-- marke ---------------------------------------------------------------
CREATE TRIGGER `trg_marke_ai` AFTER INSERT ON `marke`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('marke', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_marke_au` AFTER UPDATE ON `marke`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('marke', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_marke_ad` AFTER DELETE ON `marke`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('marke', 'DELETE', USER());
END$$

-- modell --------------------------------------------------------------
CREATE TRIGGER `trg_modell_ai` AFTER INSERT ON `modell`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('modell', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_modell_au` AFTER UPDATE ON `modell`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('modell', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_modell_ad` AFTER DELETE ON `modell`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('modell', 'DELETE', USER());
END$$

-- getriebe ------------------------------------------------------------
CREATE TRIGGER `trg_getriebe_ai` AFTER INSERT ON `getriebe`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('getriebe', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_getriebe_au` AFTER UPDATE ON `getriebe`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('getriebe', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_getriebe_ad` AFTER DELETE ON `getriebe`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('getriebe', 'DELETE', USER());
END$$

-- kategorie -----------------------------------------------------------
CREATE TRIGGER `trg_kategorie_ai` AFTER INSERT ON `kategorie`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('kategorie', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_kategorie_au` AFTER UPDATE ON `kategorie`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('kategorie', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_kategorie_ad` AFTER DELETE ON `kategorie`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('kategorie', 'DELETE', USER());
END$$

-- fahrzeug --------------------------------------------------------------
CREATE TRIGGER `trg_fahrzeug_ai` AFTER INSERT ON `fahrzeug`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('fahrzeug', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_fahrzeug_au` AFTER UPDATE ON `fahrzeug`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('fahrzeug', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_fahrzeug_ad` AFTER DELETE ON `fahrzeug`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('fahrzeug', 'DELETE', USER());
END$$

-- vermietung ----------------------------------------------------------
CREATE TRIGGER `trg_vermietung_ai` AFTER INSERT ON `vermietung`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('vermietung', 'INSERT', USER());
END$$

CREATE TRIGGER `trg_vermietung_au` AFTER UPDATE ON `vermietung`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('vermietung', 'UPDATE', USER());
END$$

CREATE TRIGGER `trg_vermietung_ad` AFTER DELETE ON `vermietung`
FOR EACH ROW BEGIN
  INSERT INTO `protokoll` (`tabelle`, `art`, `sql_user`) VALUES ('vermietung', 'DELETE', USER());
END$$

DELIMITER ;
