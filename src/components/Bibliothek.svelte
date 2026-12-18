<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db, type GespeichertesPaket, type Ordner } from '../lib/db';
  import { importiereDatei, importiereText, type ImportErgebnis } from '../lib/import';
  import {
    WURZEL,
    kinder,
    nachfahren,
    ordnerAnlegen,
    ordnerLoeschen,
    ordnerUmbenennen,
    ordnerVerschieben,
    paketeUnter,
    pfad,
  } from '../lib/ordner';
  import { gehe } from '../lib/router.svelte';
  import { paketStatistik, prozent, summeStatistik } from '../lib/statistik';
  import beispielText from '../../beispiele/beispiel-wiso.lern.json?raw';
  import Tagesleiste from './Tagesleiste.svelte';
  import NameDialog from './NameDialog.svelte';
  import OrdnerWahl from './OrdnerWahl.svelte';
  import Bestaetigung from './Bestaetigung.svelte';

  let { ordnerId = WURZEL }: { ordnerId?: string } = $props();

  const pakete = liveQuery(() => db.pakete.toArray());
  const alleOrdner = liveQuery(() => db.ordner.toArray());
  const fortschritt = liveQuery(() => db.fortschritt.toArray());

  let ergebnisse = $state<ImportErgebnis[]>([]);
  let laedt = $state(false);
  let ziehen = $state(false);
  let dialog = $state<'neu' | 'umbenennen' | 'verschieben' | 'loeschen' | null>(null);
  let dateiwahl: HTMLInputElement;

  const ordnerListe = $derived(($alleOrdner ?? []) as Ordner[]);
  const dieser = $derived(ordnerListe.find((o) => o.id === ordnerId));
  const brotkrumen = $derived(ordnerId === WURZEL ? [] : pfad(ordnerListe, ordnerId));
  const unterordner = $derived(kinder(ordnerListe, ordnerId));
  const hierPakete = $derived(
    (($pakete ?? []) as GespeichertesPaket[])
      .filter((p) => p.ordnerId === ordnerId)
      .sort((a, b) =>
        // Varianten einer Gruppe stehen nebeneinander
        (a.paket.gruppe ?? a.titel).localeCompare(b.paket.gruppe ?? b.titel, 'de', { numeric: true }) ||
        (a.paket.variante ?? a.titel).localeCompare(b.paket.variante ?? b.titel, 'de', { numeric: true }),
      ),
  );
  const nichtGefunden = $derived(ordnerId !== WURZEL && $alleOrdner !== undefined && !dieser);
  const leer = $derived(unterordner.length === 0 && hierPakete.length === 0);

  function statistikFuer(liste: GespeichertesPaket[]) {
    return summeStatistik(liste.map((p) => paketStatistik(p, $fortschritt ?? [])));
  }

  async function importiere(dateien: FileList | File[] | null) {
    if (!dateien || dateien.length === 0) return;
    laedt = true;
    const neu: ImportErgebnis[] = [];
    // Auf oberster Ebene automatisch nach Fach › Thema einsortieren, sonst in den offenen Ordner
    const ziel = ordnerId === WURZEL ? undefined : ordnerId;
    for (const datei of Array.from(dateien)) neu.push(await importiereDatei(datei, ziel));
    ergebnisse = neu;
    laedt = false;
  }

  async function beispielLaden() {
    laedt = true;
    ergebnisse = [await importiereText(beispielText, 'Beispielpaket', undefined, ordnerId === WURZEL ? undefined : ordnerId)];
    laedt = false;
  }

  function hatDateien(e: DragEvent) {
    return Array.from(e.dataTransfer?.types ?? []).includes('Files');
  }

  function meldungsArt(e: ImportErgebnis): 'gut' | 'teil' | 'schlecht' {
    if (e.art === 'neu' || e.art === 'aktualisiert') return 'gut';
    if (e.art === 'unveraendert') return 'teil';
    return 'schlecht';
  }

  function ortVon(id: string): string {
    const p = ($pakete ?? []).find((x) => x.id === id);
    if (!p) return '';
    const kette = pfad(ordnerListe, p.ordnerId).map((o) => o.name);
    return kette.length ? kette.join(' › ') : 'Bibliothek';
  }

  async function loeschenBestaetigt() {
    const eltern = dieser?.elternId ?? WURZEL;
    await ordnerLoeschen(ordnerId);
    dialog = null;
    gehe(...(eltern === WURZEL ? [''] : ['ordner', eltern]));
  }
