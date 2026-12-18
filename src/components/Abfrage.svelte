<script lang="ts">
  import { leseWert, merkeErgebnis, setzeWert } from '../lib/db';
  import { nachAntwort } from '../lib/motivation.svelte';
  import { gehe } from '../lib/router.svelte';
  import type { Bewertung } from '../lib/quiz/bewertung';
  import { sitzung, starteSitzung, vonVorn, type SitzungsAufgabe } from '../lib/quiz/sitzung.svelte';
  import AufgabeAnsicht from './AufgabeAnsicht.svelte';
  import SitzungsEnde from './SitzungsEnde.svelte';
  import Wasted from './Wasted.svelte';

  const s = $derived(sitzung.aktuell);
  const fertig = $derived(s ? s.index >= s.eintraege.length : false);
  const beantwortet = $derived(s ? s.ergebnisse.filter(Boolean).length : 0);

  /** Hardcore: Fehler passiert, WASTED läuft gerade bzw. Lösung wird gezeigt */
  let wasted = $state<{ serie: number; zeigen: boolean } | null>(null);
  let rekord = $state(0);

  $effect(() => {
    if (s?.hardcore) void ladeRekord(s.eintraege[0]?.paket.id);
  });

  async function ladeRekord(paketId?: string) {
    if (paketId) rekord = await leseWert(`rekord:${paketId}`, 0);
  }

  async function merkeRekord(serie: number) {
    const paketId = s?.eintraege[0]?.paket.id;
    if (!paketId || serie <= rekord) return;
    rekord = serie;
    await setzeWert(`rekord:${paketId}`, serie);
  }

  function bewertet(b: Bewertung) {
    if (!s) return;
    const e = s.eintraege[s.index];
    s.ergebnisse[s.index] = b;
    void merkeErgebnis(e.paket.id, e.aufgabe.id, b.status, s.hardcore ? 'hardcore' : 'abfrage').then(nachAntwort);
    if (!s.hardcore) return;
    if (b.status === 'richtig') {
      s.serie++;
      if (s.index === s.eintraege.length - 1) void merkeRekord(s.serie);
    } else {
      void merkeRekord(s.serie);
      wasted = { serie: s.serie, zeigen: false };
    }
  }

  function weiter() {
    if (!s) return;
    if (wasted) {
      wasted = null;
      vonVorn(s);
    } else {
      s.index++;
    }
    window.scrollTo(0, 0);
  }

  function fehlerUeben(ids: string[]) {
    if (!s) return;
    const menge = new Set(ids);
    const eintraege: SitzungsAufgabe[] = s.eintraege.filter((e) => menge.has(e.aufgabe.id));
    starteSitzung({
      art: 'abfrage',
      bezeichnung: 'Fehler üben',
      rueckweg: s.rueckweg,
      eintraege,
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

{#if !s || s.art !== 'abfrage'}
  <div class="karte">
    <h1>Keine Abfrage aktiv</h1>
    <p>Wähle in der Bibliothek ein Lernpaket aus und starte dort eine Abfrage.</p>
    <a class="knopf primaer" href="#/">Zur Bibliothek</a>
  </div>
{:else}
  <div class="leiste">
    <button class="knopf text" type="button" onclick={beenden}>✕ Beenden</button>
    <span class="leise klein bezeichnung">
      {#if s.hardcore}<span class="hc">💀 Hardcore</span> · 🔥 {s.serie} in Folge{rekord > 0 ? ` · Rekord ${rekord}` : ''}{:else}{s.bezeichnung}{/if}
    </span>
    <span class="stand" aria-label="Aufgabe {Math.min(s.index + 1, s.eintraege.length)} von {s.eintraege.length}">
      {Math.min(s.index + 1, s.eintraege.length)}/{s.eintraege.length}
    </span>
  </div>
  <div class="balken fortschritt" class:hardcore={s.hardcore} aria-hidden="true">
    <span class="sicher" style:width="{(beantwortet / s.eintraege.length) * 100}%"></span>
  </div>

  {#if !fertig}
    {@const e = s.eintraege[s.index]}
    {#key `${s.start}-${s.index}`}
      <AufgabeAnsicht
        eintrag={e}
        paket={e.paket}
        antwortenMischen={s.antwortenMischen}
        istLetzte={s.index === s.eintraege.length - 1}
        hardcore={s.hardcore}
        weiterText={wasted ? '↺ Von vorn beginnen' : undefined}
        onbewertet={bewertet}
        onweiter={weiter}
      />
    {/key}
  {:else}
    <SitzungsEnde {s} onfehler={fehlerUeben} onbeenden={beenden} />
  {/if}
{/if}

{#if wasted && !wasted.zeigen}
  <Wasted serie={wasted.serie} onweiter={() => wasted && (wasted.zeigen = true)} />
{/if}

<style>
  .leiste {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0 -0.6rem 0.4rem;
  }
  .bezeichnung {
    text-align: center;
  }
  .hc {
    color: var(--schlecht);
    font-weight: 700;
  }
  .stand {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    padding-right: 0.6rem;
  }
  .fortschritt {
    margin-bottom: 1.25rem;
  }
  .fortschritt .sicher {
    background: var(--akzent);
    transition: width 0.3s;
  }
  .fortschritt.hardcore .sicher {
    background: var(--schlecht);
  }
</style>
