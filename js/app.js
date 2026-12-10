/* GolAoVivo — placar ao vivo · por Ryota O.
   Dados: API pública da ESPN (site.api.espn.com), sem chave. Notícias: ESPN Brasil. */
{
const CFG = window.GAV_CONFIG;
const API = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const API_ST = "https://site.api.espn.com/apis/v2/sports/soccer";
const LG = {}; CFG.leagues.forEach(([c, n, p], i) => LG[c] = { code: c, name: n, country: p, order: i, logo: "" });

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
const hm = d => pad(d.getHours()) + ":" + pad(d.getMinutes());
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("gav_" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("gav_" + k, JSON.stringify(v)); } catch {} }
};

const PAGE_LG = LG[document.body.dataset.league] ? document.body.dataset.league : null;
const S = {
  day: 0, filter: "todos", league: PAGE_LG, q: "", loaded: "",
  data: {},            // code -> [eventos]
  scores: {},          // id -> "h-a" (para detectar gol)
  favM: new Set(store.get("favM", [])),
  favL: new Set(store.get("favL", [])),
  timer: null, fullAt: 0, openMatch: null, mTimer: null, base: ""
};

/* ---------- ícones ---------- */
const IC = {
  star: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>',
  starO: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>',
  ball: '<svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z" fill="#111"/></svg>',
  yc: '<svg width="12" height="16" viewBox="0 0 12 16"><rect x="1" y="1" width="10" height="14" rx="1.5" fill="#f5c400"/></svg>',
  rc: '<svg width="12" height="16" viewBox="0 0 12 16"><rect x="1" y="1" width="10" height="14" rx="1.5" fill="#e12b2b"/></svg>',
  sub: '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M7 4v12M3 12l4 4 4-4" stroke="#1fa35b" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M17 20V8M13 12l4-4 4 4" stroke="#e12b2b" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>'
};
// escudos e logos da ESPN têm versão para fundo escuro (pasta 500-dark); se faltar, volta para a normal
const LOGO_RE = /(\/i\/(?:teamlogos|leaguelogos)\/soccer\/500)\//;
const dk = (src, force) => src && (force || isDark()) ? src.replace(LOGO_RE, "$1-dark/") : src;
const IMG_ERR = `if(this.src.includes('/500-dark/'))this.src=this.src.replace('/500-dark/','/500/');else this.style.visibility='hidden'`;
const img = (src, alt = "", dark) => src ? `<img src="${esc(dk(src, dark))}" alt="${esc(alt)}" loading="lazy" onerror="${IMG_ERR}">` : `<img alt="" style="visibility:hidden">`;

/* ---------- rede ---------- */
async function getJSON(url) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 12000);
  try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
const dayDate = off => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d; };

function parseEv(e, code) {
  const c = e.competitions?.[0] || {}; const st = e.status?.type || {};
  const side = h => {
    const x = (c.competitors || []).find(t => t.homeAway === h) || {}; const tm = x.team || {};
    return {
      id: tm.id, name: tm.displayName || tm.name || "?", short: tm.abbreviation || "", logo: tm.logo || tm.logos?.[0]?.href || "",
      score: x.score ?? "", pen: x.shootoutScore, winner: !!x.winner,
      red: (c.details || []).filter(d => d.redCard && d.team?.id === tm.id).length
    };
  };
  return {
    id: e.id, code, date: new Date(e.date), state: st.state, sname: st.name || "", clock: e.status?.displayClock || "",
    detail: st.shortDetail || "", home: side("home"), away: side("away"), venue: c.venue?.fullName || ""
  };
}

function statusLabel(m) {
  const n = m.sname;
  if (/POSTPONED/.test(n)) return ["Adiado", ""];
  if (/CANCEL|ABANDON/.test(n)) return ["Canc.", ""];
  if (/SUSPEND|DELAY/.test(n)) return ["Susp.", "live"];
  if (m.state === "pre") return [hm(m.date), ""];
  if (m.state === "in") {
    if (/HALFTIME/.test(n)) return ["Int.", "live"];
    if (/SHOOTOUT/.test(n)) return ["Pên.", "live"];
    if (/END_OF_REGULATION|END_OF_EXTRATIME/.test(n)) return ["Interv.", "live"];
    return [m.clock || "Ao vivo", "live"];
  }
  if (/PEN/.test(n)) return ["Fim pên.", ""];
  if (/AET|EXTRA/.test(n)) return ["Fim prorr.", ""];
  return ["Fim", ""];
}

/* ---------- carregar dia ---------- */
async function loadDay(silent) {
  const day = S.day, d = ymd(dayDate(day));
  if (!silent) {
    const c = store.get("cache_" + d, null);
    if (c && Date.now() - c.t < 6 * 3600e3) {
      S.data = {};
      for (const k in c.data) S.data[k] = c.data[k].map(m => ({ ...m, date: new Date(m.date) }));
      for (const k in c.logos) if (LG[k]) LG[k].logo = c.logos[k];
      render();
    } else { S.data = {}; $("#list").innerHTML = '<div class="skel"></div>'.repeat(6); }
  }
  const codes = Object.keys(LG);
  const res = await Promise.allSettled(codes.map(c => getJSON(`${API}/${c}/scoreboard?dates=${d}`)));
  if (day !== S.day) return; // usuário trocou de dia no meio
  let ok = 0;
  res.forEach((r, i) => {
    const c = codes[i];
    if (r.status !== "fulfilled") { if (!silent) S.data[c] = S.data[c] || []; return; }
    ok++;
    const L = r.value.leagues?.[0]; if (L?.logos?.[0]?.href) LG[c].logo = L.logos[0].href;
    S.data[c] = (r.value.events || []).map(e => parseEv(e, c));
  });
  if (!ok) { if (!Object.keys(S.data).length) showError(); return; }
  S.fullAt = Date.now(); S.loaded = d;
  saveCache(d);
  detectGoals(); render(); schedule();
}

function saveCache(d) {
  const logos = {}; for (const k in LG) if (LG[k].logo) logos[k] = LG[k].logo;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("gav_cache_") && k !== "gav_cache_" + d) localStorage.removeItem(k); } } catch {}
  store.set("cache_" + d, { t: Date.now(), data: S.data, logos });
}

