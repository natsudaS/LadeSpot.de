# LadeSpot.de
Dieser kleine Webdienst soll das Finden von E-Auto-Ladesäulen in den 84 größten Städten Deutschlands erleichtern.
Favoriten sollen nach dem Einloggen speicherbar sein.
Als Umfangserweiterung steht das Anzeigen von Verfügbarkeiten im Raum.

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
