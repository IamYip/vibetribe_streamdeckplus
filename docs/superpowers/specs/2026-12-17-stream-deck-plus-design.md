# VibeTribe – Stream Deck + als zweites Gerät (Design)

- **Stand:** 2026-12-17, Revision 2 (§13 laufender Titel), Entwurf zur Freigabe
- **Bezug:** [Design-Spezifikation v1](2026-10-10-vibetribe-design.md), vor allem §5 (Aufmerksamkeit, Bildbudget), §6 (Aktionen, Belegung, Slots), §7 (Limits), §12 (Kachel-Vertrag); [macOS](2026-12-06-macos-design.md); ADR 0001, 0005, 0017
- **Kennzeichnung:** **[Nutzer]** hat der Nutzer entschieden. **[Claude]** hat Claude entschieden; der Builder darf es nur mit Begründung ändern. **[Gerät]** wird am echten Stream Deck + geprüft (§10). Was in §12 steht, ist dem Builder überlassen.

## 1. Warum

Der Nutzer hat ein Stream Deck + (8 Tasten 4 × 2, 4 Drehregler, Touch-Streifen 800 × 100 px) und will VibeTribe darauf nutzen. Das MK.2 bleibt unterstützt. **[Nutzer]** Der Fork wird nur für den Nutzer gebaut, nicht für das Original-Repo oder den Marketplace. **[Nutzer]**

Der Nutzer kann nur am Stream Deck + prüfen, nicht am MK.2 oder an anderen Geräten. Für das MK.2 sichern deshalb allein die Tests, dass sich nichts ändert. **[Nutzer]**

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**

1. Ein mitgeliefertes Profil für das Stream Deck + (`DeviceType` 7): Sessions auf den Tasten, Limits, Extra Usage und Status im Touch-Streifen. **[Nutzer: Vorschlag angenommen]**
2. Ein Drehregler blättert durch alle Sessions; der Streifen darüber zeigt die gewählte Session, Drücken öffnet sie. **[Nutzer: Vorschlag angenommen]**
3. Die Live-Taste `VibeTribe` wechselt auch auf dem Stream Deck + ins mitgelieferte Profil (heute Alert, weil `device.type` ≠ 0).

**Nicht-Ziele (diese Version)**

- Pipelines-Profil für das Stream Deck +. Die Pipeline-Aktionen bleiben Tasten und lassen sich frei platzieren.
- Seitenwechsel der Tasten per Regler (`switchToProfile(gerät, profil, seite)`). Die Slot-Zuordnung kann Seiten schon (§6.3 v1); Kandidat für später, wenn sechs Slots plus Regler nicht reichen.
- Andere Geräte mit Reglern oder Streifen (Stream Deck Neo, Studio).
- Marketplace-Medien, Store-Text, README-Bilder für das Stream Deck +.

**Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)**

1. Das MK.2 ändert sich: anderes Verhalten, andere Bilder, anderes mitgeliefertes Profil (Datei byte-gleich), neue Fehler.
2. Gerätweichen (`deviceType === 7`) verstreut über `deck`, `render` und `core`.
3. Der Streifen überschreitet das Bildbudget (§5 v1) oder bewegt sich, ohne dass jemand wartet.
4. Text im Streifen ist am Gerät nicht lesbar.

## 3. Ansätze

| | Ansatz | Abwägung |
|---|---|---|
| A | Streifen mit eingebauten Layouts (`$B1`, `$C1`: Text, Balken) | wenig Code, aber Elgatos Schrift und Farben; Zustandsfarbe, Symbol und Abzeichen passen nicht hinein; Aussehen weicht vom Rest ab |
| **B** | **Eigenes Layout mit einer Pixmap über die ganze Fläche (200 × 100), Bild als SVG aus `render`** | **gleiche Bildsprache und gleicher Weg wie die Tasten (SVG-Data-URL, Scheduler, Snapshots); `tiles:measure` gilt auch hier** |
| C | Tasten-Kacheln unverändert in den Streifen skalieren | 144 × 144 passt nicht in 200 × 100 |

Gewählt: **B**. **[Claude]** **[Gerät, 2026-12-17]** Eine Pixmap im eigenen Layout zeigt SVG-Data-URLs (base64 und URL-kodiert) und PNG am Stream Deck + an (Probe `probes/streamdeck-plus-strip`).

## 4. Was der Nutzer sieht

