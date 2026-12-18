// Einfaches Hash-Routing (#/paket/xyz) – funktioniert auf GitHub Pages ohne Server-Konfiguration.

function lesen(): string[] {
  const pfad = location.hash.replace(/^#\/?/, '');
  return pfad.split('/').filter(Boolean).map(decodeURIComponent);
}

export const route = $state({ teile: lesen() });

window.addEventListener('hashchange', () => {
  route.teile = lesen();
  window.scrollTo(0, 0);
});

export function gehe(...teile: string[]): void {
  location.hash = '/' + teile.map(encodeURIComponent).join('/');
}
