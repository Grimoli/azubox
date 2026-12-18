<script lang="ts">
  import { liveQuery } from 'dexie';
  import { onDestroy, onMount, tick } from 'svelte';
  import { db, merkeErgebnis } from '../lib/db';
  import type { Anlage, Aufgabe, Pruefungsart } from '../lib/format/schema';
  import { nachAntwort } from '../lib/motivation.svelte';
  import { gehe } from '../lib/router.svelte';
  import { formatPunkte, istVollstaendig, maxPunkte, type Antwort } from '../lib/quiz/bewertung';
  import { PRUEFUNGSARTEN, notenSchluessel, standardArt } from '../lib/quiz/noten';
  import {
    abgeben,
    auswerten,
    beenden,
    fortsetzen,
    laden,
    pausieren,
    pruefung,
    restMs,
    sichern,
    startePruefung,
    verbraucht,
    type Pruefung,
  } from '../lib/quiz/pruefung.svelte';
  import { alleAufgaben, starteSitzung } from '../lib/quiz/sitzung.svelte';
  import Markdown from './Markdown.svelte';
  import Anlagen from './Anlagen.svelte';
  import Bestaetigung from './Bestaetigung.svelte';
  import Auswahl from './aufgaben/Auswahl.svelte';
  import WahrFalsch from './aufgaben/WahrFalsch.svelte';
  import Zuordnung from './aufgaben/Zuordnung.svelte';
  import Reihenfolge from './aufgaben/Reihenfolge.svelte';
  import Lueckentext from './aufgaben/Lueckentext.svelte';
  import Zahl from './aufgaben/Zahl.svelte';
  import Offen from './aufgaben/Offen.svelte';

  let { paketId }: { paketId: string } = $props();

  const eintrag = liveQuery(() => db.pakete.get(paketId));
  const paket = $derived($eintrag?.paket);
  const eintraege = $derived(paket ? alleAufgaben(paket) : []);
  const p = $derived(pruefung.aktuell?.paketId === paketId ? pruefung.aktuell : null);

  // Startbildschirm
  let art = $state<Pruefungsart | null>(null);
  let minuten = $state<number | null>(null);
  // Standard: ohne Zeitlimit; die Zeit stellt man freiwillig ein
  let mitZeit = $state(false);
  let gespeichert = $state<Pruefung | null>(null);
  const gewaehlteArt = $derived<Pruefungsart>(art ?? (paket ? standardArt(paket) : 'ihk'));
  const vorschlagMinuten = $derived(paket?.dauerMinuten ?? PRUEFUNGSARTEN[gewaehlteArt].dauerMinuten);

  // Laufende Prüfung
  let jetzt = $state(Date.now());
  let frage = $state<'abgeben' | 'abbrechen' | null>(null);
  let uebersichtOffen = $state(false);
  const uhr = setInterval(() => (jetzt = Date.now()), 500);
  onDestroy(() => clearInterval(uhr));

  onMount(async () => {
    if (pruefung.aktuell) return;
    const alt = await laden();
    if (alt && alt.paketId === paketId) gespeichert = alt;
  });

  const rest = $derived(p ? restMs(p, jetzt) : null);
  const pausiert = $derived(p?.phase === 'laeuft' && p.laeuftSeit === null);
  const aktuell = $derived(p ? eintraege[p.index] : undefined);
  const gesamtPunkte = $derived(eintraege.reduce((s, e) => s + maxPunkte(e.aufgabe), 0));
  const auswertung = $derived(p && p.phase === 'ergebnis' ? auswerten(p, eintraege) : null);

  // Zeit abgelaufen → automatisch abgeben
  $effect(() => {
    if (p && p.phase === 'laeuft' && rest === 0) abgeben(p, eintraege, true);
  });

  // Jede Änderung sichern, damit die Prüfung ein Neuladen übersteht
  $effect(() => {
    if (p) {
      JSON.stringify(p);
      void sichern();
    }
  });

  // Aufgabe als gesehen merken
  $effect(() => {
    if (p && aktuell && !p.gesehen.includes(aktuell.aufgabe.id)) p.gesehen.push(aktuell.aufgabe.id);
  });

  // Ergebnis einmalig in Statistik und Lernkartei übernehmen
  $effect(() => {
    if (p && auswertung && !p.gespeichert && paket) {
      p.gespeichert = true;
      void speichereErgebnis(p, paket.titel);
    }
  });

  async function speichereErgebnis(x: Pruefung, titel: string) {
    const a = auswerten(x, eintraege);
    await db.pruefungen.add({
      zeit: Date.now(),
      paketId,
      titel,
      art: x.art,
      punkte: a.punkte,
      max: a.max,
      prozent: a.prozent,
      note: a.note.note,
      dauerSek: x.dauerSek ?? 0,
    });
    let heute = 0;
    for (const e of eintraege) {
      const b = a.bewertungen.get(e.aufgabe.id);
      if (b) heute = await merkeErgebnis(paketId, e.aufgabe.id, b.status, 'pruefung');
    }
    void nachAntwort(heute);
  }

  function starten() {
    if (!paket) return;
    startePruefung(paket, gewaehlteArt, mitZeit ? (minuten ?? vorschlagMinuten) : null);
    gespeichert = null;
  }

  function fortsetzenGespeichert() {
    if (!gespeichert) return;
    pruefung.aktuell = gespeichert;
    gespeichert = null;
  }

  async function verwerfen() {
    gespeichert = null;
    await beenden();
  }

  function beantwortet(a: Aufgabe, antwort: Antwort | undefined): boolean {
    if (antwort === undefined) return false;
    if (a.typ === 'reihenfolge' || a.typ === 'offen') return p?.gesehen.includes(a.id) ?? false;
    return istVollstaendig(a, antwort);
  }

  const offenAnzahl = $derived(p ? eintraege.filter((e) => !beantwortet(e.aufgabe, p.antworten[e.aufgabe.id])).length : 0);

  async function springe(i: number) {
    if (!p) return;
    p.index = Math.max(0, Math.min(eintraege.length - 1, i));
    uebersichtOffen = false;
    await tick();
    window.scrollTo(0, 0);
  }

  function markieren(id: string) {
    if (!p) return;
    p.markiert = p.markiert.includes(id) ? p.markiert.filter((x) => x !== id) : [...p.markiert, id];
  }

  function zeit(ms: number): string {
    const s = Math.ceil(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sek = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sek).padStart(2, '0')}` : `${m}:${String(sek).padStart(2, '0')}`;
  }

  function anlagenVon(ids: string[]): Anlage[] {
    return [...new Set(ids)].map((id) => paket?.anlagen?.find((a) => a.id === id)).filter((a): a is Anlage => Boolean(a));
  }

  function fehlerUeben() {
    if (!paket || !auswertung) return;
    const falsch = new Set(eintraege.filter((e) => auswertung.bewertungen.get(e.aufgabe.id)?.status !== 'richtig').map((e) => e.aufgabe.id));
    const ok = starteSitzung({
      art: 'abfrage',
      bezeichnung: 'Fehler aus der Prüfung',
      rueckweg: ['paket', paketId],
      eintraege: eintraege.filter((e) => falsch.has(e.aufgabe.id)),
      aufgabenMischen: true,
      antwortenMischen: true,
    });
    void beenden();
    if (ok) gehe('abfrage');
  }

  async function fertig() {
    await beenden();
    gehe('paket', paketId);
  }

  async function abbrechen() {
    frage = null;
    await beenden();
  }
</script>

{#if $eintrag === undefined}
  <p class="leise">Lade …</p>
{:else if !paket}
  <div class="karte">
    <h1>Paket nicht gefunden</h1>
    <a class="knopf primaer" href="#/">Zur Bibliothek</a>
  </div>
{:else if !p}
  <!-- ================= START ================= -->
  <a class="knopf text zurueck" href="#/paket/{encodeURIComponent(paketId)}">← {paket.titel}</a>
  <h1>Prüfung simulieren</h1>

  {#if gespeichert}
    <div class="meldung teil weiter">
      <strong>Du hast hier noch eine angefangene Prüfung.</strong>
      {#if gespeichert.dauerMs !== null && gespeichert.phase === 'laeuft'}
        Restzeit: {zeit(Math.max(0, gespeichert.dauerMs - verbraucht(gespeichert)))}.
      {/if}
      <div class="knoepfe">
        <button class="knopf primaer" type="button" onclick={fortsetzenGespeichert}>Fortsetzen</button>
        <button class="knopf" type="button" onclick={verwerfen}>Verwerfen</button>
      </div>
    </div>
  {/if}

  <section class="karte start">
    <h2>Welche Prüfung?</h2>
    <div class="arten" role="radiogroup" aria-label="Prüfungsart">
      {#each Object.entries(PRUEFUNGSARTEN) as [wert, info] (wert)}
        <button
          type="button"
          class="art"
          class:aktiv={gewaehlteArt === wert}
          role="radio"
          aria-checked={gewaehlteArt === wert}
          onclick={() => {
            art = wert as Pruefungsart;
            minuten = null;
          }}
        >
          <strong>{info.name}</strong>
          <span class="leise klein">{info.beschreibung}</span>
        </button>
      {/each}
    </div>

    <div class="zeitwahl">
      <label class="mit"><input type="checkbox" bind:checked={mitZeit} /> Mit Zeitlimit</label>
      {#if mitZeit}
      <input
        id="minuten"
        class="feld"
        type="number"
        inputmode="numeric"
        min="1"
        max="600"
        value={minuten ?? vorschlagMinuten}
        oninput={(e) => (minuten = Math.max(1, Math.min(600, Number(e.currentTarget.value) || vorschlagMinuten)))}
        aria-label="Zeitlimit in Minuten"
      />
      <span>Minuten <span class="leise klein">(Vorschlag: {vorschlagMinuten})</span></span>
      {:else}
        <span class="leise klein">Die Uhr zählt nur mit, wie lange du brauchst.</span>
      {/if}
    </div>

    <ul class="fakten">
      <li><strong>{eintraege.length}</strong> Aufgaben, <strong>{formatPunkte(gesamtPunkte)}</strong> Punkte</li>
      <li>{paket.pauseErlaubt === false ? 'Pause ist bei dieser Prüfung nicht erlaubt.' : 'Pause möglich: Die Zeit steht, die Aufgaben bleiben lesbar (zum Rechnen und Zeichnen), Antworten sind gesperrt.'}</li>
      <li>Du kannst frei zwischen den Aufgaben springen und dir Aufgaben markieren.</li>
      <li>Lösungen und Note siehst du erst nach der Abgabe.</li>
      {#if eintraege.some((e) => e.aufgabe.typ === 'offen')}
        <li>Offene Aufgaben schreibst du auf Papier und bewertest sie nach der Abgabe selbst.</li>
      {/if}
    </ul>
    <button class="knopf primaer breit" type="button" onclick={starten}>Prüfung starten</button>

    <details class="schluessel">
      <summary class="klein">Notenschlüssel</summary>
      <table>
        <tbody>
          {#each notenSchluessel() as n}
            <tr><td>ab {n.ab} %</td><td>Note {n.note}</td><td class="leise">{n.name}</td></tr>
          {/each}
        </tbody>
      </table>
    </details>
  </section>
{:else if p.phase === 'laeuft'}
  <!-- ================= LÄUFT ================= -->
  <div class="pruefleiste">
    <span class="art-name">{PRUEFUNGSARTEN[p.art].name}</span>
    {#if rest !== null}
      <span class="uhr" class:knapp={rest < 5 * 60_000} role="timer" aria-live="off" aria-label="Restzeit">
        ⏱ {zeit(rest)}
      </span>
    {:else}
      <span class="uhr" role="timer">⏱ {zeit(verbraucht(p, jetzt))}</span>
    {/if}
    {#if p.pauseErlaubt && !pausiert}
      <button class="knopf" type="button" onclick={() => p && pausieren(p)}>⏸ Pause</button>
    {/if}
    <button class="knopf primaer" type="button" onclick={() => (frage = 'abgeben')}>Abgeben</button>
  </div>

  {#if pausiert}
    <section class="pause" role="status">
      <div>
        <strong>⏸ Pause – die Zeit steht{rest !== null ? ` bei ${zeit(rest)}` : ''}.</strong>
        <span class="klein">Lesen, rechnen und zeichnen geht weiter. Antworten kannst du nach der Pause eintragen.</span>
      </div>
      <button class="knopf primaer" type="button" onclick={() => p && fortsetzen(p)}>▶ Weiter</button>
    </section>
  {/if}
  {#if aktuell}
    {@const a = aktuell.aufgabe}
    {@const ab = aktuell.abschnitt}

    <div class="navigation">
      <button class="knopf text klein" type="button" onclick={() => (uebersichtOffen = !uebersichtOffen)} aria-expanded={uebersichtOffen}>
        Aufgabe {p.index + 1} von {eintraege.length} · {eintraege.length - offenAnzahl} bearbeitet {uebersichtOffen ? '▴' : '▾'}
      </button>
      {#if uebersichtOffen}
        <div class="raster" role="group" aria-label="Aufgabenübersicht">
          {#each eintraege as e, i (e.aufgabe.id)}
            <button
              type="button"
              class="nr"
              class:jetzt={i === p.index}
              class:fertig={beantwortet(e.aufgabe, p.antworten[e.aufgabe.id])}
              class:markiert={p.markiert.includes(e.aufgabe.id)}
              onclick={() => springe(i)}
              aria-label="Aufgabe {i + 1}{beantwortet(e.aufgabe, p.antworten[e.aufgabe.id]) ? ', bearbeitet' : ''}{p.markiert.includes(e.aufgabe.id) ? ', markiert' : ''}"
            >{i + 1}</button>
          {/each}
        </div>
        <p class="leise klein legende"><span class="punkt fertig"></span> bearbeitet <span class="punkt markiert"></span> markiert</p>
      {/if}
    </div>

    {#if ab.titel || ab.situation}
      <div class="abschnitt">
        {#if ab.titel}<p class="leise klein abschnitt-titel">{ab.titel}</p>{/if}
        {#if ab.situation}
          <details class="karte situation" open>
            <summary>Ausgangssituation</summary>
            <Markdown text={ab.situation} />
          </details>
        {/if}
      </div>
    {/if}
    {#if anlagenVon([...(ab.anlagen ?? []), ...(a.anlagen ?? [])]).length > 0}
      <Anlagen anlagen={anlagenVon([...(ab.anlagen ?? []), ...(a.anlagen ?? [])])} />
    {/if}

    {#key a.id}
      <div class="karte aufgabe">
        <div class="meta">
          <span class="chip">Aufgabe {p.index + 1}</span>
          <span class="chip">{formatPunkte(maxPunkte(a))} Punkte</span>
          <button class="chip markier" class:an={p.markiert.includes(a.id)} type="button" onclick={() => markieren(a.id)} aria-pressed={p.markiert.includes(a.id)}>
            {p.markiert.includes(a.id) ? '★ markiert' : '☆ markieren'}
          </button>
        </div>
        <div class="fragetext"><Markdown text={a.frage} /></div>
        <!-- In der Pause bleibt alles lesbar, nur die Antwortfelder sind gesperrt -->
        <div class="antwortbereich" class:gesperrt={pausiert} inert={pausiert}>
        {#if a.typ === 'einfachauswahl' || a.typ === 'mehrfachauswahl'}
          <Auswahl aufgabe={a} bind:wert={() => p.antworten[a.id] as string | null | string[], (v) => (p.antworten[a.id] = v)} fertig={false} mischen={false} />
        {:else if a.typ === 'wahrfalsch'}
          <WahrFalsch aufgabe={a} bind:wert={() => p.antworten[a.id] as boolean | null, (v) => (p.antworten[a.id] = v)} fertig={false} />
        {:else if a.typ === 'zuordnung'}
          <Zuordnung aufgabe={a} bind:wert={() => p.antworten[a.id] as Record<string, string>, (v) => (p.antworten[a.id] = v)} fertig={false} mischen={false} />
        {:else if a.typ === 'reihenfolge'}
          <Reihenfolge aufgabe={a} bind:wert={() => p.antworten[a.id] as string[], (v) => (p.antworten[a.id] = v)} fertig={false} />
        {:else if a.typ === 'lueckentext'}
          <Lueckentext aufgabe={a} bind:wert={() => p.antworten[a.id] as Record<string, string>, (v) => (p.antworten[a.id] = v)} fertig={false} mischen={false} />
        {:else if a.typ === 'zahl'}
          <Zahl aufgabe={a} bind:wert={() => p.antworten[a.id] as string, (v) => (p.antworten[a.id] = v)} fertig={false} onenter={() => springe(p.index + 1)} />
        {:else if a.typ === 'offen'}
          <div class="meldung offen-hinweis">
            <strong>Schreib deine Antwort auf Papier.</strong> Nach der Abgabe vergleichst du sie mit der Musterlösung und
            bewertest dich selbst.
          </div>
        {/if}
        </div>
      </div>
    {/key}

    <div class="blaettern">
      <button class="knopf" type="button" onclick={() => springe(p.index - 1)} disabled={p.index === 0}>← Zurück</button>
      {#if p.index < eintraege.length - 1}
        <button class="knopf primaer" type="button" onclick={() => springe(p.index + 1)}>Weiter →</button>
      {:else}
        <button class="knopf primaer" type="button" onclick={() => (frage = 'abgeben')}>Zur Abgabe</button>
      {/if}
    </div>
    <button class="knopf text klein abbruch" type="button" onclick={() => (frage = 'abbrechen')}>Prüfung abbrechen</button>
  {/if}

  {#if frage === 'abgeben'}
    <Bestaetigung
      titel="Prüfung abgeben?"
      text={offenAnzahl > 0
        ? `${offenAnzahl} ${offenAnzahl === 1 ? 'Aufgabe ist' : 'Aufgaben sind'} noch nicht bearbeitet und ${offenAnzahl === 1 ? 'zählt' : 'zählen'} 0 Punkte.${p.markiert.length ? ` ${p.markiert.length} markiert.` : ''}`
        : 'Alle Aufgaben sind bearbeitet. Danach kannst du nichts mehr ändern.'}
      knopf="Abgeben"
      onja={() => {
        frage = null;
        if (p) abgeben(p, eintraege);
        window.scrollTo(0, 0);
      }}
      onnein={() => (frage = null)}
    />
  {:else if frage === 'abbrechen'}
    <Bestaetigung
      titel="Prüfung abbrechen?"
      text="Deine Antworten werden verworfen und nicht gewertet."
      knopf="Abbrechen"
      onja={abbrechen}
      onnein={() => (frage = null)}
    />
  {/if}
{:else if p.phase === 'selbst'}
  <!-- ================= SELBSTBEWERTUNG ================= -->
  <h1>Selbstbewertung</h1>
  <p class="leise">
    {p.zeitAbgelaufen ? 'Die Zeit ist abgelaufen. ' : ''}Vergleiche deine Notizen mit der Musterlösung und hak ab, was du
    hattest. Danach siehst du dein Ergebnis.
  </p>
  {#each eintraege.filter((e) => e.aufgabe.typ === 'offen') as e (e.aufgabe.id)}
    {@const a = e.aufgabe}
    {#if a.typ === 'offen'}
      <section class="karte aufgabe">
        <div class="meta"><span class="chip">Aufgabe {eintraege.indexOf(e) + 1}</span><span class="chip">{formatPunkte(maxPunkte(a))} Punkte</span></div>
        <div class="fragetext"><Markdown text={a.frage} /></div>
        <Offen aufgabe={a} bind:wert={() => p.selbst[a.id] ?? [], (v) => (p.selbst[a.id] = v)} aufgedeckt={true} fertig={false} />
      </section>
    {/if}
  {/each}
  <button class="knopf primaer breit" type="button" onclick={() => p && (p.phase = 'ergebnis')}>Ergebnis anzeigen</button>
{:else if auswertung}
  <!-- ================= ERGEBNIS ================= -->
  <section class="karte ergebnis">
    <p class="leise klein">{PRUEFUNGSARTEN[p.art].name} · {paket.titel}</p>
    <div class="note-zeile">
      <div class="note" class:gut={auswertung.note.note <= 2} class:mittel={auswertung.note.note >= 3 && auswertung.note.note <= 4} class:schlecht={auswertung.note.note >= 5}>
        <span class="leise klein">Note</span>
        <strong>{auswertung.note.note}</strong>
        <span class="klein">{auswertung.note.name}</span>
      </div>
      <div class="zahlen">
        <div><strong>{formatPunkte(auswertung.punkte)} / {formatPunkte(auswertung.max)}</strong><span class="leise klein">Punkte</span></div>
        <div><strong>{Math.round(auswertung.prozent)} %</strong><span class="leise klein">erreicht</span></div>
        <div><strong>{zeit((p.dauerSek ?? 0) * 1000)}</strong><span class="leise klein">gebraucht{p.zeitAbgelaufen ? ' (Zeit um)' : ''}</span></div>
      </div>
    </div>
    <p class="motivation">
      {auswertung.note.note <= 2
        ? 'Stark! Das sitzt. 💪'
        : auswertung.note.note <= 4
          ? 'Bestanden – mit den Fehlern unten holst du noch mehr raus.'
          : 'Noch nicht bestanden. Üb die Fehler, dann nochmal – du schaffst das.'}
    </p>

    <h2>Nach Abschnitten</h2>
    <ul class="teile">
      {#each auswertung.abschnitte as t}
        <li>
          <span>{t.titel}</span>
          <span class="balken" aria-hidden="true"><span class="sicher" style:width="{t.max ? (t.punkte / t.max) * 100 : 0}%"></span></span>
          <span class="wert">{formatPunkte(t.punkte)}/{formatPunkte(t.max)}</span>
        </li>
      {/each}
    </ul>
    {#if auswertung.tags.length > 1}
      <h2>Nach Themen <span class="leise klein">(schwächste zuerst)</span></h2>
      <ul class="teile">
        {#each auswertung.tags as t}
          <li>
            <span>{t.tag}</span>
            <span class="balken" aria-hidden="true"><span class="sicher" style:width="{t.max ? (t.punkte / t.max) * 100 : 0}%"></span></span>
            <span class="wert">{Math.round(t.max ? (t.punkte / t.max) * 100 : 0)} %</span>
          </li>
        {/each}
      </ul>
    {/if}

    <div class="knoepfe">
      {#if eintraege.some((e) => auswertung.bewertungen.get(e.aufgabe.id)?.status !== 'richtig')}
        <button class="knopf primaer" type="button" onclick={fehlerUeben}>Fehler üben</button>
      {/if}
      <button class="knopf" type="button" onclick={fertig}>Fertig</button>
    </div>
  </section>

  <h2 class="durchsicht-titel">Durchsicht mit Lösungen</h2>
  {#each eintraege as e, i (e.aufgabe.id)}
    {@const a = e.aufgabe}
    {@const b = auswertung.bewertungen.get(a.id)}
    <details class="karte durchsicht {b?.status}" open={b?.status !== 'richtig'}>
      <summary>
        <span class="symbol" aria-hidden="true">{b?.status === 'richtig' ? '✓' : b?.status === 'teilweise' ? '◐' : '✗'}</span>
        <span class="titel">Aufgabe {i + 1}</span>
        <span class="leise klein">{formatPunkte(b?.punkte ?? 0)} / {formatPunkte(b?.max ?? 0)} P.</span>
      </summary>
      <div class="inhalt">
        <div class="fragetext"><Markdown text={a.frage} /></div>
        {#if a.typ === 'einfachauswahl' || a.typ === 'mehrfachauswahl'}
          <Auswahl aufgabe={a} wert={p.antworten[a.id] as string | null | string[]} fertig={true} mischen={false} />
        {:else if a.typ === 'wahrfalsch'}
          <WahrFalsch aufgabe={a} wert={p.antworten[a.id] as boolean | null} fertig={true} />
        {:else if a.typ === 'zuordnung'}
          <Zuordnung aufgabe={a} wert={p.antworten[a.id] as Record<string, string>} fertig={true} mischen={false} />
        {:else if a.typ === 'reihenfolge'}
          <Reihenfolge aufgabe={a} wert={p.antworten[a.id] as string[]} fertig={true} />
        {:else if a.typ === 'lueckentext'}
          <Lueckentext aufgabe={a} wert={p.antworten[a.id] as Record<string, string>} fertig={true} mischen={false} />
        {:else if a.typ === 'zahl'}
          <Zahl aufgabe={a} wert={p.antworten[a.id] as string} fertig={true} onenter={() => {}} />
          {#if a.rechenweg}<div class="rechenweg"><strong class="klein">Rechenweg</strong><Markdown text={a.rechenweg} /></div>{/if}
        {:else if a.typ === 'offen'}
          <Offen aufgabe={a} wert={p.selbst[a.id] ?? []} aufgedeckt={true} fertig={true} />
        {/if}
        <div class="erklaerung"><strong class="klein">Erklärung</strong><Markdown text={a.erklaerung} /></div>
      </div>
    </details>
  {/each}
{/if}

<style>
  .zurueck {
    margin: 0 0 0.5rem -0.6rem;
  }
  .weiter {
    margin-bottom: 1rem;
  }
  .knoepfe {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }
  .start {
    display: grid;
    gap: 1rem;
  }
  .start h2 {
    margin: 0;
  }
  .arten {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }
  @media (max-width: 560px) {
    .arten {
      grid-template-columns: 1fr;
    }
  }
  .art {
    font: inherit;
    color: inherit;
    text-align: left;
    display: grid;
    gap: 0.15rem;
    padding: 0.75rem 0.85rem;
    background: var(--flaeche);
    border: 2px solid var(--rand);
    border-radius: var(--radius-klein);
    cursor: pointer;
    min-height: 44px;
  }
  .art.aktiv {
    border-color: var(--akzent);
    background: var(--akzent-weich);
  }
  .zeitwahl {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
  }
  .mit {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 700;
    min-height: 44px;
    cursor: pointer;
  }
  .mit input {
    accent-color: var(--akzent);
    width: 1.15rem;
    height: 1.15rem;
  }
  .feld {
    font: inherit;
    font-weight: 700;
    width: 5.5rem;
    min-height: 44px;
    padding: 0.4rem 0.6rem;
    color: var(--text);
    background: var(--flaeche);
    border: 2px solid var(--rand);
    border-radius: var(--radius-klein);
  }
  .fakten {
    margin: 0;
    padding-left: 1.2rem;
    display: grid;
    gap: 0.25rem;
  }
  .schluessel summary {
    cursor: pointer;
  }
  .schluessel table {
    margin-top: 0.4rem;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  .schluessel td {
    padding: 0.2rem 0.9rem 0.2rem 0;
  }

  .pruefleiste {
    position: sticky;
    top: calc(3.3rem + env(safe-area-inset-top, 0px));
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.6rem;
    margin: 0 -0.6rem 1rem;
    background: var(--flaeche);
    border: 1px solid var(--rand);
    border-radius: var(--radius-klein);
    box-shadow: var(--schatten);
  }
  .art-name {
    font-weight: 700;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .uhr {
    font-variant-numeric: tabular-nums;
    font-weight: 800;
    font-size: 1.1rem;
    padding: 0.3rem 0.6rem;
    border-radius: 8px;
    background: var(--akzent-weich);
    color: var(--akzent);
  }
  .uhr.knapp {
    background: var(--schlecht-weich);
    color: var(--schlecht);
  }
  .pause {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem 1rem;
    margin: -0.25rem 0 1rem;
    padding: 0.75rem 1rem;
    border-radius: var(--radius-klein);
    background: var(--teil-weich);
    border: 2px solid var(--teil);
  }
  .pause div {
    display: grid;
    flex: 1 1 14rem;
  }
  /* Antworten bleiben gut lesbar, sehen aber erkennbar gesperrt aus */
  .antwortbereich.gesperrt {
    opacity: 0.85;
    cursor: not-allowed;
  }
  .navigation {
    margin: -0.5rem 0 0.75rem -0.6rem;
  }
  .raster {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
    gap: 0.35rem;
    margin: 0.4rem 0 0 0.6rem;
  }
  .nr {
    font: inherit;
    font-weight: 700;
    min-height: 44px;
    border-radius: 8px;
    border: 2px solid var(--rand);
    background: var(--flaeche);
    color: var(--text);
    cursor: pointer;
    position: relative;
  }
  .nr.fertig {
    background: var(--akzent-weich);
    border-color: var(--akzent-weich);
    color: var(--akzent);
  }
  .nr.jetzt {
    border-color: var(--akzent);
  }
  .nr.markiert::after {
    content: '★';
    position: absolute;
    top: -0.45rem;
    right: -0.3rem;
    font-size: 0.8rem;
    color: var(--teil);
  }
  .legende {
    margin: 0.4rem 0 0 0.6rem;
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }
  .punkt {
    display: inline-block;
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 3px;
  }
  .punkt.fertig {
    background: var(--akzent-weich);
    border: 1px solid var(--akzent);
  }
  .punkt.markiert {
    background: var(--teil-weich);
    border: 1px solid var(--teil);
    margin-left: 0.6rem;
  }
  .abschnitt {
    margin-bottom: 0.75rem;
  }
  .abschnitt-titel {
    font-weight: 600;
    margin-bottom: 0.4rem;
  }
  .situation summary {
    cursor: pointer;
    font-weight: 700;
  }
  .aufgabe {
    margin-top: 0.9rem;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
  }
  .markier {
    border: none;
    cursor: pointer;
    font: inherit;
    font-size: 0.8rem;
    font-weight: 600;
    margin-left: auto;
    min-height: 32px;
  }
  .markier.an {
    background: var(--teil-weich);
    color: var(--teil);
  }
  .fragetext {
    font-size: 1.08rem;
    font-weight: 600;
    margin-bottom: 1rem;
  }
  .offen-hinweis {
    background: var(--akzent-weich);
  }
  .blaettern {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin-top: 1rem;
  }
  .abbruch {
    margin-top: 1rem;
    color: var(--text-2);
  }

  .ergebnis {
    display: grid;
    gap: 0.75rem;
  }
  .ergebnis h2 {
    margin: 0.5rem 0 0;
    font-size: 1.05rem;
  }
  .note-zeile {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    align-items: center;
  }
  .note {
    display: grid;
    justify-items: center;
    width: 7rem;
    padding: 0.75rem;
    border-radius: var(--radius);
    background: var(--flaeche-2);
  }
  .note strong {
    font-size: 3rem;
    line-height: 1;
  }
  .note.gut {
    background: var(--gut-weich);
    color: var(--gut);
  }
  .note.mittel {
    background: var(--teil-weich);
    color: var(--teil);
  }
  .note.schlecht {
    background: var(--schlecht-weich);
    color: var(--schlecht);
  }
  .zahlen {
    display: grid;
    grid-template-columns: repeat(3, auto);
    gap: 0.5rem 1.5rem;
  }
  .zahlen div {
    display: grid;
  }
  .zahlen strong {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 480px) {
    .zahlen {
      grid-template-columns: 1fr 1fr;
    }
  }
  .motivation {
    font-weight: 600;
    margin: 0;
  }
  .teile {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.45rem;
  }
  .teile li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 4.5rem;
    gap: 0.2rem 0.75rem;
    align-items: center;
    font-size: 0.95rem;
  }
  .teile li > span:first-child {
    grid-column: 1 / -1;
  }
  .wert {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .durchsicht-titel {
    margin: 1.5rem 0 0.75rem;
  }
  .durchsicht {
    margin-bottom: 0.6rem;
    border-left-width: 4px;
  }
  .durchsicht.richtig {
    border-left-color: var(--gut);
  }
  .durchsicht.teilweise {
    border-left-color: var(--teil);
  }
  .durchsicht.falsch {
    border-left-color: var(--schlecht);
  }
  .durchsicht summary {
    display: flex;
    gap: 0.6rem;
    align-items: baseline;
    cursor: pointer;
    font-weight: 600;
  }
  .durchsicht summary .titel {
    flex: 1;
  }
  .durchsicht .inhalt {
    margin-top: 0.75rem;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
  }
  .symbol {
    font-weight: 800;
  }
  .richtig .symbol {
    color: var(--gut);
  }
  .teilweise .symbol {
    color: var(--teil);
  }
  .falsch .symbol {
    color: var(--schlecht);
  }
  .rechenweg,
  .erklaerung {
    background: var(--flaeche-2);
    border-radius: var(--radius-klein);
    padding: 0.6rem 0.8rem;
  }
</style>
