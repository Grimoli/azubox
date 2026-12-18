<script lang="ts">
  import { untrack } from 'svelte';
  import { flip } from 'svelte/animate';
  import type { Aufgabe } from '../../lib/format/schema';
  import { mischenAnders } from '../../lib/quiz/mischen';
  import Markdown from '../Markdown.svelte';

  let {
    aufgabe,
    wert = $bindable(),
    fertig,
  }: { aufgabe: Extract<Aufgabe, { typ: 'reihenfolge' }>; wert: string[]; fertig: boolean } = $props();

  // Die Anzeige startet immer gemischt (nie schon in der richtigen Reihenfolge)
  untrack(() => {
    if (wert.length === 0) wert = mischenAnders(aufgabe.loesung);
  });

  let meldung = $state('');

  function textVon(id: string): string {
    return aufgabe.elemente.find((e) => e.id === id)?.text ?? '';
  }

  function verschiebe(index: number, richtung: -1 | 1) {
    const ziel = index + richtung;
    if (fertig || ziel < 0 || ziel >= wert.length) return;
    const neu = [...wert];
    [neu[index], neu[ziel]] = [neu[ziel], neu[index]];
    wert = neu;
    meldung = `„${textVon(neu[ziel])}“ ist jetzt an Position ${ziel + 1}.`;
  }
</script>

<p class="leise klein hinweis">Verschiebe die Einträge mit den Pfeilen. Oben steht der erste Schritt.</p>
<ol class="reihe">
  {#each wert as id, i (id)}
    {@const richtig = aufgabe.loesung[i] === id}
    <li
      class="wahl gesperrt"
      class:ist-richtig={fertig && richtig}
      class:ist-falsch={fertig && !richtig}
      animate:flip={{ duration: 180 }}
    >
      <span class="marke" aria-hidden="true">{i + 1}</span>
      <span class="wahl-text"><Markdown text={textVon(id)} inline /></span>
      {#if !fertig}
        <span class="pfeile">
          <button
            class="knopf text pfeil"
            type="button"
            onclick={() => verschiebe(i, -1)}
            disabled={i === 0}
            aria-label="„{textVon(id)}“ nach oben">↑</button
          >
          <button
            class="knopf text pfeil"
            type="button"
            onclick={() => verschiebe(i, 1)}
            disabled={i === wert.length - 1}
            aria-label="„{textVon(id)}“ nach unten">↓</button
          >
        </span>
      {:else}
        <span class="urteil-zeichen" class:gut={richtig} class:schlecht={!richtig}>{richtig ? '✓' : '✗'}</span>
      {/if}
    </li>
  {/each}
</ol>
<p class="nur-screenreader" aria-live="polite">{meldung}</p>

{#if fertig && wert.some((id, i) => aufgabe.loesung[i] !== id)}
  <div class="loesung">
    <p class="loesungshinweis">Richtige Reihenfolge:</p>
    <ol>
      {#each aufgabe.loesung as id}
        <li><Markdown text={textVon(id)} inline /></li>
      {/each}
    </ol>
  </div>
{/if}

<style>
  .hinweis {
    margin: -0.25rem 0 0.6rem;
  }
  .reihe {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }
  .reihe .wahl {
    align-items: center;
    padding-block: 0.4rem;
  }
  .pfeile {
    display: flex;
    gap: 0.15rem;
    flex: none;
  }
  .pfeil {
    min-width: 44px;
    font-size: 1.2rem;
    padding: 0.3rem;
  }
  .loesung {
    margin-top: 0.9rem;
  }
  .loesung p {
    margin-bottom: 0.25rem;
  }
  .loesung ol {
    margin: 0;
    padding-left: 1.4rem;
  }
</style>
