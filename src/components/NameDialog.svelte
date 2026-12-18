<script lang="ts">
  import { onMount, untrack } from 'svelte';

  let {
    titel,
    knopf,
    start = '',
    onok,
    onabbrechen,
  }: { titel: string; knopf: string; start?: string; onok: (name: string) => void; onabbrechen: () => void } = $props();

  let dialog: HTMLDialogElement;
  let name = $state(untrack(() => start));
  const gueltig = $derived(name.trim().length > 0 && name.trim().length <= 80);

  onMount(() => dialog.showModal());

  function absenden(e: SubmitEvent) {
    e.preventDefault();
    if (gueltig) onok(name.trim());
  }
</script>

<dialog bind:this={dialog} class="karte" aria-labelledby="name-titel" onclose={onabbrechen}>
  <form onsubmit={absenden}>
    <h2 id="name-titel">{titel}</h2>
    <label class="nur-screenreader" for="name-feld">Name</label>
    <!-- svelte-ignore a11y_autofocus -->
    <input id="name-feld" class="feld" bind:value={name} maxlength="80" autocomplete="off" autofocus placeholder="z. B. FU-IT" />
    <div class="knoepfe">
      <button class="knopf" type="button" onclick={onabbrechen}>Abbrechen</button>
      <button class="knopf primaer" type="submit" disabled={!gueltig}>{knopf}</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(26rem, calc(100% - 2rem));
    color: var(--text);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
  }
  .feld {
    width: 100%;
    font: inherit;
    font-size: 1.05rem;
    color: var(--text);
    background: var(--flaeche);
    border: 2px solid var(--rand);
    border-radius: var(--radius-klein);
    padding: 0.6rem 0.8rem;
    min-height: 48px;
  }
  .feld:focus {
    border-color: var(--akzent);
    outline: none;
  }
  .knoepfe {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;
  }
</style>
