<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

  let { daten, titel }: { daten: string; titel: string } = $props();

  let container: HTMLDivElement;
  let status = $state<'laedt' | 'bereit' | 'fehler'>('laedt');
  let zoom = $state(1);
  let seiten = $state(0);
  let ladeauftrag: PDFDocumentLoadingTask | null = null;
  let dokument: PDFDocumentProxy | null = null;
  let renderNr = 0;

  onMount(async () => {
    try {
      // pdf.js erst laden, wenn wirklich ein PDF geöffnet wird
      const [pdfjs, { default: workerUrl }] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const base64 = daten.slice(daten.indexOf(',') + 1);
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      ladeauftrag = pdfjs.getDocument({
        data: bytes,
        // keine Nachlade-Dateien, keine Skripte, keine Formulare: nur anzeigen
        useWasm: false,
        useWorkerFetch: false,
        enableXfa: false,
        stopAtErrors: false,
      });
      dokument = await ladeauftrag.promise;
      seiten = dokument.numPages;
      status = 'bereit';
      await zeichnen();
    } catch (e) {
      console.error(e);
      status = 'fehler';
    }
  });

  onDestroy(() => {
    renderNr++;
    void ladeauftrag?.destroy();
  });

  async function zeichnen() {
    if (!dokument) return;
    const nr = ++renderNr;
    const breite = container.clientWidth || 600;
    const pixel = Math.min(window.devicePixelRatio || 1, 2);
    const leinwaende: HTMLCanvasElement[] = [];
    for (let i = 1; i <= dokument.numPages; i++) {
      const seite = await dokument.getPage(i);
      if (nr !== renderNr) return;
      const basis = seite.getViewport({ scale: 1 });
      const viewport = seite.getViewport({ scale: (breite / basis.width) * zoom * pixel });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / pixel)}px`;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `${titel}, Seite ${i} von ${dokument.numPages}`);
      await seite.render({ canvas, viewport }).promise;
      if (nr !== renderNr) return;
      leinwaende.push(canvas);
    }
    container.replaceChildren(...leinwaende);
  }

  function setzeZoom(z: number) {
    zoom = z;
    void zeichnen();
  }
</script>

{#if status === 'laedt'}
  <p class="leise">PDF wird geladen …</p>
{:else if status === 'fehler'}
  <div class="meldung schlecht">Das PDF konnte nicht angezeigt werden.</div>
{:else}
  <div class="werkzeuge">
    <span class="leise klein">{seiten} {seiten === 1 ? 'Seite' : 'Seiten'}</span>
    <div role="group" aria-label="Zoom">
      <button class="knopf text" type="button" onclick={() => setzeZoom(Math.max(1, zoom - 0.5))} disabled={zoom <= 1} aria-label="Verkleinern">−</button>
      <span class="klein">{Math.round(zoom * 100)} %</span>
      <button class="knopf text" type="button" onclick={() => setzeZoom(Math.min(3, zoom + 0.5))} disabled={zoom >= 3} aria-label="Vergrößern">＋</button>
    </div>
  </div>
{/if}
<div class="seiten" bind:this={container}></div>

<style>
  .werkzeuge {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
  }
  .werkzeuge .knopf {
    min-width: 44px;
    font-size: 1.15rem;
  }
  .seiten {
    display: grid;
    gap: 0.75rem;
    overflow: auto;
  }
  .seiten :global(canvas) {
    display: block;
    background: #fff;
    box-shadow: var(--schatten);
    max-width: none;
  }
</style>
