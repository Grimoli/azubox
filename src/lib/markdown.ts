import MarkdownIt from 'markdown-it';

// Inhalte aus Lernpaketen sind fremde Daten: kein Roh-HTML, keine Bilder im Text, Links nur https.
const md = new MarkdownIt({ html: false, linkify: false, typographer: false, breaks: true });
md.disable(['image']);
md.validateLink = (url: string) => /^https:\/\//i.test(url.trim());

// Überschriften erst ab ### (h1/h2 gehören der App)
md.core.ruler.push('ueberschriften', (state) => {
  for (const token of state.tokens) {
    if ((token.type === 'heading_open' || token.type === 'heading_close') && (token.tag === 'h1' || token.tag === 'h2')) {
      token.tag = 'h3';
    }
  }
});

md.renderer.rules.link_open = (tokens, idx, options, _env, self) => {
  const token = tokens[idx];
  token.attrSet('target', '_blank');
  token.attrSet('rel', 'noopener noreferrer');
  return self.renderToken(tokens, idx, options);
};

// Breite Tabellen horizontal scrollbar machen
md.renderer.rules.table_open = () => '<div class="tabelle" tabindex="0"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

export function markdown(text: string): string {
  return md.render(text);
}

export function markdownInline(text: string): string {
  return md.renderInline(text);
}