```
┌──────────┬──────────┬──────────┬──────────┐
│  Back    │  Inbox   │  Slot 1  │  Slot 2  │
├──────────┼──────────┼──────────┼──────────┤
│  Slot 3  │  Slot 4  │  Slot 5  │  Slot 6  │
├──────────┴──┬───────┴──┬───────┴──┬───────┤
│ Sessions    │ Limits   │ Extra    │ Status │   Touch-Streifen, je 200 × 100
│ 3/7 ⚠ Input │ 5h ▓▓░ 42│ €12/€50  │ ok     │
└─────(1)─────┴───(2)────┴───(3)────┴──(4)───┘   Drehregler
```

**Tasten [Claude]:** Back, Inbox und sechs Slots, Kacheln wie auf dem MK.2 (144 × 144; die App skaliert auf die Tastengröße des Stream Deck +). Status, 5h, Woche und Extra wandern in den Streifen, damit sechs Slots bleiben.

**Regler und Streifen [Claude]:**

| Regler | Streifen | Drehen | Drücken / Tippen | Lang tippen |
|---|---|---|---|---|
| 1 **Sessions** | gewählte Session: Position `3/7`, Titel (1 Zeile), Zustandssymbol und -wort, Uhr, Herkunfts-Abzeichen; dicker Rahmen in der Zustandsfarbe, solange sie Aufmerksamkeit braucht; ohne Sessions `No sessions` | eine Session weiter bzw. zurück, ohne Umlauf (am Ende bleibt es stehen) | Sprung zur Session und „gesehen“ (wie Slot) | quittieren ohne Springen (wie Slot lang) |
| 2 **Limits** | 5h und Woche als zwei Balken mit %, Tempo-Markierung und Reset-Zeit; Farbstufen §7.3 v1; `As of 14:32`, `Sign in`, `No window` wie auf den Tasten | — | sofort neu laden (wie 5h-Taste) | — |
| 3 **Extra** | Betrag / Limit, Balken, `As of`, `Disabled` | — | Usage-Seite öffnen (wie Extra-Taste) | — |
| 4 **Status** | WIN/WSL/MAC, REM, LIM mit `ok`/`stale`/`down`/`off`, Hinweise (`Setup`, `Port in use`) | — | alle Quellen 5 s zeigen (wie Status kurz) | Debug-Seite öffnen (wie Status lang) |

**Sessions-Regler im Detail [Claude]:**

- Liste: alle Sessions in der Reihenfolge der Inbox (`compareSeverity`), also wer wartet zuerst.
- Die Auswahl hängt an der Session-Id, nicht an der Position: Ändert sich die Liste, bleibt die gewählte Session gewählt. Verschwindet sie, rückt die nächste in der Liste nach.
- 15 s nach der letzten Bedienung springt die Auswahl zurück auf die dringendste Session. Ohne Bedienung zeigt der Regler also immer, wer am längsten wartet.
- Die Auswahl ist Zustand des Plugins, nicht von `core`; die Reihenfolge kommt aus `core`.

**Bewegung [Claude]:** Der Streifen atmet nie. Er zeigt Aufmerksamkeit nur ruhig (Rahmen, Tönung, Uhr). Bewegung bleibt bei den Tasten (§5 v1); dazu kommt der laufende Titel der Slot-Tasten (§13).

## 5. Architektur

- **`core`:** keine Änderung an der Domäne. Neu höchstens eine reine Funktion für die Regler-Auswahl (Liste, gewählte Id, Drehschritte, Zeit der letzten Bedienung → neue Id), getestet mit Uhrsprüngen, leeren Listen, verschwundener Auswahl.
- **`render`:** neue Renderer für 200 × 100 (`stripSessions`, `stripLimits`, `stripExtra`, `stripStatus`), Variante comfortable. Gemeinsame Bausteine (Symbole, Abzeichen, Farben, `format.ts`) werden wiederverwendet, nicht kopiert. Kein Wissen über Regler oder SDK.
- **`plugin`:**
  - Eine Art „Fläche“ mehr neben der Taste: Ein Regler bekommt sein Bild über `setFeedback({ canvas: <data-url> })` statt `setImage`. Die Naht liegt in `sdk/surface.ts` und `DeckSurface` (eine Methode `setStrip` o. ä.); `deck` entscheidet nach Rolle, nicht nach Gerät.
  - Der Scheduler zählt Streifenbilder wie Tastenbilder (Bildbudget 10/s gesamt, §5 v1).
  - Gerätewissen steht an einer Stelle: eine Tabelle Gerätetyp → mitgeliefertes Profil (0 → `profiles/VibeTribe`, 7 → `profiles/VibeTribe Plus`). `tiles.ts` und `actions.ts` fragen diese Tabelle statt `BUNDLED_PROFILE_DEVICE_TYPE`.