async function refreshLive() {
  if (document.hidden || S.day !== 0) return;
  if (S.loaded && S.loaded !== ymd(dayDate(0))) { renderDays(); return loadDay(); } // virou o dia
  if (Date.now() - S.fullAt > 5 * 60e3) return loadDay(true);
  const soon = Date.now() + 15 * 60e3;
  const codes = Object.keys(S.data).filter(c => S.data[c].some(m => m.state === "in" || (m.state === "pre" && m.date.getTime() < soon)));
  if (!codes.length) return;
  const d = ymd(dayDate(0));
  const res = await Promise.allSettled(codes.map(c => getJSON(`${API}/${c}/scoreboard?dates=${d}`)));
  res.forEach((r, i) => { if (r.status === "fulfilled") S.data[codes[i]] = (r.value.events || []).map(e => parseEv(e, codes[i])); });
  detectGoals(); render(); saveCache(d);
}

function schedule() {
  clearInterval(S.timer);
  if (S.day === 0) S.timer = setInterval(refreshLive, (CFG.refreshLive || 30) * 1000);
}

function detectGoals() {
  const fresh = [];
  for (const c in S.data) for (const m of S.data[c]) {
    const k = m.home.score + "-" + m.away.score, old = S.scores[m.id];
    if (old !== undefined && old !== k && m.state === "in") fresh.push(m);
    S.scores[m.id] = k;
  }
  S.goals = new Set(fresh.map(m => m.id));
  if (fresh.length) {
    const favs = fresh.filter(x => S.favM.has(x.id) || S.favL.has(x.code));
    const m = favs[0] || fresh[0];
    toast(`GOL! ${esc(m.home.name)} <b>${esc(m.home.score)} x ${esc(m.away.score)}</b> ${esc(m.away.name)}`);
    favs.forEach(notify);
  }
}

/* ---------- notificações de gol ---------- */
const canNotify = () => "Notification" in window && Notification.permission === "granted" && store.get("notify", false);
async function notify(m) {
  if (!canNotify()) return;
  const title = `GOL! ${m.home.name} ${m.home.score} x ${m.away.score} ${m.away.name}`;
  const opt = { body: `${LG[m.code]?.name || ""} · ${m.clock}`, icon: "img/icon-192.png", badge: "img/icon-192.png", tag: "gol-" + m.id, data: { url: location.pathname + "#jogo/" + m.code + "/" + m.id } };
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) return reg.showNotification(title, opt); new Notification(title, opt); } catch {}
}
function paintAlert() {
  const box = $("#alertBox"); if (!box) return;
  if (!("Notification" in window)) { box.hidden = true; return; }
  const on = canNotify(); box.classList.toggle("on", on);
  $("#alertBtn").textContent = on ? "Avisos ativados" : Notification.permission === "denied" ? "Bloqueado no navegador" : "Ativar avisos";
}
async function toggleAlert() {
  if (canNotify()) { store.set("notify", false); paintAlert(); toast("Avisos de gol desativados"); return; }
  let p = Notification.permission;
  if (p === "default") { try { p = await Notification.requestPermission(); } catch { p = "denied"; } }
  if (p === "granted") { store.set("notify", true); toast("Pronto! Avisaremos os gols dos seus <b>favoritos</b>"); if (!S.favM.size && !S.favL.size) setTimeout(() => toast("Agora toque na <b>estrela</b> dos jogos que quer acompanhar"), 3500); }
  else toast("As notificações estão bloqueadas nas configurações do navegador");
  paintAlert();
}

/* ---------- desenhar lista ---------- */
const ST_ORDER = { in: 0, pre: 1, post: 2 };
function visible() {
  const q = norm(S.q); const out = [];
  for (const c of Object.keys(LG)) {
    if (S.league && S.league !== c) continue;
    let ev = (S.data[c] || []).filter(m => {
      if (q && !norm(m.home.name + " " + m.away.name).includes(q)) return false;
      if (S.filter === "vivo") return m.state === "in";
      if (S.filter === "fim") return m.state === "post";
      if (S.filter === "prox") return m.state === "pre";
      if (S.filter === "fav") return S.favM.has(m.id) || S.favL.has(c);
      return true;
    }).sort((a, b) => (ST_ORDER[a.state] ?? 1) - (ST_ORDER[b.state] ?? 1) || a.date - b.date);  // ao vivo primeiro
    if (ev.length) out.push([c, ev]);
  }
  // ordem: campeonatos favoritos, depois os que têm jogo ao vivo, depois a ordem do config.js
  const hasLive = c => (S.data[c] || []).some(m => m.state === "in");
  return out.sort((a, b) => (S.favL.has(b[0]) - S.favL.has(a[0])) || (hasLive(b[0]) - hasLive(a[0])) || LG[a[0]].order - LG[b[0]].order);
}

function rowHTML(m) {
  const [lab, cls] = statusLabel(m); const live = m.state === "in"; const done = m.state === "post";
  const sc = t => (m.state === "pre" || /POSTPONED|CANCEL/.test(m.sname)) ? "" : esc(t.score);
  const red = t => t.red ? '<i class="rc" title="Cartão vermelho"></i>'.repeat(Math.min(t.red, 3)) : "";
  const fav = S.favM.has(m.id);
  return `<div class="m${S.goals?.has(m.id) ? " gol" : ""}" data-id="${esc(m.id)}" data-code="${esc(m.code)}" role="link" tabindex="0" aria-label="${esc(m.home.name)} contra ${esc(m.away.name)}">
    <button class="star${fav ? " on" : ""}" data-fm="${esc(m.id)}" aria-label="${fav ? "Remover dos" : "Adicionar aos"} favoritos" aria-pressed="${fav}">${fav ? IC.star : IC.starO}</button>
    <div class="st ${cls}">${esc(lab)}</div>
    <div class="tm">
      <div class="row${done && m.home.winner ? " w" : ""}">${img(m.home.logo)}<span>${esc(m.home.name)}</span>${red(m.home)}</div>
      <div class="row${done && m.away.winner ? " w" : ""}">${img(m.away.logo)}<span>${esc(m.away.name)}</span>${red(m.away)}</div>
    </div>
    <div class="sc${live ? " live" : ""}"><span>${sc(m.home)}</span><span>${sc(m.away)}</span></div>
  </div>`;
}

