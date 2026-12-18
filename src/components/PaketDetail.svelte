<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db, leseWert, loeschePaket } from '../lib/db';
  import { datumLang } from '../lib/datum';
  import { WURZEL, paketVerschieben, pfad } from '../lib/ordner';
  import { gehe } from '../lib/router.svelte';
  import { formatPunkte, maxPunkte } from '../lib/quiz/bewertung';
  import { lernStand } from '../lib/quiz/faellig';
  import { PRUEFUNGSARTEN, standardArt } from '../lib/quiz/noten';
  import {
    AUSWAHL_TEXT,
    EMPFOHLEN_MAX,
    RUNDE_GROESSE,
    alleAufgaben,
    auswahlEintraege,
    starteSitzung,
    type Auswahl,
    type SitzungsArt,
    type SitzungsAufgabe,
  } from '../lib/quiz/sitzung.svelte';
  import { mischen } from '../lib/quiz/mischen';
  import { paketStatistik, prozent } from '../lib/statistik';
  import Markdown from './Markdown.svelte';
  import Bestaetigung from './Bestaetigung.svelte';
  import OrdnerWahl from './OrdnerWahl.svelte';

  let { id }: { id: string } = $props();

  const eintrag = liveQuery(() => db.pakete.get(id));
  const fortschritt = liveQuery(() => db.fortschritt.where('paketId').equals(id).toArray());
  const alleOrdner = liveQuery(() => db.ordner.toArray());
  const pruefungen = liveQuery(() => db.pruefungen.where('paketId').equals(id).reverse().sortBy('zeit'));
  const rekord = liveQuery(() => leseWert(`rekord:${id}`, 0));
  const allePakete = liveQuery(() => db.pakete.toArray());
  const alleFortschritte = liveQuery(() => db.fortschritt.toArray());
  const allePruefungen = liveQuery(() => db.pruefungen.toArray());

  type Modus = SitzungsArt | 'pruefung';
  let modus = $state<Modus | null>(null);
  let auswahl = $state<Auswahl>('empfohlen');
  let aufgabenMischen = $state(true);
  let antwortenMischen = $state(true);
  let hardcore = $state(false);
  let alleVarianten = $state(false);
  let dialog = $state<'loeschen' | 'zuruecksetzen' | 'verschieben' | null>(null);

  const paket = $derived($eintrag?.paket);
  const stat = $derived($eintrag ? paketStatistik($eintrag, $fortschritt ?? []) : null);
  const gesamtPunkte = $derived(paket ? alleAufgaben(paket).reduce((s, e) => s + maxPunkte(e.aufgabe), 0) : 0);
  const stand = $derived(
    paket ? lernStand(alleAufgaben(paket).map((e) => e.aufgabe.id), $fortschritt ?? []) : { faellig: [], neu: [] },
  );
  const ort = $derived($eintrag && $alleOrdner ? pfad($alleOrdner, $eintrag.ordnerId) : []);
  const gewaehlterModus = $derived<Modus>(modus ?? (paket?.modus === 'pruefung' ? 'pruefung' : 'abfrage'));

  /** Andere Pakete derselben Gruppe (Varianten), inklusive diesem */
  const varianten = $derived(
    paket?.gruppe
      ? ($allePakete ?? [])
          .filter((p) => p.paket.gruppe === paket.gruppe)
          .sort((a, b) => (a.paket.variante ?? a.titel).localeCompare(b.paket.variante ?? b.titel, 'de', { numeric: true }))
      : [],
  );
  const mitVarianten = $derived(alleVarianten && varianten.length > 1);

  /** Aufgaben für eine Auswahl – auf Wunsch über alle Varianten, gleiche Fragen nur einmal. */
  function eintraegeFuer(a: Auswahl): SitzungsAufgabe[] {
    if (!paket) return [];
    if (!mitVarianten) return auswahlEintraege(paket, a, $fortschritt ?? []);
    const gesehen = new Set<string>();
    let liste = varianten
      .flatMap((v) => auswahlEintraege(v.paket, a === 'runde' ? 'alle' : a, $alleFortschritte ?? []))
      .filter((e) => {
        const schluessel = `${e.aufgabe.typ}|${e.aufgabe.frage.trim().toLowerCase()}`;
        if (gesehen.has(schluessel)) return false;
        gesehen.add(schluessel);
        return true;
      });
    if (a === 'runde') liste = mischen(liste).slice(0, RUNDE_GROESSE);
    if (a === 'empfohlen') liste = liste.slice(0, EMPFOHLEN_MAX);
    return liste;
  }

  const anzahl = $derived.by(() => {
    // Abhängigkeiten für die Neuberechnung
    void [$fortschritt, $alleFortschritte, mitVarianten, varianten];
    if (!paket) return { empfohlen: 0, runde: 0, fehler: 0, alle: 0 };
    return {
      empfohlen: eintraegeFuer('empfohlen').length,
      runde: mitVarianten ? Math.min(RUNDE_GROESSE, eintraegeFuer('alle').length) : Math.min(RUNDE_GROESSE, stat?.gesamt ?? 0),
      fehler: eintraegeFuer('fehler').length,
      alle: eintraegeFuer('alle').length,
    };
  });

  /** Für „Zufällige Variante“: bevorzugt die, die du am seltensten als Prüfung geschrieben hast. */
  function zufaelligeVariante(): string {
    const zaehler = new Map(varianten.map((v) => [v.id, 0]));
    for (const e of $allePruefungen ?? []) if (zaehler.has(e.paketId)) zaehler.set(e.paketId, zaehler.get(e.paketId)! + 1);
    const wenigste = Math.min(...zaehler.values());
    const kandidaten = varianten.filter((v) => zaehler.get(v.id) === wenigste);
    return mischen(kandidaten)[0]?.id ?? id;
  }

  $effect(() => {
    // Nicht auf einer leeren Auswahl stehen bleiben
    if (anzahl[auswahl] === 0 && $fortschritt !== undefined) auswahl = anzahl.empfohlen > 0 ? 'empfohlen' : 'runde';
  });

  const AUSWAHLEN: Auswahl[] = ['empfohlen', 'runde', 'fehler', 'alle'];

  const HINWEIS: Record<Auswahl, string> = {
    empfohlen: `Fälliges und Neues, höchstens ${EMPFOHLEN_MAX}`,
    runde: 'ca. 5 Minuten, bevorzugt was du noch nicht kannst',
    fehler: 'zuletzt falsch oder nur teilweise richtig',
    alle: 'das ganze Paket',
  };

  function starten() {
    if (!paket || gewaehlterModus === 'pruefung') return;
    const art = gewaehlterModus;
    const ok = starteSitzung({
      art,
      bezeichnung: AUSWAHL_TEXT[auswahl] + (mitVarianten ? ' · alle Varianten' : ''),
      rueckweg: ['paket', id],
      eintraege: eintraegeFuer(auswahl),
      aufgabenMischen: aufgabenMischen || auswahl === 'runde',
      antwortenMischen,
      hardcore: art === 'abfrage' && hardcore,
    });
    if (ok) gehe(art === 'karten' ? 'karten' : 'abfrage');
  }

  async function bestaetigt() {
    if (dialog === 'loeschen') {
      const zurueck = $eintrag?.ordnerId ?? WURZEL;
      await loeschePaket(id);
      gehe(...(zurueck === WURZEL ? [''] : ['ordner', zurueck]));
    } else if (dialog === 'zuruecksetzen') {
      await db.fortschritt.where('paketId').equals(id).delete();
    }
    dialog = null;
  }

  function datum(iso: string): string {
    const [j, m, t] = iso.split('-');
    return `${t}.${m}.${j}`;
  }

  const MODI: { wert: Modus; name: string; text: string; symbol: string }[] = [
    { wert: 'abfrage', name: 'Abfrage', text: 'Frage – Antwort – Auflösung, wie im Chat', symbol: '💬' },
    { wert: 'karten', name: 'Karteikarten', text: 'Frage lesen, umdrehen, selbst einschätzen', symbol: '🗂️' },
    { wert: 'pruefung', name: 'Prüfung', text: 'Kurzarbeit, Schulaufgabe oder IHK – mit Zeit und Note', symbol: '⏱️' },
  ];
