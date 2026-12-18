<script lang="ts">
  import { datumKurz } from '../lib/datum';
  import type { WochenWert } from '../lib/statistik';

  /** Balken = beantwortete Aufgaben je Woche, Linie = Anteil richtig. */
  let { wochen }: { wochen: WochenWert[] } = $props();

  const B = 640;
  const H = 220;
  const rand = { l: 40, r: 44, o: 16, u: 34 };
  const innenB = B - rand.l - rand.r;
  const innenH = H - rand.o - rand.u;

  const maxAnzahl = $derived(Math.max(10, ...wochen.map((w) => w.anzahl)));
  const schritt = $derived(Math.ceil(maxAnzahl / 4 / 5) * 5 || 5);
  const obergrenze = $derived(schritt * 4);
  const spalte = $derived(innenB / wochen.length);

  const x = (i: number) => rand.l + spalte * i + spalte / 2;
  const yAnzahl = (n: number) => rand.o + innenH - (n / obergrenze) * innenH;
  const yQuote = (q: number) => rand.o + innenH - q * innenH;

  const punkte = $derived(
    wochen.map((w, i) => (w.anzahl > 0 ? { x: x(i), y: yQuote(w.richtig / w.anzahl), q: w.richtig / w.anzahl } : null)),
  );
  const linie = $derived(
    punkte
      .filter((p): p is { x: number; y: number; q: number } => p !== null)
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' '),
  );
  const beschreibung = $derived(
    wochen
      .filter((w) => w.anzahl > 0)
      .map((w) => `Woche ab ${datumKurz(w.woche)}: ${w.anzahl} Aufgaben, ${Math.round((w.richtig / w.anzahl) * 100)} % richtig`)
      .join('; ') || 'Noch keine Daten',
  );
</script>

<div class="diagramm">
  <svg viewBox="0 0 {B} {H}" role="img" aria-label="Verlauf der letzten Wochen. {beschreibung}">
    {#each [0, 1, 2, 3, 4] as i}
      {@const y = rand.o + (innenH / 4) * i}
      <line x1={rand.l} x2={B - rand.r} y1={y} y2={y} class="gitter" />
      <text x={rand.l - 6} y={y + 4} text-anchor="end" class="achse">{obergrenze - schritt * i}</text>
      <text x={B - rand.r + 6} y={y + 4} text-anchor="start" class="achse quote">{100 - 25 * i} %</text>
    {/each}
    {#each wochen as w, i}
      {@const h = (w.anzahl / obergrenze) * innenH}
      <rect x={x(i) - spalte * 0.3} y={yAnzahl(w.anzahl)} width={spalte * 0.6} height={Math.max(0, h)} rx="4" class="balken-d" />
      <text x={x(i)} y={H - rand.u + 18} text-anchor="middle" class="achse">{datumKurz(w.woche)}</text>
    {/each}
    {#if linie}
      <path d={linie} class="linie" />
      {#each punkte as p, i}
        {#if p}
          <circle cx={p.x} cy={p.y} r={i === punkte.length - 1 ? 5 : 3.5} class="punkt" />
        {/if}
      {/each}
    {/if}
  </svg>
  <p class="legende klein leise">
    <span class="farbe balken-f"></span> beantwortete Aufgaben pro Woche
    <span class="farbe linie-f"></span> Anteil richtig
  </p>
</div>

<style>
  .diagramm {
    overflow-x: auto;
  }
  svg {
    display: block;
    width: 100%;
    min-width: 30rem;
    height: auto;
  }
  .gitter {
    stroke: var(--rand);
    stroke-width: 1;
  }
  .achse {
    fill: var(--text-2);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .quote {
    fill: var(--gut);
  }
  .balken-d {
    fill: var(--akzent);
    opacity: 0.35;
  }
  .linie {
    fill: none;
    stroke: var(--gut);
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  .punkt {
    fill: var(--gut);
    stroke: var(--flaeche);
    stroke-width: 2;
  }
  .legende {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    margin: 0.4rem 0 0;
  }
  .farbe {
    display: inline-block;
    width: 0.9rem;
    height: 0.6rem;
    border-radius: 2px;
  }
  .farbe.linie-f {
    background: var(--gut);
    height: 3px;
    margin-left: 0.8rem;
  }
  .farbe.balken-f {
    background: var(--akzent);
    opacity: 0.35;
  }
</style>
