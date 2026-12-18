<script lang="ts">
  import { liveQuery } from 'dexie';
  import { STANDARD_TAGESZIEL, db, leseWert } from '../lib/db';
  import { tagSchluessel } from '../lib/datum';
  import { formatPunkte, type Bewertung } from '../lib/quiz/bewertung';
  import type { Sitzung } from '../lib/quiz/sitzung.svelte';
  import Ring from './Ring.svelte';

  let {
    s,
    zeigePunkte = true,
    onfehler,
    onbeenden,
  }: { s: Sitzung; zeigePunkte?: boolean; onfehler: (ids: string[]) => void; onbeenden: () => void } = $props();

  const heute = liveQuery(() => db.antworten.where('tag').equals(tagSchluessel()).count());
  const ziel = liveQuery(() => leseWert('tagesziel', STANDARD_TAGESZIEL));

  const a = $derived.by(() => {
    const liste = s.ergebnisse.filter((e): e is Bewertung => e !== null);
    return {
      richtig: liste.filter((e) => e.status === 'richtig').length,
      teilweise: liste.filter((e) => e.status === 'teilweise').length,
      falsch: liste.filter((e) => e.status === 'falsch').length,
      punkte: liste.reduce((x, e) => x + e.punkte, 0),
      max: liste.reduce((x, e) => x + e.max, 0),
      nichtRichtig: s.eintraege.filter((_, i) => s.ergebnisse[i]?.status !== 'richtig').map((e) => e.aufgabe.id),
    };
  });

  const perfekt = $derived(a.falsch === 0 && a.teilweise === 0);
</script>

<section class="karte ergebnis" aria-live="polite">
  <div class="gross" aria-hidden="true">{perfekt ? '🎉' : a.richtig >= s.eintraege.length / 2 ? '👍' : '💪'}</div>
  <h1>
    {#if s.hardcore && perfekt}
      Durchgespielt ohne Fehler!
    {:else if perfekt}
      Alles richtig!
    {:else if a.richtig >= s.eintraege.length / 2}
      Gut gemacht!
    {:else}
      Dranbleiben lohnt sich!
    {/if}
  </h1>
  <p class="zusammenfassung">
    <span class="gut">✓ {a.richtig} {s.art === 'karten' ? 'gewusst' : 'richtig'}</span>
    {#if a.teilweise}<span class="teil">◐ {a.teilweise} {s.art === 'karten' ? 'unsicher' : 'teilweise'}</span>{/if}
    {#if a.falsch}<span class="schlecht">✗ {a.falsch} {s.art === 'karten' ? 'nicht gewusst' : 'falsch'}</span>{/if}
  </p>
  {#if zeigePunkte}
    <p class="leise">{formatPunkte(a.punkte)} von {formatPunkte(a.max)} Punkten</p>
  {/if}

  <div class="tag">
    <Ring wert={$heute ?? 0} max={$ziel ?? STANDARD_TAGESZIEL} groesse={48} />
    <span class="klein">
      Heute schon <strong>{$heute ?? 0}</strong> Aufgaben geschafft{($heute ?? 0) >= ($ziel ?? STANDARD_TAGESZIEL)
        ? ' – Tagesziel erreicht!'
        : `, noch ${($ziel ?? STANDARD_TAGESZIEL) - ($heute ?? 0)} bis zum Tagesziel.`}
    </span>
  </div>

  <ol class="uebersicht">
    {#each s.eintraege as e, i}
      {@const b = s.ergebnisse[i]}
      <li class={b?.status ?? 'offen'}>
        <span class="symbol" aria-hidden="true">{b?.status === 'richtig' ? '✓' : b?.status === 'teilweise' ? '◐' : b ? '✗' : '–'}</span>
        <span class="text">{e.aufgabe.frage.replace(/[*_`#>]/g, '').slice(0, 90)}</span>
        <span class="nur-screenreader">
          {b?.status === 'richtig' ? 'richtig' : b?.status === 'teilweise' ? 'teilweise richtig' : b ? 'falsch' : 'nicht beantwortet'}
        </span>
      </li>
    {/each}
  </ol>

  <div class="knoepfe">
    {#if a.nichtRichtig.length > 0}
      <button class="knopf primaer" type="button" onclick={() => onfehler(a.nichtRichtig)}>
        Fehler üben ({a.nichtRichtig.length})
      </button>
    {/if}
    <button class="knopf" type="button" onclick={onbeenden}>Fertig</button>
  </div>
</section>

<style>
  .ergebnis {
    text-align: center;
  }
  .gross {
    font-size: 3rem;
    line-height: 1;
    margin: 0.5rem 0 0.75rem;
  }
  .zusammenfassung {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.4rem 1rem;
    font-weight: 700;
    font-size: 1.05rem;
    margin-bottom: 0.25rem;
  }
  .gut {
    color: var(--gut);
  }
  .teil {
    color: var(--teil);
  }
  .schlecht {
    color: var(--schlecht);
  }
  .tag {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    margin: 1rem auto 0;
    padding: 0.6rem 0.9rem;
    background: var(--flaeche-2);
    border-radius: var(--radius-klein);
    max-width: 30rem;
    text-align: left;
  }
  .uebersicht {
    text-align: left;
    list-style: none;
    padding: 0;
    margin: 1.25rem 0;
    display: grid;
    gap: 0.35rem;
  }
  .uebersicht li {
    display: flex;
    gap: 0.6rem;
    align-items: baseline;
    padding: 0.45rem 0.7rem;
    border-radius: var(--radius-klein);
    background: var(--schlecht-weich);
  }
  .uebersicht li.richtig {
    background: var(--gut-weich);
  }
  .uebersicht li.teilweise {
    background: var(--teil-weich);
  }
  .uebersicht li.offen {
    background: var(--flaeche-2);
  }
  .symbol {
    font-weight: 800;
    flex: none;
  }
  .richtig .symbol {
    color: var(--gut);
  }
  .teilweise .symbol {
    color: var(--teil);
  }
  .falsch .symbol {
    color: var(--schlecht);
  }
  .text {
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .knoepfe {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem;
  }
</style>
