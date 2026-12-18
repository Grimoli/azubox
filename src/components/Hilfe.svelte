<script lang="ts">
  import { darstellung, setzeThema, type Thema } from '../lib/theme.svelte';

  const THEMEN: [Thema, string][] = [
    ['auto', 'Wie das Gerät'],
    ['hell', 'Hell'],
    ['dunkel', 'Dunkel'],
  ];
</script>

<h1>Hilfe</h1>

<section class="karte">
  <h2>Was ist Azubox?</h2>
  <p>
    Azubox fragt dich Lernpakete ab – Schritt für Schritt, mit Auflösung und Erklärung nach jeder Antwort. Die Pakete
    bekommst du als Datei (Endung <code>.lern.json</code>), z. B. von deiner Lehrkraft oder deinem Ausbilder.
  </p>
  <p class="leise">
    Azubox braucht kein Konto und kein Internet zum Lernen. Alles, was du importierst und übst, bleibt auf deinem Gerät.
  </p>
</section>

<section class="karte">
  <h2>App installieren</h2>
  <details>
    <summary>iPhone / iPad</summary>
    <ol>
      <li>Öffne Azubox in <strong>Safari</strong> (nicht in Chrome).</li>
      <li>Tippe auf <strong>Teilen</strong> (Quadrat mit Pfeil nach oben).</li>
      <li>Wähle <strong>„Zum Home-Bildschirm“</strong> und bestätige.</li>
    </ol>
    <p class="leise klein">
      Wichtig: Installiere die App. Safari löscht sonst die Daten von Webseiten, die du länger nicht geöffnet hast.
    </p>
  </details>
  <details>
    <summary>Android</summary>
    <ol>
      <li>Öffne Azubox in <strong>Chrome</strong>.</li>
      <li>Tippe auf das Menü <strong>⋮</strong> → <strong>„App installieren“</strong> bzw. „Zum Startbildschirm hinzufügen“.</li>
    </ol>
  </details>
  <details>
    <summary>Windows, Mac, Linux</summary>
    <p>
      In <strong>Chrome</strong> oder <strong>Edge</strong>: Klicke rechts in der Adressleiste auf das Symbol
      <strong>„App installieren“</strong>. Auf dem Mac in Safari: <strong>Ablage → Zum Dock hinzufügen</strong>. In
      Firefox nutzt du Azubox einfach als Lesezeichen.
    </p>
  </details>
</section>

<section class="karte">
  <h2>Lernpakete hinzufügen & ordnen</h2>
  <ol>
    <li>Speichere die Datei auf deinem Gerät (bei WhatsApp & Co.: Datei öffnen → „Speichern“ bzw. „In Dateien sichern“).</li>
    <li>In Azubox auf <strong>„Paket hinzufügen“</strong> tippen und die Datei auswählen. Am Computer kannst du sie auch ins Fenster ziehen.</li>
    <li>
      Auf der Startseite sortiert Azubox das Paket automatisch in den Ordner seines Fachs (z. B. <strong>FU-IT</strong>).
      Bist du gerade in einem Ordner, landet es genau dort.
    </li>
  </ol>
  <p class="leise">
    Ordner und Unterordner legst du mit <strong>„Neuer Ordner“</strong> an. Ordner kannst du umbenennen, verschieben und löschen,
    Pakete über „Über dieses Paket → Verschieben“ umräumen.
  </p>
  <p class="leise">
    Eine <strong>neue Version</strong> eines Pakets ersetzt die alte. <strong>Varianten</strong> (z. B. Kurzarbeit A und B) stehen
    dagegen nebeneinander: Auf der Paketseite kannst du zwischen ihnen wechseln, alle zusammen üben oder eine zufällige
    Variante als Prüfung schreiben.
  </p>
  <p class="leise">
    Bekommst du eine <strong>neue Version</strong> eines Pakets, importierst du sie genauso. Dein Fortschritt bleibt
    erhalten.
  </p>
</section>

