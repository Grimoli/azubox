<script lang="ts">
  import type { Aufgabe } from '../lib/format/schema';
  import { formatZahl } from '../lib/quiz/bewertung';
  import Markdown from './Markdown.svelte';

  /** Zeigt die richtige Lösung einer Aufgabe kompakt an (Rückseite der Karteikarte). */
  let { aufgabe }: { aufgabe: Aufgabe } = $props();

  function textVon(liste: { id: string; text: string }[], id: string): string {
    return liste.find((x) => x.id === id)?.text ?? id;
  }
</script>

<div class="loesung">
  {#if aufgabe.typ === 'einfachauswahl'}
    <p class="haupt">✓ <Markdown text={textVon(aufgabe.optionen, aufgabe.loesung)} inline /></p>
  {:else if aufgabe.typ === 'mehrfachauswahl'}
    <ul class="haken">
      {#each aufgabe.loesung as id}
        <li><Markdown text={textVon(aufgabe.optionen, id)} inline /></li>
      {/each}
    </ul>
  {:else if aufgabe.typ === 'wahrfalsch'}
    <p class="haupt">{aufgabe.loesung ? '✓ Wahr' : '✗ Falsch'}</p>
  {:else if aufgabe.typ === 'zuordnung'}
    <ul class="paare">
      {#each aufgabe.links as l (l.id)}
        <li>
          <span><Markdown text={l.text} inline /></span>
          <span class="pfeil" aria-label="gehört zu">→</span>
          <strong><Markdown text={textVon(aufgabe.rechts, aufgabe.loesung[l.id])} inline /></strong>
        </li>
      {/each}
    </ul>
  {:else if aufgabe.typ === 'reihenfolge'}
    <ol>
      {#each aufgabe.loesung as id}
        <li><Markdown text={textVon(aufgabe.elemente, id)} inline /></li>
      {/each}
    </ol>
  {:else if aufgabe.typ === 'lueckentext'}
    <p class="lueckentext">
      {#each aufgabe.text.split(/(\{\{\s*[^}\s]+\s*\}\})/) as teil}
        {@const m = teil.match(/^\{\{\s*([^}\s]+)\s*\}\}$/)}
        {#if m}<mark>{aufgabe.luecken[m[1]]?.loesung}</mark>{:else}{teil}{/if}
      {/each}
    </p>
  {:else if aufgabe.typ === 'zahl'}
    <p class="haupt">{formatZahl(aufgabe.loesung, aufgabe.nachkommastellen)}{aufgabe.einheit ? ` ${aufgabe.einheit}` : ''}</p>
    {#if aufgabe.rechenweg}
      <div class="rechenweg"><Markdown text={aufgabe.rechenweg} /></div>
    {/if}
  {:else if aufgabe.typ === 'offen'}
    <Markdown text={aufgabe.musterloesung} />
  {/if}
</div>

<style>
  .loesung {
    display: grid;
    gap: 0.5rem;
  }
  .haupt {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--gut);
    margin: 0;
  }
  ul,
  ol {
    margin: 0;
    padding-left: 1.3rem;
    display: grid;
    gap: 0.25rem;
  }
  .haken {
    list-style: '✓  ';
    color: var(--gut);
    font-weight: 600;
  }
  .paare {
    list-style: none;
    padding: 0;
  }
  .paare li {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: baseline;
  }
  .paare strong {
    color: var(--gut);
  }
  .pfeil {
    color: var(--text-2);
  }
  .lueckentext {
    white-space: pre-wrap;
    margin: 0;
    line-height: 1.8;
  }
  mark {
    background: var(--gut-weich);
    color: var(--gut);
    font-weight: 700;
    padding: 0.05rem 0.35rem;
    border-radius: 6px;
  }
  .rechenweg {
    background: var(--flaeche-2);
    border-radius: var(--radius-klein);
    padding: 0.6rem 0.8rem;
  }
</style>