function render() {
  const groups = visible();
  const live = Object.values(S.data).flat().filter(m => m.state === "in").length;
  $("#liveCount").textContent = live || "";
  renderLeagues();
  if (!groups.length) {
    const msg = { vivo: "Nenhum jogo ao vivo agora", fav: "Você ainda não tem favoritos neste dia", prox: "Nenhum jogo por começar", fim: "Nenhum jogo encerrado" }[S.filter] || (S.q ? "Nenhum time encontrado" : "Nenhum jogo neste dia");
    const sub = S.filter === "fav" ? "Toque na estrela ao lado de um jogo ou campeonato." : "Tente outro dia ou outro campeonato.";
    $("#list").innerHTML = `<div class="empty"><b>${msg}</b>${sub}</div>`;
  } else {
    $("#list").innerHTML = groups.map(([c, ev]) => {
      const L = LG[c]; const fl = S.favL.has(c);
      return `<section class="lg"><div class="lg-h">${img(L.logo)}<div class="t"><b>${esc(L.name)}</b><small>${esc(L.country)}</small></div>
        <a href="#tabela/${esc(c)}">Tabela</a>
        <button class="star${fl ? " on" : ""}" data-fl="${esc(c)}" aria-label="Favoritar campeonato" aria-pressed="${fl}">${fl ? IC.star : IC.starO}</button></div>
        ${ev.map(rowHTML).join("")}</section>`;
    }).join("");
  }
  const t = new Date();
  $("#upd").textContent = S.day === 0 ? `Atualizado às ${hm(t)}${live ? ` · ao vivo a cada ${CFG.refreshLive}s` : ""}` : "";
}

function renderLeagues() {
  const cnt = c => (S.data[c] || []).length, lv = c => (S.data[c] || []).filter(m => m.state === "in").length;
  const all = Object.values(S.data).flat().length;
  const items = [`<li><button data-lg="" class="${!S.league ? "on" : ""}"><img alt="" src="icon.svg"><span class="n">Todos os jogos<small>${all} jogos</small></span></button></li>`]
    .concat(Object.values(LG).filter(L => cnt(L.code) || S.league === L.code).map(L => `<li><button data-lg="${esc(L.code)}" class="${S.league === L.code ? "on" : ""}">${img(L.logo)}<span class="n">${esc(L.name)}<small>${esc(L.country)} · ${cnt(L.code)} ${cnt(L.code) === 1 ? "jogo" : "jogos"}</small></span>${lv(L.code) ? `<span class="lc">${lv(L.code)}</span>` : ""}</button></li>`));
  $("#leagues").innerHTML = items.join("");
}

function renderDays() {
  const wd = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  $("#days").innerHTML = [-3, -2, -1, 0, 1, 2, 3].map(o => {
    const d = dayDate(o); const top = o === 0 ? "Hoje" : o === -1 ? "Ontem" : o === 1 ? "Amanhã" : wd[d.getDay()];
    return `<button role="tab" data-day="${o}" class="${S.day === o ? "on" : ""}" aria-selected="${S.day === o}"><small>${top}</small><b>${pad(d.getDate())}/${pad(d.getMonth() + 1)}</b></button>`;
  }).join("");
}

function showError() {
  $("#list").innerHTML = `<div class="empty"><b>Não foi possível carregar os jogos</b>Verifique sua conexão.<br><br><button class="retry" style="padding:10px 18px;border-radius:10px;border:0;background:var(--pitch);color:#fff;font-weight:600">Tentar de novo</button></div>`;
}

/* ---------- jogo (painel) ---------- */
async function openMatch(code, id) {
  S.openMatch = { code, id };
  $("#drawer").hidden = false; document.body.style.overflow = "hidden";
  $("#mBody").innerHTML = '<div class="board" style="min-height:220px"></div><div class="pane"><div class="skel"></div><div class="skel"></div></div>';
  await loadMatch(true);
}
async function loadMatch(first) {
  const o = S.openMatch; if (!o) return;
  let d;
  try { d = await getJSON(`${API}/${o.code}/summary?event=${o.id}`); }
  catch { if (first) $("#mBody").innerHTML = '<p class="note">Não foi possível abrir este jogo.</p>'; return; }
  if (S.openMatch !== o) return;
  // não redesenhar enquanto um vídeo está tocando (senão o vídeo para a cada atualização do placar)
  if (!first && $("#mBody .vplay")) { clearTimeout(S.mTimer); S.mTimer = setTimeout(loadMatch, (CFG.refreshLive || 30) * 1000); return; }
  const tab = $("#mBody .tabs .on")?.dataset.tab || "resumo";
  const tabsScroll = $("#mBody .tabs")?.scrollLeft || 0;
  $("#mBody").innerHTML = matchHTML(d, o.code);
  if ($("#mBody .tabs")) $("#mBody .tabs").scrollLeft = tabsScroll;
  showTab(tab);
  // título da aba do navegador com o placar (ajuda quem deixa o jogo aberto em outra aba)
  const cs = d.header?.competitions?.[0]; const ht = cs?.competitors?.find(c => c.homeAway === "home"), at = cs?.competitors?.find(c => c.homeAway === "away");
  if (ht && at) document.title = (cs.status?.type?.state === "pre" ? `${ht.team?.displayName} x ${at.team?.displayName}` : `${ht.team?.displayName} ${ht.score}-${at.score} ${at.team?.displayName}`) + " — GolAoVivo";
  clearTimeout(S.mTimer);
  if (d.header?.competitions?.[0]?.status?.type?.state === "in") S.mTimer = setTimeout(loadMatch, (CFG.refreshLive || 30) * 1000);
}
function closeMatch() {
  S.openMatch = null; clearTimeout(S.mTimer);
  $("#drawer").hidden = true; document.body.style.overflow = "";
}

