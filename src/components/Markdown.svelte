<script lang="ts">
  import { markdown, markdownInline } from '../lib/markdown';

  let { text, inline = false }: { text: string; inline?: boolean } = $props();

  // Sicher: markdown-it läuft mit html: false, d. h. jedes HTML aus dem Paket wird escaped.
  const html = $derived(inline ? markdownInline(text) : markdown(text));
</script>

{#if inline}
  <span class="md">{@html html}</span>
{:else}
  <div class="md">{@html html}</div>
{/if}