</script>

<svelte:window
  ondragover={(e) => {
    if (!hatDateien(e)) return;
    e.preventDefault();
    ziehen = true;
  }}
  ondragleave={(e) => {
    if (e.relatedTarget === null) ziehen = false;
  }}
  ondrop={(e) => {
    if (!hatDateien(e)) return;
    e.preventDefault();
    ziehen = false;
    importiere(e.dataTransfer?.files ?? null);
  }}
/>

<input
  bind:this={dateiwahl}
  class="nur-screenreader"
  type="file"
  accept=".json,application/json"
  multiple
  tabindex="-1"
  aria-hidden="true"
  onchange={(e) => {
    importiere(e.currentTarget.files);
    e.currentTarget.value = '';
  }}
/>

{#if nichtGefunden}
  <div class="karte">
    <h1>Ordner nicht gefunden</h1>
    <p>Diesen Ordner gibt es nicht mehr.</p>
    <a class="knopf primaer" href="#/">Zur Bibliothek</a>
  </div>
{:else}
  {#if ordnerId === WURZEL}
    <Tagesleiste />
  {:else}
    <nav class="brotkrumen" aria-label="Ordnerpfad">
      <a href="#/">Bibliothek</a>
      {#each brotkrumen.slice(0, -1) as o (o.id)}
        <span aria-hidden="true">›</span>
        <a href="#/ordner/{o.id}">{o.name}</a>
      {/each}
    </nav>
  {/if}

  <div class="titelzeile">
    <h1>{dieser ? `📁 ${dieser.name}` : 'Deine Bibliothek'}</h1>
    <div class="knoepfe">
      <button class="knopf primaer" type="button" onclick={() => dateiwahl.click()} disabled={laedt}>
        <span aria-hidden="true">＋</span> Paket hinzufügen
      </button>
      <button class="knopf" type="button" onclick={() => (dialog = 'neu')}>
        <span aria-hidden="true">📁</span> Neuer Ordner
      </button>
    </div>
  </div>

  {#if dieser}
    <div class="ordner-aktionen">
      <button class="knopf text klein" type="button" onclick={() => (dialog = 'umbenennen')}>Umbenennen</button>
      <button class="knopf text klein" type="button" onclick={() => (dialog = 'verschieben')}>Verschieben</button>
      <button class="knopf text klein gefahr" type="button" onclick={() => (dialog = 'loeschen')}>Ordner löschen</button>
    </div>
  {/if}

  <div class="ergebnisse" aria-live="polite">
    {#each ergebnisse as e (e.datei + e.art)}
      <div class="meldung {meldungsArt(e)}">
        {#if e.art === 'neu'}
          <strong>✓ „{e.titel}“ hinzugefügt</strong> <span class="leise">in {ortVon(e.id)}.</span>
          <a href="#/paket/{encodeURIComponent(e.id)}">Jetzt lernen →</a>
        {:else if e.art === 'aktualisiert'}
          <strong>✓ „{e.titel}“ aktualisiert</strong> (Version {e.von} → {e.nach}). Dein Fortschritt bleibt erhalten.
        {:else if e.art === 'unveraendert'}
          <strong>„{e.titel}“ ist schon in deiner Bibliothek</strong> (gleiche Version).
        {:else if e.art === 'aelter'}
          <strong>✗ „{e.titel}“ nicht übernommen:</strong> Du hast schon die neuere Version {e.vorhanden}, die Datei hat
          Version {e.neu}.
        {:else}
          <strong>✗ {e.datei} konnte nicht importiert werden:</strong>
          <ul>
            {#each e.fehler as f}
              <li>{f}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {/each}
    {#if ergebnisse.length > 0}
      <button class="knopf text klein" type="button" onclick={() => (ergebnisse = [])}>Meldungen ausblenden</button>
    {/if}
  </div>

  {#if $pakete === undefined || $alleOrdner === undefined}
    <p class="leise">Lade …</p>
  {:else if ordnerId === WURZEL && $pakete.length === 0 && ordnerListe.length === 0}
    <section class="karte willkommen">
      <h2>Willkommen bei Azubox 👋</h2>
      <p>
        Hier landen deine <strong>Lernpakete</strong> – Dateien mit der Endung <code>.lern.json</code>, die du z. B. per
        Messenger, E-Mail oder aus dem Wiki bekommst.
      </p>
      <ol>
        <li>Speichere die Datei auf deinem Gerät.</li>
        <li>Tippe auf <strong>„Paket hinzufügen“</strong>. Azubox sortiert es automatisch in den Ordner seines Fachs.</li>
        <li>Paket antippen und auswählen: Abfrage, Karteikarten oder Prüfung.</li>
      </ol>
      <p class="leise klein">Alles bleibt auf deinem Gerät. Kein Konto, kein Upload.</p>
      <div class="knoepfe">
        <button class="knopf primaer" type="button" onclick={() => dateiwahl.click()} disabled={laedt}>Paket hinzufügen</button>
        <button class="knopf" type="button" onclick={beispielLaden} disabled={laedt}>Beispielpaket ausprobieren</button>
      </div>
    </section>
  {:else}
    {#if unterordner.length > 0}
      <ul class="raster" aria-label="Ordner">
        {#each unterordner as o (o.id)}
          {@const inhalt = paketeUnter(ordnerListe, $pakete, o.id)}
          {@const s = statistikFuer(inhalt)}
          {@const anzahlUnter = kinder(ordnerListe, o.id).length}
          <li>
            <a class="karte ordner" href="#/ordner/{o.id}">
              <span class="ordner-name"><span aria-hidden="true">📁</span> {o.name}</span>
              <span class="leise klein">
                {inhalt.length}
                {inhalt.length === 1 ? 'Paket' : 'Pakete'}{anzahlUnter > 0 ? ` · ${anzahlUnter} ${anzahlUnter === 1 ? 'Unterordner' : 'Unterordner'}` : ''}
              </span>
              {#if s.gesamt > 0}
                <span class="balken" aria-hidden="true">
                  <span class="sicher" style:width="{prozent(s.sicher, s.gesamt)}%"></span>
                  <span class="bearbeitet" style:width="{prozent(s.bearbeitet - s.sicher, s.gesamt)}%"></span>
                </span>
                <span class="leise klein">{prozent(s.sicher, s.gesamt)} % sicher</span>
              {/if}
            </a>
          </li>
        {/each}
      </ul>
    {/if}

    {#if hierPakete.length > 0}
      <ul class="liste" aria-label="Lernpakete">
        {#each hierPakete as p (p.id)}
          {@const s = paketStatistik(p, $fortschritt ?? [])}
          <li>
            <a class="karte paket" href="#/paket/{encodeURIComponent(p.id)}">
              <span class="paket-titel">{p.titel}</span>
              <span class="infos">
                <span class="chip" class:akzent={p.modus === 'pruefung'}>{p.modus === 'pruefung' ? 'Prüfung' : 'Abfrage'}</span>
                {#if p.paket.variante}<span class="chip akzent">Variante {p.paket.variante}</span>{/if}
                <span class="chip">{p.anzahlAufgaben} Aufgaben</span>
                {#if p.paket.dauerMinuten}<span class="chip">{p.paket.dauerMinuten} Min.</span>{/if}
              </span>
              <span class="balken" aria-hidden="true">
                <span class="sicher" style:width="{prozent(s.sicher, s.gesamt)}%"></span>
                <span class="bearbeitet" style:width="{prozent(s.bearbeitet - s.sicher, s.gesamt)}%"></span>
              </span>
              <span class="leise klein">
                {#if s.bearbeitet === 0}
                  Noch nicht begonnen
                {:else}
                  {prozent(s.sicher, s.gesamt)} % sicher · {s.bearbeitet} von {s.gesamt} bearbeitet
                {/if}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}

    {#if leer}
      <div class="karte leer">
        <p><strong>Dieser Ordner ist noch leer.</strong></p>
        <p class="leise">Füge hier ein Lernpaket hinzu oder lege einen Unterordner an, z. B. für ein Lernfeld.</p>
      </div>
    {/if}

    <p class="leise klein tipp">
      {ordnerId === WURZEL
        ? 'Tipp: Neue Pakete landen automatisch im Ordner ihres Fachs. Am Computer kannst du Dateien auch ins Fenster ziehen.'
        : 'Tipp: Pakete, die du hier hinzufügst, landen direkt in diesem Ordner.'}
      {#if ordnerId === WURZEL}
        <button class="knopf text klein" type="button" onclick={beispielLaden} disabled={laedt}>Beispielpaket laden</button>
      {/if}
    </p>
  {/if}
{/if}

{#if ziehen}
  <div class="ablage" aria-hidden="true">
    <div>Loslassen, um das Lernpaket {dieser ? `in „${dieser.name}“ ` : ''}hinzuzufügen</div>
  </div>
{/if}

{#if dialog === 'neu'}
  <NameDialog
    titel={dieser ? `Neuer Unterordner in „${dieser.name}“` : 'Neuer Ordner'}
    knopf="Anlegen"
    onok={async (name) => {
      await ordnerAnlegen(name, ordnerId);
      dialog = null;
    }}
    onabbrechen={() => (dialog = null)}
  />
{:else if dialog === 'umbenennen' && dieser}
  <NameDialog
    titel="Ordner umbenennen"
    knopf="Speichern"
    start={dieser.name}
    onok={async (name) => {
      await ordnerUmbenennen(ordnerId, name);
      dialog = null;
    }}
    onabbrechen={() => (dialog = null)}
  />
{:else if dialog === 'verschieben' && dieser}
  <OrdnerWahl
    titel="„{dieser.name}“ verschieben nach …"
    ordner={ordnerListe}
    aktuell={dieser.elternId}
    ausschliessen={nachfahren(ordnerListe, ordnerId)}
    onwahl={async (ziel) => {
      await ordnerVerschieben(ordnerId, ziel);
      dialog = null;
    }}
    onabbrechen={() => (dialog = null)}
  />
{:else if dialog === 'loeschen' && dieser}
  <Bestaetigung
    titel="Ordner „{dieser.name}“ löschen?"
    text="Nur der Ordner wird gelöscht. Pakete und Unterordner darin wandern eine Ebene nach oben."
    knopf="Ordner löschen"
    onja={loeschenBestaetigt}
    onnein={() => (dialog = null)}
  />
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
  .titelzeile {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin: 0.25rem 0 0.75rem;
  }
  .titelzeile h1 {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .knoepfe {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .ordner-aktionen {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin: -0.5rem 0 0.75rem -0.6rem;
  }
  .ergebnisse {
    display: grid;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }
  .ergebnisse:empty {
    display: none;
  }
  .ergebnisse > button {
    justify-self: start;
  }
  .willkommen ol {
    padding-left: 1.3rem;
  }
  .willkommen .knoepfe {
    margin-top: 1rem;
  }
  .raster {
    list-style: none;
    margin: 0 0 1rem;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
    gap: 0.6rem;
  }
  .liste {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.6rem;
  }
  .ordner,
  .paket {
    display: grid;
    gap: 0.45rem;
    color: inherit;
    text-decoration: none;
    transition: border-color 0.15s;
    height: 100%;
    align-content: start;
  }
  .ordner:hover,
  .paket:hover {
    border-color: var(--akzent);
  }
  .ordner {
    background: var(--akzent-weich);
    border-color: transparent;
  }
  .ordner-name {
    font-weight: 700;
    font-size: 1.05rem;
    overflow-wrap: anywhere;
  }
  .paket-titel {
    font-weight: 700;
    font-size: 1.05rem;
  }
  .infos {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .leer p {
    margin: 0;
  }
  .tipp {
    margin-top: 1.5rem;
  }
  .ablage {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--akzent) 18%, transparent);
    backdrop-filter: blur(2px);
    pointer-events: none;
  }
  .ablage div {
    background: var(--flaeche);
    border: 3px dashed var(--akzent);
    border-radius: var(--radius);
    padding: 2rem 2.5rem;
    font-weight: 700;
    font-size: 1.1rem;
    max-width: calc(100% - 2rem);
    text-align: center;
  }
</style>
