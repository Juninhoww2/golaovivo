/* ================================================================
   GolAoVivo — configuração
   Edite só este arquivo para mudar marca, anúncios e campeonatos.
   ================================================================ */
window.GAV_CONFIG = {
  // Nome que aparece no site
  siteName: "GolAoVivo",
  author: "Ryota O.",

  // GOOGLE ADSENSE
  // Depois que o AdSense aprovar seu site, cole aqui seu ID de editor
  // (ex.: "ca-pub-1234567890123456"). Deixe vazio enquanto não tiver.
  adsenseClient: "",

  // Mostrar caixas cinza "Publicidade" onde os anúncios vão entrar
  // (só para você visualizar; deixe false quando publicar).
  showAdPlaceholders: false,

  // IDs dos blocos de anúncio criados no painel do AdSense (opcional).
  // Se ficar vazio, o site usa "Anúncios automáticos" do AdSense.
  adSlots: {
    topo: "",      // faixa no topo
    lateral: "",   // quadrado na coluna da direita (desktop)
    lista: "",     // anúncio no meio da lista de jogos
    noticias: ""   // anúncio no fim da página de notícias
  },

  // NOTÍCIAS (ESPN Brasil, em português)
  // Campeonatos que entram em "Todas as notícias" (códigos da lista abaixo).
  newsLeagues: ["bra.1", "bra.copa_do_brazil", "conmebol.libertadores", "uefa.champions", "eng.1", "esp.1", "ita.1"],

  // De quanto em quanto tempo atualizar jogos ao vivo (segundos)
  refreshLive: 30,

  // Campeonatos exibidos (código da ESPN, nome em português, país)
  leagues: [
    ["bra.1", "Brasileirão Série A", "Brasil"],
    ["bra.2", "Brasileirão Série B", "Brasil"],
    ["bra.copa_do_brazil", "Copa do Brasil", "Brasil"],
    ["conmebol.libertadores", "Libertadores", "América do Sul"],
    ["conmebol.sudamericana", "Sul-Americana", "América do Sul"],
    ["uefa.champions", "Champions League", "Europa"],
    ["uefa.europa", "Europa League", "Europa"],
    ["uefa.europa.conf", "Conference League", "Europa"],
    ["eng.1", "Premier League", "Inglaterra"],
    ["eng.fa", "Copa da Inglaterra", "Inglaterra"],
    ["esp.1", "La Liga", "Espanha"],
    ["ita.1", "Serie A", "Itália"],
    ["ger.1", "Bundesliga", "Alemanha"],
    ["fra.1", "Ligue 1", "França"],
    ["por.1", "Liga Portugal", "Portugal"],
    ["ned.1", "Eredivisie", "Holanda"],
    ["arg.1", "Liga Profesional", "Argentina"],
    ["mex.1", "Liga MX", "México"],
    ["usa.1", "MLS", "Estados Unidos"],
    ["ksa.1", "Saudi Pro League", "Arábia Saudita"]
  ]
};
