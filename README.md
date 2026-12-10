# GolAoVivo

Placar ao vivo de futebol. Criado por **Ryota O.**

Site estático (HTML + CSS + JavaScript puro). Não precisa de servidor, banco de dados nem chave de API.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | Página principal (jogos, painel do jogo, tabelas, notícias) |
| `js/config.js` | **O único arquivo que você precisa editar**: AdSense, campeonatos, tempo de atualização |
| `js/app.js` | Lógica do site |
| `css/style.css` | Visual |
| `sobre.html`, `privacidade.html`, `termos.html` | Páginas que o AdSense exige |
| `ads.txt`, `robots.txt`, `sitemap.xml` | Anúncios e Google |

## Publicar grátis no GitHub Pages (sem usar terminal)

1. Crie uma conta em https://github.com
2. Clique em **New repository** e dê o nome `golaovivo`. Deixe como **Public** e clique em **Create repository**.
3. Clique em **uploading an existing file**, arraste **todos** os arquivos e as pastas `css` e `js` e clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em *Branch*, escolha `main` e `/ (root)` e clique em **Save**.
5. Depois de 1 ou 2 minutos o site estará em `https://SEU-USUARIO.github.io/golaovivo/`

Antes de divulgar, troque:
- `SEU-USUARIO` em `robots.txt` e `sitemap.xml`

## Ganhar dinheiro com anúncios (Google AdSense)

1. **Domínio próprio**: o AdSense só aceita sites em um domínio que é seu, não em `github.io`. Registre um `.com.br` em https://registro.br
2. No GitHub: **Settings → Pages → Custom domain**, digite o domínio e salve. No registro.br, aponte o domínio para o GitHub Pages (instruções na tela do GitHub).
3. Atualize `robots.txt` e `sitemap.xml` com o domínio novo.
4. Cadastre o site em https://adsense.google.com e espere a aprovação.
5. Com a aprovação:
   - Em `js/config.js`, cole seu ID em `adsenseClient: "ca-pub-..."`
   - Em `ads.txt`, troque `pub-0000000000000000` pelo seu ID
   - (Opcional) Crie blocos de anúncio no AdSense e cole os IDs em `adSlots`. Sem isso, use os "Anúncios automáticos" do painel do AdSense.

Para ver onde os anúncios vão aparecer antes da aprovação, mude `showAdPlaceholders` para `true` em `js/config.js`.

## Páginas por campeonato (Google)

As páginas `brasileirao-serie-a.html`, `libertadores.html` etc. são geradas a partir do `index.html`.
Se mudar o `index.html`, rode `python3 tools/gerar_paginas.py` para atualizar todas.
Quando tiver domínio próprio, troque o `BASE` no começo desse arquivo e rode de novo.

## App instalável

O site funciona como app (PWA): no Android aparece o botão "Instalar app"; no iPhone, Safari → Compartilhar → Adicionar à Tela de Início.
Sempre que publicar mudanças, aumente a versão em `sw.js` (ex.: `gav-v3` → `gav-v4`) para os celulares pegarem a versão nova.

## Dados

Os placares vêm da API pública da ESPN (`site.api.espn.com`). Ela é gratuita e não precisa de chave, mas não é um serviço oficial com garantia: a ESPN pode mudar ou limitar o acesso. Se o site crescer muito, vale trocar por uma API paga (ex.: API-Football).

## Notícias

A aba **Notícias** mostra as últimas notícias e vídeos da ESPN Brasil, em português, separadas por campeonato (mesma API, sem chave). Ao tocar, a matéria abre no site da ESPN.
A página inicial também mostra as 5 últimas. Para escolher quais campeonatos entram em "Todas as notícias", edite `newsLeagues` em `js/config.js`.

## Painel do jogo

Ao tocar num jogo abre o painel com as abas **Resumo**, **Estatísticas**, **Escalações**, **Forma** (últimos 5 jogos de cada time, com V/E/D) e **Tabela** (classificação com os dois times destacados).
Na lista, os jogos ao vivo aparecem primeiro dentro de cada campeonato, e os campeonatos com jogo ao vivo sobem para o topo (depois dos favoritos).

## Vídeos dos lances

- Aba **Vídeos** (jogos ao vivo e encerrados): mostra os clipes oficiais da ESPN **liberados no Brasil** (o site lê `geoRestrictions` de cada vídeo e esconde os bloqueados; o país fica em `VIEW_COUNTRY` no `app.js`). O vídeo toca no player oficial de incorporação da ESPN (`espn.com/core/video/iframe/...`), sem baixar nem copiar o arquivo.
- Na aba **Resumo**, cada gol e expulsão tem um ▶ vermelho: abre o clipe da ESPN quando existe um com o nome do jogador, senão abre a busca do lance no YouTube.
- Botão **Ver os gols no YouTube** para qualquer campeonato (Brasileirão, Libertadores etc. não têm vídeo na ESPN).
- Enquanto um vídeo toca, o painel não é redesenhado pela atualização automática do placar.

## Tema claro e escuro

O site segue o tema do celular/computador. O botão de lua/sol no topo troca na hora, e a escolha fica salva. No tema escuro os escudos usam a versão para fundo escuro da ESPN.

## Adicionar ou remover campeonatos

Em `js/config.js`, edite a lista `leagues`. Cada linha é `["código-espn", "Nome", "País"]`.
Exemplos de códigos: `bra.1`, `bra.2`, `conmebol.libertadores`, `eng.1`, `esp.1`, `uefa.champions`.
