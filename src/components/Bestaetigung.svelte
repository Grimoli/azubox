<script lang="ts">
  import { onMount } from 'svelte';

  let {
    titel,
    text,
    knopf,
    onja,
    onnein,
  }: { titel: string; text: string; knopf: string; onja: () => void; onnein: () => void } = $props();

  let dialog: HTMLDialogElement;
  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} class="karte" aria-labelledby="bestaetigung-titel" onclose={onnein}>
  <h2 id="bestaetigung-titel">{titel}</h2>
  <p>{text}</p>
  <div class="knoepfe">
    <button class="knopf" type="button" onclick={onnein}>Abbrechen</button>
    <button class="knopf gefahr voll" type="button" onclick={onja}>{knopf}</button>
  </div>
</dialog>

<style>
  dialog {
    width: min(26rem, calc(100% - 2rem));
    color: var(--text);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
  }
  .knoepfe {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;
  }
</style>
