<script lang="ts">
  import { liveQuery } from 'dexie';
  import { STANDARD_TAGESZIEL, db, leseWert, setzeWert } from '../lib/db';
  import { datumLang, tagPlus, tagSchluessel, wochenStart } from '../lib/datum';
  import { PRUEFUNGSARTEN } from '../lib/quiz/noten';
  import { sicherungEinspielen, sicherungHerunterladen, sicherungLesen, sicherungsInfo, type Sicherung } from '../lib/sicherung';
  import { paketStatistik, prozent, serie, summeStatistik, wochenVerlauf, zeitraum } from '../lib/statistik';
  import Ring from './Ring.svelte';
  import VerlaufDiagramm from './VerlaufDiagramm.svelte';
  import Bestaetigung from './Bestaetigung.svelte';

  const antworten = liveQuery(() => db.antworten.toArray());
  const pakete = liveQuery(() => db.pakete.toArray());
  const fortschritt = liveQuery(() => db.fortschritt.toArray());
  const pruefungen = liveQuery(() => db.pruefungen.orderBy('zeit').reverse().toArray());
  const ziel = liveQuery(() => leseWert('tagesziel', STANDARD_TAGESZIEL));
  const letzteSicherung = liveQuery(() => leseWert<number | null>('letzteSicherung', null));

  const heute = tagSchluessel();
  let zeitraumWahl = $state<'heute' | 'woche' | 'gesamt'>('heute');
  let sicherungsMeldung = $state<{ art: 'gut' | 'schlecht'; text: string } | null>(null);
  // raw: IndexedDB kann keine Svelte-Proxys speichern
  let einspielen = $state.raw<Sicherung | null>(null);
  let dateiwahl: HTMLInputElement;

  const liste = $derived($antworten ?? []);
  const titel = $derived(new Map(($pakete ?? []).map((p) => [p.id, p.titel])));
  const lernserie = $derived(serie(liste.map((a) => a.tag), heute));
  const tag = $derived(zeitraum(liste, heute, heute));
  const woche = $derived(zeitraum(liste, wochenStart(heute), tagPlus(wochenStart(heute), 6)));
  const gesamt = $derived(zeitraum(liste, '0000-00-00', '9999-99-99'));
  const bibliothek = $derived(summeStatistik(($pakete ?? []).map((p) => paketStatistik(p, $fortschritt ?? []))));
  const verlauf = $derived(wochenVerlauf(liste, 8, heute));
  const gewaehlt = $derived(zeitraumWahl === 'heute' ? tag : zeitraumWahl === 'woche' ? woche : gesamt);
  const zeilen = $derived(
    [...gewaehlt.proPaket.entries()]
      .map(([id, z]) => ({ id, titel: titel.get(id) ?? 'Gelöschtes Paket', ...z }))
      .sort((a, b) => b.anzahl - a.anzahl),
  );
  const sicherungAlt = $derived(
    liste.length > 0 && ($letzteSicherung === null || Date.now() - ($letzteSicherung ?? 0) > 14 * 86_400_000),
  );

  async function herunterladen() {
    try {
      await sicherungHerunterladen();
      sicherungsMeldung = { art: 'gut', text: 'Sicherung erstellt. Speichere die Datei z. B. in deiner Cloud oder schick sie dir selbst.' };
    } catch {
      sicherungsMeldung = { art: 'schlecht', text: 'Die Sicherung konnte nicht erstellt werden.' };
    }
  }

  async function dateiGewaehlt(datei: File | undefined) {
    if (!datei) return;
    const e = await sicherungLesen(datei);
    if (e.ok) einspielen = e.sicherung;
    else sicherungsMeldung = { art: 'schlecht', text: e.fehler };
  }

  async function einspielenBestaetigt() {
    if (!einspielen) return;
    try {
      await sicherungEinspielen(einspielen);
      sicherungsMeldung = { art: 'gut', text: 'Sicherung eingespielt. Willkommen zurück!' };
    } catch {
      sicherungsMeldung = { art: 'schlecht', text: 'Die Sicherung konnte nicht eingespielt werden. Deine bisherigen Daten sind unverändert.' };
    }
    einspielen = null;
  }
</script>

<h1>Dein Fortschritt</h1>

