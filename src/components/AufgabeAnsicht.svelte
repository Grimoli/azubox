<script lang="ts">
  import { tick } from 'svelte';
  import type { Anlage, Lernpaket } from '../lib/format/schema';
  import {
    bewerte,
    formatPunkte,
    istVollstaendig,
    leereAntwort,
    maxPunkte,
    type Antwort,
    type Bewertung,
  } from '../lib/quiz/bewertung';
  import type { SitzungsAufgabe } from '../lib/quiz/sitzung.svelte';
  import Markdown from './Markdown.svelte';
  import Anlagen from './Anlagen.svelte';
  import Auswahl from './aufgaben/Auswahl.svelte';
  import WahrFalsch from './aufgaben/WahrFalsch.svelte';
  import Zuordnung from './aufgaben/Zuordnung.svelte';
  import Reihenfolge from './aufgaben/Reihenfolge.svelte';
  import Lueckentext from './aufgaben/Lueckentext.svelte';
  import Zahl from './aufgaben/Zahl.svelte';
  import Offen from './aufgaben/Offen.svelte';

  let {
    eintrag,
    paket,
    antwortenMischen,
    istLetzte,
    hardcore = false,
    weiterText,
    onbewertet,
    onweiter,
  }: {
    eintrag: SitzungsAufgabe;
    paket: Lernpaket;
    antwortenMischen: boolean;
    istLetzte: boolean;
    hardcore?: boolean;
    /** eigener Text für den Weiter-Knopf (z. B. im Hardcore-Modus) */
    weiterText?: string;
    onbewertet: (b: Bewertung) => void;
    onweiter: () => void;
  } = $props();

  const aufgabe = $derived(eintrag.aufgabe);
  const abschnitt = $derived(eintrag.abschnitt);

  // Wird pro Aufgabe neu angelegt ({#key} in Abfrage.svelte)
  // svelte-ignore state_referenced_locally
  let antwort = $state<Antwort>(leereAntwort(eintrag.aufgabe));
  let bewertung = $state<Bewertung | null>(null);
  let tippOffen = $state(false);
  let aufgedeckt = $state(false);
  let rueckmeldung = $state<HTMLElement>();

  const anlagen = $derived.by(() => {
    const ids = [...new Set([...(abschnitt.anlagen ?? []), ...(aufgabe.anlagen ?? [])])];
    return ids.map((id) => paket.anlagen?.find((a) => a.id === id)).filter((a): a is Anlage => Boolean(a));
  });

  const HINWEIS: Record<string, string> = {
    einfachauswahl: 'Eine Antwort ist richtig',
    mehrfachauswahl: 'Mehrere Antworten möglich',
    wahrfalsch: 'Wahr oder falsch?',
    zuordnung: 'Ordne zu',
    reihenfolge: 'Bring in die richtige Reihenfolge',
    lueckentext: 'Fülle die Lücken',
    zahl: 'Rechne und gib das Ergebnis ein',
    offen: 'Überlegen, aufdecken, selbst bewerten',
  };

  const kannPruefen = $derived(aufgabe.typ === 'offen' ? aufgedeckt : istVollstaendig(aufgabe, antwort));

  async function pruefen() {
    if (bewertung || !kannPruefen) return;
    bewertung = bewerte(aufgabe, antwort);
    onbewertet(bewertung);
    await tick();
    rueckmeldung?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    rueckmeldung?.focus({ preventScroll: true });
  }

  /** „Weiß ich nicht“: zählt als falsch und zeigt sofort die Lösung. */
  async function aufgeben() {
    if (bewertung) return;
    bewertung = { punkte: 0, max: maxPunkte(aufgabe), anteil: 0, status: 'falsch' };
    onbewertet(bewertung);
    await tick();
    rueckmeldung?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    rueckmeldung?.focus({ preventScroll: true });
  }
</script>

