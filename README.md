# LadeSpot.de
Dieser kleine Webdienst soll das Finden von E-Auto-Ladesäulen in den 84 größten Städten Deutschlands erleichtern.
Favoriten sollen nach dem Einloggen speicherbar sein.
Als Umfangserweiterung steht das Anzeigen von Verfügbarkeiten im Raum.

Um die Webseite vernünftig darstellen zu können braucht es einen lokalen Server.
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
