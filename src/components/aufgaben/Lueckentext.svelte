<script lang="ts">
  import { untrack } from 'svelte';
  import type { Aufgabe } from '../../lib/format/schema';
  import { mischen as mische } from '../../lib/quiz/mischen';

  let {
    aufgabe,
    wert = $bindable(),
    fertig,
    mischen,
  }: {
    aufgabe: Extract<Aufgabe, { typ: 'lueckentext' }>;
    wert: Record<string, string>;
    fertig: boolean;
    mischen: boolean;
  } = $props();

  type Teil = { art: 'text'; text: string } | { art: 'luecke'; id: string; nr: number };

  // Text an den {{id}}-Stellen aufteilen. Der Text wird als reiner Text angezeigt, nie als HTML.
  const teile: Teil[] = untrack(() => {
    const liste: Teil[] = [];
    let rest = 0;
    let nr = 0;
    for (const m of aufgabe.text.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)) {
      if (m.index > rest) liste.push({ art: 'text', text: aufgabe.text.slice(rest, m.index) });
      liste.push({ art: 'luecke', id: m[1], nr: ++nr });
      rest = m.index + m[0].length;
    }
    if (rest < aufgabe.text.length) liste.push({ art: 'text', text: aufgabe.text.slice(rest) });
    return liste;
  });

  const optionen = untrack(() =>
    Object.fromEntries(
      Object.entries(aufgabe.luecken).map(([id, l]) => [id, mischen ? mische(l.optionen) : l.optionen]),
    ),
  );
</script>

<p class="lueckentext">
  {#each teile as teil}
    {#if teil.art === 'text'}
      {teil.text}
    {:else}
      {@const gewaehlt = wert[teil.id] ?? ''}
      {@const richtig = gewaehlt === aufgabe.luecken[teil.id].loesung}
      <select
        class="auswahlfeld"
        class:gewaehlt={gewaehlt && !fertig}
        class:ist-richtig={fertig && richtig}
        class:ist-falsch={fertig && !richtig}
        aria-label="Lücke {teil.nr}{fertig ? (richtig ? ', richtig' : `, falsch – richtig ist: ${aufgabe.luecken[teil.id].loesung}`) : ''}"
        value={gewaehlt}
        disabled={fertig}
        onchange={(e) => (wert = { ...wert, [teil.id]: e.currentTarget.value })}
      >
        <option value="" disabled>({teil.nr}) wählen …</option>
        {#each optionen[teil.id] as o}
          <option value={o}>{o}</option>
        {/each}
      </select>{#if fertig && !richtig}<span class="loesungshinweis"> → {aufgabe.luecken[teil.id].loesung}</span>{/if}
    {/if}
  {/each}
</p>

<style>
  .lueckentext {
    white-space: pre-wrap;
    line-height: 2.6;
    margin: 0;
  }
  .lueckentext select {
    max-width: 100%;
    text-overflow: ellipsis;
    white-space: normal;
    line-height: 1.3;
    vertical-align: middle;
    margin: 0.1rem 0;
  }
</style>
