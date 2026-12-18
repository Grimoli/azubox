<script lang="ts">
  import { onMount } from 'svelte';

  let { serie, onweiter }: { serie: number; onweiter: () => void } = $props();

  let bereit = $state(false);
  let knopf = $state<HTMLButtonElement>();
  let schleier: HTMLDivElement;

  onMount(() => {
    // Außerhalb von <main> anhängen, sonst wird das Overlay mit ausgegraut und klebt nicht am Bildschirm
    document.body.append(schleier);
    document.documentElement.classList.add('wasted');
    const zeit = setTimeout(() => {
      bereit = true;
      queueMicrotask(() => knopf?.focus());
    }, 1600);
    return () => {
      clearTimeout(zeit);
      document.documentElement.classList.remove('wasted');
      schleier.remove();
    };
  });
</script>

<div bind:this={schleier} class="schleier" role="alertdialog" aria-modal="true" aria-labelledby="wasted-titel" aria-describedby="wasted-text">
  <div class="mitte">
    <h2 id="wasted-titel">Wasted</h2>
    <p id="wasted-text" class:sichtbar={bereit}>
      {serie > 0 ? `Serie gerissen nach ${serie} richtigen Antworten.` : 'Gleich die erste daneben.'} Lies dir die Lösung
      an, dann geht's von vorn los.
    </p>
    <button bind:this={knopf} class="knopf" class:sichtbar={bereit} type="button" onclick={onweiter} disabled={!bereit}>
      Lösung ansehen
    </button>
  </div>
</div>

<style>
  /* Der Rest der App wird grau, wie im Spiel */
  :global(html.wasted main) {
    filter: grayscale(1) brightness(0.8);
    transition: filter 0.8s ease-out;
  }
  .schleier {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    background: radial-gradient(ellipse at center, rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.75));
    animation: einblenden 0.6s ease-out both;
    padding: 1rem max(1rem, env(safe-area-inset-left)) 1rem max(1rem, env(safe-area-inset-right));
  }
  .mitte {
    display: grid;
    justify-items: center;
    gap: 1rem;
    text-align: center;
  }
  h2 {
    margin: 0;
    font-family: 'Pricedown', Impact, 'Arial Black', 'Helvetica Neue', sans-serif;
    font-weight: 900;
    font-size: clamp(3.5rem, 16vw, 8rem);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #c8202a;
    -webkit-text-stroke: 2px #000;
    text-shadow:
      0 0 2px #000,
      3px 3px 0 #000;
    animation: aufschlag 1.1s cubic-bezier(0.2, 0.8, 0.2, 1) 0.25s both;
  }
  p {
    color: #fff;
    max-width: 26rem;
    margin: 0;
    opacity: 0;
    transition: opacity 0.4s;
    text-shadow: 0 1px 3px #000;
  }
  .knopf {
    opacity: 0;
    transition: opacity 0.4s;
  }
  .sichtbar {
    opacity: 1;
  }
  @keyframes einblenden {
    from {
      opacity: 0;
    }
  }
  @keyframes aufschlag {
    from {
      opacity: 0;
      transform: scale(1.6);
      letter-spacing: 0.3em;
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    h2,
    .schleier {
      animation: none;
    }
  }
</style>
