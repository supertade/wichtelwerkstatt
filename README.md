<div align="center">

<a href="https://wichteln.juergensen.me"><img src=".github/assets/banner.png" alt="Wichtelpost. Ho ho heimlich. Wichteln für Familie, Freunde und Team" width="100%"></a>

<br>

<a href="https://wichteln.juergensen.me"><img src="https://img.shields.io/badge/live-wichteln.juergensen.me-d7263d?style=for-the-badge&labelColor=2b1d14" alt="Live"></a>
<a href="https://github.com/supertade/wichtelwerkstatt/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/supertade/wichtelwerkstatt/ci.yml?branch=master&style=for-the-badge&label=Familienrunde&labelColor=2b1d14&color=1e6b4a" alt="CI"></a>
<img src="https://img.shields.io/badge/Next.js-16-f1dfc0?style=for-the-badge&logo=nextdotjs&logoColor=f1dfc0&labelColor=2b1d14" alt="Next.js 16">
<a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-f2b632?style=for-the-badge&labelColor=2b1d14" alt="MIT-Lizenz"></a>

<h3>Wichteln ohne E-Mail, ohne App-Store und ohne Zettel im Hut.</h3>

Ein Link in die Familiengruppe, den Rest übernimmt Wichtelpost:<br>
Namen verlosen, Wunschzettel teilen, anonym nachfragen und gemeinsam auspacken.

