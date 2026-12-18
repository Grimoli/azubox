<script lang="ts">
  import type { Aufgabe } from '../../lib/format/schema';
  import { formatZahl, parseZahl, zahlRichtig } from '../../lib/quiz/bewertung';

  let {
    aufgabe,
    wert = $bindable(),
    fertig,
    onenter,
  }: {
    aufgabe: Extract<Aufgabe, { typ: 'zahl' }>;
    wert: string;
    fertig: boolean;
    onenter: () => void;
  } = $props();

  const zahl = $derived(parseZahl(wert));
  const richtig = $derived(
    zahl !== null && zahlRichtig(zahl, aufgabe.loesung, aufgabe.toleranz ?? 0, aufgabe.toleranzArt ?? 'absolut'),
  );
  const feldId = $derived(`zahl-${aufgabe.id}`);

  function eingabe(e: Event & { currentTarget: HTMLInputElement }) {
    // Nur Ziffern, Komma, Punkt und Minus zulassen
    const bereinigt = e.currentTarget.value.replace(/[^\d.,-]/g, '');
    if (bereinigt !== e.currentTarget.value) e.currentTarget.value = bereinigt;
    wert = bereinigt;
  }
</script>

<label class="nur-screenreader" for={feldId}>Dein Ergebnis{aufgabe.einheit ? ` in ${aufgabe.einheit}` : ''}</label>
<div class="zeile">
  <input
    id={feldId}
    class="feld"
    class:ist-richtig={fertig && richtig}
    class:ist-falsch={fertig && !richtig}
    type="text"
    inputmode="decimal"
    autocomplete="off"
    enterkeyhint="done"
    spellcheck="false"
    placeholder="Ergebnis"
    value={wert}
    oninput={eingabe}
    onkeydown={(e) => e.key === 'Enter' && onenter()}
    disabled={fertig}
  />
  {#if aufgabe.einheit}<span class="einheit">{aufgabe.einheit}</span>{/if}
</div>
{#if !fertig}
  <p class="leise klein hinweis">
    Ohne Tausenderpunkt eingeben, z. B. 1045,5{aufgabe.nachkommastellen !== undefined
      ? ` · auf ${aufgabe.nachkommastellen} Nachkommastellen`
      : ''}.
  </p>
{:else}
  <p class="ergebnis">
    {#if richtig}
      <span class="urteil-zeichen gut">✓ richtig</span>
    {:else}
      <span class="urteil-zeichen schlecht">✗</span>
    {/if}
    <span class="loesungshinweis">
      Lösung: {formatZahl(aufgabe.loesung, aufgabe.nachkommastellen)}{aufgabe.einheit ? ` ${aufgabe.einheit}` : ''}
    </span>
  </p>
{/if}

<style>
  .zeile {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .feld {
    font: inherit;
    font-size: 1.3rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--text);
    background: var(--flaeche);
    border: 2px solid var(--rand);
    border-radius: var(--radius-klein);
    padding: 0.55rem 0.8rem;
    min-height: 52px;
    width: min(16rem, 100%);
  }
  .feld:focus {
    border-color: var(--akzent);
    outline: none;
  }
  .feld:focus-visible {
    outline: 3px solid var(--akzent);
    outline-offset: 2px;
  }
  .feld.ist-richtig {
    border-color: var(--gut);
    background: var(--gut-weich);
  }
  .feld.ist-falsch {
    border-color: var(--schlecht);
    background: var(--schlecht-weich);
  }
  .feld:disabled {
    opacity: 1;
    color: var(--text);
    -webkit-text-fill-color: var(--text);
  }
  .einheit {
    font-size: 1.2rem;
    font-weight: 600;
    color: var(--text-2);
  }
  .hinweis {
    margin: 0.5rem 0 0;
  }
  .ergebnis {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    margin: 0.6rem 0 0;
  }
</style>
