<script lang="ts">
  import { untrack } from 'svelte';
  import type { Aufgabe } from '../../lib/format/schema';
  import { mischen as mische } from '../../lib/quiz/mischen';
  import Markdown from '../Markdown.svelte';

  let {
    aufgabe,
    wert = $bindable(),
    fertig,
    mischen,
  }: {
    aufgabe: Extract<Aufgabe, { typ: 'zuordnung' }>;
    wert: Record<string, string>;
    fertig: boolean;
    mischen: boolean;
  } = $props();

  const links = untrack(() => (mischen ? mische(aufgabe.links) : aufgabe.links));
  const rechts = untrack(() => (mischen ? mische(aufgabe.rechts) : aufgabe.rechts));

  function textVon(id: string): string {
    return aufgabe.rechts.find((r) => r.id === id)?.text ?? '';
  }

  function waehle(linksId: string, rechtsId: string) {
    wert = { ...wert, [linksId]: rechtsId };
  }
</script>

<ul class="zuordnung">
  {#each links as l, i (l.id)}
    {@const gewaehlt = wert[l.id] ?? ''}
    {@const richtig = gewaehlt === aufgabe.loesung[l.id]}
    <li>
      <label class="links" for="zu-{aufgabe.id}-{l.id}"><Markdown text={l.text} inline /></label>
      <div class="rechts">
        <select
          id="zu-{aufgabe.id}-{l.id}"
          class="auswahlfeld"
          class:gewaehlt={gewaehlt && !fertig}
          class:ist-richtig={fertig && richtig}
          class:ist-falsch={fertig && !richtig}
          value={gewaehlt}
          disabled={fertig}
          onchange={(e) => waehle(l.id, e.currentTarget.value)}
          aria-describedby={fertig ? `zu-${aufgabe.id}-${l.id}-urteil` : undefined}
        >
          <option value="" disabled>Bitte wählen …</option>
          {#each rechts as r (r.id)}
            <option value={r.id}>{r.text}</option>
          {/each}
        </select>
        {#if fertig}
          <span id="zu-{aufgabe.id}-{l.id}-urteil" class="urteil">
            {#if richtig}
              <span class="urteil-zeichen gut">✓ richtig</span>
            {:else}
              <span class="urteil-zeichen schlecht">✗</span>
              <span class="loesungshinweis">Richtig: {textVon(aufgabe.loesung[l.id])}</span>
            {/if}
          </span>
        {/if}
      </div>
      {#if i < links.length - 1}<hr />{/if}
    </li>
  {/each}
</ul>

<style>
  .zuordnung {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.75rem;
  }
  .links {
    display: block;
    font-weight: 600;
    margin-bottom: 0.35rem;
  }
  .rechts {
    display: grid;
    gap: 0.35rem;
  }
  .rechts select {
    width: 100%;
  }
  .urteil {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: baseline;
  }
  hr {
    border: 0;
    border-top: 1px solid var(--rand);
    margin: 0.75rem 0 0;
  }
</style>
