<script lang="ts">
  import { untrack } from 'svelte';
  import type { Aufgabe } from '../../lib/format/schema';
  import { mischen as mische } from '../../lib/quiz/mischen';
  import Markdown from '../Markdown.svelte';

  type AuswahlAufgabe = Extract<Aufgabe, { typ: 'einfachauswahl' | 'mehrfachauswahl' }>;

  let {
    aufgabe,
    wert = $bindable(),
    fertig,
    mischen,
  }: { aufgabe: AuswahlAufgabe; wert: string | null | string[]; fertig: boolean; mischen: boolean } = $props();

  const mehrfach = untrack(() => aufgabe.typ === 'mehrfachauswahl');
  const optionen = untrack(() => (mischen ? mische(aufgabe.optionen) : aufgabe.optionen));
  const loesung = $derived(new Set(Array.isArray(aufgabe.loesung) ? aufgabe.loesung : [aufgabe.loesung]));
  const name = untrack(() => `wahl-${aufgabe.id}`);

  function istGewaehlt(id: string): boolean {
    return Array.isArray(wert) ? wert.includes(id) : wert === id;
  }

  function umschalten(id: string) {
    if (fertig) return;
    if (!mehrfach) {
      wert = id;
      return;
    }
    const liste = Array.isArray(wert) ? wert : [];
    wert = liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id];
  }
</script>

<fieldset class="wahlen">
  <legend class="nur-screenreader">{mehrfach ? 'Wähle alle passenden Antworten' : 'Wähle eine Antwort'}</legend>
  {#each optionen as option, i (option.id)}
    {@const gewaehlt = istGewaehlt(option.id)}
    {@const richtig = loesung.has(option.id)}
    <label
      class="wahl"
      class:rund={!mehrfach}
      class:gewaehlt={gewaehlt && !fertig}
      class:gesperrt={fertig}
      class:ist-richtig={fertig && richtig}
      class:ist-falsch={fertig && gewaehlt && !richtig}
    >
      <input
        type={mehrfach ? 'checkbox' : 'radio'}
        {name}
        value={option.id}
        checked={gewaehlt}
        disabled={fertig}
        onchange={() => umschalten(option.id)}
      />
      <span class="marke" aria-hidden="true">{fertig && richtig ? '✓' : fertig && gewaehlt ? '✗' : String.fromCharCode(65 + i)}</span>
      <span class="wahl-text"><Markdown text={option.text} inline /></span>
      {#if fertig && richtig}
        <span class="urteil-zeichen gut">{gewaehlt ? 'richtig' : mehrfach ? 'fehlte' : 'richtige Antwort'}</span>
      {:else if fertig && gewaehlt}
        <span class="urteil-zeichen schlecht">falsch</span>
      {/if}
    </label>
  {/each}
</fieldset>
