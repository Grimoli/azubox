<script lang="ts">
  import { merkeErgebnis } from '../lib/db';
  import { nachAntwort } from '../lib/motivation.svelte';
  import { gehe } from '../lib/router.svelte';
  import type { Bewertung } from '../lib/quiz/bewertung';
  import { sitzung, starteSitzung } from '../lib/quiz/sitzung.svelte';
  import Karteikarte from './Karteikarte.svelte';
  import SitzungsEnde from './SitzungsEnde.svelte';

  const s = $derived(sitzung.aktuell);
  const fertig = $derived(s ? s.index >= s.eintraege.length : false);
  const gewusst = $derived(s ? s.ergebnisse.filter((e) => e?.status === 'richtig').length : 0);

  function bewertet(b: Bewertung) {
    if (!s) return;
    const e = s.eintraege[s.index];
    s.ergebnisse[s.index] = b;
    void merkeErgebnis(e.paket.id, e.aufgabe.id, b.status, 'karten').then(nachAntwort);
    s.index++;
    window.scrollTo(0, 0);
  }

  function fehlerUeben(ids: string[]) {
    if (!s) return;
    const menge = new Set(ids);
    starteSitzung({
      art: 'karten',
      bezeichnung: 'Nochmal: nicht gewusst',
      rueckweg: s.rueckweg,
      eintraege: s.eintraege.filter((e) => menge.has(e.aufgabe.id)),
      aufgabenMischen: true,
      antwortenMischen: s.antwortenMischen,
    });
  }

  function beenden() {
    const ziel = s?.rueckweg ?? [''];
    sitzung.aktuell = null;
    gehe(...ziel);
  }
</script>

{#if !s || s.art !== 'karten'}
  <div class="karte">
    <h1>Keine Karteikarten aktiv</h1>
    <p>Wähle in der Bibliothek ein Lernpaket aus und starte dort die Karteikarten.</p>
    <a class="knopf primaer" href="#/">Zur Bibliothek</a>
  </div>
{:else}
  <div class="leiste">
    <button class="knopf text" type="button" onclick={beenden}>✕ Beenden</button>
    <span class="leise klein">🗂️ {s.bezeichnung} · ✓ {gewusst}</span>
    <span class="stand">{Math.min(s.index + 1, s.eintraege.length)}/{s.eintraege.length}</span>
  </div>
  <div class="stapel" aria-hidden="true">
    {#each s.eintraege as _, i}
      <span class:fertig={i < s.index} class:jetzt={i === s.index} class={s.ergebnisse[i]?.status}></span>
    {/each}
  </div>

  {#if !fertig}
    {#key `${s.start}-${s.index}`}
      <Karteikarte eintrag={s.eintraege[s.index]} mischen={s.antwortenMischen} onbewertet={bewertet} />
    {/key}
  {:else}
    <SitzungsEnde {s} zeigePunkte={false} onfehler={fehlerUeben} onbeenden={beenden} />
  {/if}
{/if}

<style>
  .leiste {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0 -0.6rem 0.4rem;
  }
  .stand {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    padding-right: 0.6rem;
  }
  .stapel {
    display: flex;
    gap: 3px;
    margin-bottom: 1.25rem;
  }
  .stapel span {
    flex: 1;
    height: 8px;
    border-radius: 3px;
    background: var(--flaeche-2);
  }
  .stapel span.jetzt {
    background: var(--akzent);
    opacity: 0.5;
  }
  .stapel span.richtig {
    background: var(--gut);
  }
  .stapel span.teilweise {
    background: var(--teil);
  }
  .stapel span.falsch {
    background: var(--schlecht);
  }
</style>
