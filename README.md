# LadeSpot.de
Dieser kleine Webdienst soll das Finden von E-Auto-Ladesäulen in den 84 größten Städten Deutschlands erleichtern.
Favoriten sollen nach dem Einloggen speicherbar sein.
Als Umfangserweiterung steht das Anzeigen von Verfügbarkeiten im Raum.

## Voraussetzungen
Benötigt werden Node.js in Version 20 oder neuer, npm und Python 3.

## Alles zusammen starten (empfohlen)
Einmalig die Abhängigkeiten installieren (im Projektordner und im Backend):

```
npm install
cd backend && npm install && cd ..
```

Danach aus dem Projektordner heraus:

```
npm run dev:all
```

Dadurch werden beide Server gestartet. Das Backend läuft auf `http://localhost:3000`,
das Frontend auf `http://localhost:8000`. Die Ausgaben beider Server erscheinen im selben Terminal.
Mit `Strg + C` werden beide beendet.

Wichtig: `npm run dev` im Ordner `backend/` startet weiterhin nur das Backend.
Im Projektordner heißt der Befehl für beide Server `npm run dev:all`.
Alternativ lassen sich beide Server auch einzeln starten (siehe unten).

## Frontend
Um das Frontend der Webseite darstellen zu können, braucht es einen lokalen Server.

Die Frontend-Dateien liegen im Ordner `frontend/`.
Der Server lässt sich über das Terminal, bspw. in VS Code, aus diesem Ordner starten mittels:

```
cd frontend
python -m http.server 8000
```
Im Browser ist er dann unter dieser Adresse erreichbar:
```
localhost:8000
```

## Backend (REST-API)
Benötigt wird Node.js in Version 20 oder neuer.

```
cd backend
cp .env.example .env
npm install
npm run dev
```
Vor dem Start muss in `backend/.env` ein eigener Wert für `JWT_SECRET` eingetragen werden.
Ohne `JWT_SECRET` startet der Server nicht.
Die API läuft dann unter `http://localhost:3000`.
Health-Check: `http://localhost:3000/api/health`.

## Datenbank (SQLite) im Backend einrichten

Das Backend verwendet SQLite über `better-sqlite3`. Es muss kein separater Datenbankserver installiert oder gestartet werden – die Datenbank wird als lokale Datei angelegt.

### Schritte
1. In den Backend-Ordner wechseln und Abhängigkeiten installieren:
   ```bash
   cd backend
   npm install

   cp .env.example .env
   npm run dev

   Testdaten
   npm run seed