function matchHTML(d, code) {
  const comp = d.header?.competitions?.[0] || {}; const st = comp.status?.type || {};
  const cs = comp.competitors || [];
  const H = cs.find(c => c.homeAway === "home") || {}, A = cs.find(c => c.homeAway === "away") || {};
  const logo = c => c.team?.logos?.[0]?.href || c.team?.logo || "";
  const m = { state: st.state, sname: st.name || "", clock: comp.status?.displayClock, date: new Date(comp.date) };
  const [lab] = statusLabel(m);
  const pre = st.state === "pre";
  const dt = m.date.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  const pen = H.shootoutScore != null && A.shootoutScore != null ? `<div class="stt">Pênaltis: ${esc(H.shootoutScore)} x ${esc(A.shootoutScore)}</div>` : "";
  const gi = d.gameInfo || {};
  const info = [gi.venue?.fullName, gi.attendance ? `Público: ${Number(gi.attendance).toLocaleString("pt-BR")}` : "", gi.officials?.[0]?.displayName ? `Árbitro: ${gi.officials[0].displayName}` : ""].filter(Boolean).map(esc).join(" · ");
  const ke = (d.keyEvents || []);
  const goals = id => ke.filter(k => k.scoringPlay && k.team?.id === id).map(k => `${esc(k.participants?.[0]?.athlete?.displayName || "")} ${esc(k.clock?.displayValue || "")}${/own/i.test(k.type?.type || "") ? " (contra)" : /penalty/i.test(k.type?.type || "") ? " (pên.)" : ""}`);
  const gh = goals(H.team?.id), ga = goals(A.team?.id); const rows = Math.max(gh.length, ga.length);
  let sc = ""; for (let i = 0; i < rows; i++) sc += `<div>${gh[i] || ""}</div><div>${ga[i] || ""}</div>`;
  const L = LG[code] || {};
  const vctx = { H: H.team?.shortDisplayName || H.team?.displayName || "", A: A.team?.shortDisplayName || A.team?.displayName || "", year: m.date.getFullYear(), vids: (d.videos || []).filter(videoOK) };
  return `<header class="board">
      <div class="lgn">${img(L.logo, "", true)}${esc(L.name || "")}</div>
      <div class="teams">
        <div class="tm">${img(logo(H), "", true)}<span id="mTitle">${esc(H.team?.displayName)}</span></div>
        <div><div class="big">${pre ? esc(hm(m.date)) : `${esc(H.score)}-${esc(A.score)}`}</div>
          <div class="stt${st.state === "in" ? " live" : ""}">${pre ? esc(dt) : esc(st.state === "post" ? "Encerrado" + (lab !== "Fim" ? " · " + lab.replace("Fim ", "") : "") : lab)}</div>${pen}</div>
        <div class="tm">${img(logo(A), "", true)}<span>${esc(A.team?.displayName)}</span></div>
      </div>
      ${sc ? `<div class="scorers">${sc}</div>` : ""}
      ${info ? `<div class="info">${info}</div>` : ""}
    </header>
    ${shareHTML(H, A, code, comp, pre)}
    <nav class="tabs scroll" role="tablist">
      <button data-tab="resumo" class="on">Resumo</button>${pre ? "" : '<button data-tab="videos">Vídeos</button>'}<button data-tab="stats">Estatísticas</button><button data-tab="escal">Escalações</button><button data-tab="forma">Forma</button><button data-tab="tab">Tabela</button>
    </nav>
    <div class="pane" data-p="resumo">${timelineHTML(ke, H.team?.id, st.state, vctx)}</div>
    ${pre ? "" : `<div class="pane" data-p="videos" hidden>${videosHTML(vctx)}</div>`}
    <div class="pane" data-p="stats" hidden>${statsHTML(d.boxscore?.teams || [], H.team?.id)}</div>
    <div class="pane" data-p="escal" hidden>${lineupHTML(d.rosters || [])}</div>
    <div class="pane" data-p="forma" hidden>${formHTML(d.lastFiveGames || [], H.team?.id)}</div>
    <div class="pane" data-p="tab" hidden>${miniTableHTML(d.standings, [H.team?.id, A.team?.id], code)}</div>`;
}

/* últimos 5 jogos de cada time */
const RES = { W: ["V", "w"], D: ["E", "d"], L: ["D", "l"] };
function formHTML(list, homeId) {
  const teams = [...list].sort((a, b) => (b.team?.id === homeId) - (a.team?.id === homeId));
  if (!teams.some(t => t.events?.length)) return '<p class="note">Os últimos jogos dos times não estão disponíveis para esta partida.</p>';
  return teams.map(t => {
    const id = t.team?.id;
    const evs = [...(t.events || [])].sort((a, b) => Date.parse(b.gameDate) - Date.parse(a.gameDate));
    const badge = r => { const [l, c] = RES[r] || ["–", ""]; return `<i class="res ${c}">${l}</i>`; };
    const rows = evs.map(e => {
      const home = e.homeTeamId === id;
      const gf = home ? e.homeTeamScore : e.awayTeamScore, ga = home ? e.awayTeamScore : e.homeTeamScore;
      const dt = new Date(e.gameDate);
      return `<li>${badge(e.gameResult)}<span class="dt">${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}</span>
        <span class="op">${img(e.opponentLogo || e.opponent?.logo)}<span><b>${home ? "x" : "@"}</b> ${esc(e.opponent?.displayName || "")}<small>${esc(e.leagueAbbreviation || e.leagueName || "")}</small></span></span>
        <span class="gs">${esc(gf)}-${esc(ga)}</span></li>`;
    }).join("");
    return `<section class="form"><h3>${img(t.team?.logo || t.team?.logos?.[0]?.href)}<span>${esc(t.team?.displayName || "")}</span><span class="badges" title="Mais recente à esquerda">${evs.map(e => badge(e.gameResult)).join("")}</span></h3><ol>${rows}</ol></section>`;
  }).join("") + '<p class="hint">V = vitória · E = empate · D = derrota · @ = jogou fora de casa</p>';
}

