<script lang="ts">
  import { registerSW } from 'virtual:pwa-register';
  import { route } from './lib/router.svelte';
  import { darstellung, setzeThema, type Thema } from './lib/theme.svelte';
  import Logo from './components/Logo.svelte';
  import Bibliothek from './components/Bibliothek.svelte';
  import PaketDetail from './components/PaketDetail.svelte';
  import Abfrage from './components/Abfrage.svelte';
  import Hilfe from './components/Hilfe.svelte';
  import Karteikarten from './components/Karteikarten.svelte';
  import Pruefung from './components/Pruefung.svelte';
  import Fortschritt from './components/Fortschritt.svelte';
  import { hinweis } from './lib/motivation.svelte';

  let updateBereit = $state(false);
  const aktualisieren = registerSW({
    onNeedRefresh() {
      updateBereit = true;
    },
  });

  const seite = $derived(route.teile[0] ?? '');

  const THEMEN: { wert: Thema; name: string; symbol: string }[] = [
    { wert: 'auto', name: 'Automatisch', symbol: '◐' },
    { wert: 'hell', name: 'Hell', symbol: '☀' },
    { wert: 'dunkel', name: 'Dunkel', symbol: '☾' },
  ];
  const aktuellesThema = $derived(THEMEN.find((t) => t.wert === darstellung.thema) ?? THEMEN[0]);

  function naechstesThema() {
    const i = THEMEN.findIndex((t) => t.wert === darstellung.thema);
    setzeThema(THEMEN[(i + 1) % THEMEN.length].wert);
  }
</script>

<a class="nur-screenreader" href="#hauptinhalt">Zum Inhalt springen</a>

<header class="kopf">
  <div class="kopf-innen">
    <a class="marke" href="#/" aria-label="Azubox – zur Bibliothek">
      <Logo groesse={30} />
      <span>Azubox</span>
    </a>
    <nav aria-label="Hauptmenü">
      <a class="knopf text" href="#/" aria-current={seite === '' || seite === 'ordner' ? 'page' : undefined}>Bibliothek</a>
      <a class="knopf text" href="#/fortschritt" aria-current={seite === 'fortschritt' ? 'page' : undefined}>Fortschritt</a>
      <a class="knopf text" href="#/hilfe" aria-current={seite === 'hilfe' ? 'page' : undefined}>Hilfe</a>
      <button
        class="knopf text thema"
        type="button"
        onclick={naechstesThema}
        aria-label="Darstellung: {aktuellesThema.name}. Tippen zum Wechseln."
        title="Darstellung: {aktuellesThema.name}"
      >
        <span aria-hidden="true">{aktuellesThema.symbol}</span>
      </button>
    </nav>
  </div>
</header>

<main id="hauptinhalt" class="inhalt">
  {#if seite === 'paket' && route.teile[1]}
    {#key route.teile[1]}
      <PaketDetail id={route.teile[1]} />
    {/key}
  {:else if seite === 'ordner' && route.teile[1]}
    {#key route.teile[1]}
      <Bibliothek ordnerId={route.teile[1]} />
    {/key}
  {:else if seite === 'abfrage'}
    <Abfrage />
  {:else if seite === 'karten'}
    <Karteikarten />
  {:else if seite === 'pruefung' && route.teile[1]}
    {#key route.teile[1]}
      <Pruefung paketId={route.teile[1]} />
    {/key}
  {:else if seite === 'fortschritt'}
    <Fortschritt />
  {:else if seite === 'hilfe'}
    <Hilfe />
  {:else}
    <Bibliothek />
  {/if}
</main>

{#if hinweis.text}
  {#key hinweis.nr}
    <div class="toast" role="status">{hinweis.text}</div>
  {/key}
{/if}

{#if updateBereit}
  <div class="update karte" role="status">
    <span>Eine neue Version von Azubox ist da.</span>
    <button class="knopf primaer" type="button" onclick={() => aktualisieren(true)}>Jetzt laden</button>
    <button class="knopf text" type="button" onclick={() => (updateBereit = false)}>Später</button>
  </div>
{/if}

<style>
  .kopf {
    position: sticky;
    top: 0;
    z-index: 10;
    background: color-mix(in srgb, var(--bg) 85%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--rand);
    padding-top: env(safe-area-inset-top);
  }
  .kopf-innen {
    max-width: var(--breite);
    margin: 0 auto;
    padding: 0.4rem 0.75rem 0.4rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .marke {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    font-weight: 800;
    font-size: 1.15rem;
    color: var(--text);
    text-decoration: none;
    letter-spacing: -0.01em;
  }
  nav {
    display: flex;
    align-items: center;
    gap: 0.1rem;
  }
  nav a[aria-current='page'] {
    color: var(--akzent);
  }
  .thema {
    font-size: 1.2rem;
    min-width: 44px;
  }
  .update {
    position: fixed;
    left: 50%;
    bottom: calc(1rem + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: min(32rem, calc(100% - 2rem));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    z-index: 20;
  }
  .update span {
    flex: 1 1 12rem;
    font-weight: 600;
  }
  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(1.25rem + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    z-index: 40;
    max-width: calc(100% - 2rem);
    padding: 0.75rem 1.1rem;
    border-radius: 999px;
    background: var(--text);
    color: var(--bg);
    font-weight: 700;
    box-shadow: var(--schatten);
    animation: hoch 0.3s ease-out;
  }
  @keyframes hoch {
    from {
      opacity: 0;
      transform: translate(-50%, 1rem);
    }
  }
  @media (max-width: 480px) {
    nav .knopf.text {
      padding-inline: 0.45rem;
      font-size: 0.92rem;
    }
    .marke span {
      display: none;
    }
  }
</style>
