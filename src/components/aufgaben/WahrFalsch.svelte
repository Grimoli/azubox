<script lang="ts">
  import type { Aufgabe } from '../../lib/format/schema';

  let {
    aufgabe,
    wert = $bindable(),
    fertig,
  }: { aufgabe: Extract<Aufgabe, { typ: 'wahrfalsch' }>; wert: boolean | null; fertig: boolean } = $props();

  const optionen = [
    { wert: true, text: 'Wahr', zeichen: 'W' },
    { wert: false, text: 'Falsch', zeichen: 'F' },
  ];
</script>

<fieldset class="wahlen zwei">
  <legend class="nur-screenreader">Ist die Aussage wahr oder falsch?</legend>
  {#each optionen as o}
    {@const gewaehlt = wert === o.wert}
    {@const richtig = aufgabe.loesung === o.wert}
    <label
      class="wahl rund"
      class:gewaehlt={gewaehlt && !fertig}
      class:gesperrt={fertig}
      class:ist-richtig={fertig && richtig}
      class:ist-falsch={fertig && gewaehlt && !richtig}
    >
      <input
        type="radio"
        name="wf-{aufgabe.id}"
        checked={gewaehlt}
        disabled={fertig}
        onchange={() => (wert = o.wert)}
      />
      <span class="marke" aria-hidden="true">{fertig && richtig ? '✓' : fertig && gewaehlt ? '✗' : o.zeichen}</span>
      <span class="wahl-text"><strong>{o.text}</strong></span>
      {#if fertig && richtig}
        <span class="urteil-zeichen gut">richtig</span>
      {:else if fertig && gewaehlt}
        <span class="urteil-zeichen schlecht">falsch</span>
      {/if}
    </label>
  {/each}
</fieldset>

<style>
  .zwei {
    grid-template-columns: 1fr 1fr;
  }
</style>