- **Manifest:**
  - neue Aktionen `dev.h2k.vibetribe.sessions-dial` und `dev.h2k.vibetribe.limits-dial` mit `Controllers: ["Encoder"]`, eigenem Layout (`layouts/strip.json`: eine Pixmap `canvas` 0, 0, 200, 100) und `TriggerDescription`;
  - `extra` und `status` bekommen zusätzlich `Encoder` (dieselbe Aktion, auf einem Regler mit Streifenbild);
  - neuer Profil-Eintrag `profiles/VibeTribe Plus`, `DeviceType` 7, sonst wie §6.1 v1 (`DontAutoSwitchWhenInstalled`, `AutoInstall: false`, `Readonly: false`).
- **`scripts/bundled-profile.ts`:** erzeugt das Stream-Deck-+-Profil zusätzlich (Tasten und Regler, `Controllers` mit `Keypad` und `Encoder`). Das MK.2-Profil bleibt byte-gleich (Test vergleicht den Hash).

## 6. Kachel-Vertrag für den Streifen

- Format 200 × 100 px je Regler, 1 : 1 auf dem Gerät (keine Verkleinerung wie bei den Tasten).
- **Mindestschrift 12 px [Nutzer, am Gerät geprüft 2026-12-17]:** 12 px sind am Stream Deck + aus normaler Sitzentfernung gut lesbar. Titel 18 px, Zustandswort 16 px, Detailzeilen 14 px; 12 px nur für Nebensachen (Position `3/7`, `As of`).
- Sonst wie §12 v1: keine Filter, keine Webfonts, keine externen Ressourcen, aller Text escaped, jeder Zustand dreifach codiert (Farbe, Symbol, Wort).
- Der Rand: der Streifen hat keine Gehäusekante zwischen den Reglern; ein Rahmen sitzt 2 px innen, damit benachbarte Rahmen nicht verschmelzen.
- `pnpm tiles:measure` misst die Streifenbilder mit (alle Zustände, lange Titel, große Beträge).

## 7. Fehler

- Eine Regler-Aktion auf einem Gerät ohne Streifen kann es nicht geben (`Controllers: ["Encoder"]`).
- `setFeedback` scheitert: Logzeile, kein Wurf (wie `setImage`).
- Live-Taste auf einem Gerät ohne Profil-Eintrag (weder 0 noch 7): Alert und Logzeile wie bisher.

## 8. Tests

- `core`: Regler-Auswahl (Drehen über die Enden, Liste ändert sich, Auswahl verschwindet, 15-s-Rücksprung, Uhr läuft rückwärts).
- `render`: Datei-Snapshots aller Streifenbilder (Zustände, `Sign in`, `As of`, `No sessions`, Status-Zustände); bestehende Snapshots bleiben unverändert.
- `plugin`: Regler-Ereignisse (Drehen, Drücken, Tippen, lang Tippen) mit gefälschtem SDK; Profil-Tabelle (0, 7, unbekannt); Budget mit Tasten und Streifen gemischt.
- Profil: Stream-Deck-+-Profil hat 8 Tasten und 4 Regler mit den Aktionen aus §4; MK.2-Profil byte-gleich zum bisherigen Hash.
- Keine Tests berühren Ports, echte Ordner oder Geräte (Regeln aus AGENTS.md).

## 9. Reihenfolge der Umsetzung

Jeder Schritt mit eigenen Tests, `pnpm check` grün, ein PR pro Schritt.

1. **Prüfung am Gerät (§10, Punkte 1–2)** mit einer Wegwerf-Version: Pixmap mit SVG, Modellkennung und Aufbau eines exportierten Stream-Deck-+-Profils. Ergebnis entscheidet über Ansatz B und den Profil-Generator.
2. **Profil und Tasten:** Profil-Tabelle, Live-Taste auf dem Stream Deck +, Profil `VibeTribe Plus` mit Tasten (Regler zunächst leer).
3. **Streifen:** `setStrip`-Naht, Layout, Renderer und Aktionen für Limits, Extra, Status. Umgesetzt 2026-12-17; Drücken und Tippen gelten wie ein Tastendruck (Regler 600 ms halten oder lang tippen = lang), Regler 1 bleibt bis Schritt 4 leer.
4. **Sessions-Regler:** Auswahl in `core`, Renderer, Drehen/Drücken/Tippen.
5. **Am Gerät prüfen** (§10 Rest), nachschärfen, Doku (`development.md`, README-Abschnitt).

## 10. Prüfungen am Gerät (Stream Deck +)

Der Nutzer prüft am eigenen Gerät; Claude baut und paketiert, installiert wird nur mit Zustimmung (AGENTS.md).

