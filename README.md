# Verkaufshelfer

Phone-PWA (Deutsch): Verkaufsartikel mit Fotos erfassen und per „An Avo senden“ (Web Share API) an den Grok-Bot-Assistenten übergeben, der daraus eine Kleinanzeigen-Anzeige macht.

- Vanilla HTML/CSS/JS, kein Backend, keine Secrets
- Artikel und Fotos in IndexedDB, offline-fähig (Service Worker)
- Fotos werden im Browser auf max. 1600 px JPEG verkleinert
- Icons: `python3 make_icons.py`
