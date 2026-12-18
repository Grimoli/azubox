<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type { Ordner } from '../lib/db';
  import { WURZEL, baumListe } from '../lib/ordner';

  let {
    titel,
    ordner,
    aktuell,
    ausschliessen = new Set<string>(),
    onwahl,
    onabbrechen,
  }: {
    titel: string;
    ordner: Ordner[];
    aktuell: string;
    ausschliessen?: Set<string>;
    onwahl: (id: string) => void;
    onabbrechen: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let gewaehlt = $state(untrack(() => aktuell));
  const liste = $derived(baumListe(ordner, ausschliessen));

  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} class="karte" aria-labelledby="wahl-titel" onclose={onabbrechen}>
  <h2 id="wahl-titel">{titel}</h2>
  <fieldset>
    <legend class="nur-screenreader">Zielordner</legend>
    <label class="eintrag" class:aktiv={gewaehlt === WURZEL}>
      <input type="radio" name="ziel" value={WURZEL} bind:group={gewaehlt} />
      <span>📚 Bibliothek (oberste Ebene)</span>
    </label>
    {#each liste as { ordner: o, tiefe } (o.id)}
      <label class="eintrag" class:aktiv={gewaehlt === o.id} style:padding-left="{0.75 + (tiefe + 1) * 1.1}rem">
        <input type="radio" name="ziel" value={o.id} bind:group={gewaehlt} />
        <span>📁 {o.name}</span>
      </label>
    {/each}
  </fieldset>
  <div class="knoepfe">
    <button class="knopf" type="button" onclick={onabbrechen}>Abbrechen</button>
    <button class="knopf primaer" type="button" onclick={() => onwahl(gewaehlt)} disabled={gewaehlt === aktuell}>
      Hierhin verschieben
    </button>
  </div>
</dialog>

<style>
  dialog {
    width: min(30rem, calc(100% - 2rem));
    max-height: calc(100% - 2rem);
    color: var(--text);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
  }
  fieldset {
    border: 0;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.25rem;
    max-height: 55vh;
    overflow: auto;
  }
  .eintrag {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    padding: 0.35rem 0.75rem;
    border-radius: var(--radius-klein);
    cursor: pointer;
  }
  .eintrag:hover {
    background: var(--flaeche-2);
  }
  .eintrag.aktiv {
    background: var(--akzent-weich);
    color: var(--akzent);
    font-weight: 600;
  }
  .eintrag input {
    accent-color: var(--akzent);
  }
  .knoepfe {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;
  }
</style>
