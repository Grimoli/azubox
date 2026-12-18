<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Anlage } from '../lib/format/schema';
  import { maxPunkte, type Bewertung, type Status } from '../lib/quiz/bewertung';
  import { mischen as mische } from '../lib/quiz/mischen';
  import type { SitzungsAufgabe } from '../lib/quiz/sitzung.svelte';
  import Markdown from './Markdown.svelte';
  import Anlagen from './Anlagen.svelte';
  import Loesung from './Loesung.svelte';

  let {
    eintrag,
    mischen,
    onbewertet,
  }: { eintrag: SitzungsAufgabe; mischen: boolean; onbewertet: (b: Bewertung) => void } = $props();

  // Pro Karte neu angelegt ({#key} in Karteikarten.svelte)
  const aufgabe = untrack(() => eintrag.aufgabe);
  const abschnitt = untrack(() => eintrag.abschnitt);
  const paket = untrack(() => eintrag.paket);
  let umgedreht = $state(false);
  let rueckseite = $state<HTMLElement>();

  const anlagen = [...new Set([...(abschnitt.anlagen ?? []), ...(aufgabe.anlagen ?? [])])]
    .map((id) => paket.anlagen?.find((a) => a.id === id))
    .filter((a): a is Anlage => Boolean(a));

  // Was auf die Vorderseite gehört, damit die Frage verständlich ist
  const optionen =
    aufgabe.typ === 'einfachauswahl' || aufgabe.typ === 'mehrfachauswahl'
      ? untrack(() => (mischen ? mische(aufgabe.optionen) : aufgabe.optionen))
      : [];
  const elemente = aufgabe.typ === 'reihenfolge' ? mische(aufgabe.elemente) : [];
  const lueckenText = aufgabe.typ === 'lueckentext' ? aufgabe.text.replace(/\{\{\s*[^}\s]+\s*\}\}/g, '_____') : '';

  async function umdrehen() {
    umgedreht = true;
    await tick();
    rueckseite?.focus({ preventScroll: true });
    rueckseite?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function einschaetzen(status: Status) {
    const max = maxPunkte(aufgabe);
    const anteil = status === 'richtig' ? 1 : status === 'teilweise' ? 0.5 : 0;
    onbewertet({ punkte: anteil * max, max, anteil, status });
  }
</script>

<article class="karte-wrap">
  {#if abschnitt.situation}
    <details class="situation karte">
      <summary>Ausgangssituation</summary>
      <Markdown text={abschnitt.situation} />
    </details>
  {/if}
  {#if anlagen.length > 0}
    <Anlagen {anlagen} />
  {/if}

  <div class="karte vorderseite">
    <span class="eyebrow leise klein">Frage</span>
    <div class="frage"><Markdown text={aufgabe.frage} /></div>

    {#if optionen.length}
      <ol class="material" type="A">
        {#each optionen as o (o.id)}<li><Markdown text={o.text} inline /></li>{/each}
      </ol>
    {:else if aufgabe.typ === 'zuordnung'}
      <div class="material zwei">
        <div>
          <span class="leise klein">Zuordnen:</span>
          <ul>{#each aufgabe.links as l (l.id)}<li><Markdown text={l.text} inline /></li>{/each}</ul>
        </div>
        <div>
          <span class="leise klein">Zur Auswahl:</span>
          <ul>{#each aufgabe.rechts as r (r.id)}<li><Markdown text={r.text} inline /></li>{/each}</ul>
        </div>
      </div>
    {:else if aufgabe.typ === 'reihenfolge'}
      <ul class="material">{#each elemente as e (e.id)}<li><Markdown text={e.text} inline /></li>{/each}</ul>
    {:else if aufgabe.typ === 'lueckentext'}
      <p class="material lueckentext">{lueckenText}</p>
    {:else if aufgabe.typ === 'zahl' && aufgabe.einheit}
      <p class="leise klein">Ergebnis in {aufgabe.einheit}</p>
    {/if}

    {#if !umgedreht}
      <p class="leise klein denk">Überleg dir die Antwort, dann dreh die Karte um.</p>
      <button class="knopf primaer breit" type="button" onclick={umdrehen}>Umdrehen ↻</button>
    {/if}
  </div>

  {#if umgedreht}
    <div class="karte rueckseite" bind:this={rueckseite} tabindex="-1" aria-label="Lösung">
      <span class="eyebrow klein">Lösung</span>
      <Loesung {aufgabe} />
      <div class="erklaerung">
        <span class="leise klein">Erklärung</span>
        <Markdown text={aufgabe.erklaerung} />
      </div>
      <p class="klein leise frage-selbst">Wie gut wusstest du es?</p>
      <div class="einschaetzung">
        <button class="knopf schlecht" type="button" onclick={() => einschaetzen('falsch')}>✗ Nicht gewusst</button>
        <button class="knopf teil" type="button" onclick={() => einschaetzen('teilweise')}>◐ Unsicher</button>
        <button class="knopf gut" type="button" onclick={() => einschaetzen('richtig')}>✓ Gewusst</button>
      </div>
    </div>
  {/if}
</article>

<style>
  .karte-wrap {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.9rem;
  }
  .situation summary {
    cursor: pointer;
    font-weight: 700;
  }
  .eyebrow {
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-weight: 700;
  }
  .vorderseite {
    display: grid;
    gap: 0.75rem;
    border-width: 2px;
    border-color: var(--akzent);
    animation: rein 0.25s ease-out;
  }
  .frage {
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.45;
  }
  .material {
    margin: 0;
    padding-left: 1.4rem;
    display: grid;
    gap: 0.25rem;
  }
  .material.zwei {
    padding: 0;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    gap: 0.75rem;
  }
  .material.zwei ul {
    margin: 0.2rem 0 0;
    padding-left: 1.2rem;
  }
  .lueckentext {
    padding: 0;
    white-space: pre-wrap;
  }
  .denk {
    margin: 0.25rem 0 0;
  }
  .rueckseite {
    display: grid;
    gap: 0.75rem;
    border-width: 2px;
    border-color: var(--gut);
    animation: umklappen 0.35s ease-out;
    scroll-margin-top: 4.5rem;
  }
  .rueckseite .eyebrow {
    color: var(--gut);
  }
  .erklaerung {
    border-top: 1px solid var(--rand);
    padding-top: 0.6rem;
  }
  .frage-selbst {
    margin: 0.25rem 0 0;
    text-align: center;
  }
  .einschaetzung {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.4rem;
  }
  .einschaetzung .knopf {
    padding-inline: 0.4rem;
    font-size: 0.92rem;
  }
  .knopf.schlecht {
    border-color: var(--schlecht);
    color: var(--schlecht);
  }
  .knopf.teil {
    border-color: var(--teil);
    color: var(--teil);
  }
  .knopf.gut {
    background: var(--gut);
    border-color: var(--gut);
    color: #fff;
  }
  @keyframes rein {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  @keyframes umklappen {
    from {
      opacity: 0;
      transform: perspective(800px) rotateX(-20deg);
    }
  }
</style>