1. ~~Eine Pixmap im eigenen Layout zeigt eine SVG-Data-URL 200 × 100 an.~~ Erledigt 2026-12-17: SVG und PNG werden angezeigt. Nebenbei: Ohne `CategoryIcon` im Manifest lehnt die App ein Plugin ab („category icon not defined“), obwohl `streamdeck validate` es durchlässt.
2. Ein in der App angelegtes und exportiertes Stream-Deck-+-Profil: Modellkennung, `Controllers`-Aufbau für Regler. Nur Struktur, keine Inhalte.
3. Lesbarkeit: ~~Mindestschrift im Streifen~~ (erledigt, 12 px), Kacheln auf den Tasten (Abschneiden, Konturtext).
4. Live-Taste wechselt ins Profil, `Back` zurück.
5. Drehen ist flüssig (ein Bild pro Schritt, Budget hält), Drücken springt zur richtigen Session.

## 11. Erfolgskriterien

1. Am Stream Deck +: Live-Taste drücken, Profil erscheint, Sessions auf den Tasten, Limits, Extra und Status im Streifen.
2. Regler 1 drehen zeigt jede Session; Drücken öffnet die gezeigte in Claude Desktop.
3. MK.2: alle bestehenden Tests und Snapshots unverändert grün, mitgeliefertes MK.2-Profil byte-gleich.

## 12. Dem Builder überlassen

- Namen und Schnitt neuer Dateien und Funktionen, solange §5 gilt.
- Genaue Anordnung im Streifen, solange §4 und §6 gelten.
- `TriggerDescription`-Texte.
- Ob Drehen beschleunigt (mehrere Schritte bei schnellem Drehen) oder je Raste genau eine Session weitergeht.

## 13. Laufender Titel auf den Slot-Tasten (Nachtrag 2026-12-17)

**[Nutzer, 2026-12-17]** Auf dem Stream Deck + (`DeviceType` 7) läuft ein Session-Titel, der auf einer Slot-Taste nicht ganz Platz hat, als Laufschrift durch, statt in der Mitte gekürzt zu werden („Local se…a project“). Alle solchen Tasten laufen gleichzeitig, nicht abwechselnd. Der Nutzer hat das bewusst gewählt, obwohl es Elgatos Richtwert von 10 `setImage`/s überschreitet (am MK.2 wurden 30/s gemessen, am Stream Deck + nicht).

- **Nur Stream Deck +:** Das MK.2 (`DeviceType` 0) und jedes andere Gerät zeigen Titel wie bisher; Bilder, Budget und Tests des MK.2 bleiben unverändert. Ein Test belegt, dass MK.2-Tasten nie laufen.
- **Was läuft [Claude]:** nur die Titelzeile einer sichtbaren Slot-Taste. Zustand, Symbol, Uhr und Abzeichen bleiben stehen. Titel, die heute ohne „…“ auf zwei Zeilen passen, laufen nicht und sehen aus wie bisher.
- **Wie [Claude]:** Der Titel steht in einer Zeile in der ersten Titelgröße der Variante (comfortable 22 px, compact 20 px) an der Stelle der ersten Titelzeile; die zweite Zeile bleibt frei (dort steht wie bei einzeiligen Titeln die Detailzeile, wenn sie passt). Er rückt mit dem Takt des Decks (250 ms) um ein Zeichen weiter, also 4 Bilder/s je Taste. Am Anfang jeder Runde steht er 1 s still; zwischen Ende und neuem Anfang steht eine Lücke aus geschützten Leerzeichen um einen Mittelpunkt (` · `). Es wird immer nur der Ausschnitt gezeichnet, der in die Titelbreite passt (ganze Zeichen, kein `clipPath`: ob die Stream-Deck-App `clipPath` zeichnet, ist ungeprüft). Mindestschrift 18 px, Text escaped, keine Filter, keine Webfonts.
- **Bildbudget [Claude]:** Laufschrift-Bilder haben ein eigenes Kontingent von 24 Bildern/s (sechs Slots × 4/s, eine benannte Konstante) zusätzlich zu den 10/s aus §5 v1; die Budgetregeln des MK.2 bleiben unberührt. Zustandswechsel und Atmen haben Vorrang: Ein Laufschrift-Schritt einer atmenden Taste reist mit ihrem Atembild, und solange ein Zustands- oder Atembild auf das Budget wartet, werden Laufschrift-Bilder verworfen (die nächste Runde zeichnet sie neu). Ein Bild, das sich außer dem Laufschrift-Schritt auch sonst ändert (Uhr, Arbeitspunkte), zählt wie bisher gegen die 10/s.
- **Prüfung am Gerät [Gerät]:** Hält das Stream Deck + 10 + 24 Bilder/s ohne Ruckeln oder Verzögerung bei Zustandswechseln? Wenn nicht, wird die Konstante kleiner.