<section class="kacheln" aria-label="Überblick">
  <div class="karte kachel">
    <Ring wert={tag.anzahl} max={$ziel ?? STANDARD_TAGESZIEL} />
    <div><strong>{tag.anzahl}</strong><span class="leise klein">heute (Ziel {$ziel ?? STANDARD_TAGESZIEL})</span></div>
  </div>
  <div class="karte kachel">
    <span class="gross" aria-hidden="true">🔥</span>
    <div><strong>{lernserie.aktuell} {lernserie.aktuell === 1 ? 'Tag' : 'Tage'}</strong><span class="leise klein">Serie · Rekord {lernserie.laengste}</span></div>
  </div>
  <div class="karte kachel">
    <span class="gross" aria-hidden="true">📅</span>
    <div><strong>{woche.anzahl}</strong><span class="leise klein">diese Woche · {prozent(woche.richtig, woche.anzahl)} % richtig</span></div>
  </div>
  <div class="karte kachel">
    <span class="gross" aria-hidden="true">🎓</span>
    <div><strong>{prozent(bibliothek.sicher, bibliothek.gesamt)} %</strong><span class="leise klein">der Bibliothek sicher</span></div>
  </div>
</section>

<section class="karte">
  <div class="kopfzeile">
    <h2>Was du geschafft hast</h2>
    <div class="segmente" role="tablist" aria-label="Zeitraum">
      {#each [['heute', 'Heute'], ['woche', 'Woche'], ['gesamt', 'Gesamt']] as [wert, name]}
        <button
          type="button"
          role="tab"
          aria-selected={zeitraumWahl === wert}
          class:aktiv={zeitraumWahl === wert}
          onclick={() => (zeitraumWahl = wert as typeof zeitraumWahl)}>{name}</button
        >
      {/each}
    </div>
  </div>
  {#if zeilen.length === 0}
    <p class="leise">
      {zeitraumWahl === 'heute' ? 'Heute noch nichts beantwortet. Schon 5 Aufgaben bringen was!' : 'Noch keine Aufgaben in diesem Zeitraum.'}
    </p>
  {:else}
    <table class="tabelle-p">
      <thead><tr><th>Paket</th><th class="zahl">Aufgaben</th><th class="zahl">richtig</th></tr></thead>
      <tbody>
        {#each zeilen as z (z.id)}
          <tr>
            <td><a href="#/paket/{encodeURIComponent(z.id)}">{z.titel}</a></td>
            <td class="zahl">{z.anzahl}</td>
            <td class="zahl">{prozent(z.richtig, z.anzahl)} %</td>
          </tr>
        {/each}
      </tbody>
      <tfoot>
        <tr><td>Zusammen</td><td class="zahl">{gewaehlt.anzahl}</td><td class="zahl">{prozent(gewaehlt.richtig, gewaehlt.anzahl)} %</td></tr>
      </tfoot>
    </table>
  {/if}
</section>

<section class="karte">
  <h2>Verlauf der letzten 8 Wochen</h2>
  {#if gesamt.anzahl === 0}
    <p class="leise">Sobald du lernst, siehst du hier, wie du von Woche zu Woche besser wirst.</p>
  {:else}
    <VerlaufDiagramm wochen={verlauf} />
  {/if}
</section>

<section class="karte">
  <h2>Prüfungsergebnisse</h2>
  {#if ($pruefungen ?? []).length === 0}
    <p class="leise">Noch keine Prüfung simuliert. Öffne ein Paket und wähle „Prüfung“.</p>
  {:else}
    <table class="tabelle-p">
      <thead><tr><th>Datum</th><th>Paket</th><th class="zahl">Ergebnis</th><th class="zahl">Note</th></tr></thead>
      <tbody>
        {#each ($pruefungen ?? []).slice(0, 15) as e (e.nr)}
          <tr>
            <td>{datumLang(e.zeit)}</td>
            <td>{e.titel}<br /><span class="leise klein">{PRUEFUNGSARTEN[e.art].name}</span></td>
            <td class="zahl">{Math.round(e.prozent)} %</td>
            <td class="zahl"><strong>{e.note}</strong></td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<section class="karte">
  <h2>Tagesziel</h2>
  <p class="leise">Wie viele Aufgaben willst du pro Tag schaffen? Lieber klein anfangen und dranbleiben.</p>
  <div class="segmente gross-seg" role="radiogroup" aria-label="Tagesziel">
    {#each [10, 20, 30, 50] as n}
      <button type="button" role="radio" aria-checked={$ziel === n} class:aktiv={$ziel === n} onclick={() => setzeWert('tagesziel', n)}>{n}</button>
    {/each}
  </div>
</section>

<section class="karte" id="sicherung">
  <h2>Sicherung</h2>
  <p class="leise">
    Deine Pakete und dein Fortschritt liegen nur auf diesem Gerät. Mit einer Sicherung nimmst du alles auf ein neues Handy mit
    oder holst es nach dem Löschen der Browserdaten zurück.
  </p>
  {#if sicherungAlt}
    <p class="meldung teil klein">
      {$letzteSicherung ? `Deine letzte Sicherung ist vom ${datumLang($letzteSicherung)}.` : 'Du hast noch keine Sicherung erstellt.'}
      Eine frische Sicherung schadet nicht.
    </p>
  {:else if $letzteSicherung}
    <p class="klein leise">Letzte Sicherung: {datumLang($letzteSicherung)}</p>
  {/if}
  <div class="knoepfe">
    <button class="knopf primaer" type="button" onclick={herunterladen}>Sicherung erstellen</button>
    <button class="knopf" type="button" onclick={() => dateiwahl.click()}>Sicherung einspielen</button>
  </div>
  <input
    bind:this={dateiwahl}
    class="nur-screenreader"
    type="file"
    accept=".json,application/json"
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => {
      dateiGewaehlt(e.currentTarget.files?.[0]);
      e.currentTarget.value = '';
    }}
  />
  {#if sicherungsMeldung}
    <p class="meldung {sicherungsMeldung.art} klein" role="status">{sicherungsMeldung.text}</p>
  {/if}
</section>

{#if einspielen}
  <Bestaetigung
    titel="Sicherung einspielen?"
    text={`${sicherungsInfo(einspielen)}. Alle Pakete und der Fortschritt auf diesem Gerät werden dadurch ersetzt.`}
    knopf="Einspielen"
    onja={einspielenBestaetigt}
    onnein={() => (einspielen = null)}
  />
{/if}

<style>
  section {
    margin-bottom: 1rem;
  }
  section h2 {
    margin-bottom: 0.6rem;
  }
  .kacheln {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr));
    gap: 0.6rem;
  }
  .kachel {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.8rem;
  }
  .kachel div {
    display: grid;
    min-width: 0;
  }
  .kachel strong {
    font-size: 1.3rem;
  }
  .gross {
    font-size: 1.8rem;
    width: 56px;
    text-align: center;
  }
  .kopfzeile {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.6rem;
  }
  .kopfzeile h2 {
    margin: 0;
  }
  .segmente {
    display: inline-flex;
    background: var(--flaeche-2);
    border-radius: 999px;
    padding: 3px;
    gap: 2px;
  }
  .segmente button {
    font: inherit;
    font-size: 0.88rem;
    font-weight: 600;
    border: 0;
    background: transparent;
    color: var(--text-2);
    padding: 0.35rem 0.9rem;
    border-radius: 999px;
    cursor: pointer;
    min-height: 36px;
  }
  .segmente button.aktiv {
    background: var(--flaeche);
    color: var(--akzent);
    box-shadow: var(--schatten);
  }
  .gross-seg button {
    min-width: 3.5rem;
    min-height: 44px;
  }
  .tabelle-p {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.95rem;
  }
  .tabelle-p th,
  .tabelle-p td {
    text-align: left;
    padding: 0.45rem 0.4rem;
    border-bottom: 1px solid var(--rand);
    vertical-align: top;
  }
  .tabelle-p th {
    font-size: 0.8rem;
    color: var(--text-2);
    font-weight: 600;
  }
  .tabelle-p tfoot td {
    font-weight: 700;
    border-bottom: 0;
  }
  .zahl {
    text-align: right !important;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .tabelle-p a {
    color: inherit;
  }
  .knoepfe {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }
  .meldung {
    margin-top: 0.75rem;
  }
</style>
