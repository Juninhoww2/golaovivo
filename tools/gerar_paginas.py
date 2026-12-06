"""GolAoVivo — gera as páginas de cada campeonato a partir do index.html.
Por Ryota O.

Rode sempre que mudar o index.html:   python3 tools/gerar_paginas.py
Ele cria um .html por campeonato (bom para o Google), atualiza os links do
rodapé, o sitemap.xml e o robots.txt.
"""
import re, pathlib, datetime

BASE = "https://juninhoww2.github.io/golaovivo/"   # troque quando tiver domínio próprio
ROOT = pathlib.Path(__file__).resolve().parent.parent

# (arquivo, código ESPN, nome, descrição curta)
PAGES = [
    ("brasileirao-serie-a", "bra.1", "Brasileirão Série A", "a primeira divisão do futebol brasileiro"),
    ("brasileirao-serie-b", "bra.2", "Brasileirão Série B", "a segunda divisão do Campeonato Brasileiro, que vale o acesso à Série A"),
    ("copa-do-brasil", "bra.copa_do_brazil", "Copa do Brasil", "o torneio mata-mata que reúne clubes de todo o país"),
    ("libertadores", "conmebol.libertadores", "Libertadores", "a principal competição de clubes da América do Sul"),
    ("sul-americana", "conmebol.sudamericana", "Sul-Americana", "o segundo torneio continental de clubes da CONMEBOL"),
    ("champions-league", "uefa.champions", "Champions League", "a principal competição de clubes da Europa"),
    ("premier-league", "eng.1", "Premier League", "a primeira divisão do futebol inglês"),
    ("la-liga", "esp.1", "La Liga", "a primeira divisão do futebol espanhol"),
    ("serie-a-italiana", "ita.1", "Serie A italiana", "a primeira divisão do futebol italiano"),
    ("bundesliga", "ger.1", "Bundesliga", "a primeira divisão do futebol alemão"),
    ("ligue-1", "fra.1", "Ligue 1", "a primeira divisão do futebol francês"),
]

def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")

def footlinks(): return "".join(f'<a href="{p}.html">{esc(n)}</a>' for p, c, n, d in PAGES)

def seo_block(slug, code, name, desc):
    others = ", ".join(f'<a href="{p}.html">{esc(n)}</a>' for p, c, n, d in PAGES if p != slug)
    return f"""<!--SEO-->
      <section class="seo">
        <h2>Placar do {esc(name)} ao vivo</h2>
        <p>Acompanhe aqui os jogos do {esc(name)}, {esc(desc)}. O placar se atualiza sozinho a cada 30 segundos durante as partidas e a linha do jogo pisca quando sai gol.</p>
        <p>Toque em uma partida para ver gols, cartões, substituições, estatísticas e escalações. A <a href="#tabela/{code}">tabela de classificação do {esc(name)}</a> mostra a posição de cada time.</p>
        <h2>Perguntas frequentes</h2>
        <details><summary>Quando joga o meu time no {esc(name)}?</summary><p>Use os dias no topo da página para ver os jogos de ontem, de hoje e dos próximos dias, com o horário de Brasília (ou do seu celular).</p></details>
        <details><summary>Onde vejo a tabela do {esc(name)}?</summary><p>Toque em Tabelas no topo ou no link Tabela ao lado do nome do campeonato.</p></details>
        <p>Outros campeonatos: {others}.</p>
      </section>
      <!--/SEO-->"""

def build():
    tpl = (ROOT / "index.html").read_text(encoding="utf-8")
    tpl = re.sub(r"<!--FOOTLINKS-->.*?<!--/FOOTLINKS-->", "<!--FOOTLINKS-->" + footlinks() + "<!--/FOOTLINKS-->", tpl, flags=re.S)
    (ROOT / "index.html").write_text(tpl, encoding="utf-8")
    for slug, code, name, desc in PAGES:
        url = BASE + slug + ".html"
        t = f"{name} ao vivo: placar, jogos e tabela — GolAoVivo"
        d = f"Placar ao vivo do {name}: resultados em tempo real, gols, estatísticas, escalações e tabela de classificação atualizada."
        h = tpl
        h = re.sub(r"<title>.*?</title>", f"<title>{esc(t)}</title>", h, count=1)
        h = re.sub(r'<meta name="description" content=".*?">', f'<meta name="description" content="{esc(d)}">', h, count=1)
        h = re.sub(r'<meta property="og:title" content=".*?">', f'<meta property="og:title" content="{esc(t)}">', h, count=1)
        h = re.sub(r'<meta property="og:description" content=".*?">', f'<meta property="og:description" content="{esc(d)}">', h, count=1)
        h = re.sub(r'<meta property="og:url" content=".*?">', f'<meta property="og:url" content="{url}">', h, count=1)
        h = re.sub(r'<link rel="canonical" href=".*?">', f'<link rel="canonical" href="{url}">', h, count=1)
        h = h.replace("<body>", f'<body data-league="{code}">', 1)
        h = re.sub(r'<h1 class="h1">.*?</h1>', f'<h1 class="h1">{esc(name)} ao vivo</h1>', h, count=1)
        h = re.sub(r"<!--SEO-->.*?<!--/SEO-->", seo_block(slug, code, name, desc), h, count=1, flags=re.S)
        (ROOT / f"{slug}.html").write_text(h, encoding="utf-8")
    today = datetime.date.today().isoformat()
    urls = [("", "always", "1.0")] + [(p + ".html", "always", "0.9") for p, *_ in PAGES] + [(f, "monthly", "0.3") for f in ("sobre.html", "privacidade.html", "termos.html")]
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
        f"  <url><loc>{BASE}{u}</loc><lastmod>{today}</lastmod><changefreq>{f}</changefreq><priority>{pr}</priority></url>\n" for u, f, pr in urls) + "</urlset>\n"
    (ROOT / "sitemap.xml").write_text(sm, encoding="utf-8")
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n", encoding="utf-8")
    print(f"{len(PAGES)} páginas geradas, sitemap e robots atualizados.")

if __name__ == "__main__":
    build()
