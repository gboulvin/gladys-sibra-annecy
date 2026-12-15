# Sibra Annecy

Nächste geplante Busabfahrten des Sibra-Netzes (Annecy) an der Haltestelle Ihrer Wahl.

## Installation

Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen. Suchen Sie **Sibra Annecy** und klicken Sie auf **Installieren**. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **Haltestelle**: Name der Haltestelle, z. B. `BONLIEU` (Akzente und Groß-/Kleinschreibung egal, alle Steige werden verwendet);
- **Linie** (optional): nur diese Linie, z. B. `1`;
- **Warnzeit**: Der Szenen-Auslöser feuert, wenn der nächste Bus innerhalb dieser Minuten abfährt;
- **Aktualisierungsintervall**: wie oft die Abfahrten berechnet werden (mindestens eine Minute).

Die Schaltfläche **Haltestelle prüfen und Fahrplan laden** zeigt, ob die Haltestelle gefunden wird.

## Nutzung

Die Integration erstellt ein Gerät, **Sibra - <Haltestelle>**, mit zwei Merkmalen: die Minuten bis zur nächsten Abfahrt und ein Text mit den folgenden. Fügen Sie es im Tab Erkennung hinzu, dann zu Dashboards und Szenen.

> Die Zeiten sind die **Soll-Zeiten** aus der offenen GTFS-Datei von Sibra (data.gouv.fr). Es gibt keine Echtzeitdaten: Verspätungen und Ausfälle werden nicht angezeigt. Die Datei wird bei einem Haltestellenwechsel und danach wöchentlich geladen; der Dienst funktioniert nur in Frankreich.

## Szenen und Dashboards

- **Auslöser** _Bus fährt bald ab_: einmal pro Bus, wenn er innerhalb der Warnzeit abfährt. Variablen: Linie, Ziel, Zeit, verbleibende Minuten, Haltestelle.
- **Aktion** _Nächste Abfahrt abrufen_: liefert `found`, `line`, `headsign`, `time` und `minutes` (optionales Linienfeld).
- **Aktion** _Fahrplan aktualisieren_: lädt den Fahrplan erneut.
- **Widget** _Nächste Abfahrten_: die nächsten fünf Busse der Haltestelle mit Aktualisieren-Knopf.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-sibra-annecy/issues).