</script>

<nav class="brotkrumen" aria-label="Ordnerpfad">
  <a href="#/">Bibliothek</a>
  {#each ort as o (o.id)}
    <span aria-hidden="true">›</span>
    <a href="#/ordner/{o.id}">{o.name}</a>
  {/each}
</nav>

{#if $eintrag === undefined && $fortschritt === undefined}
  <p class="leise">Lade …</p>
{:else if !$eintrag || !paket || !stat}
  <div class="karte">
    <h1>Paket nicht gefunden</h1>
    <p>Dieses Lernpaket ist nicht (mehr) in deiner Bibliothek.</p>
  </div>
{:else}
  <header class="kopf">
    <h1>{paket.titel}</h1>
    {#if paket.beschreibung}
      <Markdown text={paket.beschreibung} />
    {/if}
  </header>

  {#if varianten.length > 1}
    <section class="varianten" aria-labelledby="varianten-titel">
      <h2 id="varianten-titel" class="klein leise">Varianten ({varianten.length})</h2>
      <div class="varianten-liste">
        {#each varianten as v (v.id)}
          {@const vs = paketStatistik(v, $alleFortschritte ?? [])}
          <a class="variante" class:aktiv={v.id === id} href="#/paket/{encodeURIComponent(v.id)}" aria-current={v.id === id ? 'page' : undefined}>
            <strong>{v.paket.variante ?? v.titel}</strong>
            <span class="klein leise">{vs.gesamt} Aufg. · {prozent(vs.sicher, vs.gesamt)} % sicher</span>
          </a>
        {/each}
      </div>
    </section>
  {/if}

  <section class="karte stand" aria-labelledby="stand-titel">
    <h2 id="stand-titel" class="nur-screenreader">Dein Stand</h2>
    <div class="zahlen">
      <div><strong>{prozent(stat.sicher, stat.gesamt)} %</strong><span class="leise klein">sicher</span></div>
      <div><strong>{stat.bearbeitet}/{stat.gesamt}</strong><span class="leise klein">bearbeitet</span></div>
      <div><strong>{stand.faellig.length}</strong><span class="leise klein">heute fällig</span></div>
    </div>
    <span class="balken" aria-hidden="true">
      <span class="sicher" style:width="{prozent(stat.sicher, stat.gesamt)}%"></span>
      <span class="bearbeitet" style:width="{prozent(stat.bearbeitet - stat.sicher, stat.gesamt)}%"></span>
    </span>
  </section>

  <section aria-labelledby="modus-titel">
    <h2 id="modus-titel">Wie willst du lernen?</h2>
    <div class="modi" role="radiogroup" aria-label="Lernmodus">
      {#each MODI as m (m.wert)}
        <button
          class="modus"
          class:aktiv={gewaehlterModus === m.wert}
          type="button"
          role="radio"
          aria-checked={gewaehlterModus === m.wert}
          onclick={() => (modus = m.wert)}
        >
          <span class="symbol" aria-hidden="true">{m.symbol}</span>
          <strong>{m.name}</strong>
          <span class="leise klein">{m.text}</span>
        </button>
      {/each}
    </div>

    <div class="karte optionen">
      {#if gewaehlterModus === 'pruefung'}
        {@const art = PRUEFUNGSARTEN[standardArt(paket)]}
        <p>
          Simuliert eine echte Prüfung: alle {stat.gesamt} Aufgaben ({formatPunkte(gesamtPunkte)} Punkte), ohne Zeitdruck
          oder freiwillig mit Zeitlimit (Vorschlag {paket.dauerMinuten ?? art.dauerMinuten} Minuten), Pause möglich. Auswertung mit Note und Musterlösungen erst nach der
          Abgabe.
        </p>
        {#if paket.modus !== 'pruefung'}
          <p class="leise klein">Dieses Paket ist eigentlich für die Abfrage gedacht. Als Prüfung geht es trotzdem.</p>
        {/if}
        <a class="knopf primaer breit" href="#/pruefung/{encodeURIComponent(id)}">
          {varianten.length > 1 ? `Diese Variante (${paket.variante ?? paket.titel}) prüfen` : 'Weiter zur Prüfung'}
        </a>
        {#if varianten.length > 1}
          <button class="knopf breit zufall" type="button" onclick={() => gehe('pruefung', zufaelligeVariante())}>
            🎲 Zufällige Variante – wie in der echten Prüfung
          </button>
        {/if}
        {#if ($pruefungen ?? []).length > 0}
          <div class="verlauf">
            <h3 class="klein leise">Deine letzten Ergebnisse</h3>
            <ul>
              {#each ($pruefungen ?? []).slice(0, 5) as e (e.nr)}
                <li>
                  <span>{datumLang(e.zeit)}</span>
                  <span>{PRUEFUNGSARTEN[e.art].name}</span>
                  <strong>{Math.round(e.prozent)} % · Note {e.note}</strong>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      {:else}
        <fieldset>
          <legend class="nur-screenreader">Welche Aufgaben?</legend>
          {#each AUSWAHLEN as a (a)}
            <label class="option" class:aus={anzahl[a] === 0}>
              <input type="radio" bind:group={auswahl} value={a} disabled={anzahl[a] === 0} />
              <span>
                <strong>{AUSWAHL_TEXT[a]}</strong> <span class="chip">{anzahl[a]}</span><br />
                <span class="leise klein">
                  {a === 'empfohlen' && anzahl[a] === 0 ? 'Heute ist nichts fällig 🎉' : a === 'fehler' && anzahl[a] === 0 ? 'Keine Fehler offen 👍' : HINWEIS[a]}
                </span>
              </span>
            </label>
          {/each}
        </fieldset>
        <div class="schalter">
          <label><input type="checkbox" bind:checked={aufgabenMischen} /> Reihenfolge der Aufgaben mischen</label>
          <label><input type="checkbox" bind:checked={antwortenMischen} /> Antwortmöglichkeiten mischen</label>
          {#if varianten.length > 1}
            <label><input type="checkbox" bind:checked={alleVarianten} /> Alle {varianten.length} Varianten zusammen (gleiche Fragen nur einmal)</label>
          {/if}
          {#if gewaehlterModus === 'abfrage'}
            <label class="hardcore" class:an={hardcore}>
              <input type="checkbox" bind:checked={hardcore} />
              <span>
                <strong>Hardcore-Modus 💀</strong><br />
                <span class="leise klein">
                  Keine Tipps. Ein Fehler – und die Runde beginnt von vorn.{#if ($rekord ?? 0) > 0}
                    Dein Rekord: <strong>{$rekord} in Folge</strong>.{/if}
                </span>
              </span>
            </label>
          {/if}
        </div>
        <button class="knopf primaer breit" type="button" onclick={starten} disabled={anzahl[auswahl] === 0}>
          {gewaehlterModus === 'karten' ? 'Karteikarten starten' : hardcore ? 'Hardcore starten' : 'Abfrage starten'}
        </button>
      {/if}
    </div>
  </section>

  <details class="details">
    <summary>Über dieses Paket</summary>
    <dl>
      <dt>Ordner</dt>
      <dd>
        {ort.length ? ort.map((o) => o.name).join(' › ') : 'Bibliothek'}
        <button class="knopf text klein" type="button" onclick={() => (dialog = 'verschieben')}>Verschieben</button>
      </dd>
      <dt>Fach / Thema</dt>
      <dd>{paket.fach} · {paket.thema}{paket.lernfeld ? ` · ${paket.lernfeld}` : ''}</dd>
      <dt>Version</dt>
      <dd>{paket.version}</dd>
      <dt>Erstellt</dt>
      <dd>{datum(paket.erstellt)}</dd>
      {#if paket.autor}<dt>Autor</dt>
        <dd>{paket.autor}</dd>{/if}
      {#if paket.quelle}<dt>Quelle</dt>
        <dd>{paket.quelle}</dd>{/if}
      <dt>Paket-ID</dt>
      <dd><code>{paket.id}</code></dd>
    </dl>
    <div class="gefahrzone">
      <button class="knopf gefahr" type="button" onclick={() => (dialog = 'zuruecksetzen')} disabled={stat.bearbeitet === 0}>
        Fortschritt zurücksetzen
      </button>
      <button class="knopf gefahr" type="button" onclick={() => (dialog = 'loeschen')}>Paket löschen</button>
    </div>
  </details>

  {#if dialog === 'verschieben'}
    <OrdnerWahl
      titel="„{paket.titel}“ verschieben nach …"
      ordner={$alleOrdner ?? []}
      aktuell={$eintrag.ordnerId}
      onwahl={async (ziel) => {
        await paketVerschieben(id, ziel);
        dialog = null;
      }}
      onabbrechen={() => (dialog = null)}
    />
  {:else if dialog}
    <Bestaetigung
      titel={dialog === 'loeschen' ? 'Paket löschen?' : 'Fortschritt zurücksetzen?'}
      text={dialog === 'loeschen'
        ? `„${paket.titel}“ und dein Fortschritt darin werden von diesem Gerät gelöscht.`
        : 'Dein Lernstand in diesem Paket wird auf null gesetzt. Deine Statistik bleibt erhalten.'}
      knopf={dialog === 'loeschen' ? 'Löschen' : 'Zurücksetzen'}
      onja={bestaetigt}
      onnein={() => (dialog = null)}
    />
  {/if}
{/if}

<style>
  .brotkrumen {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: center;
    font-size: 0.9rem;
    margin-bottom: 0.25rem;
  }
  .brotkrumen a {
    color: var(--text-2);
    text-decoration: none;
    padding: 0.35rem 0;
  }
  .brotkrumen a:hover {
    color: var(--akzent);
  }
  .kopf {
    margin-bottom: 1rem;
  }
  .varianten h2 {
    margin-bottom: 0.4rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .varianten-liste {
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
    padding-bottom: 0.25rem;
  }
  .variante {
    flex: none;
    display: grid;
    gap: 0.1rem;
    padding: 0.5rem 0.85rem;
    min-height: 44px;
    border: 2px solid var(--rand);
    border-radius: var(--radius-klein);
    background: var(--flaeche);
    color: inherit;
    text-decoration: none;
  }
  .variante:hover {
    border-color: var(--akzent);
  }
  .variante.aktiv {
    border-color: var(--akzent);
    background: var(--akzent-weich);
  }
  .zufall {
    margin-top: 0.5rem;
  }
  section {
    margin-bottom: 1.25rem;
  }
  .zahlen {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }
  .zahlen div {
    display: grid;
  }
  .zahlen strong {
    font-size: 1.35rem;
  }
  .modi {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }
  .modus {
    font: inherit;
    color: inherit;
    text-align: left;
    display: grid;
    gap: 0.2rem;
    align-content: start;
    padding: 0.8rem 0.9rem;
    background: var(--flaeche);
    border: 2px solid var(--rand);
    border-radius: var(--radius);
    cursor: pointer;
    min-height: 44px;
  }
  .modus:hover {
    border-color: color-mix(in srgb, var(--akzent) 60%, var(--rand));
  }
  .modus.aktiv {
    border-color: var(--akzent);
    background: var(--akzent-weich);
  }
  .modus .symbol {
    font-size: 1.4rem;
  }
  @media (max-width: 560px) {
    .modi {
      grid-template-columns: 1fr;
    }
    .modus {
      grid-template-columns: auto 1fr;
      column-gap: 0.75rem;
      align-items: center;
    }
    .modus .symbol {
      grid-row: span 2;
    }
  }
  .optionen p {
    margin-bottom: 0.75rem;
  }
  fieldset {
    border: 0;
    padding: 0;
    margin: 0 0 0.75rem;
    display: grid;
    gap: 0.5rem;
  }
  .option {
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--rand);
    border-radius: var(--radius-klein);
    cursor: pointer;
    min-height: 44px;
  }
  .option:has(input:checked) {
    border-color: var(--akzent);
    background: var(--akzent-weich);
  }
  .option.aus {
    opacity: 0.6;
    cursor: default;
  }
  .option input,
  .schalter input {
    margin-top: 0.3rem;
    accent-color: var(--akzent);
    width: 1.1rem;
    height: 1.1rem;
    flex: none;
  }
  .schalter {
    display: grid;
    gap: 0.4rem;
    margin-bottom: 1rem;
  }
  .schalter label {
    display: flex;
    align-items: flex-start;
    gap: 0.6rem;
    min-height: 36px;
    cursor: pointer;
  }
  .hardcore {
    margin-top: 0.4rem;
    padding: 0.6rem 0.75rem;
    border: 1px dashed var(--rand);
    border-radius: var(--radius-klein);
  }
  .hardcore.an {
    border: 2px solid var(--schlecht);
    background: var(--schlecht-weich);
  }
  .hardcore input {
    accent-color: var(--schlecht);
  }
  .verlauf {
    margin-top: 1rem;
  }
  .verlauf ul {
    list-style: none;
    padding: 0;
    margin: 0.3rem 0 0;
    display: grid;
    gap: 0.25rem;
  }
  .verlauf li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 0.75rem;
    font-size: 0.92rem;
    font-variant-numeric: tabular-nums;
  }
  .details {
    margin-top: 1.5rem;
  }
  .details summary {
    cursor: pointer;
    font-weight: 600;
    padding: 0.5rem 0;
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.3rem 1rem;
    margin: 0.5rem 0 1rem;
    align-items: baseline;
  }
  dt {
    color: var(--text-2);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .gefahrzone {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