/* tabela do campeonato com os dois times destacados */
function miniTableHTML(st, ids, code) {
  const groups = (st?.groups || []).filter(g => g.standings?.entries?.length);
  const mine = groups.filter(g => g.standings.entries.some(e => ids.includes(e.id)));
  const show = mine.length ? mine : groups;
  if (!show.length) return '<p class="note">Este jogo não tem tabela de classificação (mata-mata ou amistoso).</p>';
  const stat = (e, n) => e.stats?.find(s => s.name === n)?.displayValue ?? "";
  const full = LG[code] ? `<a class="more" href="#tabela/${esc(code)}">Ver tabela completa</a>` : "";
  return show.map(g => {
    const ents = [...g.standings.entries].sort((a, b) => (+stat(a, "rank") || 99) - (+stat(b, "rank") || 99));
    const rows = ents.map((e, i) => `<tr class="${ids.includes(e.id) ? "me" : ""}"><td><span class="pos">${esc(stat(e, "rank") || i + 1)}</span></td>
      <td><span class="tn">${img(e.logo?.[0]?.href)}<span>${esc(e.team)}</span></span></td>
      <td>${esc(stat(e, "gamesPlayed"))}</td><td>${esc(stat(e, "pointDifferential"))}</td><td class="pts">${esc(stat(e, "points"))}</td></tr>`).join("");
    return `${show.length > 1 && g.header ? `<h3 class="grp-h">${esc(g.header)}</h3>` : ""}<table class="tbl mini"><thead><tr><th>#</th><th>Time</th><th title="Jogos">J</th><th title="Saldo de gols">SG</th><th title="Pontos">Pts</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join("") + full;
}

function shareHTML(H, A, code, comp, pre) {
  const url = location.origin + location.pathname + "#jogo/" + code + "/" + (S.openMatch?.id || "");
  const txt = pre ? `${H.team?.displayName} x ${A.team?.displayName} — acompanhe ao vivo no GolAoVivo:` : `${H.team?.displayName} ${H.score} x ${A.score} ${A.team?.displayName} — acompanhe no GolAoVivo:`;
  const wa = "https://wa.me/?text=" + encodeURIComponent(txt + " " + url);
  return `<div class="share"><a href="${esc(wa)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4a.5.5 0 0 0 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z"/></svg>Enviar no WhatsApp</a>
    <button class="copy" data-url="${esc(url)}"><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Copiar link</button></div>`;
}

/* ---------- vídeos ----------
   ESPN: só os clipes liberados para o Brasil, no player oficial de incorporação da ESPN (ele mesmo aplica as regras de região).
   YouTube: link de busca do lance/melhores momentos — funciona para qualquer campeonato. */
const VIEW_COUNTRY = "BR";
function videoOK(v) {
  if (!v?.id) return false;
  const g = v.geoRestrictions; if (!g?.countries?.length) return true;
  const has = g.countries.includes(VIEW_COUNTRY);
  return g.type === "blacklist" ? !has : has;
}
const ytSearch = q => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
const espnEmbed = id => `https://www.espn.com/core/video/iframe/_/id/${encodeURIComponent(id)}/endcard/false`;
const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const mmss = s => s ? `${Math.floor(s / 60)}:${pad(s % 60)}` : "";
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l11-6.5z"/></svg>';
// clipe da ESPN com o nome do jogador no título (ex.: "Julian Malatini receives a red card")
function clipFor(name, vctx) {
  const last = fold(name).split(/\s+/).filter(w => w.length > 2).pop();
  return last ? vctx.vids.find(v => fold(v.headline).includes(last)) : null;
}
function videosHTML(vctx) {
  const cards = vctx.vids.map(v => `<button class="vcard" data-vid="${esc(v.id)}" aria-label="Assistir: ${esc(v.headline || "vídeo")}">
      <span class="vth">${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<i class="play">${PLAY}</i>${v.duration ? `<em>${mmss(v.duration)}</em>` : ""}</span>
      <span class="vt">${esc(v.headline || "Vídeo")}</span></button>`).join("");
  const yt = `<a class="yt" href="${esc(ytSearch(`${vctx.H} x ${vctx.A} melhores momentos ${vctx.year}`))}" target="_blank" rel="noopener">${PLAY}Ver os gols no YouTube</a>`;
  return (cards ? `<div class="vids">${cards}</div>` : '<p class="note">Não há vídeos da ESPN liberados no Brasil para este jogo.</p>')
    + yt + '<p class="hint">Nos gols da aba Resumo, toque em ▶ para ver o vídeo do lance.</p>';
}
function playVideo(id) {
  const card = $(`#mBody .vcard[data-vid="${CSS.escape(id)}"]`);
  if (!card) return false;
  const box = document.createElement("div"); box.className = "vplay";
  box.innerHTML = `<iframe src="${esc(espnEmbed(id))}" title="${esc(card.querySelector(".vt")?.textContent || "Vídeo")}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>
    <div class="vt">${esc(card.querySelector(".vt")?.textContent || "")}</div>`;
  card.replaceWith(box);
  box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  return true;
}
// botão ▶ ao lado do lance: clipe da ESPN se tiver, senão busca no YouTube
function lanceBtn(name, kind, vctx) {
  if (!vctx || !name) return "";
  const clip = clipFor(name, vctx);
  if (clip) return `<button class="vlink" data-vid="${esc(clip.id)}" aria-label="Ver vídeo do lance">${PLAY}</button>`;
  return `<a class="vlink" href="${esc(ytSearch(`${name} ${kind} ${vctx.H} x ${vctx.A}`))}" target="_blank" rel="noopener" aria-label="Ver vídeo do lance no YouTube">${PLAY}</a>`;
}

function timelineHTML(ke, homeId, state, vctx) {
  const out = [];
  for (const k of ke) {
    const t = (k.type?.type || "") + " " + (k.type?.text || "");
    const min = esc(k.clock?.displayValue || "");
    if (/halftime/i.test(t)) { out.push('<div class="ev sep">Intervalo</div>'); continue; }
    if (/end-regular|full.?time|^end /i.test(t)) { out.push('<div class="ev sep">Fim do tempo regulamentar</div>'); continue; }
    let ic, main, sub = "", vb = "";
    const p0 = k.participants?.[0]?.athlete?.displayName || "", p1 = k.participants?.[1]?.athlete?.displayName || "";
    if (k.scoringPlay) { ic = IC.ball; main = p0 || "Gol"; sub = /own/i.test(t) ? "Gol contra" : /penalty/i.test(t) ? "Pênalti" : (p1 ? "Assist.: " + p1 : ""); vb = lanceBtn(p0, /own/i.test(t) ? "gol contra" : "gol", vctx); }
    else if (/red/i.test(t)) { ic = IC.rc; main = p0; sub = "Cartão vermelho"; vb = lanceBtn(p0, "expulsão", vctx); }
    else if (/yellow/i.test(t)) { ic = IC.yc; main = p0; }
    else if (/substitution/i.test(t)) { ic = IC.sub; main = p0; sub = p1 ? "Sai " + p1 : ""; }
    else continue;
    const body = `<span class="ic">${ic}</span>${esc(main)}${sub ? `<small>${esc(sub)}</small>` : ""}`;
    const home = k.team?.id === homeId;
    out.push(`<div class="ev"><div class="h">${home ? body : ""}</div><div class="min">${min}${vb}</div><div>${home ? "" : body}</div></div>`);
  }
  return out.length ? out.join("") : `<p class="note">${state === "pre" ? "Os lances aparecem aqui quando o jogo começar." : "Nenhum lance importante até agora."}</p>`;
}

const STATS = [["possessionPct", "Posse de bola", "%"], ["totalShots", "Finalizações"], ["shotsOnTarget", "Chutes no gol"], ["wonCorners", "Escanteios"],
  ["saves", "Defesas"], ["foulsCommitted", "Faltas"], ["offsides", "Impedimentos"], ["yellowCards", "Cartões amarelos"], ["redCards", "Cartões vermelhos"],
  ["totalPasses", "Passes"], ["passPct", "Precisão dos passes", "%"], ["totalTackles", "Desarmes"], ["interceptions", "Interceptações"], ["totalClearance", "Cortes"]];
function statsHTML(teams, homeId) {
  if (teams.length < 2 || !teams[0].statistics?.length) return '<p class="note">As estatísticas aparecem quando o jogo começar.</p>';
  const H = teams.find(t => t.team?.id === homeId) || teams[0], A = teams.find(t => t !== H);
  const val = (t, k) => { const s = t.statistics.find(x => x.name === k); if (!s) return null; let v = parseFloat(s.displayValue); if (isNaN(v)) return null; if (/Pct$/.test(k) && k !== "possessionPct" && v <= 1) v = v * 100; return Math.round(v * 10) / 10; };
  return STATS.map(([k, label, u = ""]) => {
    const a = val(H, k), b = val(A, k); if (a == null || b == null) return "";
    const tot = a + b || 1;
    return `<div class="stat"><div class="l"><b>${a}${u}</b><span>${label}</span><b>${b}${u}</b></div>
      <div class="bars"><div><i class="${a >= b ? "lead" : ""}" style="width:${(a / tot) * 100}%"></i></div><div><i class="${b >= a ? "lead" : ""}" style="width:${(b / tot) * 100}%"></i></div></div></div>`;
  }).join("");
}

function lineupHTML(rs) {
  if (!rs.length || !rs.some(r => r.roster?.length)) return '<p class="note">As escalações saem cerca de 1 hora antes do jogo.</p>';
  const H = rs.find(r => r.homeAway === "home") || rs[0], A = rs.find(r => r !== H);
  const li = p => `<li><span class="n">${esc(p.jersey || "")}</span><span class="nm">${esc(p.athlete?.displayName || "")}</span>${p.subbedOut ? '<span title="Substituído" style="color:#e12b2b">▼</span>' : ""}${p.subbedIn ? '<span title="Entrou" style="color:#1fa35b">▲</span>' : ""}<span class="p">${esc(p.position?.abbreviation || "")}</span></li>`;
  const col = r => { if (!r) return "<div></div>"; const s = (r.roster || []).filter(p => p.starter), b = (r.roster || []).filter(p => !p.starter);
    return `<div><h3>${esc(r.team?.displayName || "")}<span>${esc(r.formation || "")}</span></h3><ol>${s.map(li).join("")}</ol>${b.length ? `<div class="sub">Reservas</div><ol>${b.map(li).join("")}</ol>` : ""}</div>`; };
  return `<div class="lu">${col(H)}${col(A)}</div>`;
}
function showTab(t) {
  document.querySelectorAll("#mBody .tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
  const nav = $("#mBody .tabs"); if (nav) nav.style.maskImage = nav.style.webkitMaskImage = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4 ? "none" : "";
  document.querySelectorAll("#mBody .pane").forEach(p => p.hidden = p.dataset.p !== t);
}

/* ---------- tabela de classificação ---------- */
const NOTE_PT = [[/round of 16/i, "Oitavas de final"], [/knockout/i, "Mata-mata"], [/play.?off/i, "Playoff"], [/relegation/i, "Rebaixamento"], [/libertadores.*qualif|libertadores/i, "Libertadores"],
  [/sudamericana/i, "Sul-Americana"], [/champions league/i, "Champions League"], [/europa league/i, "Europa League"], [/conference/i, "Conference League"], [/promotion/i, "Acesso"], [/qualif/i, "Classificação"]];
const notePT = s => (NOTE_PT.find(([r]) => r.test(s)) || [0, s])[1];
const okColor = c => { const m = /([0-9a-f]{6})/i.exec(c || ""); return m ? "#" + m[1] : ""; };

async function loadTable(code) {
  $("#tbSel").value = code; $("#tbTitle").textContent = LG[code]?.name || "Tabela";
  document.title = `Tabela ${LG[code]?.name || ""} — GolAoVivo`;
  $("#tbBody").innerHTML = '<div class="skel"></div>'.repeat(5);
  let d;
  try { d = await getJSON(`${API_ST}/${code}/standings`); } catch { $("#tbBody").innerHTML = '<div class="empty"><b>Tabela indisponível</b>Tente novamente em instantes.</div>'; return; }
  const groups = (d.children?.length ? d.children : [d]).filter(g => g.standings?.entries?.length);
  if (!groups.length) { $("#tbBody").innerHTML = '<div class="empty"><b>Este campeonato não tem tabela de pontos</b>Competições de mata-mata não têm classificação.</div>'; return; }
  const stat = (e, n) => e.stats?.find(s => s.name === n)?.displayValue ?? "";
  $("#tbBody").innerHTML = groups.map(g => {
    const ents = [...g.standings.entries].sort((a, b) => (+stat(a, "rank") || 99) - (+stat(b, "rank") || 99));
    const notes = new Map();
    const rows = ents.map((e, i) => {
      const col = okColor(e.note?.color); if (col && e.note?.description) notes.set(notePT(e.note.description), col);
      return `<tr><td><span class="pos" style="${col ? `background:${col};color:#0b1a13` : ""}">${esc(stat(e, "rank") || i + 1)}</span></td>
        <td><span class="tn">${img(e.team?.logos?.[0]?.href)}<span>${esc(e.team?.displayName)}</span></span></td>
        <td>${esc(stat(e, "gamesPlayed"))}</td><td>${esc(stat(e, "wins"))}</td><td>${esc(stat(e, "ties"))}</td><td>${esc(stat(e, "losses"))}</td>
        <td class="hide">${esc(stat(e, "pointsFor"))}</td><td class="hide">${esc(stat(e, "pointsAgainst"))}</td><td>${esc(stat(e, "pointDifferential"))}</td><td class="pts">${esc(stat(e, "points"))}</td></tr>`;
    }).join("");
    const leg = notes.size ? `<div class="legend">${[...notes].map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join("")}</div>` : "";
    return `<section class="grp">${groups.length > 1 && g.name ? `<h2>${esc(g.name)}</h2>` : ""}
      <table class="tbl"><thead><tr><th>#</th><th>Time</th><th title="Jogos">J</th><th title="Vitórias">V</th><th title="Empates">E</th><th title="Derrotas">D</th><th class="hide" title="Gols pró">GP</th><th class="hide" title="Gols contra">GC</th><th title="Saldo de gols">SG</th><th title="Pontos">Pts</th></tr></thead><tbody>${rows}</tbody></table>${leg}</section>`;
  }).join("");
}

/* ---------- notícias (ESPN Brasil, em português) ---------- */
const NEWS_ALL = (CFG.newsLeagues || ["bra.1", "conmebol.libertadores", "uefa.champions", "eng.1", "esp.1"]).filter(c => LG[c]);
const NEWS_TTL = 10 * 60e3, NEWS_PAGE = 12;
S.news = {}; S.newsReq = {}; S.newsCode = null; S.newsList = []; S.newsShow = NEWS_PAGE;

function parseNews(a, code) {
  const url = a.links?.web?.href;
  if (!url || !a.headline || a.premium) return null;
  const im = (a.images || []).find(i => i.type === "header") || (a.images || [])[0];
  let pic = im?.url || "";
  if (pic.startsWith("https://a.espncdn.com/photo/")) pic = "https://a.espncdn.com/combiner/i?img=" + pic.slice(22) + "&w=640";  // versão menor da foto
  const tags = (a.categories || []).filter(c => c.type === "team" || c.type === "athlete").map(c => c.description).join(" ");
  return { id: a.id, title: a.headline, desc: a.description || "", url, img: pic, video: a.type === "Media", time: Date.parse(a.published) || 0, code, tags };
}

function fetchNews(code) {
  const hit = S.news[code] || store.get("news_" + code, null);
  if (hit && Date.now() - hit.t < NEWS_TTL) return Promise.resolve((S.news[code] = hit).items);
  return S.newsReq[code] ||= getJSON(`${API}/${code}/news?lang=pt&region=br&limit=20`).then(d => {
    const items = (d.articles || []).map(a => parseNews(a, code)).filter(Boolean);
    S.news[code] = { t: Date.now(), items }; store.set("news_" + code, S.news[code]);
    return items;
  }).finally(() => delete S.newsReq[code]);
}

async function newsFor(code) {
  if (code) return fetchNews(code);
  const res = await Promise.allSettled(NEWS_ALL.map(fetchNews));
  if (res.every(r => r.status === "rejected")) throw new Error("news");
  const seen = new Set(), out = [];
  res.forEach(r => r.status === "fulfilled" && r.value.forEach(n => { if (!seen.has(n.id)) { seen.add(n.id); out.push(n); } }));
  return out.sort((a, b) => b.time - a.time);
}

const ago = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 3600) return `há ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  if (s < 7 * 86400) return `há ${Math.round(s / 86400)} ${Math.round(s / 86400) === 1 ? "dia" : "dias"}`;
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
};
const newsMeta = n => esc([LG[n.code]?.name, ago(n.time)].filter(Boolean).join(" · "));

async function loadNews(code) {
  S.newsCode = code; S.newsShow = NEWS_PAGE;
  const name = code ? LG[code].name : "";
  $("#nwSel").value = code;
  $("#nwTitle").textContent = code ? "Notícias: " + name : "Notícias de futebol";
  document.title = (code ? `Notícias ${name}` : "Notícias de futebol") + " — GolAoVivo";
  $("#nwBody").innerHTML = '<div class="nw-grid">' + '<div class="skel nw-sk"></div>'.repeat(6) + "</div>";
  let list;
  try { list = await newsFor(code); }
  catch { if (S.newsCode === code) { S.newsCode = null; $("#nwBody").innerHTML = '<div class="empty"><b>Não foi possível carregar as notícias</b>Tente novamente em instantes.</div>'; } return; }
  if (S.newsCode !== code) return;
  S.newsList = list; renderNews();
}

function renderNews() {
  const q = norm(S.q);
  const list = S.newsList.filter(n => !q || norm(n.title + " " + n.desc + " " + n.tags).includes(q));
  if (!list.length) {
    $("#nwBody").innerHTML = q ? '<div class="empty"><b>Nenhuma notícia encontrada</b>Tente outro nome de time.</div>'
      : '<div class="empty"><b>Sem notícias deste campeonato agora</b><a href="#noticias">Ver todas as notícias</a></div>';
    return;
  }
  const shown = list.slice(0, S.newsShow);
  $("#nwBody").innerHTML = `<div class="nw-grid">${shown.map((n, i) => `<a class="nw${i === 0 ? " big" : ""}" href="${esc(n.url)}" target="_blank" rel="noopener">
      <div class="ph">${n.img ? `<img src="${esc(n.img)}" alt="" loading="lazy" onerror="this.remove()">` : ""}${n.video ? '<span class="vid">▶ Vídeo</span>' : ""}</div>
      <div class="tx"><small>${newsMeta(n)}</small><b>${esc(n.title)}</b>${n.desc ? `<p>${esc(n.desc)}</p>` : ""}</div></a>`).join("")}</div>`
    + (list.length > shown.length ? '<button class="more" data-more>Mais notícias</button>' : "")
    + '<p class="nw-src">Notícias, vídeos e imagens: ESPN Brasil. A matéria abre no site da ESPN.</p>';
}

async function loadNewsMini() {
  let list;
  try { list = await newsFor(PAGE_LG || ""); } catch { return; }
  if (!list.length) return;
  $("#newsMiniList").innerHTML = list.slice(0, 5).map(n => `<a class="nwm" href="${esc(n.url)}" target="_blank" rel="noopener">
      ${n.img ? `<img src="${esc(n.img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<img alt="" style="visibility:hidden">'}
      <div><b>${esc(n.title)}</b><small>${n.video ? "▶ Vídeo · " : ""}${newsMeta(n)}</small></div></a>`).join("");
  $("#newsMini .all").setAttribute("href", "#noticias" + (PAGE_LG ? "/" + PAGE_LG : ""));
  $("#newsMini").hidden = false;
}

/* ---------- rotas ---------- */
const VIEWS = ["jogos", "tabela", "noticias"];
const curView = () => VIEWS.find(v => !$("#v-" + v).hidden);
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  const [v, a, b] = h.split("/");
  if (v === "jogo" && a && b) {
    if (!curView()) setView("jogos");
    if (!S.openMatch || S.openMatch.id !== b) openMatch(a, b);
    return;
  }
  closeMatch();
  S.base = location.hash;
  if (v === "tabela") { setView("tabela"); loadTable(LG[a] ? a : (PAGE_LG || "bra.1")); }
  else if (v === "noticias") { setView("noticias"); const c = LG[a] ? a : ""; if (c !== S.newsCode) loadNews(c); else { document.title = (c ? `Notícias ${LG[c].name}` : "Notícias de futebol") + " — GolAoVivo"; renderNews(); } }
  else { setView("jogos"); document.title = BASE_TITLE; }
}
function setView(v) {
  VIEWS.forEach(x => $("#v-" + x).hidden = v !== x);
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === v));
}

/* ---------- toast ---------- */
let toastT;
function toast(html) { const t = $("#toast"); t.innerHTML = html; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 5000); }

