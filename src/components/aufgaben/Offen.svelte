<script lang="ts">
  import type { Aufgabe } from '../../lib/format/schema';
  import { formatPunkte } from '../../lib/quiz/bewertung';
  import Markdown from '../Markdown.svelte';

  let {
    aufgabe,
    wert = $bindable(),
    aufgedeckt,
    fertig,
  }: { aufgabe: Extract<Aufgabe, { typ: 'offen' }>; wert: number[]; aufgedeckt: boolean; fertig: boolean } = $props();

  function umschalten(i: number) {
    if (fertig) return;
    wert = wert.includes(i) ? wert.filter((x) => x !== i) : [...wert, i];
  }
</script>

{#if !aufgedeckt}
  <div class="meldung anleitung">
    <strong>So geht's:</strong> Überleg dir deine Antwort – am besten schreibst du sie kurz auf Papier. Deck dann die
    Musterlösung auf und hak ab, was du richtig hattest.
  </div>
{:else}
  <div class="muster">
    <h3>Musterlösung</h3>
    <Markdown text={aufgabe.musterloesung} />
  </div>
  <fieldset class="wahlen">
    <legend>Was hattest du? Hak ehrlich ab:</legend>
    {#each aufgabe.kriterien as k, i}
      {@const gewaehlt = wert.includes(i)}
      <label class="wahl" class:gewaehlt={gewaehlt && !fertig} class:gesperrt={fertig} class:ist-richtig={fertig && gewaehlt}>
        <input type="checkbox" checked={gewaehlt} disabled={fertig} onchange={() => umschalten(i)} />
        <span class="marke" aria-hidden="true">{gewaehlt ? '✓' : ''}</span>
        <span class="wahl-text">{k.text}</span>
        <span class="chip">{formatPunkte(k.punkte)} P.</span>
      </label>
    {/each}
  </fieldset>
{/if}

<style>
  .anleitung {
    background: var(--akzent-weich);
  }
  .muster {
    background: var(--flaeche-2);
    border-radius: var(--radius-klein);
    padding: 0.9rem 1rem;
    margin-bottom: 1rem;
  }
  .muster h3 {
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-2);
    margin-bottom: 0.4rem;
  }
  legend {
    font-weight: 700;
    margin-bottom: 0.5rem;
    padding: 0;
  }
  .chip {
    flex: none;
    align-self: center;
  }
</style>
