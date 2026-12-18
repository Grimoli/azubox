<script lang="ts">
  import { liveQuery } from 'dexie';
  import { STANDARD_TAGESZIEL, db, leseWert } from '../lib/db';
  import { tagSchluessel } from '../lib/datum';
  import { gehe } from '../lib/router.svelte';
  import { lernStand } from '../lib/quiz/faellig';
  import { EMPFOHLEN_MAX, alleAufgaben, starteSitzung, type SitzungsAufgabe, type SitzungsArt } from '../lib/quiz/sitzung.svelte';
  import { serie } from '../lib/statistik';
  import Ring from './Ring.svelte';

  const heute = tagSchluessel();
  const heuteAnzahl = liveQuery(() => db.antworten.where('tag').equals(heute).count());
  const lernTage = liveQuery(() => db.antworten.orderBy('tag').uniqueKeys());
  const ziel = liveQuery(() => leseWert('tagesziel', STANDARD_TAGESZIEL));
  const pakete = liveQuery(() => db.pakete.toArray());
  const fortschritt = liveQuery(() => db.fortschritt.toArray());

  const lernserie = $derived(serie(($lernTage ?? []) as string[], heute));

  /** Fällige und neue Aufgaben über die ganze Bibliothek. */
  const stand = $derived.by(() => {
    const faellig: SitzungsAufgabe[] = [];
    const neu: SitzungsAufgabe[] = [];
    for (const p of $pakete ?? []) {
      const alle = alleAufgaben(p.paket);
      const nachId = new Map(alle.map((e) => [e.aufgabe.id, e]));
      const s = lernStand(
        alle.map((e) => e.aufgabe.id),
        ($fortschritt ?? []).filter((f) => f.paketId === p.id),
      );
      faellig.push(...s.faellig.map((id) => nachId.get(id)!));
      neu.push(...s.neu.map((id) => nachId.get(id)!));
    }
    return { faellig, neu };
  });

  function lernen(art: SitzungsArt) {
    const eintraege = [...stand.faellig, ...stand.neu].slice(0, EMPFOHLEN_MAX);
    const ok = starteSitzung({
      art,
      bezeichnung: stand.faellig.length > 0 ? 'Fällige Wiederholung' : 'Neue Aufgaben',
      rueckweg: [''],
      eintraege,
      aufgabenMischen: true,
      antwortenMischen: true,
    });
    if (ok) gehe(art === 'karten' ? 'karten' : 'abfrage');
  }
</script>

{#if ($pakete ?? []).length > 0}
  <section class="karte leiste" aria-label="Dein Lerntag">
    <div class="ziel">
      <Ring wert={$heuteAnzahl ?? 0} max={$ziel ?? STANDARD_TAGESZIEL} />
      <div>
        <strong>{$heuteAnzahl ?? 0} von {$ziel ?? STANDARD_TAGESZIEL}</strong>
        <span class="leise klein">Aufgaben heute</span>
      </div>
    </div>
    <div class="wert">
      <strong>🔥 {lernserie.aktuell} {lernserie.aktuell === 1 ? 'Tag' : 'Tage'}</strong>
      <span class="leise klein">Lernserie</span>
    </div>
    <div class="wert">
      <strong>{stand.faellig.length}</strong>
      <span class="leise klein">zur Wiederholung fällig</span>
    </div>
    <div class="aktion">
      {#if stand.faellig.length + stand.neu.length > 0}
        <span class="klein leise">Jetzt {Math.min(EMPFOHLEN_MAX, stand.faellig.length + stand.neu.length)} Aufgaben lernen:</span>
        <div class="knoepfe">
          <button class="knopf primaer" type="button" onclick={() => lernen('abfrage')}>Abfrage</button>
          <button class="knopf" type="button" onclick={() => lernen('karten')}>Karteikarten</button>
        </div>
      {:else}
        <span class="klein"><strong>Alles wiederholt 🎉</strong><br /><span class="leise">Morgen ist wieder etwas fällig.</span></span>
      {/if}
    </div>
  </section>
{/if}

<style>
  .leiste {
    display: grid;
    grid-template-columns: auto auto auto 1fr;
    gap: 0.75rem 1.5rem;
    align-items: center;
    margin-bottom: 1.25rem;
  }
  .ziel {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .ziel div,
  .wert {
    display: grid;
  }
  strong {
    font-size: 1.05rem;
  }
  .aktion {
    display: grid;
    gap: 0.35rem;
    justify-items: end;
  }
  .knoepfe {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    justify-content: flex-end;
  }
  @media (max-width: 640px) {
    .leiste {
      grid-template-columns: 1fr 1fr;
    }
    .ziel {
      grid-column: 1 / -1;
    }
    .aktion {
      grid-column: 1 / -1;
      justify-items: stretch;
    }
    .knoepfe {
      justify-content: stretch;
    }
    .knoepfe .knopf {
      flex: 1;
    }
  }
</style>
