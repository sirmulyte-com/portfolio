# sirmulyte.com

Statische Portfolio-Website (GitHub Pages) mit Inhalten aus Airtable.

## Sicherheit

Der Airtable-Token wird **nie im Browser** verwendet. Stattdessen lädt die Seite
eine statische `data.json`, die beim Deployment von GitHub Actions erzeugt wird.
Der Token liegt ausschließlich als GitHub-Secret (`AIRTABLE_PAT`).

## Einrichtung

### 1. Airtable-Token rotieren (wichtig!)

Der alte Token war öffentlich im Code sichtbar und gilt als kompromittiert.

1. In Airtable: **Personal access tokens** → alten Token löschen.
2. Neuen Token erstellen mit **nur** den nötigen Rechten:
   - Scope: `data.records:read` (nur Lesen)
   - Zugriff nur auf die eine Base (`appycH5K1scd6JsOZ`)

### 2. GitHub-Secrets hinterlegen

Im Repository unter **Settings → Secrets and variables → Actions**:

| Secret            | Wert                       |
| ----------------- | -------------------------- |
| `AIRTABLE_PAT`    | der neue read-only Token   |
| `AIRTABLE_BASE_ID`| `appycH5K1scd6JsOZ`        |

Bei jedem Push läuft `fetch-data.js`, holt die Datensätze über die
Airtable-REST-API und schreibt `data.json`. Danach wird deployt.

### 3. Lokal testen

```bash
AIRTABLE_PAT=pat... AIRTABLE_BASE_ID=appycH5K1scd6JsOZ node fetch-data.js
# erzeugt data.json, dann z. B. einen statischen Server starten:
python3 -m http.server 8000
```

## Dateien

- `fetch-data.js` – Build-Skript: Airtable → `data.json` (läuft in CI)
- `app.js` – Frontend-Logik: lädt `data.json`, rendert die Baumstruktur
- `index.html` – Markup + Content-Security-Policy
- `slideFrame.min.js` – SlideFrame-Overlay (iframe mit `sandbox`)
