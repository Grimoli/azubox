<script lang="ts">
  import type { Anlage } from '../lib/format/schema';
  import AnlageDialog from './AnlageDialog.svelte';

  let { anlagen }: { anlagen: Anlage[] } = $props();

  let offen = $state<Anlage | null>(null);

  const SYMBOL: Record<Anlage['typ'], string> = { tabelle: '▦', text: '¶', bild: '🖼', pdf: 'PDF' };
</script>

<div class="anlagen" role="group" aria-label="Anlagen">
  <span class="leise klein">Anlagen:</span>
  {#each anlagen as anlage (anlage.id)}
    <button class="knopf anlage" type="button" onclick={() => (offen = anlage)}>
      <span class="symbol" aria-hidden="true">{SYMBOL[anlage.typ]}</span>
      {anlage.titel}
    </button>
  {/each}
</div>

{#if offen}
  {#key offen}
    <AnlageDialog anlage={offen} onschliessen={() => (offen = null)} />
  {/key}
{/if}

<style>
  .anlagen {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }
  .anlage {
    min-height: 40px;
    padding: 0.4rem 0.8rem;
    font-size: 0.9rem;
    background: var(--akzent-weich);
    border-color: transparent;
    color: var(--akzent);
  }
  .symbol {
    font-size: 0.8rem;
    font-weight: 800;
  }
</style>
