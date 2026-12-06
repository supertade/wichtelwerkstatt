# Wichtelwerkstatt

Wichtel-App für die Familie: Anmeldung ohne E-Mail, Deutsch als Standardsprache, Betrieb auf dem eigenen Server.

## Was sie kann

- Runde anlegen und einen Einladungslink oder QR-Code im Gruppenchat teilen
- Mitmachen nur mit Namen: Wer beitritt, bekommt einen persönlichen Schlüssel-Link (`/k#…`), der auf jedem Gerät anmeldet. Gespeichert wird nur der SHA-256-Hash. Ein neuer Link lässt sich unter Konto erzeugen, der alte wird dann ungültig.
- Auslosung mit Ausschlüssen (Paare, Haushalte, Vorjahr), sofort oder zu einem festen Termin
- Wunschzettel mit Shop-Links (Name, Bild und Preis werden ausgelesen) und Reservieren gegen doppelte Geschenke
- Tipps, anonyme Fragen und Psst! zwischen Wichtel und Wichtelkind
- Bescherung mit Auspack-Reihenfolge, Präsentation für den Fernseher und Aufdecken am Ende
- Deutsch und Englisch, hell und dunkel

E-Mails verschickt die App keine. Alle Hinweise stehen in der App.

## Lokal starten

Braucht Node 24, pnpm und Docker.

```sh
pnpm install
pnpm dev:local   # MongoDB im Docker (docker-compose.yml), dann next dev auf :3000
pnpm seed        # (zweites Terminal) leert die lokale Datenbank, legt Demo-Gruppen an und gibt einen Schlüssel-Link aus
```

- Geplante Auslosungen, der Start der Bescherung und das nächtliche Aufräumen laufen im Serverprozess (`lib/server/scheduler.ts`): alle 5 Minuten bzw. einmal am Tag. `pnpm cron tick` oder `pnpm cron retention` stößt einen Lauf sofort an.
- `pnpm test` führt die Checks unter `tests/` aus.
- `pnpm e2e` spielt bei laufender App eine komplette Runde mit acht Leuten im Browser durch: Gruppe anlegen, beitreten, Wunschzettel, Auslosung, anonyme Fragen, Bescherung mit Würfeln und Live-Tipps, Rangliste. Wogegen der Lauf geht, steht oben in `e2e/family-run.mjs`. Die CI macht das bei jedem Push.
- `docker compose down` stoppt MongoDB, `docker compose down -v` löscht zusätzlich die Daten.

In `.env.development` stehen die lokalen Einstellungen (im Repo, nur Entwicklungswerte). Abweichungen für den eigenen Rechner, etwa ein anderer Port, gehören in `.env.development.local`.

## Betrieb auf dem Server

Welche Variablen es braucht, zeigt `.env.example`. So läuft die App auf einem eigenen Linux-Server:

1. **MongoDB 8** als Replica-Set mit einem Knoten (`replSetName: rs0`), weil Better Auth Transaktionen braucht. Nur an `127.0.0.1` binden. Teilt sich die App den Server mit anderen Diensten, reicht ein kleiner Cache (`cacheSizeGB: 0.25`).
2. **Bauen** mit `pnpm build`. Dabei müssen `NEXT_PUBLIC_SITE_URL`, `OWNER_NAME` und `OWNER_EMAIL` gesetzt sein, denn Links und Datenschutzseite entstehen beim Build. Der Build braucht einige GB Speicher. Auf einem knappen Server lieber woanders bauen und den Ordner ohne `node_modules` hochladen. `.next/node_modules` muss mit, dort verweist Turbopack auf die Serverpakete.
3. **Starten** auf dem Server: `pnpm install --prod --frozen-lockfile`, dann `next start -H 127.0.0.1 -p 3100` als systemd-Dienst. Die übrigen Variablen kommen aus einer Umgebungsdatei, die nur der Dienst lesen darf.
4. **nginx** mit HTTPS davor. `proxy_set_header X-Real-IP $remote_addr;` ist Pflicht, nach diesem Header zählen die Anfragelimits pro IP. Ohne ihn teilen sich alle Besucher ein Limit, und nach 10 Neuanmeldungen in 10 Minuten kommt niemand mehr rein. Aus demselben Grund darf ein CDN-Proxy wie Cloudflare nicht dazwischen. `/api/giftday/` ist der Live-Stream der Bescherung und braucht `proxy_buffering off` und ein langes `proxy_read_timeout`.

Danach prüft `BASE=https://… MONGO_SSH=user@host pnpm e2e` den Server mit einer kompletten Runde und löscht die Testgruppe am Ende wieder.
