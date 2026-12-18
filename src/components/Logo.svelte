<script lang="ts">
  let { groesse = 32 }: { groesse?: number } = $props();
</script>

<!-- Gleiches Motiv wie public/favicon.svg: Lernbox mit Häkchen -->
<svg width={groesse} height={groesse} viewBox="0 0 64 64" aria-hidden="true">
  <rect width="64" height="64" rx="16" fill="#4f46e5" />
  <path d="M14 26h36v22a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="#fff" />
  <path d="M11 19a3 3 0 0 1 3-3h36a3 3 0 0 1 3 3v5a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2z" fill="#c7c4ff" />
  <path d="M23 38.5l6 6 12-12" fill="none" stroke="#4f46e5" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
