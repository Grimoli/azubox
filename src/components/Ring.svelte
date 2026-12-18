<script lang="ts">
  let { wert, max, groesse = 56 }: { wert: number; max: number; groesse?: number } = $props();

  const anteil = $derived(max > 0 ? Math.min(1, wert / max) : 0);
  const umfang = 2 * Math.PI * 22;
</script>

<svg width={groesse} height={groesse} viewBox="0 0 56 56" aria-hidden="true">
  <circle cx="28" cy="28" r="22" fill="none" stroke="var(--flaeche-2)" stroke-width="7" />
  <circle
    cx="28"
    cy="28"
    r="22"
    fill="none"
    stroke={anteil >= 1 ? 'var(--gut)' : 'var(--akzent)'}
    stroke-width="7"
    stroke-linecap="round"
    stroke-dasharray="{anteil * umfang} {umfang}"
    transform="rotate(-90 28 28)"
  />
  <text x="28" y="33" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">
    {anteil >= 1 ? '✓' : wert}
  </text>
</svg>
