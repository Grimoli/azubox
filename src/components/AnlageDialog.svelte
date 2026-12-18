<script lang="ts">
  import { onMount } from 'svelte';
  import type { Anlage } from '../lib/format/schema';
  import Markdown from './Markdown.svelte';
  import PdfAnsicht from './PdfAnsicht.svelte';

  let { anlage, onschliessen }: { anlage: Anlage; onschliessen: () => void } = $props();

  let dialog: HTMLDialogElement;
  let zoom = $state(1);
  let abgebaut = false;

  onMount(() => {
    dialog.showModal();
    return () => {
      // Beim Abbau still schließen, ohne onschliessen auszulösen
      abgebaut = true;
      if (dialog.open) dialog.close();
    };
  });
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="anlage-titel"
  onclose={() => !abgebaut && onschliessen()}
  onclick={(e) => e.target === dialog && onschliessen()}
>
  <div class="rahmen">
    <header>
      <h2 id="anlage-titel">{anlage.titel}</h2>
      {#if anlage.typ === 'bild'}
        <div class="zoom" role="group" aria-label="Zoom">
          <button class="knopf text" type="button" onclick={() => (zoom = Math.max(1, zoom - 0.5))} disabled={zoom <= 1} aria-label="Verkleinern">−</button>
          <span class="klein">{Math.round(zoom * 100)} %</span>
          <button class="knopf text" type="button" onclick={() => (zoom = Math.min(4, zoom + 0.5))} disabled={zoom >= 4} aria-label="Vergrößern">＋</button>
        </div>
      {/if}
      <button class="knopf text schliessen" type="button" onclick={onschliessen} aria-label="Anlage schließen">✕</button>
    </header>
    <div class="koerper">
      {#if anlage.typ === 'tabelle' || anlage.typ === 'text'}
        <Markdown text={anlage.inhalt} />
      {:else if anlage.typ === 'bild'}
        <div class="bild">
          <img src={anlage.daten} alt={anlage.alt} style:width="{zoom * 100}%" />
        </div>
      {:else if anlage.typ === 'pdf'}
        <PdfAnsicht daten={anlage.daten} titel={anlage.titel} />
      {/if}
    </div>
  </div>
</dialog>

<style>
  dialog {
    padding: 0;
    border: 1px solid var(--rand);
    border-radius: var(--radius);
    background: var(--flaeche);
    color: var(--text);
    width: min(56rem, calc(100% - 2rem));
    max-width: none;
    height: min(48rem, calc(100% - 2rem));
    max-height: none;
    box-shadow: var(--schatten);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.55);
  }
  @media (max-width: 640px) {
    dialog {
      width: 100%;
      height: 100%;
      border-radius: 0;
      border: 0;
    }
  }
  .rahmen {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: calc(0.4rem + env(safe-area-inset-top)) 0.5rem 0.4rem 1rem;
    border-bottom: 1px solid var(--rand);
  }
  h2 {
    flex: 1;
    margin: 0;
    font-size: 1.05rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .zoom {
    display: flex;
    align-items: center;
    gap: 0.1rem;
  }
  .zoom .knopf,
  .schliessen {
    min-width: 44px;
    font-size: 1.15rem;
  }
  .koerper {
    flex: 1;
    overflow: auto;
    padding: 1rem;
    padding-bottom: calc(1rem + env(safe-area-inset-bottom));
  }
  .bild {
    overflow: auto;
  }
  .bild img {
    display: block;
    max-width: none;
    height: auto;
    margin: 0 auto;
    border-radius: 6px;
  }
</style>