**[Ausprobieren](https://wichteln.juergensen.me)** &nbsp;·&nbsp; [So läuft eine Runde](#so-läuft-eine-runde) &nbsp;·&nbsp; [Lokal starten](#lokal-starten) &nbsp;·&nbsp; [Selbst betreiben](#selbst-betreiben)

</div>

<img src=".github/assets/airmail.svg" width="100%" alt="">

## So läuft eine Runde

<table>
  <tr>
    <td align="center" valign="top" width="25%">
      <img src=".github/assets/screens/brief.png" alt="Der Brief mit dem gezogenen Namen" width="100%"><br>
      <b>1 · Der Brief</b><br>
      <sub>Nach der Auslosung liegt bei allen ein Brief im Postfach. Drin steht, wen man beschenkt, plus Budget und Termin.</sub>
    </td>
    <td align="center" valign="top" width="25%">
      <img src=".github/assets/screens/frage.png" alt="Eine anonyme Frage des Wichtels" width="100%"><br>
      <b>2 · Heimlich fragen</b><br>
      <sub>Der Wichtel stellt Fragen, das Wichtelkind antwortet, ohne zu wissen, wer fragt. Dazu Wunschzettel mit Shop-Links.</sub>
    </td>
    <td align="center" valign="top" width="25%">
      <img src=".github/assets/screens/tipp.png" alt="Bescherung live: Wer war der Wichtel?" width="100%"><br>
      <b>3 · Bescherung</b><br>
      <sub>Gewürfelt wird, wer auspackt. Alle anderen tippen am Handy, wer der Wichtel war.</sub>
    </td>
    <td align="center" valign="top" width="25%">
      <img src=".github/assets/screens/rangliste.png" alt="Rangliste am Ende der Bescherung" width="100%"><br>
      <b>4 · Aufgedeckt</b><br>
      <sub>Am Ende kommt alles raus: wer wen beschenkt hat, wer richtig lag und wer die Rangliste anführt.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src=".github/assets/screens/tv.png" alt="Die Bescherung auf dem Fernseher" width="100%"><br>
  <sub>Auf dem Fernseher läuft die Präsentation mit, die Handys sind die Fernbedienung.</sub>
</p>

<img src=".github/assets/airmail.svg" width="100%" alt="">

## Was drin ist

| | Was geht |
|---|---|
| **Mitmachen** | Nur mit Namen beitreten. Jeder bekommt einen persönlichen Schlüssel-Link, der auf jedem Gerät anmeldet, auf Wunsch auch einen Passkey. Ein weiteres Gerät meldet das Handy per QR-Code an. |
| **Auslosung** | Sofort oder zu einem festen Termin, mit Ausschlüssen für Paare, Haushalte und das Vorjahr. Niemand zieht sich selbst. |
| **Wunschzettel** | Shop-Links einfügen, Name, Bild und Preis werden ausgelesen. Reservieren verhindert doppelte Geschenke. |
| **Zwischendurch** | Anonyme Fragen, Tipps und „Psst!“ zwischen Wichtel und Wichtelkind. Wer organisiert, sieht, wer noch kein Geschenk hat, aber nie, wer wen hat. |
| **Bescherung** | Live auf allen Handys und dem Fernseher: Würfeln, Tippen, Aufdecken und am Ende eine Rangliste. |
| **Drumherum** | Deutsch und Englisch, hell und dunkel, läuft im Browser ohne Installation. |

### Datenschutz

Die App verschickt keine E-Mails und fragt keine ab. Vom Schlüssel-Link speichert der Server nur den SHA-256-Hash. Ein neuer Link unter „Konto“ macht den alten ungültig. Anmeldungen, Beitritte und Shop-Importe sind pro Person und IP begrenzt. Tracking gibt es keins.

### Technik

| Bereich | Eingesetzt |
|---|---|
| Oberfläche | Next.js 16 (Pages Router), React 19, Tailwind CSS 4, next-intl |
| Schnittstelle | tRPC 11, Live-Bescherung über Server-Sent Events |
| Daten | MongoDB 8 als Replica-Set, Change Streams für die Live-Ansicht |
| Anmeldung | Better Auth mit Schlüssel-Link, Passkey und Kopplung per QR-Code |
| Tests | Checks unter `tests/`, dazu eine komplette Familienrunde mit acht Leuten in Playwright bei jedem Push |

<img src=".github/assets/airmail.svg" width="100%" alt="">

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
- Drei weitere Läufe prüfen, was die Runde nicht abdeckt. Sie brauchen jeweils eine eigene Test-Datenbank, weil sie dort die Limits zurücksetzen:
  - `e2e/feature-draw.mjs`: Klauwichteln, Gemeinsam schenken, Ausschlüsse, Neuziehung, Nachzügler und Austreten.
  - `e2e/feature-between.mjs`: „Psst!“ und Fragen mit Zustellzeit, Tipps, Reservierungen, Import, Versand per Post, Kalender und die Bescherungs-Werkzeuge.
  - `e2e/feature-account.mjs`: Schlüssel-Link, Passkey, Kopplung, Konto, Gruppeneinstellungen, Rechte, Englisch und Barrierefreiheit.

  Aufruf und Variablen stehen jeweils oben in der Datei.
- `docker compose down` stoppt MongoDB, `docker compose down -v` löscht zusätzlich die Daten.

In `.env.development` stehen die lokalen Einstellungen (im Repo, nur Entwicklungswerte). Abweichungen für den eigenen Rechner, etwa ein anderer Port, gehören in `.env.development.local`.

## Selbst betreiben

Welche Variablen es braucht, zeigt `.env.example`. So läuft die App auf einem eigenen Linux-Server:

1. **MongoDB 8** als Replica-Set mit einem Knoten (`replSetName: rs0`), weil Better Auth Transaktionen braucht. Nur an `127.0.0.1` binden. Teilt sich die App den Server mit anderen Diensten, reicht ein kleiner Cache (`cacheSizeGB: 0.25`).
2. **Bauen** mit `pnpm build`. Dabei müssen `NEXT_PUBLIC_SITE_URL`, `OWNER_NAME` und `OWNER_EMAIL` gesetzt sein, denn Links und Datenschutzseite entstehen beim Build. Der Build braucht einige GB Speicher. Auf einem knappen Server lieber woanders bauen und den Ordner ohne `node_modules` hochladen. `.next/node_modules` muss mit, dort verweist Turbopack auf die Serverpakete.
3. **Starten** auf dem Server: `pnpm install --prod --frozen-lockfile`, dann `next start -H 127.0.0.1 -p 3100` als systemd-Dienst. Die übrigen Variablen kommen aus einer Umgebungsdatei, die nur der Dienst lesen darf.
4. **nginx** mit HTTPS davor. `proxy_set_header X-Real-IP $remote_addr;` ist Pflicht, nach diesem Header zählen die Anfragelimits pro IP. Ohne ihn teilen sich alle Besucher ein Limit, und nach 10 Neuanmeldungen in 10 Minuten kommt niemand mehr rein. Aus demselben Grund darf ein CDN-Proxy wie Cloudflare nicht dazwischen. `/api/giftday/` ist der Live-Stream der Bescherung und braucht `proxy_buffering off` und ein langes `proxy_read_timeout`.

Die Instanz unter wichteln.juergensen.me bekommt jeden Push auf `master` automatisch, sobald Checks und Familienrunde grün sind (Job `Deploy` in `.github/workflows/ci.yml`).

Danach prüft `BASE=https://… MONGO_SSH=user@host pnpm e2e` den Server mit einer kompletten Runde und löscht die Testgruppe am Ende wieder.

<img src=".github/assets/airmail.svg" width="100%" alt="">

## Lizenz

MIT, siehe [LICENSE](LICENSE). Sicherheitslücken bitte privat melden, wie in [SECURITY.md](SECURITY.md) beschrieben.

Wichtelpost ist ein privates Projekt. Lesen, forken und selbst betreiben ist ausdrücklich erlaubt, Issues und Pull Requests von außen sind aber geschlossen.

<p align="center">
  <img src="public/favicon.svg" width="40" alt=""><br>
  <sub><b>Wichtelpost</b> · <a href="https://wichteln.juergensen.me">wichteln.juergensen.me</a></sub>
</p>