/* ---------- anúncios (Google AdSense) ---------- */
function initAds() {
  const client = (CFG.adsenseClient || "").trim();
  if (!client) { if (!CFG.showAdPlaceholders) document.querySelectorAll(".ad").forEach(a => a.style.display = "none"); return; }
  const s = document.createElement("script"); s.async = true; s.crossOrigin = "anonymous";
  s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
  document.head.appendChild(s);
  document.querySelectorAll(".ad[data-slot]").forEach(box => {
    const slot = CFG.adSlots?.[box.dataset.slot];
    if (!slot) { box.style.display = "none"; return; }  // sem bloco: anúncios automáticos cuidam do resto
    box.classList.add("filled");
    box.insertAdjacentHTML("beforeend", `<ins class="adsbygoogle" style="display:block;width:100%" data-ad-client="${esc(client)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins>`);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
  });
}

/* ---------- tema claro / escuro ---------- */
const darkMQ = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => { const t = store.get("theme", ""); return t ? t === "dark" : darkMQ.matches; };
function applyTheme() {
  document.documentElement.style.colorScheme = store.get("theme", "") || "";
  const dark = isDark(), b = $("#theme");
  b.innerHTML = dark ? IC.sun : IC.moon;
  b.setAttribute("aria-label", dark ? "Usar tema claro" : "Usar tema escuro");
  b.title = dark ? "Tema claro" : "Tema escuro";
}
// redesenha o que tem escudo para trocar pela versão clara/escura
function rerenderLogos() {
  if (S.loaded) render();
  if (S.openMatch) loadMatch();
  if (curView() === "tabela") loadTable($("#tbSel").value);
}
darkMQ.addEventListener?.("change", () => { applyTheme(); rerenderLogos(); });

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  const fm = t.closest("[data-fm]"); if (fm) { e.stopPropagation(); const id = fm.dataset.fm; S.favM.has(id) ? S.favM.delete(id) : S.favM.add(id); store.set("favM", [...S.favM]); render(); return; }
  const fl = t.closest("[data-fl]"); if (fl) { const c = fl.dataset.fl; S.favL.has(c) ? S.favL.delete(c) : S.favL.add(c); store.set("favL", [...S.favL]); render(); return; }
  const row = t.closest(".m[data-id]"); if (row) { location.hash = `jogo/${row.dataset.code}/${row.dataset.id}`; return; }
  const day = t.closest("[data-day]"); if (day) { S.day = +day.dataset.day; S.goals = null; renderDays(); clearInterval(S.timer); loadDay(); return; }
  const f = t.closest("[data-f]"); if (f) { S.filter = f.dataset.f; document.querySelectorAll("[data-f]").forEach(b => b.classList.toggle("on", b === f)); render(); return; }
  const lg = t.closest("[data-lg]"); if (lg) { S.league = lg.dataset.lg || null; const v = curView();
    if (v === "jogos") render(); else if (v === "noticias") { location.hash = "noticias" + (S.league ? "/" + S.league : ""); renderLeagues(); } else location.hash = "";
    window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (t.closest("[data-more]")) { S.newsShow += NEWS_PAGE; renderNews(); return; }
  const tab = t.closest("[data-tab]"); if (tab) { showTab(tab.dataset.tab); return; }
  if (t.closest("[data-close]")) { location.hash = S.base || ""; if (!S.base) closeMatch(); return; }
  if (t.closest(".retry")) loadDay();
  const vc = t.closest(".vcard"); if (vc) { playVideo(vc.dataset.vid); return; }
  const vl = t.closest("button.vlink"); if (vl) { showTab("videos"); playVideo(vl.dataset.vid); return; }
  const cp = t.closest(".copy"); if (cp) { navigator.clipboard?.writeText(cp.dataset.url).then(() => toast("Link copiado"), () => toast("Não deu para copiar")); return; }
  if (t.closest("#alertBtn")) { toggleAlert(); return; }
  if (t.closest("#theme")) { store.set("theme", isDark() ? "light" : "dark"); applyTheme(); rerenderLogos(); return; }
  if (t.closest("#install") && S.installEvt) { S.installEvt.prompt(); S.installEvt.userChoice.finally(() => { S.installEvt = null; $("#install").hidden = true; }); return; }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && S.openMatch) { location.hash = S.base || ""; if (!S.base) closeMatch(); }
  if (e.key === "Enter" && e.target.matches(".m[data-id]")) e.target.click();
});
$("#q").addEventListener("input", e => { S.q = e.target.value; if (curView() === "noticias") { S.newsShow = NEWS_PAGE; renderNews(); return; } if ($("#v-jogos").hidden) location.hash = ""; render(); });
$("#tbSel").innerHTML = Object.values(LG).map(L => `<option value="${esc(L.code)}">${esc(L.name)}</option>`).join("");
$("#tbSel").addEventListener("change", e => location.hash = "tabela/" + e.target.value);
$("#nwSel").innerHTML = '<option value="">Todas as notícias</option>' + Object.values(LG).map(L => `<option value="${esc(L.code)}">${esc(L.name)}</option>`).join("");
$("#nwSel").addEventListener("change", e => location.hash = "noticias" + (e.target.value ? "/" + e.target.value : ""));
document.addEventListener("scroll", e => { if (e.target.matches?.("#mBody .tabs")) showTab($("#mBody .tabs .on")?.dataset.tab || "resumo"); }, true);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.day === 0) refreshLive(); });
window.addEventListener("hashchange", route);

const BASE_TITLE = document.title;
document.querySelector('[data-nav="tabela"]').setAttribute("href", "#tabela/" + (PAGE_LG || "bra.1"));
if (PAGE_LG) document.querySelector('[data-nav="noticias"]').setAttribute("href", "#noticias/" + PAGE_LG);
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); S.installEvt = e; $("#install").hidden = false; });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
paintAlert(); applyTheme();
$("#yr").textContent = new Date().getFullYear();
renderDays(); initAds(); route(); loadDay().finally(() => setTimeout(loadNewsMini, 300));
}