<section class="karte">
  <h2>So kannst du lernen</h2>
  <dl>
    <dt>💬 Abfrage</dt>
    <dd>Eine Aufgabe nach der anderen, sofort mit Auflösung und Erklärung. Weißt du es nicht, zeigt „Weiß ich nicht“ direkt die Lösung.</dd>
    <dt>🗂️ Karteikarten</dt>
    <dd>Frage lesen, Antwort überlegen, Karte umdrehen und ehrlich einschätzen: gewusst, unsicher oder nicht gewusst.</dd>
    <dt>⏱️ Prüfung</dt>
    <dd>
      Kurzarbeit, Schulaufgabe oder IHK-Prüfung – normal ohne Zeitdruck, auf Wunsch mit Zeitlimit. Mit <strong>Pause</strong> steht die Uhr – die Aufgabe bleibt
      lesbar, damit du rechnen oder zeichnen kannst, nur Antworten geht erst danach. Nach der Abgabe bekommst du Punkte, Note und alle Lösungen.
    </dd>
    <dt>💀 Hardcore</dt>
    <dd>In der Abfrage zuschaltbar: keine Tipps, und ein Fehler setzt die Runde auf null. Schaffst du das ganze Paket am Stück?</dd>
  </dl>
  <p class="leise">
    <strong>Empfohlen</strong> wählt automatisch aus, was heute dran ist: Aufgaben, die zur Wiederholung fällig sind, und neue.
    Was du sicher kannst, kommt seltener (nach 1, 3, 7 und 14 Tagen).
  </p>
</section>

<section class="karte">
  <h2>Aufgaben & Punkte</h2>
  <dl>
    <dt>Mehrfachauswahl</dt>
    <dd>
      Mehrere Antworten können richtig sein. Bei Teilpunkten zählt jedes richtige Kreuz plus, jedes falsche minus. Alles
      ankreuzen lohnt sich also nicht.
    </dd>
    <dt>Zuordnung & Lückentext</dt>
    <dd>Wähle für jede Zeile bzw. Lücke aus der Liste. Manche Auswahlmöglichkeiten passen nirgends.</dd>
    <dt>Reihenfolge</dt>
    <dd>Verschiebe die Einträge mit ↑ und ↓. Oben steht der erste Schritt.</dd>
    <dt>Zahlen</dt>
    <dd>Gib das Ergebnis <strong>ohne Tausenderpunkt</strong> ein, z. B. <code>1045,50</code>. Komma oder Punkt gehen beide.</dd>
    <dt>Offene Aufgaben</dt>
    <dd>
      Überleg dir die Antwort (am besten auf Papier), deck die Musterlösung auf und bewerte dich selbst. Sei ehrlich – du
      lernst für dich.
    </dd>
  </dl>
  <p class="leise">
    <strong>„Sicher“</strong> bedeutet: mindestens zweimal hintereinander richtig. Was du falsch beantwortest, kommt öfter
    dran (Lernkartei-Prinzip).
  </p>
</section>

<section class="karte">
  <h2>Darstellung</h2>
  <div class="themen" role="radiogroup" aria-label="Farbschema">
    {#each THEMEN as [wert, name]}
      <label class="thema" class:aktiv={darstellung.thema === wert}>
        <input type="radio" name="thema" checked={darstellung.thema === wert} onchange={() => setzeThema(wert)} />
        {name}
      </label>
    {/each}
  </div>
  <p class="leise klein">Die Schriftgröße folgt der Einstellung deines Geräts bzw. Browsers (Strg + / Strg −).</p>
</section>

<section class="karte">
  <h2>Deine Daten</h2>
  <ul>
    <li>Azubox speichert Pakete und Fortschritt <strong>nur in diesem Browser</strong> auf diesem Gerät.</li>
    <li>Es gibt keine Konten, keine Werbung und kein Tracking. Nichts wird hochgeladen.</li>
    <li>
      Wenn du die Browserdaten löschst, sind auch Pakete und Fortschritt weg. Erstelle deshalb ab und zu eine
      <a href="#/fortschritt">Sicherung</a> – damit ziehst du auch auf ein neues Handy um.
    </li>
  </ul>
</section>

<style>
  section {
    margin-bottom: 1rem;
  }
  details {
    border-top: 1px solid var(--rand);
    padding: 0.4rem 0;
  }
  details:last-child {
    border-bottom: 1px solid var(--rand);
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    min-height: 40px;
    display: flex;
    align-items: center;
  }
  summary::before {
    content: '▸';
    margin-right: 0.5rem;
    transition: transform 0.15s;
  }
  details[open] summary::before {
    transform: rotate(90deg);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  ol,
  ul {
    padding-left: 1.3rem;
  }
  dt {
    font-weight: 700;
    margin-top: 0.6rem;
  }
  dd {
    margin: 0.1rem 0 0;
  }
  .themen {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }
  .thema {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0.4rem 1rem;
    border: 2px solid var(--rand);
    border-radius: var(--radius-klein);
    cursor: pointer;
    font-weight: 600;
  }
  .thema.aktiv {
    border-color: var(--akzent);
    background: var(--akzent-weich);
    color: var(--akzent);
  }
  .thema:has(input:focus-visible) {
    outline: 3px solid var(--akzent);
    outline-offset: 2px;
  }
  .thema input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
</style>