<article class="aufgabe">
  {#if abschnitt.titel || abschnitt.situation}
    <div class="abschnitt">
      {#if abschnitt.titel}<p class="abschnitt-titel leise klein">{abschnitt.titel}</p>{/if}
      {#if abschnitt.situation}
        <details class="situation karte" open>
          <summary>Ausgangssituation</summary>
          <Markdown text={abschnitt.situation} />
        </details>
      {/if}
    </div>
  {/if}

  {#if anlagen.length > 0}
    <Anlagen {anlagen} />
  {/if}

  <div class="karte frage">
    <div class="meta">
      <span class="chip">{HINWEIS[aufgabe.typ]}</span>
      <span class="chip">{formatPunkte(maxPunkte(aufgabe))} {maxPunkte(aufgabe) === 1 ? 'Punkt' : 'Punkte'}</span>
    </div>
    <div class="fragetext">
      <Markdown text={aufgabe.frage} />
    </div>

    <div class="antwort">
      {#if aufgabe.typ === 'einfachauswahl' || aufgabe.typ === 'mehrfachauswahl'}
        <Auswahl {aufgabe} bind:wert={() => antwort as string | null | string[], (v) => (antwort = v)} fertig={!!bewertung} mischen={antwortenMischen} />
      {:else if aufgabe.typ === 'wahrfalsch'}
        <WahrFalsch {aufgabe} bind:wert={() => antwort as boolean | null, (v) => (antwort = v)} fertig={!!bewertung} />
      {:else if aufgabe.typ === 'zuordnung'}
        <Zuordnung {aufgabe} bind:wert={() => antwort as Record<string, string>, (v) => (antwort = v)} fertig={!!bewertung} mischen={antwortenMischen} />
      {:else if aufgabe.typ === 'reihenfolge'}
        <Reihenfolge {aufgabe} bind:wert={() => antwort as string[], (v) => (antwort = v)} fertig={!!bewertung} />
      {:else if aufgabe.typ === 'lueckentext'}
        <Lueckentext {aufgabe} bind:wert={() => antwort as Record<string, string>, (v) => (antwort = v)} fertig={!!bewertung} mischen={antwortenMischen} />
      {:else if aufgabe.typ === 'zahl'}
        <Zahl {aufgabe} bind:wert={() => antwort as string, (v) => (antwort = v)} fertig={!!bewertung} onenter={pruefen} />
      {:else if aufgabe.typ === 'offen'}
        <Offen {aufgabe} bind:wert={() => antwort as number[], (v) => (antwort = v)} {aufgedeckt} fertig={!!bewertung} />
      {/if}
    </div>

    {#if aufgabe.tipp && !bewertung && !hardcore}
      {#if tippOffen}
        <div class="tipp meldung teil"><strong>Tipp:</strong> <Markdown text={aufgabe.tipp} /></div>
      {:else}
        <button class="knopf text tipp-knopf" type="button" onclick={() => (tippOffen = true)}>💡 Tipp anzeigen</button>
      {/if}
    {/if}

    {#if !bewertung}
      <div class="aktionen">
        {#if aufgabe.typ === 'offen' && !aufgedeckt}
          <button class="knopf primaer breit" type="button" onclick={() => (aufgedeckt = true)}>Musterlösung aufdecken</button>
        {:else}
          <button class="knopf primaer breit" type="button" onclick={pruefen} disabled={!kannPruefen}>
            {aufgabe.typ === 'offen' ? 'Selbstbewertung abschließen' : 'Antwort prüfen'}
          </button>
        {/if}
        {#if !hardcore && aufgabe.typ !== 'offen'}
          <button class="knopf text breit aufgeben" type="button" onclick={aufgeben}>Weiß ich nicht – Lösung zeigen</button>
        {/if}
      </div>
    {/if}
  </div>

  {#if bewertung}
    <section
      class="karte rueckmeldung {bewertung.status}"
      bind:this={rueckmeldung}
      tabindex="-1"
      aria-live="polite"
      aria-label="Auswertung"
    >
      <div class="urteil">
        <span class="symbol" aria-hidden="true">
          {bewertung.status === 'richtig' ? '✓' : bewertung.status === 'teilweise' ? '◐' : '✗'}
        </span>
        <div>
          <strong>
            {bewertung.status === 'richtig' ? 'Richtig!' : bewertung.status === 'teilweise' ? 'Teilweise richtig' : 'Leider falsch'}
          </strong>
          <span class="leise klein">{formatPunkte(bewertung.punkte)} von {formatPunkte(bewertung.max)} Punkten</span>
        </div>
      </div>
      {#if aufgabe.typ === 'zahl' && aufgabe.rechenweg}
        <div class="block">
          <h3>Rechenweg</h3>
          <Markdown text={aufgabe.rechenweg} />
        </div>
      {/if}
      <div class="block">
        <h3>Erklärung</h3>
        <Markdown text={aufgabe.erklaerung} />
      </div>
      <button class="knopf primaer breit" type="button" onclick={onweiter}>
        {weiterText ?? (istLetzte ? 'Zur Auswertung' : 'Weiter →')}
      </button>
    </section>
  {/if}
</article>

<style>
  .aufgabe {
    display: grid;
    /* minmax(0, …) verhindert, dass lange Auswahllisten die Seite verbreitern */
    grid-template-columns: minmax(0, 1fr);
    gap: 0.9rem;
  }
  .abschnitt-titel {
    margin: 0 0 0.4rem;
    font-weight: 600;
  }
  .situation summary {
    cursor: pointer;
    font-weight: 700;
    margin-bottom: 0.25rem;
  }
  .situation:not([open]) summary {
    margin-bottom: 0;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
  }
  .fragetext {
    font-size: 1.1rem;
    font-weight: 600;
    line-height: 1.45;
    margin-bottom: 1rem;
  }
  .tipp-knopf {
    margin: 0.75rem 0 0 -0.6rem;
  }
  .tipp {
    margin-top: 0.9rem;
  }
  .tipp :global(.md) {
    display: inline;
  }
  .aktionen {
    margin-top: 1.1rem;
    display: grid;
    gap: 0.35rem;
  }
  .aufgeben {
    color: var(--text-2);
    font-weight: 500;
  }
  .rueckmeldung {
    border-width: 2px;
    scroll-margin-top: 4.5rem;
  }
  .rueckmeldung.richtig {
    border-color: var(--gut);
  }
  .rueckmeldung.teilweise {
    border-color: var(--teil);
  }
  .rueckmeldung.falsch {
    border-color: var(--schlecht);
  }
  .urteil {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    margin-bottom: 0.75rem;
  }
  .urteil div {
    display: grid;
  }
  .urteil strong {
    font-size: 1.15rem;
  }
  .symbol {
    display: grid;
    place-items: center;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 50%;
    font-weight: 800;
    font-size: 1.3rem;
    flex: none;
  }
  .richtig .symbol {
    background: var(--gut-weich);
    color: var(--gut);
  }
  .teilweise .symbol {
    background: var(--teil-weich);
    color: var(--teil);
  }
  .falsch .symbol {
    background: var(--schlecht-weich);
    color: var(--schlecht);
  }
  .block {
    margin-bottom: 1rem;
  }
  .block h3 {
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-2);
    margin-bottom: 0.3rem;
  }
</style>
