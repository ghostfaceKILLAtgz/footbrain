'use strict';
const $ = i => document.getElementById(i), LL = ['n', 'c'];
const z = v => isFinite(v) ? v.toFixed(1).replace('.', ',') : '–', nd = v => v === null ? 'n.d.' : v;
const foto = new URLSearchParams(location.search).get('foto');
async function api(u, corpo, metodo) {
  let r;
  try { r = await fetch(u, corpo === undefined && !metodo ? {} : {method: metodo || 'POST', body: JSON.stringify(corpo ?? {})}) }
  catch { throw Error('Il programma si è chiuso. Riaprilo con un doppio clic.') }
  const t = await r.text(), d = t ? JSON.parse(t) : {};
  if (!r.ok) throw Error(d.errore || 'Qualcosa non ha funzionato. Riprova.');
  return d;
}
let tt;
const dico = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 4500) };
const errore = t => { $('err').textContent = t || ''; $('err').hidden = !t };
const giorno = c => { const [d, h] = c.split(' '); return d.split('-').reverse().slice(0, 2).join('/') + ' alle ' + h };
const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'], MM = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

// ---- disegni ----
let nc = 0;
const cr = c => {
  const i = 'c' + nc++, p = 'M1 1H15V9Q15 14 8 17Q1 14 1 9Z';
  return `<svg width="18" height="20" viewBox="0 0 16 18" aria-hidden="true" style="flex:none"><clipPath id="${i}"><path d="${p}"/></clipPath><g clip-path="url(#${i})"><path d="M0 0H16V18H0Z" fill="${c.a}"/><path d="${['M8 0H16V18H8Z', 'M4 0H6.7V18H4ZM9.3 0H12V18H9.3Z', 'M0 6H16V10H0Z'][c.v]}" fill="${c.b}"/></g><path d="${p}" fill="none" stroke="#66675F"/></svg>`;
};
const sq = (t, c) => `<span class="sq">${cr(c)}${t}</span>`;
const cart = (g, r) => g === null ? 'n.d.' : '<span class="k kg"></span>'.repeat(g) + '<span class="k kr"></span>'.repeat(r) || '0';

// ---- partite in programma ----
let cal = null, lega = (() => { try { return localStorage.lega } catch {} })() || 'serie-a', inCorso = false;
const turno = t => t.replace(/^Giornata (\d+)$/, '$1ª giornata');
const quando = d => { const [a, h] = d.split(' '), [y, m, g] = a.split('-').map(Number); return `${GG[new Date(y, m - 1, g).getDay()]} ${g}/${m}<br>${h}` };
const carta = p => `<button class="gara${p.analisi ? ' pronta' : ''}" data-g="${p.id}" data-n="${p.analisi || ''}"${p.analisi ? '' : ' disabled'}><span class="sq">${cr(p.casa_colori)}${p.casa}</span><time>${quando(p.data)}${p.recupero ? '<br>recupero' : ''}${p.analisi ? '' : '<br>in arrivo'}${p.analisi ? `<em>pronta</em>` : ''}</time><span class="sq">${p.trasferta}${cr(p.trasferta_colori)}</span></button>`;
async function programma(ora) {
  cal = await api('/api/calendario' + (ora ? '?ora=1' : ''));
  disegnaProgramma();
  if (cal.aggiorno) setTimeout(() => programma().catch(() => {}), 1200);
}
function disegnaProgramma() {
  const l = cal.leghe.find(x => x.chiave === lega) || cal.leghe[0];
  $('leghe').innerHTML = cal.leghe.map(x => `<button data-lega="${x.chiave}" aria-pressed="${x === l}">${x.nome}</button>`).join('');
  $('gare').innerHTML = l.giornate.map((g, i) => `<div class="testa"><h2>${l.nome}${g.nome ? ', ' + turno(g.nome) : ''}${g.iniziata ? ': gare ancora da giocare' : ''}</h2>${i ? '' : '<span class="tenue">Ora italiana</span>'}</div><div class="gare">${g.partite.map(carta).join('')}</div>`).join('');
  $('lista').innerHTML = cal.leghe.flatMap(x => x.giornate.flatMap(g => g.partite)).map(p => `<option>${p.casa} - ${p.trasferta}</option>`).join('');
  $('cal-st').innerHTML = cal.aggiorno ? (l.letta ? 'Controllo se il programma è cambiato…' : 'Leggo il programma dei campionati…')
    : (cal.errore ? cal.errore + ' ' : '') + (l.letta ? `${l.giornate.length ? '' : 'Diretta.it non mostra altre gare in programma. '}Programma letto il ${giorno(l.letta)}. ` : '') + '<button id="cal-ora">Aggiorna</button>';
}

// ---- lettura ----
function occupata(si) { inCorso = si; $('lettura').hidden = !si; $('vai').disabled = si; $('gare').inert = si }
async function avvia(q) {
  if (inCorso) return dico('C\'è già una lettura in corso.');
  errore();
  try {
    await api('/api/analizza', q);
    $('l-t').textContent = 'Fischio d\'inizio…'; corri(0); $('annulla').disabled = false;
    occupata(true); vai('inizio'); segui();
  } catch (x) { vai('inizio'); errore(x.message) }
}
// quota va da 0 a 1: il giocatore parte da sinistra e a 1 segna.
// Le partite arrivano a scatti: lui avanza a ogni fotogramma verso la quota letta, e poco oltre, cosi' non si ferma mai.
let meta = 0, posto = 0, passo = 0, orologio = 0, strappo;
function corri(quota) {
  const c = $('corsa');
  meta = quota;
  if (quota === 0) { posto = 0; passo = .04; c.classList.remove('gol'); cancelAnimationFrame(orologio); clearTimeout(strappo); avanza(performance.now()); accelera(true) }
  if (quota === 1) { cancelAnimationFrame(orologio); clearTimeout(strappo); c.classList.remove('via'); c.style.setProperty('--q', posto); c.classList.add('gol') }
}
function avanza(prima) {
  orologio = requestAnimationFrame(ora => {
    if ($('lettura').hidden) return;
    const dt = Math.min(.1, Math.max(0, ora - prima) / 1000);
    const voluto = Math.max(meta < .06 && posto < .15 ? .025 : .008, (meta + .05 - posto) * .7);
    passo += (voluto - passo) * Math.min(1, dt * 1.6);
    posto = Math.min(.97, posto + passo * dt);
    $('corsa').style.setProperty('--p', posto);
    avanza(ora);
  });
}
function accelera(via) {
  $('corsa').classList.toggle('via', via);
  strappo = setTimeout(() => { if (!$('lettura').hidden) accelera(!via) }, via ? 900 : 1700);
}
async function segui() {
  let s;
  try { s = await api('/api/stato?finestra=1') } catch (x) { occupata(false); return errore(x.message) }
  const l = s.lavoro;
  if (!l || l.errore) { occupata(false); vai('inizio'); return errore(l ? l.errore : '') }
  if (l.finito) {
    corri(1); $('l-t').innerHTML = '<b>GOL!</b> L\'analisi è pronta.'; $('annulla').disabled = true;
    await new Promise(f => setTimeout(f, 4000));
    occupata(false); programma().catch(() => {}); return apri(l.finito) }
  $('l-t').textContent = l.totale && l.fatte < l.totale ? `${l.fase}: partita ${l.fatte + 1} di ${l.totale}` : l.fase + '…';
  corri(l.totale ? .06 + .84 * l.fatte / l.totale : .03);
  setTimeout(segui, 600);
}
// ---- analisi ----
let A = null, S = null, M, kit, tinte, an = 'duelli', sub = 'contrasti', sel = null, duo = null, corr = false, lato = 'n';
const st = g => g.st ||= Calcolo.conta(g.g);
const VAL = {contrasti: s => s.m(0), falli: s => s.m(4) + s.m(5), tiri: s => s.m(8), corner: s => s.m(11)};
const NOME = {contrasti: 'Contrasti a terra vinti, media a gara', falli: 'Falli subiti e fatti, media a gara', tiri: 'Tiri, media a gara', corner: 'Cross tentati, media a gara'};
const vista = () => an === 'duelli' ? sub : an, val = (l, id) => VAL[vista()](st(M[l].get(id)));
async function carica(id) {
  A = await api('/api/analisi/' + id);
  for (const l of LL) { A[l].avversari ||= []; A[l].avvisi ||= [] }
  M = {}; for (const l of LL) M[l] = new Map(A[l].giocatori.map(g => [g.id, g]));
  const [n, c] = Calcolo.maglie(A.n.colori, A.c.colori);
  kit = {n, c}; tinte = Calcolo.barre(A.n.colori, A.c.colori);
  S = A.scelta || Calcolo.proposta(A); sel = duo = null; corr = false;
}
async function apri(id) { try { await carica(id); localStorage.ultima = id; vai('analisi') } catch (x) { vai('inizio'); errore(x.message) } }
let coda = Promise.resolve();
// salvataggi in fila: l'ultimo cambiamento è sempre quello che resta
function salva() { const id = A.id, dati = JSON.parse(JSON.stringify({scelta: S})); coda = coda.then(() => api('/api/analisi/' + id, dati)).catch(x => dico(x.message)) }

function classi() {
  const o = LL.flatMap(l => S[l].undici.map(id => [id, val(l, id) || 0])).sort((a, b) => b[1] - a[1]), v = x => +x.toFixed(1), lim = v(o[15][1]);
  return new Map(o.map(([id, x], i) => [id, i < 3 && x > 0 ? 2 : v(x) <= lim ? 0 : 1]));
}
const maglia = (l, i, num, w = 36) => {
  const [m, o, u, s] = kit[l], gk = i === 0, a = gk ? (l === 'n' ? '#F2C230' : '#7F56C5') : m, t = gk ? (l === 'n' ? '#1C1C1A' : '#fff') : u;
  return `<svg width="${w}" height="${w * .92}" viewBox="0 0 38 35" aria-hidden="true"><path d="M12 2L3 6L0 15L7 17L8 14V34H30V14L31 17L38 15L35 6L26 2Q19 8 12 2Z" fill="${a}" stroke="#0007" stroke-linejoin="round"/>${gk ? '' : `<path d="${s ? 'M9.5 5V34M28.5 5V34' : 'M.6 13L7.6 15M37.4 13L30.4 15M12 2Q19 8 26 2'}" fill="none" stroke="${o}" stroke-width="2.2"/>`}<text x="19" y="25" text-anchor="middle" style="font:600 15px Barlow,sans-serif" fill="${t}">${num || ''}</text></svg>`;
};
const nomi = () => { const [a, b] = Calcolo.nomi(...LL.map(l => S[l].undici.map(i => M[l].get(i)))); return {n: a, c: b} };
const RIGHE = '<svg viewBox="0 0 100 200" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-opacity=".45" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M2 1.5H98V198.5H2ZM2 100H98M24 1.5V20H76V1.5M37 1.5V9.5H63V1.5M24 198.5V180H76V198.5M37 198.5V190.5H63V198.5"/><ellipse vector-effect="non-scaling-stroke" cx="50" cy="100" rx="12" ry="13.5"/></svg>';

function campo() {
  const r = classi(), N = nomi();
  $('campo').className = corr ? 'correggi' : '';
  $('campo').innerHTML = RIGHE + LL.map(l => {
    const p = Calcolo.posizioni(S[l].modulo);
    return S[l].undici.map((id, i) => {
      const [x, y] = l === 'n' ? p[i] : [100 - p[i][0], 100 - p[i][1]], v = z(val(l, id));
      return `<button class="g${sel && sel.l === l && sel.i === i ? ' on' : ''}${duo && duo[l === 'n' ? 0 : 1] === id ? ' duo' : ''}" data-l="${l}" data-i="${i}" style="left:${x}%;top:${y}%" aria-label="${N[l][i]}, ${v}">${maglia(l, i, M[l].get(id).num)}<span class="v v${r.get(id)}">${v}</span>${N[l][i]}</button>`;
    }).join('');
  }).join('');
  $('leg').innerHTML = `${foto ? '' : `<span style="flex-basis:100%">${NOME[vista()]}</span>`}<span><i class="v2"></i>Le 3 più alte</span><span><i class="v1"></i>Le altre</span><span><i class="v0"></i>Le più basse</span>`;
}
function titolo() {
  const [d, h] = (A.quando || '').split(', '), m = d && d.split('/'), c = (A.competizione || '').replace(/^[^:]*: /, '').replace(/ - .*/, '');
  return `${sq(A.n.nome, A.n.colori)}<div>${d ? `<b>${+m[0]} ${MM[m[1] - 1]}, ${h}</b>${c}` : 'contro'}</div><span class="sq">${A.c.nome}${cr(A.c.colori)}</span>`;
}
function testa() {
  $('titolo').innerHTML = titolo();
  for (const b of document.querySelectorAll('[data-a]')) b.setAttribute('aria-selected', b.dataset.a === an);
  $('viste').innerHTML = corr ? '<b>Tocca chi vuoi sostituire</b>' : an === 'duelli' ? `<div class="seg" role="group" aria-label="Vista"><button id="v-contrasti" data-v="contrasti" aria-pressed="${sub === 'contrasti'}">Contrasti</button><button id="v-falli" data-v="falli" aria-pressed="${sub === 'falli'}">Falli</button></div>` : `<h2>${an === 'tiri' ? 'Tiri dei giocatori' : 'Cross dei giocatori'}</h2>`;
  $('corr').textContent = corr ? 'Fatto' : 'Correggi formazione'; $('corr').className = corr ? 'primo' : ''; $('corr').setAttribute('aria-pressed', corr);
  $('letta').textContent = `Letta da Diretta.it il ${giorno(A.creata)}`;
}
const stem = () => `<div class="riga" style="justify-content:space-between;margin:10px 0 4px">${sq(A.n.nome, A.n.colori)}${sq(A.c.nome, A.c.colori)}</div>`;

function squadra() {
  const box = $('squadra');
  box.className = 'car' + (corr && sel ? ' foglio' : '');
  box.innerHTML = corr ? correzione() : an === 'duelli' ? duelli() : numeri();
  $('subiti').hidden = corr || an === 'duelli' || LL.every(l => !A[l].avversari.some(g => g.tiri || g.corner));
  if (!$('subiti').hidden) $('subiti').innerHTML = numeri(true);
}
function duelli() {
  const r = classi(), N = nomi(), n = (l, id) => N[l][S[l].undici.indexOf(id)], v = (l, id) => val(l, id) || 0;
  const bol = (l, id) => `<span class="v v${r.get(id)}">${z(val(l, id))}</span>`;
  const d = [...S.duelli].sort((a, b) => v('n', b[0]) + v('c', b[1]) - v('n', a[0]) - v('c', a[1])).slice(0, 6), max = Math.max(...d.flatMap(([a, b]) => [v('n', a), v('c', b)]), 1);
  const R = (p, l, q) => `<div class="cf"><b>${p}</b><span>${l}</span><b>${q}</b></div>`, su = (s, i) => s.t(i) + ' su ' + s.t(i + 1), ca = s => s.ha(6) || !s.n ? cart(s.t(6), s.t(7)) : 'n.d.';
  const pr = (s, l) => s.n + ' su ' + A[l].avversari.length;
  return `<h2>${sub === 'falli' ? 'I sei duelli dei falli' : 'I sei duelli dei contrasti'}</h2>${stem()}` + d.map(([a, b]) => {
    const on = duo && duo[0] === a && duo[1] === b, x = st(M.n.get(a)), y = st(M.c.get(b));
    return `<button class="duello" data-d="${a}|${b}" aria-expanded="${!!on}"><span>${bol('n', a)}${n('n', a)}</span><span>${bol('c', b)}${n('c', b)}</span><span class="bar sx"><i style="width:${v('n', a) / max * 100}%;background:${tinte.n};height:8px"></i></span><span class="bar" style="flex-direction:row"><i style="width:${v('c', b) / max * 100}%;background:${tinte.c};height:8px"></i></span></button>`
      + (on ? `<div class="det">${sub === 'falli' ? R(x.t(5), 'Falli subiti', y.t(5)) + R(x.t(4), 'Falli fatti', y.t(4)) + R(ca(x), 'Cartellini', ca(y)) : R(su(x, 0), 'A terra vinti', su(y, 0)) + R(su(x, 2), 'Aerei vinti', su(y, 2))}${R(pr(x, 'n'), 'Presenze', pr(y, 'c'))}</div>` : '');
  }).join('') + '<p class="tenue aiuto" style="margin:8px 0 0">Tocca un duello per il confronto. Gli accoppiamenti seguono le posizioni in campo.</p>';
}
// Confronto libero: due giocatori qualsiasi, anche della stessa squadra o in panchina.
const scelti = () => (S.confronto || ['', '']).map(v => { const [l, id] = v.split('|'), g = v && M[l].get(id); return g ? {l, g, v} : null });
function confronto() {
  const box = $('confronto'), [a, b] = scelti();
  box.hidden = corr || an !== 'duelli' || !!foto && !(a && b);
  if (box.hidden) return;
  const voce = (l, g, mio, altro) => `<option value="${l}|${g.id}"${mio && mio.g === g ? ' selected' : ''}${altro && altro.g === g ? ' disabled' : ''}>${g.nome}${g.num ? ` (${g.num})` : ''}${g.assenza ? ', assente' : ''}</option>`;
  const menu = (i, mio, altro) => `<select id="cf-${i}" aria-label="${i ? 'Secondo' : 'Primo'} giocatore"><option value="">${i ? 'Secondo' : 'Primo'} giocatore</option>${LL.map(l => {
    const u = S[l].undici, p = A[l].giocatori.filter(g => !u.includes(g.id)).sort((x, y) => x.nome.localeCompare(y.nome, 'it'));
    return `<optgroup label="${A[l].nome}, in campo">${u.map(id => voce(l, M[l].get(id), mio, altro)).join('')}</optgroup><optgroup label="${A[l].nome}, altri">${p.map(g => voce(l, g, mio, altro)).join('')}</optgroup>`;
  }).join('')}</select>`;
  let h = '<h2>Confronta due giocatori</h2>' + (foto ? `<div class="riga" style="justify-content:space-between;margin-top:10px">${[a, b].map(x => sq(x.g.nome, A[x.l].colori)).join('')}</div>` : `<div class="tendine">${menu(0, a, b)}${menu(1, b, a)}</div>`);
  if (a && b) {
    const x = st(a.g), y = st(b.g), su = (s, i) => s.ha(i) ? s.t(i) + ' su ' + s.t(i + 1) : '–', ca = s => s.ha(6) ? cart(s.t(6), s.t(7)) : s.n ? 'n.d.' : '–', t = (s, i) => s.ha(i) ? s.t(i) : '–', pr = (s, l) => s.n + ' su ' + A[l].avversari.length;
    const R = (p, l, q) => `<div class="cf"><b>${p}</b><span>${l}</span><b>${q}</b></div>`, stessa = a.l === b.l ? ';opacity:.55' : '';
    const media = (n, f) => { const p = f(x), q = f(y), max = Math.max(p || 0, q || 0, .1), w = v => (v || 0) / max * 100; return `<div class="num p"><b>${z(p)}</b><span>${n}</span><b>${z(q)}</b><div class="due"><div class="bar sx"><i style="width:${w(p)}%;background:${tinte[a.l]}"></i></div><div class="bar"><i style="width:${w(q)}%;background:${tinte[b.l]}${stessa}"></i></div></div></div>` };
    h += media('Contrasti a terra vinti, media', VAL.contrasti) + media('Falli subiti e fatti, media', VAL.falli)
      + `<div class="det" style="margin:4px 0 0">${R(su(x, 0), 'A terra vinti', su(y, 0))}${R(su(x, 2), 'Aerei vinti', su(y, 2))}${R(t(x, 5), 'Falli subiti', t(y, 5))}${R(t(x, 4), 'Falli fatti', t(y, 4))}${R(ca(x), 'Cartellini', ca(y))}${R(pr(x, a.l), 'Presenze', pr(y, b.l))}</div>`;
  } else h += '<p class="tenue" style="margin:10px 0 0">Scegli chi vuoi, anche due compagni di squadra o chi parte dalla panchina.</p>';
  box.innerHTML = h;
}
function numeri(subiti) {
  const tir = an === 'tiri', k = (tir ? 'tiri' : 'corner') + (subiti ? '_subiti' : ''), V = tir ? ['Tiri', 'In porta'] : ['Corner', 'Primo tempo', 'Secondo tempo'];
  const o = l => A[l].avversari.map(g => g[k]).filter(Boolean), m = (l, i) => o(l).reduce((s, g) => s + g[i], 0) / o(l).length;
  // stessa scala per fatti e subiti, così le barre si confrontano
  const scala = tir ? ['tiri', 'tiri_subiti'] : ['corner', 'corner_subiti'], max = Math.max(.1, ...LL.flatMap(l => scala.map(x => { const v = A[l].avversari.map(g => g[x]).filter(Boolean); return v.reduce((s, g) => s + g[0], 0) / v.length || 0 })));
  const h = `<h2>${tir ? 'I tiri' : 'I corner'} ${subiti ? 'subiti' : 'di squadra'}</h2>`;
  if (LL.every(l => !o(l).length)) return h + (A.versione >= 2 ? '<p>Diretta.it non mostra questi dati per le partite lette.</p>' : '<p>Questa analisi è della versione precedente, che non leggeva tiri, corner e cartellini. Con una nuova lettura si completa.</p><button class="primo" data-rileggi>Completa l\'analisi</button>');
  const barra = (l, i) => `<i style="width:${(m(l, i) || 0) / max * 100}%;background:${tinte[l]}${subiti ? ';opacity:.55' : ''}"></i>`;
  return `${h}<div class="riga" style="justify-content:space-between;margin-top:12px">${sq(A.n.nome, A.n.colori)}<span class="tenue">media a gara</span>${sq(A.c.nome, A.c.colori)}</div>`
    + V.map((t, i) => `<div class="num${i ? ' p' : ''}"><b>${z(m('n', i))}</b><span>${t}${subiti && !i ? ' subiti' : ''}</span><b>${z(m('c', i))}</b>${posti(k + i)}<div class="due"><div class="bar sx">${barra('n', i)}</div><div class="bar">${barra('c', i)}</div></div></div>`).join('') + notaPosti()
    + (LL.some(l => o(l).length < A[l].avversari.length) ? `<div class="cf"><b>${o('n').length} su ${A.n.avversari.length}</b><span>Gare con il dato</span><b>${o('c').length} su ${A.c.avversari.length}</b></div>` : '')
    + LL.map(l => `<details style="border-top:1px solid var(--linea);padding-top:8px;margin-top:6px"><summary>${cr(A[l].colori)}${A[l].nome}, gara per gara</summary><table><thead><tr><th>Contro</th>${(tir ? ['Tiri', 'In porta'] : ['Totali', '1° t.', '2° t.']).map(t => `<th>${t}</th>`).join('')}</tr></thead>${A[l].avversari.map(g => `<tr><td>${sq(g.nome, g.colori)}</td>${V.map((_, i) => `<td>${g[k] ? g[k][i] : 'n.d.'}</td>`).join('')}</tr>`).join('')}</table></details>`).join('');
}
function classifica() {
  const b = $('classifica');
  b.hidden = corr;
  if (LL.every(l => !A[l].classifica)) { b.innerHTML = '<div class="riga" style="justify-content:space-between"><h2>Classifica</h2><span class="tenue">non disponibile</span></div>'; return }
  const E = {V: 'vinta', N: 'pareggiata', P: 'persa'}, T = [['Pt', 'Punti'], ['G', 'Giocate'], ['V', 'Vinte'], ['N', 'Pari'], ['P', 'Perse'], ['GF', 'Gol fatti'], ['GS', 'Gol subiti']];
  const riga = l => {
    const c = A[l].classifica;
    if (!c) return `<tr><td class="pos">–</td><td>${sq(A[l].nome, A[l].colori)}</td><td colspan="8">n.d.</td></tr>`;
    return `<tr><td class="pos"${c.zona ? ` title="${c.zona}"` : ''}>${c.pos}ª</td><td>${sq(A[l].nome, A[l].colori)}</td><td><b>${c.punti}</b></td>${[c.giocate, c.vinte, c.pari, c.perse, c.gf, c.gs].map(x => `<td>${x}</td>`).join('')}<td class="forma" aria-label="Ultime ${c.forma.length}, dalla più lontana: ${[...c.forma].reverse().map(x => E[x]).join(', ')}">${[...c.forma].reverse().map(x => `<i class="f${x}" title="${E[x]}">${x}</i>`).join('')}</td></tr>`;
  };
  b.innerHTML = `<h2>Classifica</h2><table class="cla"><thead><tr><th></th><th></th>${T.map(([a, t]) => `<th><abbr title="${t}">${a}</abbr></th>`).join('')}<th class="forma">Ultime 5</th></tr></thead><tbody>${LL.map(riga).join('')}</tbody></table><p class="tenue" style="margin:8px 0 0">L'ultima partita giocata è il pallino a destra.${LL.map(l => { const c = A[l].classifica, d = c ? 3 * c.vinte + c.pari - c.punti : 0; return d > 0 ? ` ${A[l].nome}: ${d} ${d === 1 ? 'punto' : 'punti'} in meno rispetto ai risultati, di solito per una penalizzazione.` : '' }).join('')}</p>`;
}
// La soglia dei diffidati è verificata solo per la Serie A: quinto giallo, un turno.
const diffidato = (l, g) => g.gialli === 4 && /^ITALIA: Serie A\b/.test(A[l].campionato || '');
function giocatore() {
  const b = $('giocatore');
  b.className = 'car foglio'; b.hidden = !sel || corr;
  if (b.hidden) return;
  const {l, i} = sel, g = M[l].get(S[l].undici[i]), s = st(g), v = vista(), fr = (m, k) => m[k] === null ? 'n.d.' : m[k] + '/' + m[k + 1], tf = k => s.ha(k) ? s.t(k) + '/' + s.t(k + 1) : '–', t = k => s.ha(k) ? s.t(k) : '–';
  const C = {
    contrasti: [['A terra', 'Aerei'], m => [fr(m, 0), fr(m, 2)], [z(s.m(0)), z(s.m(2))], [tf(0), tf(2)]],
    falli: [['Subiti', 'Fatti', 'Cartellini'], m => [nd(m[5]), nd(m[4]), m[6] === 0 && m[7] === 0 ? '' : cart(m[6], m[7])], [z(s.m(5)), z(s.m(4)), ''], [t(5), t(4), s.ha(6) ? cart(s.t(6), s.t(7)) : '–']],
    tiri: [['Tiri', 'In porta'], m => [nd(m[8]), nd(m[9])], [z(s.m(8)), z(s.m(9))], [t(8), t(9)]],
    corner: [['Tentati', 'Riusciti'], m => [nd(m[11]), nd(m[10])], [z(s.m(11)), z(s.m(10))], [t(11), t(10)]]
  }[v];
  const R = (c, a) => `<tr class="${c}">${a.map(x => `<td>${x}</td>`).join('')}</tr>`, u = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  b.innerHTML = `<div class="riga" style="flex-wrap:nowrap">${maglia(l, i, g.num, 42)}<div><h2>${g.nome}</h2><span class="tenue">${A[l].nome}, ${u(s.n, 'presenza', 'presenze')} su ${A[l].avversari.length}${v === 'falli' ? `. In campionato ${u(g.gialli, 'giallo', 'gialli')} e ${u(g.rossi, 'rosso', 'rossi')}${diffidato(l, g) ? ', <b>diffidato</b>' : ''}` : ''}${[g.assenza, g.nota].filter(Boolean).map(x => '. ' + x).join('')}</span></div><button class="chiudi" id="chiudi" aria-label="Chiudi">×</button></div>
 <table style="margin-top:8px"><thead><tr><th>${v === 'contrasti' ? 'Vinti/fatti' : v === 'corner' ? 'Cross contro' : 'Contro'}</th>${C[0].map(t => `<th>${t}</th>`).join('')}</tr></thead>${R('m', [v === 'contrasti' ? 'Media vinti' : 'Media a gara', ...C[2]])}${R('m', ['In tutto', ...C[3]])}${s.gare.map((m, k) => R('', [sq(dove(A[l].avversari[k].casa) + A[l].avversari[k].nome, A[l].avversari[k].colori), ...(Array.isArray(m) ? C[1](m) : C[0].map(() => '–'))])).join('')}</table>`;
}
function correzione() {
  const l = sel ? sel.l : lato, mod = [...new Set([...Calcolo.moduli, A[l].modulo, S[l].modulo])].sort();
  const t = `<div class="testa" style="flex-wrap:nowrap;gap:8px"><h2 style="flex:1">Correggi la formazione</h2><button id="ripr" style="padding:0 12px">Ripristina</button>${sel ? '<button class="chiudi" id="chiudi" aria-label="Chiudi" style="margin:0">×</button>' : ''}</div><div class="riga"><div class="seg" role="group" aria-label="Squadra">${LL.map(k => `<button id="l-${k}" data-lato="${k}" aria-pressed="${k === l}">${A[k].nome}</button>`).join('')}</div><label class="riga">Modulo <select id="modulo">${mod.map(m => `<option${m === S[l].modulo ? ' selected' : ''}>${m}</option>`).join('')}</select></label></div>`;
  if (!sel) return t + '<p class="tenue" style="margin:14px 0 0;font-size:16px">Tocca un giocatore sul campo: qui compare chi può prendere il suo posto, con la sua media.</p>';
  const esce = M[l].get(S[l].undici[sel.i]), por = sel.i === 0;
  const lista = A[l].giocatori.filter(g => !S[l].undici.includes(g.id) && (g.reparto === 'Portieri') === por).sort((a, b) => !!a.assenza - !!b.assenza || (b.reparto === esce.reparto) - (a.reparto === esce.reparto) || st(b).n - st(a).n);
  return t + `<p style="margin:16px 0 0">Al posto di <b>${esce.nome}</b> gioca:</p><div class="pan">${lista.map(g => `<button data-entra="${g.id}">${maglia(l, sel.i, g.num, 30)}<span>${g.nome}<span class="tenue">${g.assenza ? 'Assente: ' + g.assenza : (g.ruolo || g.reparto) + ', ' + (st(g).n === 1 ? '1 presenza' : st(g).n + ' presenze')}</span></span>${st(g).n ? `<b>${z(VAL[vista()](st(g)))}</b>` : '<span class="tenue">–</span>'}</button>`).join('')}</div><p class="tenue" style="margin:10px 0 0">Tocca un altro compagno sul campo per scambiarli di posto.</p>`;
}
function note() {
  const F = {ufficiale: 'formazione pubblicata su Diretta.it', probabile: 'formazione probabile di Diretta.it', ipotesi: 'formazione ipotizzata'};
  const f = [...new Set(LL.map(l => F[A[l].fonte]))], ass = LL.flatMap(l => A[l].giocatori.filter(g => g.assenza && g.pres >= A[l].avversari.length / 2)).length;
  $('note-t').textContent = 'Da controllare: ' + f.join(', ') + (ass ? `, ${ass} ${ass === 1 ? 'assente' : 'assenti'} di rilievo` : '');
  const r = [];
  for (const l of LL) {
    const s = A[l], x = s.giocatori.filter(g => g.assenza && g.pres).map(g => `${g.nome} (${g.assenza.toLowerCase()})`);
    r.push(`<b>${s.nome}:</b> ${F[s.fonte]}. ${s.avvisi.map(a => a.replace(/^Formazione ipotizzata partendo dall'undici/, 'Parte dall\'undici')).join(' ')}${x.length ? ` Assenti: ${x.join(', ')}.` : ''}`);
    if (s.avversari.length < 10) r.push(`${s.nome}: solo ${s.avversari.length} partite di campionato disponibili.`);
  }
  if (!(A.versione >= 2)) r.push('Questa analisi è stata fatta prima che il programma leggesse tiri, corner e cartellini. ');
  r.push(...A.avvisi, 'Diretta.it non sempre indica le squalifiche: controllale prima della partita.');
  const a = (t, u) => `<a href="${u}" target="_blank" rel="noreferrer">${t}</a>`;
  r.push(`Partite prese dall'archivio: ${A.da_archivio}. Lette ora: ${A.lette_ora}. Fonti: ${LL.map(l => a(A[l].nome + ' su Diretta.it', A[l].url)).join(', ')}${A.url ? ', ' + a('partita', A.url) : ''}.`);
  $('note-l').innerHTML = r.map(t => `<li>${t}</li>`).join('');
}
function disegna() { testa(); campo(); classifica(); squadra(); confronto(); giocatore() }

// ---- archivio ----
let righeA = [], tutteA = false;
async function archivio() {
  const [s, r] = await Promise.all([api('/api/stato?finestra=1&elenco=1'), api('/api/archivio')]), kb = s.byte / 1024;
  $('h-archivio').innerHTML = `<div><b>${s.partite}</b><span>${s.partite === 1 ? 'partita letta' : 'partite lette'}</span></div><div><b>${s.analisi.length}</b><span>${s.analisi.length === 1 ? 'analisi salvata' : 'analisi salvate'}</span></div><div><b>${kb < 100 ? Math.ceil(kb) + ' KB' : (kb / 1024).toFixed(1).replace('.', ',') + ' MB'}</b><span>sul tuo pc</span></div>`;
  $('nessuna').hidden = s.analisi.length > 0;
  $('salvate').innerHTML = s.analisi.map(a => `<div class="salvata"><button class="gara" data-n="${a.id}"><span>${a.casa}</span><time>${a.quando ? a.quando.replace(/\/\d{4}, /, '<br>') : ''}</time><span style="text-align:right">${a.trasferta}</span></button><button class="via" data-via="${a.id}" aria-label="Elimina ${a.titolo}" title="Elimina. Letta il ${giorno(a.creata)}">×</button></div>`).join('');
  $('agg-st').textContent = `Conosco ${s.squadre} squadre, elenco del ${s.aggiornate}.`;
  righeA = r; righe();
}
function righe() {
  const f = $('filtro').value.trim().toLowerCase(), r = righeA.filter(p => (p.casa + ' ' + p.trasferta).toLowerCase().includes(f)), max = tutteA ? r.length : 40;
  $('vuoto').hidden = r.length > 0; $('vuoto').textContent = righeA.length ? 'Nessuna partita con questo nome.' : 'L\'archivio è vuoto. Si riempie da solo a ogni analisi.';
  $('righe').innerHTML = r.slice(0, max).map(p => `<tr><td>${p.casa} - ${p.trasferta}</td><td><b>${p.gol_casa}-${p.gol_trasferta}</b></td><td>${p.data.split('-').reverse().slice(0, 2).join('/')}</td><td class="arch-o tenue">${p.contiene}</td></tr>`).join('');
  $('tutte').hidden = r.length <= max;
}
$('filtro').oninput = righe;
$('tutte').onclick = () => { tutteA = true; righe() };
// ---- pagine ----
const PP = ['inizio', 'analisi', 'archivio'];
async function pagina(p) {
  if (!PP.includes(p)) p = 'inizio';
  if (p === 'analisi' && !A) {
    const s = await api('/api/stato?elenco=1').catch(() => null);
    if (s && s.analisi.length) await carica((s.analisi.find(a => a.id === localStorage.ultima) || s.analisi[0]).id).catch(() => {});
    if (!A) { dico('Scegli prima una partita.'); location.hash = 'inizio'; p = 'inizio' }
  }
  for (const x of PP) { $('p-' + x).hidden = $('h-' + x).hidden = x !== p; x === p ? $('n-' + x).setAttribute('aria-current', 'page') : $('n-' + x).removeAttribute('aria-current') }
  if (p === 'analisi') { note(); disegna() }
  if (p === 'archivio') await archivio().catch(x => dico(x.message));
  if (p === 'inizio' && !cal?.aggiorno) programma().catch(x => errore(x.message));
}
const vai = p => { if (location.hash === '#' + p) pagina(p); else location.hash = p; scrollTo(0, 0) };

document.addEventListener('click', async e => {
  const q = s => e.target.closest(s); let b;
  if (b = q('[data-vai]')) return vai(b.dataset.vai);
  if (b = q('[data-lega]')) { lega = b.dataset.lega; $('q').value = ''; try { localStorage.lega = lega } catch {} return disegnaProgramma() }
  if (q('#cal-ora')) return programma(true).catch(x => errore(x.message));
  if (b = q('[data-via]')) {
    if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Elimina?'; return }
    await api('/api/analisi/' + b.dataset.via, undefined, 'DELETE').catch(x => dico(x.message));
    if (A && A.id === b.dataset.via) A = null;
    return archivio();
  }
  if (b = q('.gara')) return b.dataset.n ? apri(b.dataset.n) : avvia({Partita: b.dataset.g});
  if (!A) return;
  if (b = q('[data-a]')) { an = b.dataset.a; duo = null; return disegna() }
  if (b = q('[data-v]')) { sub = b.dataset.v; duo = null; return disegna() }
  if (b = q('[data-lato]')) { lato = b.dataset.lato; sel = null; return disegna() }
  if (b = q('[data-d]')) { duo = duo && duo.join('|') === b.dataset.d ? null : b.dataset.d.split('|'); sel = null; return disegna() }
  if (b = q('[data-entra]')) {
    // il duello resta legato alla posizione, non al giocatore uscito
    const l = sel.l, u = S[l].undici, via = u[sel.i], k = l === 'n' ? 0 : 1, id = b.dataset.entra;
    u[sel.i] = id; S.duelli.forEach(d => { if (d[k] === via) d[k] = id });
    dico(`${M[l].get(id).nome} al posto di ${M[l].get(via).nome}`); sel = null; lato = l; salva(); return disegna();
  }
  if (b = q('.g')) {
    const l = b.dataset.l, i = +b.dataset.i; duo = null;
    if (corr && sel && sel.l === l && sel.i !== i && sel.i && i) {
      const u = S[l].undici, k = l === 'n' ? 0 : 1, x = u[sel.i], y = u[i];
      u[sel.i] = y; u[i] = x; S.duelli.forEach(d => d[k] = d[k] === x ? y : d[k] === y ? x : d[k]);
      dico(`${M[l].get(x).nome} e ${M[l].get(y).nome} si scambiano di posto`); sel = null; salva();
    } else sel = sel && sel.l === l && sel.i === i ? null : {l, i};
    lato = l; return disegna();
  }
  if (q('#chiudi')) { sel = null; return disegna() }
  if (q('#ripr')) { S = {...Calcolo.proposta(A), confronto: S.confronto}; sel = null; salva(); dico('Formazioni riportate alla proposta'); return disegna() }
  if (q('#corr')) { corr = !corr; sel = duo = null; return disegna() }
  if (q('#rileggi,[data-rileggi]')) {
    if (A.partita_id) return avvia({Partita: A.partita_id});
    vai('inizio'); $('q').value = `${A.n.nome} - ${A.c.nome}`; return $('form').requestSubmit();
  }
  if (b = q('#img')) {
    const v = vista(); b.disabled = true; b.textContent = 'Preparo…';
    try {
      await coda;
      const r = await fetch(`/immagine/${A.id}?v=${v}`);
      if (!r.ok) throw Error((await r.json()).errore);
      const u = URL.createObjectURL(await r.blob()), a = document.createElement('a');
      a.href = u; a.download = `${A.n.nome}-${A.c.nome}-${v}.png`.replace(/\s+/g, '-').toLowerCase(); a.click();
      setTimeout(() => URL.revokeObjectURL(u), 60000); dico('Immagine salvata nella cartella Download.');
    } catch (x) { dico(x.message) }
    b.disabled = false; b.textContent = 'Salva immagine';
  }
});
document.addEventListener('change', e => {
  if (/^cf-[01]$/.test(e.target.id)) { S.confronto = ['cf-0', 'cf-1'].map(i => $(i).value); salva(); confronto(); return $(e.target.id).focus() }
   if (e.target.id === 'modulo') { const l = sel ? sel.l : lato; lato = l; S[l].modulo = e.target.value; S.duelli = Calcolo.duelli(S); sel = null; salva(); disegna() } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && A && (sel || duo)) { sel = duo = null; disegna() } });

// ==== versione per telefono: le partite sono gia' lette, qui si aprono i file in dati/ ====
const lette = {}; // un file per campionato, scaricato alla prima apertura
let base = null, animazione = null;
const memoria = {
  leggi(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } },
  scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } },
  togli(k) { try { localStorage.removeItem(k) } catch {} }
};
async function dati(f) {
  let r;
  try { r = await fetch('dati/' + f + '.json', {cache: 'no-cache'}) } catch { throw Error('Non c\'è connessione. Riprova tra poco.') }
  if (!r.ok) throw Error('Questa analisi non è disponibile. Ricarica la pagina.');
  return r.json();
}
const impronta = a => LL.map(l => a[l].modulo + ':' + a[l].undici.join()).join('|');
const passata = p => p.quando * 1000 < Date.now() - 3 * 3600e3;

async function programma() {
  if (!cal) {
    $('cal-st').textContent = 'Carico le partite…';
    cal = await dati('calendario');
  }
  disegnaProgramma();
}
function disegnaProgramma() {
  const q = $('q').value.trim(), l = cal.leghe.find(x => x.chiave === lega) || cal.leghe[0];
  $('leghe').innerHTML = cal.leghe.map(x => `<button data-lega="${x.chiave}" aria-pressed="${!q && x === l}">${x.nome}</button>`).join('');
  const gruppi = (q ? cal.leghe : [l]).flatMap(x => x.giornate.map(g => ({x, g, pp: g.partite.filter(p => !passata(p) && (!q || trova(q, p)))}))).filter(o => o.pp.length);
  $('gare').innerHTML = gruppi.map(({x, g, pp}, i) => `<div class="testa"><h2>${x.nome}${g.nome ? ', ' + turno(g.nome) : ''}</h2>${i ? '' : '<span class="tenue">Ora italiana</span>'}</div><div class="gare">${pp.map(carta).join('')}</div>`).join('')
    || `<p>${q ? 'Nessuna partita in programma con questo nome. Qui trovi la prossima giornata di sei campionati.' : 'Le prossime partite arrivano con il prossimo aggiornamento.'}</p>`;
  $('cal-st').textContent = `Dati letti da Diretta.it il ${giorno(cal.letto)}.`;
}
const piano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const trova = (q, p) => piano(q).split(/\s+[-–—]\s+|\s+/).filter(Boolean).every(w => piano(p.casa + ' ' + p.trasferta).includes(w));

async function carica(id) {
  const k = cal.leghe.find(x => x.giornate.some(g => g.partite.some(p => p.id === id)))?.chiave;
  if (!k) throw Error('Questa partita non è più in programma.');
  lette[k] ||= dati(k);
  let tutte; try { tutte = await lette[k] } catch (x) { delete lette[k]; throw x }
  if (!tutte[id]) throw Error('Questa analisi non è ancora disponibile.');
  A = structuredClone(tutte[id]); A.file = id;
  for (const l of LL) { A[l].avversari ||= []; A[l].avvisi ||= [] }
  M = {}; for (const l of LL) M[l] = new Map(A[l].giocatori.map(g => [g.id, g]));
  const [n, c] = Calcolo.maglie(A.n.colori, A.c.colori);
  kit = {n, c}; tinte = Calcolo.barre(A.n.colori, A.c.colori);
  base = impronta(A);
  // Le correzioni restano finche' la formazione proposta e' la stessa: se ne arriva una nuova, vince quella.
  const m = memoria.leggi('scelta:' + id);
  const buona = m && m.base === base && LL.every(l => m.scelta[l].undici.every(x => M[l].has(x)));
  if (m && !buona) { memoria.togli('scelta:' + id); dico('È arrivata una formazione più recente: le tue correzioni sono state tolte.') }
  S = buona ? m.scelta : Calcolo.proposta(A); sel = duo = null; corr = false;
}
function salva() { if (!memoria.scrivi('scelta:' + A.file, {base, scelta: S})) dico('Le modifiche valgono solo finché resti in questa pagina.') }

// La prima volta che apri una partita Mbappé corre e segna; un tocco salta la scena.
const visteQui = new Set();
const visteOra = () => { try { return [...visteQui, ...JSON.parse(sessionStorage.viste || '[]')] } catch { return [...visteQui] } };
const segnaVista = id => { visteQui.add(id); try { sessionStorage.viste = JSON.stringify([...new Set(visteOra())]) } catch {} };
async function apri(id) {
  if (inCorso) return;
  errore();
  const fermo = matchMedia('(prefers-reduced-motion:reduce)').matches, viste = visteOra();
  try {
    if (!fermo && !viste.includes(id)) {
      occupata(true); vai('inizio'); $('l-t').textContent = 'Fischio d\'inizio…'; $('annulla').disabled = false; const durata = prossimoGiocatore(); corri(0);
      let salta; const tocco = new Promise(r => salta = r), pausa = t => Promise.race([tocco, new Promise(r => setTimeout(r, t))]);
      animazione = salta;
      const letta = carica(id); letta.catch(() => {});
      corri(.9); await pausa(2200); await letta;
      corri(1); $('l-t').innerHTML = '<b>GOL!</b> L\'analisi è pronta.'; await pausa(durata);
    } else await carica(id);
    segnaVista(id); memoria.scrivi('ultima', id);
    animazione = null; occupata(false); vai('analisi');
  } catch (x) { animazione = null; occupata(false); vai('inizio'); errore(x.message) }
}
$('annulla').onclick = $('corsa').onclick = () => animazione && animazione();
$('form').onsubmit = e => { e.preventDefault(); $('q').blur() };
$('q').oninput = () => cal && disegnaProgramma();

async function archivio() {
  righeA = await dati('archivio');
  const n = cal ? cal.leghe.flatMap(x => x.giornate.flatMap(g => g.partite)).filter(p => p.analisi).length : 0;
  $('h-archivio').innerHTML = `<div><b>${righeA.length}</b><span>partite lette</span></div><div><b>${n}</b><span>analisi pronte</span></div>`;
  righe();
}
async function pagina(p) {
  if (!PP.includes(p)) p = 'inizio';
  if (!cal) await programma().catch(x => errore(x.message));
  if (p === 'analisi' && !A) {
    const u = memoria.leggi('ultima');
    if (u && cal?.leghe.some(x => x.giornate.some(g => g.partite.some(q => q.analisi === u)))) {
      if (!visteOra().includes(u)) return apri(u);
      await carica(u).catch(() => {});
    }
    if (!A) { dico('Scegli prima una partita.'); location.hash = 'inizio'; p = 'inizio' }
  }
  for (const x of PP) { $('p-' + x).hidden = $('h-' + x).hidden = x !== p; x === p ? $('n-' + x).setAttribute('aria-current', 'page') : $('n-' + x).removeAttribute('aria-current') }
  if (p === 'analisi') { note(); disegna() }
  if (p === 'archivio') await archivio().catch(x => dico(x.message));
  if (p === 'inizio' && cal) disegnaProgramma();
}
// ==== Posizione nel proprio campionato per ogni statistica di squadra (richiesta di Andre): 1ª = valore più alto, anche per i subiti ====
let POS = {}, posLette = '';
const caricaSenzaPos = carica;
carica = async id => {
  // se il file non si legge l'analisi si apre lo stesso, senza posizioni
  const p = posLette === cal.letto ? null : dati('posizioni').then(x => { POS = x; posLette = cal.letto }).catch(() => {});
  await caricaSenzaPos(id); await p;
};
const postoDi = (l, k) => { const c = POS[A[l].campionato], n = c?.pos[A[l].nome]?.[k]; return n ? `${n}ª<span> su ${c.squadre}</span>` : '' };
const posti = k => { const [n, c] = LL.map(l => postoDi(l, k)); return n || c ? `<em class="posto">${n}</em><em class="posto dx">${c}</em>` : '' };
const notaPosti = () => LL.some(l => POS[A[l].campionato]?.pos[A[l].nome]) ? '<p class="tenue nota-posti">Sotto ogni numero la posizione nel campionato, sulle ultime 10 partite: 1ª è chi ha il valore più alto, anche per i subiti.</p>' : '';
// ==== Classifica: chiusa mostra le due squadre, con un tocco si apre quella intera e si richiude (richiesta di Andre). Dati: tool/classifiche.js ====
let TAB = {}, tabLetta = '', claAperta = '';
const caricaSenzaTab = carica;
carica = async id => {
  // se il file non si legge resta la scheda con le due squadre
  const p = tabLetta === cal.letto ? null : dati('classifiche').then(x => { TAB = x; tabLetta = cal.letto }).catch(() => {});
  await caricaSenzaTab(id); await p;
  for (const l of LL) { const r = rigaDi(l); if (r && r.giocate >= (A[l].classifica?.giocate || 0)) A[l].classifica = r }
};
const rigaDi = l => TAB[A[l].campionato]?.righe.find(r => A[l].url?.includes('/' + r.id + '/'));
const ZONE = [[/Champions League/, 'z1', 'Champions League'], [/Europa League/, 'z2', 'Europa League'], [/Conference League/, 'z3', 'Conference League'], [/^Promozione/, 'z1', 'Promozione'], [/Play ?Off: /, 'z2', 'Playoff'], [/Play ?Out|Spareggio|Play ?Off Promozione/, 'z4', 'Spareggio salvezza'], [/^Retrocessione/, 'z5', 'Retrocessione']];
const zonaDi = r => ZONE.find(z => z[0].test(r.zona || ''));
const classificaDue = classifica;
classifica = () => {
  classificaDue();
  const b = $('classifica'), T = TAB[A.n.campionato], h = b.querySelector('h2'); b.classList.remove('apribile'); if (corr || !h || !T || !LL.some(rigaDi)) return;
  const su = claAperta === A.file; b.classList.toggle('apribile', !su);
  const tasto = `<button type="button" class="cla-tasto" aria-expanded="${su}"><h2>Classifica</h2><span>${su ? 'Chiudi' : 'Vedi tutta'}</span></button>`;
  if (!su) { h.outerHTML = tasto; return }
  const mie = LL.map(l => rigaDi(l)?.id), V = ['punti', 'giocate', 'vinte', 'pari', 'perse', 'gf', 'gs'], zone = [...new Map(T.righe.map(zonaDi).filter(Boolean).map(z => [z[2], z])).values()];
  b.innerHTML = tasto + `<table class="intera"><thead><tr><th></th><th></th>${[['Pt', 'Punti'], ['G', 'Giocate'], ['V', 'Vinte'], ['N', 'Pari'], ['P', 'Perse'], ['GF', 'Gol fatti'], ['GS', 'Gol subiti']].map(([a, t]) => `<th><abbr title="${t}">${a}</abbr></th>`).join('')}</tr></thead><tbody>${T.righe.map(r => `<tr${mie.includes(r.id) ? ' class="mia"' : ''}><td class="posiz ${zonaDi(r)?.[1] || ''}"${r.zona ? ` title="${r.zona}"` : ''}>${r.pos}</td><td${r.nome.length > 13 ? ` class="lungo${r.nome.length > 14 ? ' stretto' : ''}"` : ''}>${sq(r.nome, r.colori)}</td>${V.map((k, i) => `<td>${i ? r[k] : `<b>${r[k]}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="zone tenue">${zone.map(z => `<span class="${z[1]}">${z[2]}</span>`).join('')}</p><button type="button" class="cla-chiudi">Chiudi la classifica</button>`;
};
$('classifica').addEventListener('click', e => {
  const b = $('classifica'), su = claAperta === A?.file;
  if (!e.target.closest('.cla-tasto,.cla-chiudi') && (su || !b.classList.contains('apribile'))) return;
  claAperta = su ? '' : A.file; classifica(); if (!e.detail) b.querySelector('.cla-tasto')?.focus({preventScroll: true}); // da tastiera
  if (su && b.getBoundingClientRect().top < 0) b.scrollIntoView({block: 'start'}); // chiudendo dal fondo si torna alla scheda
});
// ==== sezione Caldi: per ogni partita i cinque incroci più forti ====
PP.splice(1, 0, 'caldi');
let caldi = null, caldiDi = '', legaCaldi = 'tutte';
const TIPI = {
  tackle: ['Tackle: chi li fa contro chi perde più duelli', 'ne tenta', 'duelli persi'],
  contrasti: ['Contrasti a terra vinti', 'ne vince', 'ne vince'], aerei: ['Duelli aerei vinti', 'ne vince', 'ne vince'],
  falli: ['Falli: chi li subisce contro chi li fa', 'ne subisce', 'ne fa'], corner: ['Corner', 'ne batte', 'ne concede'],
  tiri: ['Tiri di squadra', 'ne fa', 'ne subisce'], tiratore: ['Chi tira contro chi concede tiri', 'ne fa', 'ne subisce']
};
const FIAMMA = '<svg width="13" height="16" viewBox="0 0 13 16" aria-hidden="true"><path d="M7 0C7.500 3.500 12.500 5.500 12.500 10.200A6 5.800 0 0 1 .5 10.200C.5 7.500 2 6 3 4.200C3.700 5.300 4.300 5.800 5 6C4.800 3.800 5.500 1.500 7 0Z" fill="currentColor"/></svg>';
const gradi = c => `<span class="gradi${c >= 90 ? ' rov' : c >= 80 ? ' cal' : ''}" aria-label="Calore ${c} su 100">${FIAMMA}${c}</span>`;
function incrocio(x, p, conPartita) {
  const [t, va, vb] = TIPI[x.tipo], col = l => l === 'n' ? p.casa_colori : p.trasferta_colori;
  const parte = (o, v, c) => `<div class="${c}">${sq(o.nome, col(o.l))}<b>${z(o.v)}</b><span>${v} a gara<br>${o.p}${o.id ? 'º' : 'ª'} su ${o.su}</span></div>`;
  const g = x.b.gialli >= 2 ? `<p class="tenue">${x.b.nome} ha preso ${x.b.gialli} gialli nelle ultime partite lette.</p>` : '';
  return `<div class="incrocio">${conPartita ? `<button class="di" data-n="${p.id}">${p.casa} - ${p.trasferta}, ${quando(p.data).replace('<br>', ' alle ')}</button>` : ''}<div class="cima"><span>${t}</span>${gradi(x.calore)}</div><div class="contro">${parte(x.a, va, 'a')}${parte(x.b, vb, 'b')}</div>${g}</div>`;
}
// partita da cartellini: le due squadre e l'arbitro sopra la media (dati in arbitri.json, campo k)
const CARTE = '<span class="k kg"></span>';
// Niente livelli di rischio: sulle gare giocate non distinguevano (tool/verifica-livelli-cartellini.js), scelta di Andre.
const quanto = r => r >= 1.12 ? 2 : r >= 1.06 ? 1 : 0;
function fraseCartellini(k) {
  const a = ['Arbitro appena sopra la media', 'Arbitro sopra la media', 'Arbitro severo'][quanto(k.r / k.rl)], [x, y] = [quanto(k.n / k.l), quanto(k.c / k.l)], S = ['appena sopra la media', 'sopra la media', 'molto sopra la media'];
  return a + ', ' + (x === y ? 'squadre ' + S[x] : 'squadre sopra la media, una ' + (Math.min(x, y) ? 'più dell\'altra' : 'solo di poco')) + '.';
}
const segnoCart = `<span class="liv">${CARTE}Cartellini</span>`;
function cartellini(p, a, titolo) {
  const k = a.k, L = cal.leghe.find(l => l.giornate.some(g => g.partite.some(q => q.id === p.id)))?.nome || '', corta = L.replace('Premier League', 'Premier'), u = x => x.toFixed(1).replace('.', ',');
  const r = (chi, cosa, x, m, media) => `<div class="rk"><div>${chi}<small>${cosa}</small></div><b>${u(x)}</b><div class="dk"><b>+${u(Math.max(.1, +u(x).replace(',', '.') - +u(m).replace(',', '.')))}</b><small>${media} ${u(m)}</small></div></div>`;
  return `<div class="incrocio dacart">${titolo ? `<button class="di" data-n="${p.id}">${p.casa} - ${p.trasferta}, ${quando(p.data).replace('<br>', ' alle ')}</button>` : ''}<div class="cima"><span>${CARTE} Partita da cartellini</span></div><p class="frase">${fraseCartellini(k)}</p>`
    + r(sq(p.casa, p.casa_colori), 'cartellini presi a gara', k.n, k.l, 'media ' + corta) + r(sq(p.trasferta, p.trasferta_colori), 'cartellini presi a gara', k.c, k.l, 'media ' + corta) + r(`<span class="sq">${FISCHIETTO}${a.nome}</span>`, 'cartellini dati a gara in tutto', k.r, k.rl, 'media arbitri') + '</div>';
}
const daCart = (PG, AR) => { const v = PG.filter(p => AR[p.id]?.k); return v.length ? `<h2>${CARTE} Partite da cartellini</h2><div class="car">${v.map(p => cartellini(p, AR[p.id], true)).join('')}</div>` : '' };
async function disegnaCaldi() {
  if (caldiDi !== cal.letto) { caldi = null; caldiDi = cal.letto }
  caldi ||= await dati('caldi').catch(x => { dico(x.message); return null });
  if (!caldi) return;
  const AR = (await leggiArbitri()).gare;
  const PG = cal.leghe.filter(l => legaCaldi === 'tutte' || l.chiave === legaCaldi).flatMap(l => l.giornate.flatMap(g => g.partite)).filter(p => caldi[p.id]?.length && !passata(p)).sort((a, b) => a.quando - b.quando);
  $('leghe-caldi').innerHTML = [{chiave: 'tutte', nome: 'Tutte'}, ...cal.leghe].map(l => `<button data-caldi="${l.chiave}" aria-pressed="${l.chiave === legaCaldi}">${l.nome}</button>`).join('');
  // il più caldo di ogni partita, poi i primi cinque
  const top = PG.map(p => ({p, x: caldi[p.id][0]})).sort((a, b) => b.x.calore - a.x.calore || a.x.a.p + a.x.b.p - b.x.a.p - b.x.b.p).slice(0, 5);
  $('caldi-top').innerHTML = top.length ? `<h2>I 5 più caldi in arrivo</h2><div class="car">${top.map(({p, x}) => incrocio(x, p, true)).join('')}</div>` + daCart(PG, AR) : '<p>I duelli delle prossime partite arrivano con il prossimo aggiornamento.</p>';
  let g = '';
  $('caldi-gare').innerHTML = PG.map(p => {
    const [a, m, d] = p.data.slice(0, 10).split('-').map(Number), t = `${['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][new Date(a, m - 1, d).getDay()]} ${d} ${MM[m - 1]}`, capo = t === g ? '' : `<h2 class="giornata">${t[0].toUpperCase() + t.slice(1)}</h2>`;
    g = t;
    return `${capo}<details class="car caldo" id="caldo-${p.id}"><summary><span class="chi">${sq(p.casa, p.casa_colori)}${sq(p.trasferta, p.trasferta_colori)}${AR[p.id]?.k ? segnoCart : ''}</span><time>${p.data.slice(11)}</time>${gradi(caldi[p.id][0].calore)}</summary>${AR[p.id]?.k ? cartellini(p, AR[p.id]) : ''}${caldi[p.id].map(x => incrocio(x, p)).join('')}<button class="tutta" data-n="${p.id}">Apri l'analisi della partita</button></details>`;
  }).join('');
}
const paginaPrima = pagina;
pagina = async p => { await paginaPrima(p); if (!$('p-caldi').hidden) await disegnaCaldi() };
document.addEventListener('click', e => {
  const a = e.target.closest('[data-caldi]'), b = e.target.closest('.di,.tutta');
  if (a) { legaCaldi = a.dataset.caldi; disegnaCaldi() }
  if (b) apri(b.dataset.n);
});
// ==== Com'è andata: i duelli caldi confrontati con le partite giocate ====
let vistaCaldi = 'arrivo', esiti = null, esitiDi = '', altreGare = false;
const FATTO = {tackle: ['tentati'], contrasti: ['vinti', 'vinti'], aerei: ['vinti', 'vinti'], falli: ['subiti', 'fatti'], corner: ['battuti'], tiri: ['tiri fatti'], tiratore: ['tiri fatti']};
const VERD = {2: ['Preso', 'si'], 1: ['A metà', 'me'], 0: ['No', 'no']};
function finito(x, p) {
  const col = l => l === 'n' ? p.casa_colori : p.trasferta_colori, [t, cl] = VERD[x.e] || ['Non ha giocato', 'no'];
  const parte = (o, i, c) => `<div class="${c}">${sq(o.nome, col(o.l))}${x.f[i] === undefined ? `<b>&nbsp;</b><span>${x.tipo === 'tackle' ? 'perdeva ' + z(o.v) + ' duelli' : 'ne concedeva ' + z(o.v)} a gara</span>` : `<b>${x.f[i] ?? '–'}</b><span>${FATTO[x.tipo][i]}<br>media ${z(o.v)}</span>`}</div>`;
  return `<div class="incrocio"><div class="cima"><span>${TIPI[x.tipo][0]}</span><span class="verd ${cl}">${t}</span></div><div class="contro">${parte(x.a, 0, 'a')}${parte(x.b, 1, 'b')}</div></div>`;
}
async function disegnaEsiti() {
  if (esitiDi !== cal.letto) { esiti = null; esitiDi = cal.letto }
  esiti ||= await dati('esiti').catch(x => { dico(x.message); return null });
  if (!esiti) return;
  const E = esiti, pc = (a, b) => Math.round(100 * a / b);
  if (!E.tot) { $('esiti').innerHTML = '<div class="car"><h2>Ancora nessun risultato</h2><p>Dopo le prossime partite qui vedi quanti duelli caldi ho preso.</p></div>'; return }
  const barra = (nome, v, c) => `<div class="tasso"><span>${nome}</span><div class="bar"><i style="width:${v}%;background:${c}"></i></div><b>${v}%</b></div>`;
  const R = [['rosso', 'Rossi, da 90', 'var(--rosso)'], ['giallo', 'Gialli, da 80', '#D9A900'], ['altri', 'Sotto 80', '#7C8A81']].filter(([k]) => E.bande[k][1]);
  const pp = E.partite.filter(p => legaCaldi === 'tutte' || p.lega === legaCaldi), vis = altreGare ? pp : pp.slice(0, 12); let g = '';
  $('esiti').innerHTML = `<div class="car conto"><div class="grande"><b>${pc(E.ok, E.tot)}%</b><span>duelli presi: ${E.ok} su ${E.tot}, in ${E.gare} partite</span></div>${R.map(([k, t, c]) => barra(t, pc(...E.bande[k]), c)).join('')}${barra('Un incrocio qualsiasi', E.atteso, '#C3CCC6')}<details><summary>Quando un duello è preso</summary><p>Quando tutti e due arrivano a questi numeri, che sono circa la media di un titolare (per tackle, tiri e corner conta solo chi li fa):</p><ul><li>tackle: 2 tentati da chi li fa</li><li>contrasti a terra, nelle partite fino al 26 dicembre: 3 vinti a testa</li><li>duelli aerei: 2 vinti a testa</li><li>falli: almeno 1 subito e 1 fatto</li><li>chi tira di più: 2 tiri</li><li>squadre: 6 corner, 15 tiri</li></ul><p>Se ci arriva uno solo è "a metà", e non lo conto come preso. "Un incrocio qualsiasi" dice quanto spesso succede agli altri incroci dello stesso tipo, nelle stesse partite: se i caldi stanno sopra, il calore funziona.</p></details></div>
  <div class="seg" id="leghe-esiti" role="group" aria-label="Campionato">${[{chiave: 'tutte', nome: 'Tutte'}, ...cal.leghe].map(l => `<button data-caldi="${l.chiave}" aria-pressed="${l.chiave === legaCaldi}">${l.nome}</button>`).join('')}</div>`
    + vis.map(p => {
      const [, m, d] = p.data.slice(0, 10).split('-').map(Number), t = `${d} ${MM[m - 1]}`, capo = t === g ? '' : `<h2 class="giornata">${t}</h2>`, v = p.duelli.filter(x => x.e !== null); g = t;
      return `${capo}<details class="car caldo"><summary><span class="chi">${sq(p.casa, p.casa_colori)}${sq(p.trasferta, p.trasferta_colori)}</span><time>${p.ris.replace('-', '<br>')}</time><span class="presi">${v.filter(x => x.e === 2).length} su ${v.length}</span></summary>${p.duelli.map(x => finito(x, p)).join('')}</details>`;
    }).join('') + (pp.length > vis.length ? '<button id="altre-gare">Mostra le altre partite</button>' : pp.length ? '' : '<p>Nessuna partita giocata di questo campionato, per ora.</p>');
}
const soloArrivo = disegnaCaldi;
disegnaCaldi = async () => {
  $('vista-caldi').innerHTML = [['arrivo', 'In arrivo'], ['esiti', 'Com\'è andata']].map(([k, t]) => `<button data-vista="${k}" aria-pressed="${k === vistaCaldi}">${t}</button>`).join('');
  $('arrivo').hidden = vistaCaldi !== 'arrivo'; $('esiti').hidden = vistaCaldi !== 'esiti';
  await (vistaCaldi === 'arrivo' ? soloArrivo() : disegnaEsiti());
};
document.addEventListener('click', e => {
  const v = e.target.closest('[data-vista]');
  if (v) { vistaCaldi = v.dataset.vista; disegnaCaldi() }
  if (e.target.closest('#altre-gare')) { altreGare = true; disegnaEsiti() }
});
// ==== Arbitro: solo nella scheda Duelli (Contrasti e Falli), non entra nel calore: scelta di Andre ====
let arbitri = null, arbitriDi = '', ultimeAperte = false;
const FISCHIA = {molto: ['Fischia molto', 'rov'], medio: ['Nella media', ''], poco: ['Fischia poco', 'pra'], pochi: ['Pochi dati', '']};
const FISCHIETTO = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M10 9H24V13H16.500A7 7 0 1 1 10 9Z"/><circle cx="10" cy="16" r="2.200"/><path d="M14 5V2.500M18.500 5.500L20 3.500M9.500 5.500L8 3.500"/></svg>';
async function leggiArbitri() {
  if (arbitriDi !== cal.letto) { arbitri = null; arbitriDi = cal.letto }
  return arbitri ||= await dati('arbitri').catch(() => ({medie: {}, gare: {}}));
}
// ultime 5 partite lette, di qualunque campionato: si aprono toccando la riga e restano aperte cambiando vista
function ultimeArbitro(u) {
  if (!u?.length) return '';
  const m = i => (u.reduce((s, x) => s + x.r[i], 0) / u.length).toFixed(1).replace('.', ','), g = d => +d.slice(8, 10) + '/' + +d.slice(5, 7);
  return `<details${ultimeAperte ? ' open' : ''}><summary>${u.length === 1 ? 'La sua ultima partita' : `Le sue ultime ${u.length} partite`}</summary><table class="ult"><thead><tr><th>Partita</th><th>Falli</th><th>Gialli</th><th>Rossi</th></tr></thead><tbody>`
    + `<tr class="m"><td>Media</td>${[0, 1, 2].map(i => `<td>${m(i)}</td>`).join('')}</tr>`
    + u.map(x => `<tr><td>${x.c}-${x.t}<small>${g(x.d)}, ${x.l}</small></td>${x.r.map(n => `<td>${n}</td>`).join('')}</tr>`).join('') + '</tbody></table></details>';
}
async function arbitro() {
  const b = $('arbitro'), id = A.file;
  b.hidden = corr || an !== 'duelli'; if (b.hidden) return;
  const R = await leggiArbitri(); if (A.file !== id) return;
  const a = R.gare[id], L = cal.leghe.find(l => l.giornate.some(g => g.partite.some(p => p.id === id))), M = R.medie[L?.chiave];
  if (!a) { b.innerHTML = `<div class="riga arb">${FISCHIETTO}<div><h2>Arbitro</h2><span class="tenue">Non ancora designato. Di solito si sa qualche giorno prima.</span></div></div>`; return }
  const [t, c] = FISCHIA[a.tipo], riga = (n, i, d) => `<tr><td>${n}</td><td><b>${a.m[i].toFixed(d).replace('.', ',')}</b></td><td>${M[i].toFixed(d).replace('.', ',')}</td></tr>`;
  b.innerHTML = `<div class="riga arb">${FISCHIETTO}<div><h2>${a.nome}</h2><span class="tenue">Arbitro${a.n ? `, ${a.n} ${a.n === 1 ? 'partita letta' : 'partite lette'} in ${L.nome}` : ''}</span></div><span class="fis ${c}">${t}</span></div>`
    + (a.m ? `<table><thead><tr><th>Media a gara</th><th>Arbitro</th><th>${L.nome}</th></tr></thead><tbody>${riga('Falli fischiati', 0, 1)}${riga('Gialli', 1, 1)}${riga('Rossi', 2, 2)}</tbody></table>` : '<p class="tenue">Non ho ancora letto sue partite in questo campionato.</p>')
    + (a.tipo === 'pochi' && a.m ? '<p class="tenue">Con meno di 4 partite la media dice poco.</p>' : '') + ultimeArbitro(a.u);
  const d = b.querySelector('details'); if (d) d.ontoggle = () => { ultimeAperte = d.open };
}
const disegnaSenza = disegna; disegna = () => { disegnaSenza(); arbitro() };
// ==== In forma: chi nelle ultime 3 da titolare si è staccato dai suoi numeri. Solo informazione, non entra nel calore ====
let forma = null, formaDi = '';
const F_VISTA = {contrasti: ['tackle', 'aerei'], falli: ['subiti', 'fatti'], tiri: ['tiri'], corner: ['cross']};
const F_NOME = {tackle: 'tackle tentati', aerei: 'duelli aerei vinti', subiti: 'falli subiti', fatti: 'falli fatti', tiri: 'tiri', cross: 'cross'};
const freccia = d => `<svg class="fr" width="11" height="11" viewBox="0 0 10 10" aria-hidden="true"><path d="${d > 0 ? 'M5 .8L9.4 9H.6Z' : 'M5 9.2L.6 1H9.4Z'}" fill="currentColor"/></svg>`;
async function disegnaForma() {
  const b = $('forma'), id = A.file;
  if (formaDi !== cal.letto) { forma = null; formaDi = cal.letto }
  forma ||= await dati('forma').catch(() => ({}));
  if (A.file !== id) return;
  const kk = F_VISTA[vista()], N = nomi(), rr = [];
  document.querySelectorAll('#campo .fr-c').forEach(x => x.remove());
  for (const l of LL) S[l].undici.forEach((g, i) => {
    const f = forma[g], mie = f ? kk.filter(k => f[k]) : []; if (!mie.length) return;
    for (const k of mie) rr.push({l, i, k, nome: N[l][i], u: f[k][0], p: f[k][1], d: f[k][2]});
    // sul campo gli aerei non compaiono: lì il numero è quello dei tackle tentati
    const campo = mie.filter(k => k !== 'aerei'), q = document.querySelector(`#campo .g[data-l="${l}"][data-i="${i}"]`);
    if (q && campo.length) q.insertAdjacentHTML('beforeend', `<span class="fr-c" aria-label="${campo.map(k => F_NOME[k] + (f[k][2] > 0 ? ' in aumento' : ' in calo')).join(', ')}">${campo.map(k => (k === 'subiti' ? 'S' : k === 'fatti' ? 'F' : '') + freccia(f[k][2])).join(' ')}</span>`);
  });
  b.hidden = corr; if (corr) return;
  rr.sort((x, y) => y.d - x.d || Math.abs(y.u - y.p) - Math.abs(x.u - x.p));
  const gruppo = (d, t) => { const v = rr.filter(r => r.d === d); return v.length ? `<h3>${freccia(d)}${t}</h3>` + v.map(r => `<div class="fo"><span class="sq">${cr(A[r.l].colori)}${r.nome}</span><span class="tenue">${F_NOME[r.k]}</span><span class="da">${z(r.p)} <i>→</i> <b>${z(r.u)}</b></span></div>`).join('') : '' };
  b.innerHTML = '<h2>Ultime 3 partite</h2>' + (rr.length ? gruppo(1, 'Più del solito') + gruppo(-1, 'Meno del solito') : '<p class="tenue">Nessuno si stacca dai suoi numeri abituali.</p>')
    + `<details><summary>Come leggere le frecce</summary><p>La freccia compare quando la media delle ultime 3 partite da titolare è molto diversa da quella delle precedenti. Il primo numero è prima, il secondo è adesso.${vista() === 'falli' ? ' Sul campo S vuol dire falli subiti, F falli fatti.' : ''}</p><p>Dice cosa è successo di recente, non cosa succederà: nelle partite già giocate, dopo una freccia i giocatori sono tornati, in media, vicino ai loro numeri abituali.</p></details>`;
}
const disegnaSenzaForma = disegna; disegna = () => { disegnaSenzaForma(); disegnaForma() };
// ==== v = in casa, @ = in trasferta, davanti all'avversario nella scheda del giocatore ====
const dove = c => c === undefined ? '' : `<span class="dove" title="${c ? 'in casa' : 'in trasferta'}">${c ? 'v' : '@'}</span>`;
// ==== In casa e fuori: tiri e corner di squadra, e ogni giocatore nella sua scheda ====
const mediaCasa = (gg, f) => { const v = gg.map(f).filter(x => x !== null && x !== undefined); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN };
const lati = {n: true, c: false}; // la prima squadra gioca in casa
async function disegnaCasa() {
  const b = $('casa'), id = A.file; b.hidden = corr || an === 'duelli';
  if (!b.hidden) {
    const L = cal.leghe.find(l => l.giornate.some(g => g.partite.some(p => p.id === id))), tutte = await lette[L.chiave]; if (A.file !== id || an === 'duelli') return;
    const k = an === 'tiri' ? 'tiri' : 'corner', V = [[k === 'tiri' ? 'Tiri fatti' : 'Corner battuti', g => g[k]?.[0]], [k === 'tiri' ? 'Tiri subiti' : 'Corner concessi', g => g[k + '_subiti']?.[0]]];
    const riga = (t, gg, f, qui) => `<tr><td>${t}</td>${[true, false].map(c => `<td${qui === c ? ' class="qui"' : ''}>${z(mediaCasa(gg.filter(g => g.casa === c), f))}</td>`).join('')}</tr>`;
    const lega = Object.values(tutte).flatMap(a => [a.n, a.c]).flatMap(s => s.avversari);
    b.innerHTML = `<h2>In casa e fuori</h2><table><thead><tr><th>Media a gara</th><th>In casa</th><th>Fuori</th></tr></thead>${LL.map(l => { const gg = A[l].avversari, c = gg.filter(g => g.casa).length; return `<tbody><tr class="chi-gioca"><td colspan="3">${sq(A[l].nome, A[l].colori)}<span class="tenue">stavolta ${lati[l] ? 'in casa' : 'fuori'}</span></td></tr>${V.map(([t, f]) => riga(t, gg, f, lati[l])).join('')}<tr class="tenue gare-n"><td>Partite lette</td><td>${c}</td><td>${gg.length - c}</td></tr></tbody>` }).join('')}<tbody><tr class="chi-gioca"><td colspan="3"><b>Tutta la ${L.nome}</b></td></tr>${riga(V[0][0], lega, V[0][1])}</tbody></table><p class="tenue">In evidenza il numero che conta stavolta. In casa si tira e si batte di più in tutto il campionato; con circa 5 partite per parte, lo scarto di una sola squadra può essere un caso.</p>`;
  }
  // scheda del giocatore toccato
  const s = $('giocatore'); if (s.hidden || !sel || s.querySelector('.casa-g')) return;
  const g = M[sel.l].get(S[sel.l].undici[sel.i]), v = vista(), gg = Calcolo.conta(g.g).gare.map((x, i) => [x, A[sel.l].avversari[i]?.casa]).filter(([x]) => Array.isArray(x));
  const K = {contrasti: [['A terra', 0], ['Aerei', 2]], falli: [['Subiti', 5], ['Fatti', 4]], tiri: [['Tiri', 8], ['In porta', 9]], corner: [['Tentati', 11], ['Riusciti', 10]]}[v], n = c => gg.filter(x => x[1] === c).length;
  if (gg.length) s.insertAdjacentHTML('beforeend', `<table class="casa-g"><thead><tr><th>Media a gara</th><th>In casa (${n(true)})</th><th>Fuori (${n(false)})</th></tr></thead><tbody>${K.map(([t, i]) => `<tr><td>${t}</td>${[true, false].map(c => `<td${lati[sel.l] === c ? ' class="qui"' : ''}>${z(mediaCasa(gg.filter(x => x[1] === c), x => x[0][i]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
}
const disegnaSenzaCasa = disegna; disegna = () => { disegnaSenzaCasa(); disegnaCasa() };
// ==== Contrasti e falli di squadra: in Duelli, tra l'arbitro e i duelli, stessa impostazione di Tiri e Corner (richiesta di Andre) ====
// La somma dei giocatori di ogni gara coincide con l'archivio completo: vedi tool/verifica-falli.js.
// cartellini di squadra in una gara: numero e colore, il rosso solo se c'è
const contaCart = (g, r) => g === null ? 'n.d.' : !g && !r ? '0' : [[g, 'kg', g === 1 ? 'giallo' : 'gialli'], [r, 'kr', r === 1 ? 'rosso' : 'rossi']].filter(([n]) => n).map(([n, c, t]) => `<span class="nc" aria-label="${n} ${t}">${n}<span class="k ${c}"></span></span>`).join('');
let falliDi = null; // si ridisegna solo cambiando partita, così le gare aperte restano aperte
function falliSquadra() {
  const b = $('falli-sq'); b.hidden = corr || an !== 'duelli'; if (b.hidden || falliDi === A) return; falliDi = A;
  const gare = Object.fromEntries(LL.map(l => {
    const G = A[l].giocatori.map(g => Calcolo.conta(g.g).gare);
    return [l, A[l].avversari.map((_, i) => { const x = G.map(g => g[i]).filter(Array.isArray); return x.length ? [4, 5, 6, 7, 0, 1].map(k => x.every(r => r[k] === null || r[k] === undefined) ? null : x.reduce((s, r) => s + (r[k] || 0), 0)).concat([1, 0].map(k => { const t = A[l].giocatori.map(g => g.tk?.[i]).filter(y => y !== null); return t.length && t.every(Boolean) ? t.reduce((s, y) => s + y[k], 0) : null })) : null })]; // posti 6 e 7: tackle tentati e vinti
  }));
  const o = l => gare[l].filter(Boolean), m = (l, i) => { const x = o(l).map(g => g[i]).filter(y => y !== null); return x.reduce((s, y) => s + y, 0) / x.length };
  const conFalli = l => o(l).filter(g => g[0] !== null).length;
  if (LL.every(l => !o(l).length)) { b.hidden = true; return }
  // colonna della gara, voce delle posizioni, nome; contrasti e falli hanno ognuno la propria scala
  const V = [[[6, 'tackle0', 'Tackle tentati'], [7, 'tackle1', 'Tackle vinti']], [[0, 'falli0', 'Falli fatti'], [1, 'falli1', 'Falli subiti']]];
  const riga = (K, [i, k, t], sec) => { const max = Math.max(.1, ...LL.flatMap(l => K.map(x => m(l, x[0]) || 0))), barra = l => `<i style="width:${(m(l, i) || 0) / max * 100}%;background:${tinte[l]}${sec ? ';opacity:.55' : ''}"></i>`; return `<div class="num"><b>${z(m('n', i))}</b><span>${t}</span><b>${z(m('c', i))}</b>${posti(k)}<div class="due"><div class="bar sx">${barra('n')}</div><div class="bar">${barra('c')}</div></div></div>` };
  b.innerHTML = `<h2>Tackle e falli di squadra</h2><div class="riga" style="justify-content:space-between;margin-top:12px">${sq(A.n.nome, A.n.colori)}<span class="tenue">media a gara</span>${sq(A.c.nome, A.c.colori)}</div>`
    + V.map(K => K.map((x, n) => riga(K, x, n)).join('')).join('') + notaPosti()
    + (LL.some(l => conFalli(l) < A[l].avversari.length) ? `<div class="cf"><b>${conFalli('n')} su ${A.n.avversari.length}</b><span>Gare con i falli</span><b>${conFalli('c')} su ${A.c.avversari.length}</b></div>` : '')
    + LL.map(l => `<details style="border-top:1px solid var(--linea);padding-top:8px;margin-top:6px"><summary>${cr(A[l].colori)}${A[l].nome}, falli gara per gara</summary><table><thead><tr><th>Contro</th><th>Fatti</th><th>Subiti</th><th>Cartellini</th></tr></thead>${A[l].avversari.map((g, i) => `<tr><td>${sq(g.nome, g.colori)}</td>${[0, 1].map(k => `<td>${gare[l][i]?.[k] ?? 'n.d.'}</td>`).join('')}<td class="carte">${gare[l][i] ? contaCart(gare[l][i][2], gare[l][i][3]) : 'n.d.'}</td></tr>`).join('')}</table></details>`).join('');
}
const disegnaSenzaFalli = disegna; disegna = () => { disegnaSenzaFalli(); falliSquadra() };
// ==== Barra di caricamento, seconda variante: CR7 al Real Madrid (richiesta di Andre), con la maglia viola della finale 2017 contro la Juve ====
// La corsa usa lo scheletro di Mbappé con altri colori, testa e movimenti (cr7.css); pose frontali disegnate qui.
(() => {
  const P = '#DDA678', PS = '#BF8759', N = '#14231B', CAP = '#24160F', VIOLA = '#6A42AE', BIANCO = '#fff', SCARPA = '#FF6A13';
  const linea = (d, w, c, b = 3.4) => `<path d="${d}" stroke="${N}" stroke-width="${w + b}"/><path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  const profilo = `<g transform="translate(6 4.500) scale(.86)" data-cappello="translate(43.500 9) rotate(6) scale(-.125 .125)"><path d="M31 18C31 8 38 4 46 4.800C53 5.600 56.500 10.500 56.300 16L59.500 21.300Q60 22.800 57.400 23.200L57.300 28Q57.300 33 51.500 33.300H44.500C36 32.500 31 27 31 18Z" fill="${P}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/>
<path d="M31.200 21C28 9.500 34 2 43.500 1.600C49 -2 58.500 -.5 60 5.500C58.500 10 53.500 11 49.500 10.400C46.500 11 45.300 12.500 45 16.500L42.500 17.500L41.700 21C38.500 20 36.600 22.500 37.200 26L35 27C32.600 25.600 31.600 23.500 31.200 21Z" fill="${CAP}" stroke="${N}" stroke-width="1" stroke-linejoin="round"/><path d="M44 5Q51 1.800 56 4.800" stroke="#5B4030" stroke-width="1.500"/>
<ellipse cx="40" cy="22.500" rx="2.700" ry="3.600" fill="${P}" stroke="${N}" stroke-width="1.400"/><circle cx="39.800" cy="26" r="1.200" fill="#fff" stroke="${N}" stroke-width=".5"/>
<path d="M49 14L55 12.800" stroke="${CAP}" stroke-width="2"/><ellipse cx="52.500" cy="17.600" rx="1.500" ry="2.200" fill="${N}"/><path d="M49.500 27Q53.500 28.300 56.300 26.300" stroke="${N}" stroke-width="1.500"/><path d="M45 30.500Q47 31.500 49 31.300" stroke="${PS}" stroke-width="1.200"/></g>`;
  const viso = () => `<ellipse cx="28.500" cy="19.500" rx="2.400" ry="3.400" fill="${P}" stroke="${N}" stroke-width="1.400"/><ellipse cx="53.500" cy="19.500" rx="2.400" ry="3.400" fill="${P}" stroke="${N}" stroke-width="1.400"/><circle cx="28.300" cy="23" r="1.100" fill="#fff" stroke="${N}" stroke-width=".5"/><circle cx="53.700" cy="23" r="1.100" fill="#fff" stroke="${N}" stroke-width=".5"/>
<path d="M29 14C29 7 34 4 41 4S53 7 53 14V21C53 27.500 50 30.500 46.500 33.200Q41 36 35.500 33.200C32 30.500 29 27.500 29 21Z" fill="${P}" stroke="${N}" stroke-width="1.900"/>
<path d="M28.700 17C27 7 31 1.500 37.500 1C42 -2.800 52 -1.200 54 5C55 9 54 13 53.300 17L51.600 12C49 8.700 45.500 9.700 42 8.300C38 9.800 33 8.600 30.500 12.300Z" fill="${CAP}" stroke="${N}" stroke-width=".8" stroke-linejoin="round"/><path d="M38 4.500Q44 .8 50 4" stroke="#5B4030" stroke-width="1.300"/>
<path d="M32 14.800Q35 12.600 39 15.400M50 14.800Q47 12.600 43 15.400" stroke="${CAP}" stroke-width="2"/>`
    + `<path d="M33.500 18.600Q35.700 16.800 38 18.700M48.500 18.600Q46.300 16.800 44 18.700" stroke="${N}" stroke-width="1.600"/><path d="M35.300 23.500Q41 21.800 46.700 23.500Q47 32 41 32.200T35.300 23.500Z" fill="#7A1420" stroke="${N}" stroke-width="1.300"/><path d="M36.700 24.100Q41 22.900 45.300 24.100L44.700 26H37.300Z" fill="#fff"/><path d="M38.200 30.300Q41 28.200 43.800 30.300Q41 32.200 38.200 30.300Z" fill="#E0596A"/>`;
  const nuca = `<ellipse cx="28.500" cy="19.500" rx="2.400" ry="3.400" fill="${P}" stroke="${N}" stroke-width="1.400"/><ellipse cx="53.500" cy="19.500" rx="2.400" ry="3.400" fill="${P}" stroke="${N}" stroke-width="1.400"/><path d="M29 15C29 7 34 4 41 4S53 7 53 15C53 25 49 33 41 33S29 25 29 15Z" fill="${P}" stroke="${N}" stroke-width="1.900"/><path d="M28.700 19C26.500 6 33 .5 41 .3S55.500 6 53.300 19C52 25 49 28 41 28S30 25 28.700 19Z" fill="${CAP}"/>`;
  const tronco = dietro => `<path d="M36 28H46V38Q41 42 36 38Z" fill="${PS}" stroke="${N}" stroke-width="1.600"/><path d="M27.500 40Q32 36.500 36 35.800Q41 40.500 46 35.800Q50 36.500 54.500 40L51.500 63H30.500Z" fill="${VIOLA}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/>`
    + (dietro ? `<text x="41" y="45.500" text-anchor="middle" font-size="5" font-weight="700" fill="${BIANCO}" stroke="none" font-family="Barlow Condensed,Arial Narrow,sans-serif">RONALDO</text>` : `<path d="M35.800 36.200Q41 41.500 46.200 36.200" stroke="${BIANCO}" stroke-width="1.500"/><circle cx="48" cy="44" r="1.700" fill="${BIANCO}" stroke="${N}" stroke-width=".6"/>`)
    + `<text x="41" y="${dietro ? 59.500 : 57.500}" text-anchor="middle" font-size="${dietro ? 16 : 12}" font-weight="700" fill="${BIANCO}" stroke="none" font-family="Barlow Condensed,Arial Narrow,sans-serif">7</text><path d="M31 61H51" stroke="${BIANCO}" stroke-width="1.600"/>`;
  const scarpa = (x, y, v) => `<path d="M${x - 5} ${y + 5}Q${x - 5.5} ${y} ${x} ${y - .5}Q${x + 5.5} ${y} ${x + 5} ${y + 5}Z" transform="rotate(${v} ${x} ${y})" fill="${SCARPA}" stroke="${N}" stroke-width="1.700" stroke-linejoin="round"/>`;
  const gamba = (a, g, p, v) => linea(`M${a}L${g}`, 8, P) + linea(`M${g}L${p}`, 6.600, VIOLA) + scarpa(...p.split(' ').map(Number), v) + linea(`M${a}L${a.split(' ').map((q, i) => (+q * .45 + +g.split(' ')[i] * .55).toFixed(1)).join(' ')}`, 10.500, VIOLA);
  const mano = (x, y, v) => `<g transform="translate(${x} ${y}) rotate(${v})"><path d="M-2.200 0L-3 5.500M0 1L0 7M2.200 0L3 5.500" stroke="${N}" stroke-width="3.800"/><circle r="3.300" fill="${P}" stroke="${N}" stroke-width="1.500"/><path d="M-2.200 0L-3 5.500M0 1L0 7M2.200 0L3 5.500" stroke="${P}" stroke-width="2.100"/></g>`;
  const braccio = (s, g, m, v) => mano(...m.split(' ').map(Number), v) + linea(`M${s}L${g}`, 6.200, P) + linea(`M${g}L${m}`, 5.200, P) + linea(`M${s}L${s.split(' ').map((q, i) => (+q * .5 + +g.split(' ')[i] * .5).toFixed(1)).join(' ')}`, 9, VIOLA);
  const calzoni = `<path d="M30 60H52L53 70H29Z" fill="${VIOLA}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/>`;
  const testa = (c, t = '') => `<g class="testa7"${t} data-cappello="translate(41 8) rotate(-4) scale(.112)">${c}</g>`;
  // 1 il salto con mezzo giro: davanti, di spalle
  const corpo = d => `${gamba('37 66', '32 77', '35 89', 14)}${gamba('45 66', '52 75', '51 88', -10)}${calzoni}${braccio('29 42', '17 33', '13 19', 172)}${braccio('53 42', '65 33', '69 19', -172)}${tronco(d)}${testa(d ? nuca : viso())}`;
  const salto = `<g class="salto7"><g class="gira7"><g class="fronte7">${corpo()}</g><g class="retro7">${corpo(true)}</g></g></g>`;
  // 2 SIUUU: gambe divaricate, braccia tese giù e indietro, petto in fuori
  const siu = `<g class="siu7"><path class="botto7" d="M4 97Q-3 94 -8 88M8 91Q3 88 1 82M78 97Q85 94 90 88M74 91Q79 88 81 82" stroke="#CFE8B4" stroke-width="2.600"/>${gamba('35 66', '22 77', '14 91', 14)}${gamba('47 66', '60 77', '68 91', -14)}${calzoni}<g class="petto7">${braccio('29 42', '15 51', '3 61', 42)}${braccio('53 42', '67 51', '79 61', -42)}${tronco()}${testa(viso(), ' transform="translate(0 -1)"')}</g></g>`;
  const c = $('corsa'), u = c.querySelector('.uomo'), v = u.cloneNode(true), s = v.querySelector('svg');
  v.classList.add('sette');
  v.querySelector('.esulta').remove();
  // prima via la testa di Mbappé, poi i colori: così il viola non tocca occhi e denti
  const t = v.querySelector('path[d^="M30.800 20C28.500 8"]').parentNode, posto = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.replaceWith(posto);
  for (const [a, b] of [['#8A5A3C', P], ['#6F452C', PS], ['#FF4F8B', SCARPA], ['#fff', VIOLA], ['#C9A227', BIANCO]]) for (const e of v.querySelectorAll(`[fill="${a}"],[stroke="${a}"]`)) for (const k of ['fill', 'stroke']) if (e.getAttribute(k) === a) e.setAttribute(k, b);
  posto.insertAdjacentHTML('beforeend', profilo);
  s.insertAdjacentHTML('beforeend', salto + siu);
  u.after(v);
  c.querySelector('.scritta').insertAdjacentHTML('afterend', '<b class="scritta siuu" aria-hidden="true">SIUUU!</b>');
})();
// chi tocca a turno: prossimoGiocatore() in pwa/yamal/yamal-ui.js
// ==== Barra di caricamento, terza variante: Lamine Yamal al Barcellona (richiesta di Andre), capelli biondi, si mette la corona ====
// La corsa usa lo scheletro di Mbappé con altri colori e testa; tira di sinistro (yamal.css). Nell'esultanza le braccia hanno
// spalla e gomito snodati: larghe, su con la corona, giù sulla testa.
(() => {
  const P = '#B27A50', PS = '#8F5B38', N = '#14231B', BLU = '#1D3F94', ROSSO = '#A8123E', ORO = '#F7DE3A', BIONDO = '#F3D272', RADICE = '#5A4023', SCARPA = '#8C6BD1';
  const linea = (d, w, c, b = 3.4) => `<path d="${d}" stroke="${N}" stroke-width="${w + b}"/><path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  const ricci = l => l.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BIONDO}" stroke="${N}" stroke-width="1.800"/>`).join('') + l.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BIONDO}"/>`).join('') + l.map(([x, y, r]) => `<path d="M${x - r * .5} ${y + r * .1}Q${x - r * .1} ${y - r * .7} ${x + r * .5} ${y - r * .1}" stroke="#C99A3C" stroke-width="1"/>`).join('');
  const maglia = (d, id) => `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${BLU}"/><g clip-path="url(#${id})"><path d="M32 30V66M41 30V66M50 30V66" stroke="${ROSSO}" stroke-width="4.600" stroke-linecap="butt"/></g><path d="${d}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/>`;
  const profilo = `<g transform="translate(6 4.500) scale(.86)" data-cappello="translate(43.500 7) rotate(6) scale(-.125 .125)"><path d="M31 18C31 7 39 3.500 46 4.500C54 5.500 57.500 11 57 17L59.500 21.500Q60 23 57.500 23.400L57 28.500Q56 32 50 32H43C35 32 31 27 31 18Z" fill="${P}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/>
<path d="M31 21C29.500 14 31 9 35 7L46 9L45 16.500L42 17.500L41.500 21.500C38 20.500 36 23.500 37 27L34.600 28C32.200 26 31.300 24 31 21Z" fill="${RADICE}"/>${ricci([[33.500, 9.500, 3.600], [38, 5.500, 4], [44, 3, 4.200], [50.500, 3.800, 4], [55.300, 7.600, 3.400], [49, 8.500, 3.200], [42, 8.500, 3.500], [36.500, 11.500, 3]])}
<ellipse cx="40" cy="22.500" rx="2.700" ry="3.600" fill="${P}" stroke="${N}" stroke-width="1.400"/><path d="M49.500 14L54.500 13.600" stroke="${RADICE}" stroke-width="1.700"/><ellipse cx="52.500" cy="17.800" rx="1.500" ry="2.200" fill="${N}"/><path d="M48.500 25.500Q53 29.300 56.300 25Z" fill="#fff" stroke="${N}" stroke-width="1.300" stroke-linejoin="round"/></g>`;
  const testa = `<g class="testa10"><ellipse cx="28.500" cy="19.500" rx="2.400" ry="3.400" fill="${P}" stroke="${N}" stroke-width="1.400"/><ellipse cx="53.500" cy="19.500" rx="2.400" ry="3.400" fill="${P}" stroke="${N}" stroke-width="1.400"/>
<path d="M29 15C29 7 34 4 41 4S53 7 53 15C53 25 49 33.500 41 33.500S29 25 29 15Z" fill="${P}" stroke="${N}" stroke-width="1.900"/><path d="M28.700 17C28 9 31 5 35 4H47C51 5 54 9 53.300 17L51.600 11H30.400Z" fill="${RADICE}"/>
${ricci([[30.800, 7.500, 3.300], [51.200, 7.500, 3.300], [34, 2.800, 3.800], [48, 2.800, 3.800], [41, .8, 4.200], [36.500, 7.600, 3.300], [45.500, 7.600, 3.300], [41, 6.800, 3.300]])}
<path d="M32.500 15Q35 13.200 38.500 14.800M49.500 15Q47 13.200 43.500 14.800" stroke="${RADICE}" stroke-width="1.600"/><path d="M33.300 18.500Q35.500 15.400 37.900 18.500Q35.500 21 33.300 18.500ZM44.100 18.500Q46.500 15.400 48.700 18.500Q46.500 21 44.100 18.500Z" fill="#fff" stroke="${N}" stroke-width=".9"/><circle cx="35.700" cy="18.400" r="1.150" fill="${N}"/><circle cx="46.300" cy="18.400" r="1.150" fill="${N}"/>
<path d="M39 22.700Q41 24.200 43 22.700" stroke="${PS}" stroke-width="1.500"/><path d="M35.500 25.600Q41 27.200 46.500 25.600Q45.500 30.600 41 30.600T35.500 25.600Z" fill="#fff" stroke="${N}" stroke-width="1.200" stroke-linejoin="round"/></g>`;
  const T = 'M29 39Q33 36 36.500 35.500Q41 40.500 45.500 35.500Q49 36 53 39L51.500 63H30.500Z';
  const busto = `<path d="M34.500 66L33 90M47.500 66L49 90" stroke="${N}" stroke-width="11"/><path d="M34.500 66L33 90M47.500 66L49 90" stroke="${P}" stroke-width="7.600"/>${linea('M33.500 82L33 91', 6.400, BLU)}${linea('M48.500 82L49 91', 6.400, BLU)}<path d="M28 97Q27.500 92 33 91.500Q38.500 92 38 97ZM44 97Q43.500 92 49 91.500Q54.500 92 54 97Z" fill="${SCARPA}" stroke="${N}" stroke-width="1.700"/><path d="M30 60H52L53.500 74H42.500L41 68L39.500 74H28.500Z" fill="${BLU}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/><path d="M29.700 72.300H38.800M43.200 72.300H52.300" stroke="${ROSSO}" stroke-width="1.500" stroke-linecap="butt"/>
<path d="M36.500 28H45.500V37Q41 41 36.500 37Z" fill="${PS}" stroke="${N}" stroke-width="1.600"/>${maglia(T, 'mg10')}<path d="M36.300 36Q41 41.500 45.700 36" stroke="${ORO}" stroke-width="1.500"/><text class="num10" x="41" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="${ORO}" stroke="${N}" stroke-width="1.600" paint-order="stroke" font-family="Barlow Condensed,Arial Narrow,sans-serif">10</text>`;
  const manica = (s, g) => linea(`M${s}L${s.split(' ').map((q, i) => (+q * .5 + +g.split(' ')[i] * .5).toFixed(1)).join(' ')}`, 9, BLU);
  // Avambraccio con la mano, origine al polso. Prima tutti i contorni e poi i riempimenti: braccio, palmo e dita restano un pezzo solo.
  const LUCE = '#CB9468', UNGHIA = '#EBC3A2';
  const arto = (g, p, pezzi, segni) => { // g gomito, p polso [x, y, rotazione della mano]
    const [a, b] = g, [x, y, r] = p, l = Math.hypot(x - a, y - b), u = (b - y) / l, w = (x - a) / l, q = (k, d) => `${(k ? x : a) + u * d} ${(k ? y : b) + w * d}`;
    const av = `M${q(0, 3.500)}L${q(1, 2.700)}L${q(1, -2.700)}L${q(0, -3.500)}Z`, t = `translate(${x} ${y}) rotate(${r}) scale(.84)`;
    const strato = (c, e) => `<path d="${av}" fill="${c}" stroke="${c}" stroke-width="${e + .6}" stroke-linejoin="round"/><circle cx="${a}" cy="${b}" r="${3.700 + e / 2}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${2.700 + e / 2}" fill="${c}"/><g transform="${t}">${pezzi.map(([d, h]) => h ? `<path d="${d}" stroke="${c}" stroke-width="${h + e * 1.15}" stroke-linejoin="round"/>` : `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="${e * 1.15 || .4}" stroke-linejoin="round"/>`).join('')}</g>`;
    return strato(N, 2.700) + strato(P, 0) + `<g transform="${t}">${segni}</g>`;
  };
  const unghia = (x, y, r, w = 1.500) => `<rect x="${-w / 2}" y="-1.100" width="${w}" height="2.300" rx=".7" transform="translate(${x} ${y}) rotate(${r})" fill="${UNGHIA}"/>`;
  const riga = (d, c = PS, w = .8) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  const PALMO = 'M-2.700 1C-3.200 -2 -4.600 -4 -4.600 -7Q-4.400 -9.500 -2 -10H2.500Q5 -9.600 5 -7C5 -4 3.100 -2 2.700 1Z';
  const avambraccio = arto([12, 31], [22.500, 12.500, 16], [[PALMO], ['M-3 -8Q-3.800 -13.500 -1 -17.500', 2.700], ['M-.5 -9Q-.6 -15 2.200 -18.800', 2.900], ['M2 -9Q2.500 -14 5.400 -17.200', 2.900], ['M3.900 -7.500Q5.200 -11.500 8.200 -13.800', 2.700], ['M2.300 -2.800Q6.500 -3 9.600 -6.300', 3.100]],
    unghia(-1.300, -17, 32, 1.300) + unghia(1.800, -18.200, 34) + unghia(5, -16.700, 40) + unghia(7.700, -13.400, 50, 1.300) + riga('M-4.500 -12.700L-2.100 -12.300M-1.600 -13.800L1 -13.400M1.700 -13.300L4.200 -12.500M6.300 -5.300L5.300 -3')
    + riga('M-2.600 -8.200L-2 -5.200M-.3 -8.700L0 -5.600M2 -8.500L1.900 -5.600', LUCE, .9));
  const braccio = `<g class="omero10">${linea('M30 42L12 31', 6, P)}<g class="gomito10">${avambraccio}</g><path d="M22 37L12 31" stroke="${P}" stroke-width="6"/>${manica('30 42', '12 31')}</g>`;
  const punta = [[27.500, -8.500], [41, -11.500], [54.500, -8.500]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#FFE98A" stroke="${N}" stroke-width="1.300"/>`).join('');
  const corona = `<g class="corona10"><path d="M29.800 4L27.500 -8L34.500 -2.500L41 -11L47.500 -2.500L54.500 -8L52.200 4Q41 7.200 29.800 4Z" fill="#F6B92B" stroke="${N}" stroke-width="1.900" stroke-linejoin="round"/><path d="M29.700 1Q41 4 52.300 1" stroke="#C98A12" stroke-width="1"/><path d="M30.200 -4.800L31.300 .2M41 -7.500L38 -2.500" stroke="#FFE98A" stroke-width="1.400"/>${punta}<circle cx="41" cy="-1.800" r="1.700" fill="#D3203F" stroke="${N}" stroke-width=".8"/><circle cx="33.700" cy=".2" r="1.200" fill="#2B57C8" stroke="${N}" stroke-width=".7"/><circle cx="48.300" cy=".2" r="1.200" fill="#2B57C8" stroke="${N}" stroke-width=".7"/></g>`;
  const stella = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="luce10" d="M0 -5Q.7 -.7 5 0Q.7 .7 0 5Q-.7 .7 -5 0Q-.7 -.7 0 -5Z" fill="#FFF3B0" stroke="${N}" stroke-width=".9" stroke-linejoin="round"/></g>`;
  const pose = `<g class="yam">${busto}${testa}<g class="capp10"><g data-cappello="translate(41 5) rotate(-4) scale(.112)"></g></g>${corona}${braccio}<g transform="translate(82 0) scale(-1 1)">${braccio}</g>${stella(15, -4, 1)}${stella(68, -7, 1.200)}${stella(74, 6, .7)}</g>`;
  const c = $('corsa'), u = c.querySelector('.uomo'), v = u.cloneNode(true), s = v.querySelector('svg');
  v.classList.add('dieci');
  v.querySelector('.esulta').remove();
  const t = v.querySelector('path[d^="M30.800 20C28.500 8"]').parentNode, posto = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.replaceWith(posto);
  const m = v.querySelector('path[d^="M33.500 37Q40"]'); m.insertAdjacentHTML('afterend', maglia(m.getAttribute('d'), 'mc10')); m.remove();
  for (const [a, b] of [['#8A5A3C', P], ['#6F452C', PS], ['#FF4F8B', SCARPA], ['#fff', BLU], ['#C9A227', ORO]]) for (const e of v.querySelectorAll(`[fill="${a}"],[stroke="${a}"]`)) for (const k of ['fill', 'stroke']) if (e.getAttribute(k) === a) e.setAttribute(k, b);
  posto.insertAdjacentHTML('beforeend', profilo);
  s.insertAdjacentHTML('beforeend', pose);
  u.after(v);
})();
// A turno, anche tra un'apertura dell'app e la successiva. Il numero è quanto dura il gol con l'esultanza.
function prossimoGiocatore() {
  const giro = [['mbappe', 3400], ['cr7', 3900], ['yamal', 4000]], ora = giro[(giro.findIndex(g => g[0] === memoria.leggi('giocatore')) + 1) % 3];
  memoria.scrivi('giocatore', ora[0]);
  for (const [g] of giro) $('corsa').classList.toggle(g, g === ora[0]);
  return ora[1];
}
// ==== Vista Tackle dell'Analisi (era "Contrasti"): il numero che conta è quello dei tackle tentati, come nei contrasti delle giocate SNAI (scelta di Andre del 27/12/2026) ====
// Accanto si vedono sempre i vinti. I duelli a terra e aerei restano sotto come informazione.
let tackleLetti = {}, tackleDi = '';
const caricaSenzaTackle = carica;
carica = async id => {
  await caricaSenzaTackle(id);
  if (tackleDi !== cal.letto) { tackleLetti = {}; tackleDi = cal.letto }
  const an0 = A, k = cal.leghe.find(x => x.giornate.some(g => g.partite.some(p => p.id === id)))?.chiave;
  const T = await (tackleLetti[k] ||= dati('tackle-' + k).catch(() => { delete tackleLetti[k]; return {} }));
  // null = non ha giocato, undefined = dato non letto
  for (const l of LL) { const P = an0[l].avversari.map(v => T[v.url?.split('mid=')[1]]); for (const g of an0[l].giocatori) { g.tk = Calcolo.conta(g.g).gare.map((m, i) => !Array.isArray(m) || m[0] === null ? null : P[i] && (P[i][g.id] || [0, 0])); st(g).tk = g.tk } }
};
const mediaTentati = tk => { const v = (tk || []).filter(Boolean); return v.length ? v.reduce((t, x) => t + x[1], 0) / v.length : NaN };
VAL.contrasti = s => mediaTentati(s.tk); NOME.contrasti = 'Tackle tentati, media a gara (i "contrasti" di SNAI)';
const sommaTackle = g => { const v = (g.tk || []).filter(Boolean), s = i => v.reduce((t, x) => t + x[i], 0); return {n: v.length, v: s(0), t: s(1)} };
const righeTackle = (a, b) => ['t', 'v'].map((k, i) => { const su = g => { const x = sommaTackle(g); return x.n ? x[k] : 'n.d.' }; return `<div class="cf tk"><b>${su(a)}</b><span>Tackle ${i ? 'vinti' : 'tentati'}</span><b>${su(b)}</b></div>` }).join('');
const mettiRighe = (d, a, b) => { if (d && a && b && !d.querySelector('.tk')) d.insertAdjacentHTML('afterbegin', righeTackle(a, b)) };
function tackle() {
  if (an !== 'duelli') return;
  const v = $('v-contrasti'); if (v) v.textContent = 'Tackle';
  if (corr || sub !== 'contrasti') return;
  const h = $('squadra').querySelector('h2'); if (h) h.textContent = 'I sei duelli dei tackle';
  if (duo) mettiRighe(document.querySelector('.duello[aria-expanded=true] + .det'), M.n.get(duo[0]), M.c.get(duo[1]));
  const s = $('giocatore'); if (s.hidden || !sel || s.querySelector('.tk')) return;
  const g = M[sel.l].get(S[sel.l].undici[sel.i]); if (!g.tk) return;
  const x = sommaTackle(g), [testata, media, tutto, ...gare] = s.querySelector('table').rows, metti = (riga, a, b, t = 'td') => riga?.cells[0].insertAdjacentHTML('afterend', `<${t} class="tk">${a}</${t}><${t} class="tk">${b}</${t}>`);
  testata.cells[0].textContent = 'Contro'; media.cells[0].textContent = 'Media';
  metti(testata, 'Tackle tentati', 'Tackle vinti', 'th');
  metti(media, ...(x.n ? [z(x.t / x.n), z(x.v / x.n)] : ['–', '–'])); metti(tutto, ...(x.n ? [x.t, x.v] : ['–', '–']));
  gare.forEach((q, i) => metti(q, ...(g.tk[i] ? [g.tk[i][1], g.tk[i][0]] : g.tk[i] === null ? ['–', '–'] : ['n.d.', 'n.d.'])));
  s.querySelector('.casa-g tbody')?.insertAdjacentHTML('afterbegin', [['tentati', 1], ['vinti', 0]].map(([t, n]) => `<tr><td>Tackle ${t}</td>${[true, false].map(k => `<td${lati[sel.l] === k ? ' class="qui"' : ''}>${z(mediaCasa(g.tk.filter((y, i) => y && A[sel.l].avversari[i].casa === k), y => y[n]))}</td>`).join('')}</tr>`).join(''));
  s.insertAdjacentHTML('beforeend', '<p class="tenue nota-tk">I "contrasti" delle giocate SNAI sono i tackle tentati: gli interventi per togliere il pallone, anche quando non riescono. A terra e Aerei sono tutti i duelli, vinti e fatti, anche dribbling e palle contese.</p>');
}
const disegnaSenzaTackle = disegna; disegna = () => { disegnaSenzaTackle(); tackle() };
const confrontoSenzaTackle = confronto; confronto = () => {
  confrontoSenzaTackle(); const box = $('confronto'), [a, b] = scelti(); if (box.hidden || !a || !b) return;
  for (const x of box.querySelectorAll('.num span')) if (/^Contrasti a terra/.test(x.textContent)) x.textContent = 'Tackle tentati, media';
  mettiRighe(box.querySelector('.det'), a.g, b.g);
};
// ==== Formazioni ufficiali: "Formazione confermata" al posto di Correggi formazione (richiesta di Andre) ====
const confermata = () => !!A && LL.every(l => A[l].fonte === 'ufficiale');
const caricaSenzaConferma = carica;
carica = async id => {
  await caricaSenzaConferma(id);
  // quando è ufficiale non si corregge più: vale quella pubblicata, il confronto scelto resta
  if (confermata()) S = {...Calcolo.proposta(A), confronto: S.confronto};
};
const testaSenzaConferma = testa;
testa = () => {
  testaSenzaConferma();
  const si = confermata(); $('corr').hidden = si;
  if (!$('conferma')) $('corr').insertAdjacentHTML('afterend', '<span id="conferma" role="status">✅ Formazione confermata</span>');
  $('conferma').hidden = !si;
};
// ==== Probabilità delle voci di una giocata, dalle ultime 10 partite. Nessuna pagina, solo conti: usato dall'app e dalle prove (tool/verifica-giocata.js). ====
// Non è la semplice frequenza: 9 su 10 in poche partite non vuol dire 90%. La media del giocatore viene avvicinata a quella del suo ruolo,
// quella della squadra tiene conto di avversario e campo. Tarato su 598 gare, provato a metà incrociate.
const Giocata = (() => {
  // giocatori: media per ruolo (difensore, centrocampista, attaccante), peso della media di ruolo in partite-equivalenti, dispersione, correzione per chi parte titolare
  const GI = {
    commessi: {D: .892, C: .946, A: .847, a: 9, d: 200, c: 1.1}, subiti: {D: .578, C: .938, A: .904, a: 6, d: 20, c: 1.1},
    somma: {D: 1.47, C: 1.884, A: 1.751, a: 14, d: 200, c: 1.1}, tiri: {D: .562, C: 1.093, A: 1.304, a: 4, d: 20, c: 1.2},
    porta: {D: .158, C: .349, A: .489, a: 2, d: 20, c: 1.2}, terra: {D: 2.171, C: 2.877, A: 2.723, a: 14, d: 6, c: 1.2},
    gialli: {D: .183, C: .156, A: .128, a: 9, d: 200, c: 1.2}, tackle: {D: .863, C: .823, A: .691, a: 9, d: 20, c: 1.1},
    tentati: {D: 1.39, C: 1.202, A: .804, a: 6, d: 5, c: 1.2} // tool/tara-tentati.js
  };
  // squadre: media generale, vantaggio di casa, peso della media generale, dispersione, contro = conta anche quanto concede l'avversario
  const SQ = {
    tiri: {m: 14.258, h: 1.103, a: 7, d: 300, contro: 1}, porta: {m: 4.792, h: 1.107, a: 7, d: 300, contro: 1}, corner: {m: 4.981, h: 1.095, a: 7, d: 18, contro: 1},
    corner1: {m: 2.322, h: 1.098, a: 7, d: 18, contro: 1}, corner2: {m: 2.66, h: 1.09, a: 7, d: 18, contro: 1}, falli: {m: 11.925, h: .988, a: 7, d: 300, contro: 1},
    cartellini: {m: 2.047, h: .962, a: 7, d: 300}, gol: {m: 1.502, h: 1.112, a: 12, d: 300, contro: 1}
  };
  const somma = a => a.reduce((s, x) => s + x, 0), media = a => somma(a) / a.length;
  const lg = x => { let s = 0; while (x < 7) s -= Math.log(x++); return s + (x - .5) * Math.log(x) - x + .9189385332 + 1 / (12 * x) };
  const quanti = (mu, r, k) => Math.exp(lg(r + k) - lg(r) - lg(k + 1) + r * Math.log(r / (r + mu)) + k * Math.log(mu / (r + mu)));
  const tutte = (mu, r, n) => Array.from({length: n}, (_, k) => quanti(mu, r, k));
  const over = (mu, r, linea) => 1 - somma(tutte(mu, r, Math.floor(linea) + 1));
  // valori = una cifra per ogni partita giocata; ruolo = D, C o A
  function giocatore(voce, valori, ruolo, linea, titolare = true, zona = 1) {
    const p = GI[voce], S = p.a + somma(valori), mu = S / (p.a / p[ruolo] + valori.length) * (titolare ? p.c : 1) * zona;
    return over(mu, 1 / (1 / S + 1 / p.d), linea);
  }
  // Avversari di zona (idea di Andre): contano tutti quelli che giocano vicino al giocatore, di più i più vicini, e si guarda quanto concedono rispetto al loro ruolo.
  // Provato a metà incrociate su 472 squadre in campo (tool/verifica-zona.js): più preciso del solo uomo di fronte e di nessun avversario. Sui cartellini non serve.
  const PERSE = {D: 1.824, C: 2.962, A: 3.281, a: 9}; // contrasti a terra persi
  const CONTRO = {subiti: ['commessi', 1], commessi: ['subiti', .5], somma: ['somma', 1], terra: ['perse', .85], tentati: ['perse', .75]};
  const vicino = (a, b) => Math.exp(-(((a[0] - (100 - b[0])) / 25) ** 2) - ((a[1] + b[1] - 57) / 18) ** 2);
  // qui = posizione del giocatore; avversari = [{pos, ruolo, valori}] senza portiere, ognuno dal suo lato del campo
  function zona(voce, qui, avversari) {
    const [k, peso] = CONTRO[voce] || []; if (!k) return null;
    const p = k === 'perse' ? PERSE : GI[k]; let n = 0, d = 0;
    const chi = avversari.map(o => { const w = vicino(qui, o.pos), m = p[o.ruolo]; n += w * (somma(o.valori) + p.a * m) / (o.valori.length + p.a); d += w * m; return {o, w} }).sort((a, b) => b.w - a.w);
    return d > 1e-9 ? {fattore: (n / d) ** peso, chi: chi.filter((x, i) => i < 3 && x.w > .3 * chi[0].w && x.w > .05).map(x => x.o)} : null;
  }
  // fatti = [[valore, in casa?]] della squadra; subiti = [[valore, in casa chi lo ha fatto?]] concessi dall'avversario
  function attesa(voce, fatti, subiti, casa) {
    const p = SQ[voce], lato = c => c ? p.h : 2 - p.h, base = v => (somma(v.map(([x, c]) => x / lato(c))) + p.a * p.m) / (v.length + p.a);
    return base(fatti) * (p.contro && subiti.length ? base(subiti) / p.m : 1) * lato(casa);
  }
  const squadra = (voce, mu, linea) => over(mu, SQ[voce].d, linea);
  const coppia = (voce, a, b, f, n = 60) => { const A = tutte(a, SQ[voce].d, n), B = tutte(b, SQ[voce].d, n); let s = 0; A.forEach((x, i) => B.forEach((y, j) => { if (f(i, j)) s += x * y })); return s };
  // partita intera: la somma delle due attese è troppo estrema (nelle prove usciva più spesso il contrario), quindi si avvicina alla media
  const VERSO = {tiri: .4, porta: .4, corner: .4, corner1: .4, corner2: .4, gol: .2, falli: 0, cartellini: 0};
  const totale = (voce, a, b, linea) => { const t = a + b, k = (t * (1 - VERSO[voce]) + 2 * SQ[voce].m * VERSO[voce]) / t; return coppia(voce, a * k, b * k, (i, j) => i + j > linea) };
  return {GI, totale, zona, CONTRO, SQ, giocatore, attesa, squadra, coppia, media};
})();
if (typeof module !== 'undefined') module.exports = Giocata;
// ==== Dal testo di una giocata alle voci: partita, giocatore o squadra, statistica, linea, over/under, quota. Nessuna pagina: usato dall'app e da tool/verifica-lettura-giocata.js ====
const LeggiGiocata = (() => {
  const piatto = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[’`´]/g, "'");
  const pulisci = s => piatto(s).replace(/\bU\s*[\/|]\s*[O0]{1,2}\b/g, ' ').replace(/\bUNDER\s*[\/|]\s*OVER\b|\bOVER\s*[\/|]\s*UNDER\b/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim();
  const NOME = /FALL[IO]|CORNER|ANGOL|\bTIR[IO]\b|CONTRAST|TACKLE|CARTELLIN|AMMONI|GIALL|\bGOL\b|\bGOAL\b|\bRETI\b|MARCATOR|\bSEGNA|ESITO|1X2|\bGG\b|\bNG\b|NOGOL|NOGOAL|DOPPIA CHANCE|ASSIST|PARATE|FUORIGIOCO|PASSAGGI|\bCROSS\b/;
  const linea = t => { let m = t.match(/(?:^|[^\d.])(\d{1,2}\.5)(?!\d)/); if (m) return +m[1]; m = t.match(/(?:^|\s)(\d{1,2})\s*\+/) || t.match(/ALMENO (\d{1,2})\b/) || t.match(/\b(\d{1,2}) O PIU/); return m ? m[1] - .5 : null };
  const piu = t => /(?:^|\s)\d{1,2}\s*\+|ALMENO \d|\d O PIU/.test(t);
  const segno = t => /\bUNDER\b|\bMENO DI\b/.test(t) ? 'under' : /\bOVER\b|\bPIU DI\b/.test(t) || piu(t) ? 'over' : null;
  const SENZA = /AMMONI|MARCATOR|\bSEGNA|ESITO|1X2|\bGG\b|\bNG\b|NOGOL|NOGOAL|DOPPIA CHANCE|GOL ?\/? ?NO ?GOL|GOAL ?\/? ?NO ?GOAL/; // voci che non hanno una linea
  const scelta = t => t.replace(/[()\[\]|.\-]/g, ' ').trim().match(/^(OVER|UNDER|SI|NO|GOAL|GOL|NO ?GOL|NO ?GOAL|GG|NG|1X|X2|12|1|X|2)(?:\s+(?:\w{1,2}\s*)?)?$/)?.[1].replace(' ', '');
  const scarta = /SALDO|BONUS|€|\bEUR\b|IMPORTO|VINCITA|PUNTATA|DETTAGLIO QUOTE|ELIMINA|MULTIPLA|MIE GIOCATE|BIGLIETTO|^HOME\b/;
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n } return r[b.length] };
  const uguali = (a, b) => a === b || Math.min(a.length, b.length) >= 5 && lev(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1);
  const parole = s => piatto(s).replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

  // nomi usati dai bookmaker, diversi da quelli di Diretta.it
  const ALTRI = {'Ath. Bilbao': ['ATHLETIC BILBAO', 'ATHLETIC CLUB', 'BILBAO'], 'Atl. Madrid': ['ATLETICO MADRID', 'ATLETICO'], 'Manchester City': ['MAN CITY', 'MANCHESTER C'], 'Manchester Utd': ['MANCHESTER UNITED', 'MAN UTD', 'MAN UNITED', 'MANCHESTER U'], Barcellona: ['BARCELONA'], Siviglia: ['SEVILLA'], 'A Coruna': ['DEPORTIVO LA CORUNA', 'LA CORUNA', 'CORUNA'], 'Racing Santander': ['SANTANDER'], 'Rayo Vallecano': ['RAYO'], 'Celta Vigo': ['CELTA'], 'Real Sociedad': ['SOCIEDAD'], Betis: ['REAL BETIS'],
    Amburgo: ['HAMBURG', 'HAMBURGER', 'HSV'], Augusta: ['AUGSBURG'], Bayern: ['BAYERN MONACO', 'BAYERN MUNCHEN'], Brema: ['WERDER BREMA', 'WERDER', 'BREMEN'], Colonia: ['KOLN'], Dortmund: ['BORUSSIA DORTMUND'], Francoforte: ['EINTRACHT', 'FRANKFURT'], Friburgo: ['FREIBURG'], Leverkusen: ['BAYER LEVERKUSEN'], Magonza: ['MAINZ'], Monchengladbach: ["M'GLADBACH", 'GLADBACH', "BORUSSIA M"], 'RB Lipsia': ['LIPSIA', 'LEIPZIG'], Stoccarda: ['STUTTGART'], 'Union Berlino': ['UNION BERLIN'],
    Lilla: ['LILLE'], Lione: ['LYON'], Marsiglia: ['MARSEILLE'], Nizza: ['NICE'], PSG: ['PARIS SAINT GERMAIN', 'PARIS SG'], Strasburgo: ['STRASBOURG'], Tolosa: ['TOULOUSE'], Nottingham: ['NOTTINGHAM FOREST', 'FOREST'], Tottenham: ['SPURS'], Entella: ['VIRTUS ENTELLA'], 'L.R. Vicenza': ['VICENZA'], 'Südtirol': ['SUDTIROL'], Verona: ['HELLAS VERONA', 'HELLAS'], Inter: ['INTERNAZIONALE']};
  // quante lettere del nome squadra si ritrovano nel testo, 0 se manca
  function squadraIn(nome, P) {
    let m = 0;
    for (const n of [nome, ...(ALTRI[nome] || [])]) {
      const w = parole(n), k = w.filter(x => P.some(y => uguali(x, y))); // tutte le parole devono esserci
      if (k.length === w.length) m = Math.max(m, w.join('').length);
    }
    return m;
  }
  // partite = [{id, casa, trasferta}]; torna la partita con tutte e due le squadre nel testo
  function trovaPartita(testo, partite) {
    const P = parole(testo); let best = null, b = 0;
    for (const p of partite) { const a = squadraIn(p.casa, P), c = squadraIn(p.trasferta, P); if (a && c && a + c > b) { b = a + c; best = p } }
    return best;
  }

  // due squadre che non si incontrano nelle partite in programma, oppure "Tizio - Caio" con nomi mai visti
  function altraPartita(t, prima, partite) {
    const N = [...new Set(partite.flatMap(p => [p.casa, p.trasferta]))], una = x => N.map(n => [n, squadraIn(n, parole(x))]).filter(y => y[1]).sort((a, b) => b[1] - a[1])[0]?.[0];
    const m = t.match(/^([A-Z][A-Z.' ]{2,24}?)\s+(?:-|–|—|V|VS|V\.S\.)\s+([A-Z][A-Z.' ]{2,24})$/);
    if (m) return m[1] + ' - ' + m[2];
    const a = prima && una(prima), b = una(t);
    return a && b && a !== b && parole(prima).length <= 3 && parole(t).length <= 3 ? prima + ' - ' + t : null;
  }
  // quota della giocata intera: quella scritta, oppure il prodotto se ogni pezzo ha la sua
  function quotaTotale(r) {
    if (r.totale) return r.totale;
    const q = r.blocchi.map(b => b.quota || (b.voci.every(v => v.quota) ? b.voci.reduce((t, v) => t * v.quota, 1) : null));
    return q.length && q.every(Boolean) ? Math.round(q.reduce((t, x) => t * x, 1) * 100) / 100 : null;
  }
  function blocchi(testo, partite) {
    const R = testo.split(/\n+/).map(r => r.trim()).filter(Boolean), out = [];
    let B = null, cur = null, sola = '', prima = '', totale = null;
    const nuovo = p => { cur = null; sola = ''; B = {partita: p, voci: [], quota: null}; out.push(B) };
    const blocco = () => B || (nuovo(null), B);
    for (const r0 of R) {
      const r = pulisci(r0), q = r.match(/(?:^|[\s@])(\d{1,3}\.\d{2})$/);
      if (/QUOTA/.test(r) && r.match(/\d{1,5}\.\d{1,2}/)) { const v = +r.match(/\d{1,5}\.\d{1,2}/)[0]; if (/TOT|FINALE|COMPL/.test(r)) totale = v; else if (B) B.quota = v; else totale = v; prima = ''; continue }
      if (scarta.test(r)) { prima = ''; continue }
      const t = q ? r.slice(0, q.index).trim() : r, nome = NOME.test(t), lin = linea(t), s = scelta(t), ov = segno(t);
      // titolo della partita: due squadre sulla stessa riga o su due righe di seguito
      if (lin === null && !nome) {
        const p = trovaPartita(t, partite) || prima && trovaPartita(prima + ' ' + t, partite);
        if (p) { if (!B || B.partita || B.voci.length) nuovo(p); else B.partita = p; if (q) B.quota = +q[1]; prima = ''; continue }
        const no = altraPartita(t, prima, partite);
        if (no) { nuovo(null); B.nome = no; if (q) B.quota = +q[1]; prima = ''; continue }
        if (s === undefined || s === null) prima = t;
      }
      if (q && !nome && lin === null && !s) { blocco().quota = +q[1]; continue }
      const aperta = cur && !cur.fatta;
      if (s && lin === null && !(nome && !/^(GOAL|GOL|NOGOL|NOGOAL|GG|NG)$/.test(s))) { if (aperta) { cur.scelta = s; if (/OVER|UNDER/.test(s)) cur.segno = s.toLowerCase(); cur.fatta = cur.linea !== null || SENZA.test(cur.testo); if (q) cur.quota = +q[1] } continue }
      const unisci = aperta && !(nome && NOME.test(cur.testo)) && !(lin !== null && cur.linea !== null) && !(ov && cur.segno) && (nome || lin !== null || ov || /^(E |SUBIT|COMMESS|FATT|IN PORTA|PORTA|TOTAL|SQUADRA|CASA|OSPITE|TEMPO|1T|2T|PRIMO|SECONDO|NELLO|SPECCHIO|GIOCATORE)/.test(t));
      if (unisci) { cur.testo += ' ' + t; cur.righe += ' ' + r0; cur.linea ??= lin; cur.segno ||= ov }
      else if (nome || lin !== null) { blocco(); cur = {testo: t, righe: r0, linea: lin, segno: ov, sopra: sola}; B.voci.push(cur) }
      else { if (!s && t.length > 2) sola = t; continue }
      if (q) cur.quota = +q[1];
      if (cur.linea !== null && cur.segno && NOME.test(cur.testo) && !/U\s*\/\s*[O0]/i.test(cur.righe)) cur.fatta = true;
      sola = '';
    }
    return {blocchi: out.filter(b => b.voci.length), totale};
  }

  // la statistica chiesta da una voce
  function statistica(t, giocatore) {
    const tempo = /\b1 ?T\b|1° ?T|PRIMO TEMPO|1° TEMPO/.test(t) ? 1 : /\b2 ?T\b|2° ?T|SECONDO TEMPO|2° TEMPO/.test(t) ? 2 : 0;
    if (/ASSIST|PARATE|FUORIGIOCO|PASSAGGI|CROSS/.test(t)) return null;
    if (/CORNER|ANGOL/.test(t)) return giocatore ? null : 'corner' + (tempo || '');
    if (tempo) return null;
    if (/FALL/.test(t)) { const s = /SUBIT/.test(t), f = /COMMESS|FATT/.test(t); return s && f || /SOMMA/.test(t) ? 'somma' : s ? 'subiti' : giocatore ? 'commessi' : 'falli' }
    if (/\bTIR[IO]\b/.test(t)) return /PORTA|SPECCHIO/.test(t) ? 'porta' : 'tiri';
    // "contrasti" su SNAI = tackle tentati, anche se la palla resta all'avversario (scelta di Andre del 27/12/2026, controllata su due sue giocate chiuse: 6 esiti su 6)
    if (/CONTRAST|TACKLE/.test(t)) return !giocatore ? null : /A TERRA/.test(t) ? 'terra' : /TENTAT/.test(t) ? 'tentati' : /VINT|RIUSCIT/.test(t) || !/CONTRAST/.test(t) ? 'tackle' : 'tentati';
    if (/CARTELLIN|AMMONI|GIALL/.test(t)) return giocatore ? 'gialli' : 'cartellini';
    if (giocatore) return null;
    if (/\bGG\b|\bNG\b|NO ?GOA?L/.test(t)) return 'gg';
    if (/ESITO|1X2|DOPPIA/.test(t)) return 'esito';
    if (/\bGOA?L\b|\bRETI\b/.test(t)) return 'gol';
    return null;
  }
  const VUOTE = new Set(('OVER UNDER SOMMA FALLI FALLO COMMESSI COMMESSO SUBITI SUBITO FATTI FATTO TIRI TIRO TOTALI TOTALE IN PORTA NELLO SPECCHIO CORNER CALCI CALCIO ANGOLO ANGOLI SQUADRA CASA OSPITE TRASFERTA TEMPO PRIMO SECONDO CONTRASTI CONTRASTO TACKLE TACKLES VINTI VINTO RIUSCITI RIUSCITO TENTATI TENTATO TERRA CARTELLINI CARTELLINO GIALLI GIALLO AMMONITO AMMONITI AMMONIZIONE AMMONIZIONI GOL GOAL NOGOL NOGOAL RETI ESITO FINALE DOPPIA CHANCE MATCH PARTITA NUMERO GIOCATORE PIU MENO ALMENO DI DEL DELLA DELLO DA NEL NELLA CON PER UN UNA LA LE IL LO GLI E O SI NO SARA GG NG ENTRAMBE SEGNANO SEGNA MARCATORE DUO COMBO TEMPI REGOLAMENTARI INCONTRO').split(' '));
  function chi(testo, rosa) { // rosa = [{id, nome, corto, l, undici}]
    const P = parole(testo.replace(/\bU ?[\/|] ?[O0]+\b/g, ' ')).filter(x => !VUOTE.has(x) && !/^\d+T?$/.test(x) && !/^[1X2]{2,3}$/.test(x));
    let best = null, b = 0;
    if (P.length) for (const g of rosa) {
      const N = parole(g.nome), cog = N.filter(x => x.length > 1), ini = N.filter(x => x.length === 1), C = parole(g.corto || '').filter(x => x.length > 1);
      let v = 0, resto = P.slice();
      for (const c of new Set([...cog, ...C])) { const i = resto.findIndex(y => uguali(c, y)); if (i >= 0) { v += resto[i] === c ? 10 : 8; resto.splice(i, 1) } else if (cog.includes(c)) v -= 4 }
      if (v < 6) continue;
      for (const i of ini) v += resto.some(y => y[0] === i) ? 4 : resto.length ? -4 : 0;
      if (g.undici) v += 1;
      if (v > b) { b = v; best = g }
    }
    return {giocatore: best, resto: P.filter(x => x.length >= 3)};
  }
  function interpreta(v, p, rosa) {
    const t = v.testo, P = parole(t), u = {righe: v.righe, linea: v.linea, segno: v.segno, quota: v.quota || null};
    let lato = /SQUADRA 1|SQUADRA CASA|\bCASA\b/.test(t) ? 'n' : /SQUADRA 2|OSPITE|TRASFERTA/.test(t) ? 'c' : null;
    if (!lato && p) { const a = squadraIn(p.casa, P), c = squadraIn(p.trasferta, P); if (!a !== !c) lato = a ? 'n' : 'c' }
    if (/MARCATOR|\bSEGNA\b/.test(t)) return {...u, errore: 'Per questa voce non ho i numeri.'};
    const s0 = statistica(t, false);
    let g = null;
    if (!lato || /AMMONI|SOMMA|SUBIT|COMMESS/.test(t)) {
      let x = chi(t, rosa); if (!x.giocatore && !x.resto.length && v.sopra && !/^corner|^gol|^esito|^gg/.test(s0 || '')) { const y = chi(v.sopra, rosa); if (y.giocatore) x = y }
      g = x.giocatore;
      if (!g && !lato && x.resto.length && !squadraIn(p?.casa || '-', P)) return {...u, errore: 'Non trovo questo giocatore nelle due rose.'};
      if (g) lato = g.l;
    }
    u.tipo = g ? 'giocatore' : lato ? 'squadra' : 'totale'; u.lato = lato; u.giocatore = g; u.voce = statistica(t, !!g);
    if (!u.voce || u.voce === 'somma' && !g || u.voce === 'subiti' && !g) return {...u, errore: 'Per questa voce non ho i numeri.'};
    if (u.voce === 'esito') { const e = (v.scelta || t.match(/\b(1X|X2|12|1|X|2)$/)?.[1] || ''); if (!/^(1X|X2|12|1|X|2)$/.test(e)) return {...u, errore: 'Non capisco quale esito.'}; return {...u, tipo: 'totale', scelta: e} }
    if (u.voce === 'gg') return {...u, tipo: 'totale', scelta: /^(NO|NOGOL|NOGOAL|NG)$/.test(v.scelta || '') || !v.scelta && /\bNG\b|NO ?GOA?L$/.test(t) ? 'no' : 'si'};
    if (u.voce === 'gialli' && u.linea === null) { u.linea = .5; u.segno = v.scelta === 'NO' ? 'under' : 'over' }
    if (u.linea === null) return {...u, errore: 'Manca il numero, per esempio 1.5.'};
    if (!u.segno) return {...u, errore: 'Manca over o under.'};
    return u;
  }
  return {blocchi, quotaTotale, interpreta, trovaPartita, statistica, chi, piatto};
})();
if (typeof module !== 'undefined') module.exports = LeggiGiocata;
// ==== La tua giocata: foto o testo, percentuale di ogni voce e di tutte insieme (richiesta di Andre, 26/12/2026) ====
PP.splice(2, 0, 'giocata');
const VOCI_GI = {commessi: 'falli fatti', subiti: 'falli subiti', somma: 'falli fatti e subiti', tiri: 'tiri', porta: 'tiri in porta', terra: 'contrasti a terra vinti', tackle: 'tackle vinti', tentati: 'contrasti (tackle tentati)', gialli: 'cartellini', corner: 'corner', corner1: 'corner nel primo tempo', corner2: 'corner nel secondo tempo', falli: 'falli fatti', cartellini: 'cartellini', gol: 'gol'};
const testoSicuro = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const perc = p => p > 0 && p < .01 ? 'meno dell\'1%' : Math.min(99, Math.round(p * 100)) + '%';
let giRisultato = null, giQuota = null, giConto = 0;

// ---- lettura della foto, tutta sul telefono: i file in ocr/ si scaricano solo la prima volta ----
let lettore = null;
const carattere = () => lettore ||= (async () => {
  if (!window.Tesseract) await new Promise((si, no) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = si; s.onerror = () => { s.remove(); no(Error('rete')) }; document.head.append(s) });
  const qui = new URL('ocr', document.baseURI).href, w = await Tesseract.createWorker('ita', 1, {workerPath: qui + '/worker.min.js', corePath: qui, langPath: qui, workerBlobURL: false, errorHandler: () => {}});
  await w.setParameters({tessedit_pageseg_mode: '6'});
  return w;
})().catch(x => { lettore = null; throw x });
async function leggiFoto(file) {
  const u = URL.createObjectURL(file), im = new Image(); im.src = u;
  try { await im.decode() } catch { throw Error('Non riesco ad aprire questa immagine. Prova con uno screenshot.') } finally { URL.revokeObjectURL(u) }
  const L = im.naturalWidth, H = im.naturalHeight, k = Math.min(L < 900 ? 1170 / L : 1, 1600 / Math.min(L, H), Math.sqrt(8e6 / (L * H)));
  const c = document.createElement('canvas'); c.width = Math.round(L * k); c.height = Math.round(H * k);
  const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, c.width, c.height);
  // in grigio e sempre scuro su chiaro: si legge molto meglio
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data; let s = 0;
  for (let i = 0; i < a.length; i += 4) s += a[i] = .3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2];
  const gira = s / (a.length / 4) < 128;
  for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = gira ? 255 - a[i] : a[i];
  x.putImageData(d, 0, 0);
  let w; try { w = await carattere() } catch { throw Error('Non riesco a scaricare il lettore. Controlla la connessione e riprova, oppure scrivi le voci qui sotto.') }
  return (await w.recognize(c)).data.text;
}

// ---- numeri delle ultime dieci ----
const IDX = {terra: g => g[0], commessi: g => g[4], subiti: g => g[5], somma: g => g[4] === null ? null : g[4] + g[5], tiri: g => g[8], porta: g => g[9], gialli: g => g[6] === null ? null : Math.min(1, g[6] + g[7])};
const sommaGara = (s, f) => { const G = s.giocatori.map(g => Calcolo.conta(g.g).gare); return s.avversari.map((_, i) => { const v = G.map(g => g[i]).filter(Array.isArray).map(f).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) : null }) };
function serie(s, voce, contro) { // contro = quanto ha concesso
  const c = contro ? '_subiti' : '', q = (k, i) => s.avversari.map(g => g[k + c]?.[i] ?? null);
  if (voce === 'tiri') return q('tiri', 0);
  if (voce === 'porta') return q('tiri', 1);
  if (/^corner/.test(voce)) return q('corner', +voce[6] || 0);
  if (voce === 'falli') return sommaGara(s, g => g[contro ? 5 : 4]);
  if (voce === 'cartellini') return contro ? null : sommaGara(s, g => g[6] === null ? null : g[6] + g[7]);
  if (voce === 'gol') return s.avversari.map(g => { const m = /^(\d+)-(\d+)/.exec(g.ris || ''); return m ? +m[!!g.casa !== !!contro ? 1 : 2] : null });
}
const attesaDi = (a, l, voce) => {
  // i falli concessi si contano da quelli subiti, che sono il 5% in meno di quelli fischiati (mani, proteste)
  const o = l === 'n' ? 'c' : 'n', coppie = (s, v, gira) => (v || []).map((x, i) => [x, s.avversari[i].casa !== gira]).filter(x => x[0] !== null).map(([x, c]) => [gira && voce === 'falli' ? x * 1.052 : x, c]), f = coppie(a[l], serie(a[l], voce), false);
  return f.length < 3 ? null : Giocata.attesa(voce, f, coppie(a[o], serie(a[o], voce, true), true), l === 'n');
};
const RUOLO = {Difensori: 'D', Centrocampisti: 'C', Attaccanti: 'A'};
const versoLinea = u => u.segno === 'under' ? x => x < u.linea : x => x > u.linea;
// aggiunge a una voce letta: p = probabilità, righe = [{chi, v, si}], note
function calcolaVoce(u, a, T) {
  const giu = u.segno === 'under', o = {...u, note: []}, verso = p => giu ? 1 - p : p, cosa = `${giu ? 'meno' : 'più'} di ${String(u.linea).replace('.', ',')} ${VOCI_GI[u.voce]}`, si = versoLinea(u);
  if (u.tipo === 'giocatore') {
    const s = a[u.lato], g = s.giocatori.find(x => x.id === u.giocatore.id), gare = Calcolo.conta(g.g).gare;
    const diTackle = /^(tackle|tentati)$/.test(u.voce), tk = (i, n) => { const P = T[s.avversari[i]?.url?.split('mid=')[1]]; return P ? (P[g.id] || [0, 0])[n] : null };
    const v = gare.map((m, i) => !Array.isArray(m) || m[0] === null && m[4] === null ? null : diTackle ? tk(i, u.voce === 'tentati' ? 1 : 0) : IDX[u.voce](m)), ok = v.filter(x => x !== null);
    o.titolo = g.nome; o.cosa = u.voce === 'gialli' ? (giu ? 'non prende cartellini' : 'prende un cartellino') : cosa; o.sq = s;
    if (g.reparto === 'Portieri') return {...o, errore: 'Per i portieri non faccio stime.'};
    if (!ok.length && diTackle && gare.some(m => Array.isArray(m) && m[0] !== null)) return {...o, errore: 'Non riesco a leggere i tackle delle sue ultime partite. Riprova tra poco.'};
    if (!ok.length) return {...o, errore: 'Non ha giocato nelle ultime dieci partite lette.'};
    const dentro = s.undici.includes(g.id);
    o.p = verso(Giocata.giocatore(u.voce, ok, RUOLO[g.reparto] || 'C', u.linea, dentro)); o.righe = [{v, si}]; o.media = Giocata.media(ok);
    // tentati e vinti insieme (richiesta di Andre): conta la voce giocata, l'altro numero è per confronto
    if (diTackle) { const n = u.voce === 'tentati' ? 0 : 1, w = v.map((x, i) => x === null ? null : tk(i, n)); o.altri = {nome: n ? 'Tackle tentati' : 'Di questi, tackle vinti', v: w, media: Giocata.media(w.filter(x => x !== null))} }
    if (!dentro) o.note.push(s.fonte === 'ufficiale' ? 'Non è tra gli undici ufficiali: può entrare solo dalla panchina.' : 'Non è tra gli undici previsti.');
    if (g.assenza) o.note.push('È segnalato assente: ' + testoSicuro(g.assenza) + '.');
    if (ok.length < 4) o.note.push(`Pochi dati: ${ok.length === 1 ? 'una sola partita' : ok.length + ' partite'}.`);
    if (dentro) {
      const e = a[u.lato === 'n' ? 'c' : 'n'], P = [s, e].map(x => Calcolo.posizioni(x.modulo)), k = Giocata.CONTRO[u.voce]?.[0], conta = {commessi: g => g[4], subiti: g => g[5], somma: IDX.somma, perse: g => g[0] === null ? null : g[1] - g[0]}[k];
      const Z = k && Giocata.zona(u.voce, P[0][s.undici.indexOf(g.id)], e.undici.map((id, i) => { const x = e.giocatori.find(y => y.id === id); return x && {g: x, pos: P[1][i], ruolo: RUOLO[x.reparto], valori: Calcolo.conta(x.g).gare.filter(Array.isArray).map(conta).filter(Number.isFinite)} }).filter(x => x && x.ruolo));
      if (Z?.chi.length) {
        const prima = o.p; o.p = verso(Giocata.giocatore(u.voce, ok, RUOLO[g.reparto] || 'C', u.linea, true, Z.fattore));
        const [x, y] = [prima, o.p].map(v => Math.round(v * 100)), fa = {commessi: 'falli fatti', subiti: 'falli subiti', somma: 'falli fatti e subiti', perse: 'contrasti persi'}[k];
        o.zona = {chi: Z.chi.map(c => ({nome: c.g.nome, v: c.valori.length ? z(Giocata.media(c.valori)) : 'n.d.'})), fa, frase: x === y ? `Non spostano la percentuale: resta ${y}%.` : `La percentuale ${y > x ? 'sale' : 'scende'} da ${x}% a <b>${y}%</b>.`};
      }
    }
    return o;
  }
  if (u.tipo === 'squadra') {
    const s = a[u.lato], v = serie(s, u.voce), mu = attesaDi(a, u.lato, u.voce);
    o.titolo = s.nome; o.cosa = cosa; o.sq = s;
    if (mu === null) return {...o, errore: 'Mancano i numeri di questa squadra.'};
    return {...o, p: verso(Giocata.squadra(u.voce, mu, u.linea)), righe: [{v, si}], media: Giocata.media(v.filter(x => x !== null))};
  }
  const voce = /esito|gg/.test(u.voce) ? 'gol' : u.voce, A = attesaDi(a, 'n', voce), B = attesaDi(a, 'c', voce);
  o.titolo = 'Tutta la partita';
  if (A === null || B === null) return {...o, titolo: 'Tutta la partita', errore: 'Mancano i numeri delle squadre.'};
  let f;
  if (u.voce === 'esito') { f = (i, j) => u.scelta.includes(i > j ? '1' : i === j ? 'X' : '2'); o.titolo = 'Esito'; o.cosa = {1: 'vince ' + a.n.nome, X: 'pareggio', 2: 'vince ' + a.c.nome, '1X': a.n.nome + ' non perde', X2: a.c.nome + ' non perde', 12: 'non finisce pari'}[u.scelta] }
  else if (u.voce === 'gg') { f = (i, j) => (i > 0 && j > 0) === (u.scelta === 'si'); o.cosa = u.scelta === 'si' ? 'segnano tutte e due' : 'non segnano tutte e due' }
  else { f = (i, j) => si(i + j); o.cosa = cosa }
  if (u.voce === 'falli') o.note2 = 'I falli degli avversari sono contati da quelli subiti: può mancarne qualcuno.';
  o.p = /esito|gg/.test(u.voce) ? Giocata.coppia('gol', A, B, f, 15) : verso(Giocata.totale(u.voce, A, B, u.linea));
  o.righe = ['n', 'c'].map(l => { const x = serie(a[l], voce), y = serie(a[l], voce, true); return y && {chi: a[l], v: x.map((n, i) => n === null || y[i] === null ? null : voce === 'gol' ? n + '-' + y[i] : n + y[i]), ok: x.map((n, i) => l === 'n' ? f(n, y[i]) : f(y[i], n))} }).filter(Boolean);
  return o;
}

async function analizzaGiocata(testo) {
  const n = ++giConto, PG = cal.leghe.flatMap(l => l.giornate.flatMap(g => g.partite.filter(p => p.analisi).map(p => ({...p, k: l.chiave})))), r = LeggiGiocata.blocchi(testo, PG), out = [];
  for (const b of r.blocchi) {
    const p = b.partita; if (!p) { out.push({nome: b.nome, voci: b.voci}); continue }
    let a, T = {};
    try { lette[p.k] ||= dati(p.k); a = (await lette[p.k])[p.id] } catch (x) { delete lette[p.k]; throw x }
    if (!a) { out.push({nome: p.casa + ' - ' + p.trasferta, voci: b.voci}); continue }
    a = structuredClone(a); for (const l of LL) a[l].avversari ||= [];
    if (/TACKLE|CONTRAST/i.test(testo)) T = await dati('tackle-' + p.k).catch(() => ({}));
    const rosa = LL.flatMap(l => a[l].giocatori.map(g => ({id: g.id, nome: g.nome, corto: g.corto, l, undici: a[l].undici.includes(g.id)})));
    out.push({p, a, voci: b.voci.map(v => { const u = LeggiGiocata.interpreta(v, p, rosa); return u.errore ? u : calcolaVoce(u, a, T) })});
  }
  if (n !== giConto) return;
  giRisultato = {out}; giQuota = LeggiGiocata.quotaTotale(r); disegnaGiocata();
}
const casella = (x, ok) => x === null || x === undefined ? '<i class="no" aria-label="non c\'è il dato">–</i>' : `<i${ok ? ' class="si"' : ''}>${x}</i>`;
function voceGi(o) {
  if (o.errore) return `<div class="gi-v"><div class="gi-cima"><div><b>${o.titolo ? testoSicuro(o.titolo) : 'Non calcolata'}</b><small>${testoSicuro(o.righe && typeof o.righe === 'string' ? o.righe : o.cosa || '')}</small></div><strong class="nd">?</strong></div><p class="gi-err">${o.errore}</p></div>`;
  const R = o.righe.map(r => { const ok = r.ok || r.v.map(x => x !== null && r.si(x)), n = r.v.filter(x => x !== null).length, k = r.v.filter((x, i) => x !== null && ok[i]).length; return `<div class="gi-r"><span>${r.chi ? testoSicuro(r.chi.nome) + ': ' : ''}uscita ${k} su ${n}${o.media !== undefined ? `, media ${z(o.media)}` : ''}</span><div class="gi-c">${r.v.map((x, i) => casella(x, ok[i])).join('')}</div></div>` }).join('');
  return `<div class="gi-v"><div class="gi-cima"><div><b>${o.sq ? sq(testoSicuro(o.titolo), o.sq.colori) : o.titolo}</b><small>${testoSicuro(o.cosa)}</small></div><strong>${perc(o.p)}</strong></div>${R}${o.altri ? `<div class="gi-r gi-altri"><span>${o.altri.nome}, media ${z(o.altri.media)}</span><div class="gi-c">${o.altri.v.map(x => casella(x)).join('')}</div></div>` : ''}${o.zona ? `<div class="gi-z"><span>Avversari nella sua zona, ${o.zona.fa} a gara</span><ul>${o.zona.chi.map(c => `<li>${testoSicuro(c.nome)} <b>${c.v}</b></li>`).join('')}</ul><p>${o.zona.frase}</p></div>` : ''}${o.note2 ? `<p class="tenue">${o.note2}</p>` : ''}${o.note.map(x => `<p class="gi-err">${x}</p>`).join('')}</div>`;
}
function confrontoQuota(p) {
  if (!giQuota || giQuota <= 1) return 'Scrivi la quota per il confronto.';
  const q = 1 / giQuota, r = p / q;
  return `Una quota di ${String(giQuota.toFixed(2)).replace('.', ',')} corrisponde al <b>${perc(q)}</b>. ` + (r < .9 ? 'Per i numeri è meno probabile di quanto dice la quota.' : r > 1.1 ? 'Per i numeri è più probabile di quanto dice la quota.' : 'I numeri sono in linea con la quota.');
}
function disegnaGiocata() {
  const box = $('gi-esito'); if (!giRisultato) { box.innerHTML = ''; return }
  const {out} = giRisultato, V = out.flatMap(b => b.p ? b.voci : b.voci.map(() => ({errore: 1}))), buone = V.filter(v => !v.errore), male = V.length - buone.length;
  if (!V.length) { box.innerHTML = '<div class="car"><h2>Non ho riconosciuto nessuna voce</h2><p>Controlla il testo qui sopra: serve il nome delle due squadre, poi una voce per riga, per esempio "Iwobi over 0.5 falli commessi".</p></div>'; return }
  const p = buone.reduce((t, v) => t * v.p, 1), debole = buone.slice().sort((a, b) => a.p - b.p)[0];
  const stessi = buone.some((v, i) => v.giocatore && buone.some((w, j) => j < i && w.giocatore?.id === v.giocatore.id));
  box.innerHTML = (buone.length ? `<div class="car gi-tot"><h2>${V.length === 1 ? 'La tua voce' : buone.length === V.length ? `Tutte e ${V.length} insieme` : `${buone.length} ${buone.length === 1 ? 'voce' : 'voci'} su ${V.length}`}</h2><div class="gi-num"><strong>${p < .01 ? '&lt;1%' : perc(p)}</strong><span>${p >= .95 ? 'quasi sempre' : p < .005 ? 'meno di 1 volta su 200' : `circa 1 volta su ${String(1 / p < 3 ? (1 / p).toFixed(1) : Math.round(1 / p)).replace('.', ',')}`}</span></div>`
    + (male ? `<p class="gi-err">${male === 1 ? 'Una voce non è nel conto' : male + ' voci non sono nel conto'}: la percentuale vera è più bassa e non la confronto con la quota.</p>` : `<label class="gi-q">Quota <input id="gi-quota" inputmode="decimal" autocomplete="off" value="${giQuota ? String(giQuota.toFixed(2)).replace('.', ',') : ''}" placeholder="2,70"></label><p id="gi-conf">${confrontoQuota(p)}</p>`)
    + (buone.length > 1 ? `<p>La voce più debole: <b>${testoSicuro(debole.titolo)}</b>, ${testoSicuro(debole.cosa)}, ${perc(debole.p)}.</p>` : '') + (stessi ? '<p class="tenue">Ci sono più voci sullo stesso giocatore, quindi il totale è approssimato.</p>' : '') + '</div>' : '')
    + out.map(b => b.p ? `<div class="car gi-p"><button class="di" data-n="${b.p.id}">${testoSicuro(b.p.casa)} - ${testoSicuro(b.p.trasferta)}, ${quando(b.p.data).replace('<br>', ' alle ')}</button>${b.voci.map(voceGi).join('')}</div>` : `<div class="car gi-p"><b>${b.nome ? testoSicuro(b.nome) : 'Partita non trovata'}</b><p class="gi-err">${b.nome ? 'Non è tra le partite che ho letto' : 'Scrivi i nomi delle due squadre nella prima riga'}: ${b.voci.length === 1 ? 'una voce non calcolata' : b.voci.length + ' voci non calcolate'}.</p></div>`).join('')
    + '<p class="tenue gi-leg">Ogni casella è una partita, dalla più recente. È scura quando la voce sarebbe uscita.</p>';
}
async function avviaGiocata() {
  const t = $('gi-testo').value; if (!t.trim()) return dico('Scegli una foto o scrivi la giocata.');
  $('gi-vai').disabled = true;
  try { await analizzaGiocata(t); memoria.scrivi('giocata', t); $('gi-esito').scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}) } catch (x) { dico(x.message) }
  $('gi-vai').disabled = false;
}
// dal testo letto nella foto restano solo le righe utili, da correggere a mano se serve
function ripulisci(t) {
  const PG = cal.leghe.flatMap(l => l.giornate.flatMap(g => g.partite)), r = LeggiGiocata.blocchi(t, PG), q = LeggiGiocata.quotaTotale(r);
  if (!r.blocchi.length) return t.trim();
  return r.blocchi.map(b => [b.partita ? b.partita.casa + ' - ' + b.partita.trasferta : b.nome || '', ...b.voci.map(v => { const s = v.righe.replace(/\s+/g, ' ').trim(), o = v.scelta || v.segno?.toUpperCase(); return (v.sopra && !/[A-Z]{3}.*(FALL|TIR|CONTR|TACK|CART)/i.test(s) ? v.sopra + ' ' : '') + (/\bU\s*[\/|]\s*[O0]+/i.test(s) && v.segno ? s.replace(/\bU\s*[\/|]\s*[O0]+/i, v.segno.toUpperCase()) : o && !new RegExp('\\b' + o + '\\b', 'i').test(s) ? s + ' ' + o : s) + (v.quota ? ' ' + v.quota.toFixed(2) : '') })].filter(Boolean).join('\n')).join('\n') + (q ? '\nQuota totale ' + q.toFixed(2) : '');
}
$('gi-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const st = t => $('gi-stato').textContent = t, normale = 'La foto resta sul tuo telefono: non viene inviata a nessuno.';
  $('gi-file').disabled = true; $('gi-foto').classList.add('legge'); $('gi-foto-t').textContent = 'Leggo la foto…'; st(lettore ? normale : 'La prima volta scarico il lettore, circa 4 MB.');
  try { const t = await leggiFoto(f); $('gi-testo').value = ripulisci(t); st('Ho scritto qui sotto quello che ho letto: se qualcosa non va, correggilo e tocca Analizza.'); altezza(); await avviaGiocata() }
  catch (x) { st(x.message) }
  $('gi-file').disabled = false; $('gi-foto').classList.remove('legge'); $('gi-foto-t').textContent = 'Scegli un\'altra foto';
});
const altezza = () => { const t = $('gi-testo'); t.style.height = 'auto'; t.style.height = Math.min(420, t.scrollHeight + 4) + 'px' };
$('gi-testo').addEventListener('input', altezza);
$('gi-vai').onclick = avviaGiocata;
$('gi-via').onclick = () => { $('gi-testo').value = ''; giRisultato = giQuota = null; giConto++; memoria.togli('giocata'); disegnaGiocata(); altezza(); $('gi-stato').textContent = 'La foto resta sul tuo telefono: non viene inviata a nessuno.' };
document.addEventListener('input', e => { if (e.target.id === 'gi-quota') { giQuota = parseFloat(e.target.value.replace(',', '.')) || null; $('gi-conf').innerHTML = confrontoQuota(giRisultato.out.flatMap(b => b.voci).reduce((t, v) => t * v.p, 1)) } });
const paginaSenzaGiocata = pagina;
pagina = async p => { await paginaSenzaGiocata(p); if (!$('p-giocata').hidden && !$('gi-testo').value) { const t = memoria.leggi('giocata'); if (t) { $('gi-testo').value = t; altezza() } } };
// ==== LIVE: statistiche delle partite in corso, lette dal telefono da Diretta.it senza chiavi (scelta di Andre, 26/12/2026) ====
// Due letture: la fotografia della partita (epmsd, può avere qualche minuto) e gli aggiornamenti arrivati dopo (epmsu). I corner lì non ci sono.
PP.splice(2, 0, 'live');
const lvTackle = {}; // tackle delle ultime dieci, per le medie
const LV_U = 'https://400.ds.lsapp.eu/pq_graphql?_hash=', lvStato = {}; // {id: {S, sq, base, fase, min, letto, errore}}
let lvScelta = null, lvVista = 'giocata', lvVoce = 'tentati', lvTimer = 0, lvGiro = 0, lvVoci = {};
const LV_VOCI = {tentati: ['Contrasti', 'Contrasti (tackle tentati)'], commessi: ['Falli fatti', 'Falli fatti', 4], subiti: ['Falli subiti', 'Falli subiti', 5], tiri: ['Tiri', 'Tiri', 8], porta: ['In porta', 'Tiri in porta', 9], gialli: ['Cartellini', 'Cartellini', 6], terra: ['Duelli a terra', 'Duelli a terra vinti', 0]};
// inizio più 2 ore e mezza: poi la partita esce dalla lista
const lvGare = () => cal.leghe.flatMap(l => l.giornate.flatMap(g => g.partite.filter(p => p.analisi).map(p => ({...p, k: l.chiave, lega: l.nome})))).filter(p => { const t = Date.now() / 1000 - p.quando; return t > -60 && t < 9000 }).sort((a, b) => a.quando - b.quando || (a.casa < b.casa ? -1 : 1));
async function lvJson(q) { const r = await fetch(LV_U + q, {cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer'}); if (!r.ok) throw Error('live ' + r.status); return (await r.json()).data }
const lvMinuto = V => Math.max(0, ...V.filter(e => e.typeId === 'MATCH_MINUTES_PLAYED_LIVE' || e.typeId === 'MATCH_MINUTES_PLAYED').map(e => +e.value || 0));
async function lvLeggi(id) {
  const s = lvStato[id] ||= {S: {}, sq: {}, base: 0, fase: 1, min: 0};
  if (s.leggo || s.fase === 3 && s.letto) return;
  s.leggo = true;
  try {
    // le squadre dei giocatori non cambiano: si leggono una volta, e di nuovo se entra qualcuno che manca
    const nuova = Date.now() - s.base > 240e3 || Date.now() - (s.letto || 0) > 120e3;
    const [chi, base, agg, poss] = await Promise.all([Object.keys(s.sq).length && !s.manca ? null : lvJson(`epmsse&eventId=${id}&projectId=400`), nuova ? lvJson(`epmsd&eventId=${id}&providerId=7`) : null, lvJson(`epmsu&eventId=${id}&providerId=7`), id === lvScelta ? lvJson(`dsosu&eventId=${id}&projectId=400`).catch(() => null) : null]);
    if (chi) for (const g of chi.findEventPMSById?.players || []) s.sq[g.participant?.id] = [g.teamId, g.participant?.name];
    if (chi) s.casa = chi.findEventPMSById?.teams?.find(t => t.side === 'HOME')?.id;
    const metti = (S, V) => { for (const e of V) (S[e.typeId] ||= {})[e.playerId] = parseFloat(e.value) || 0 };
    const b = base?.findEventPMSById, u = agg?.findEventPMSUpdateById, VB = b?.stats?.entries || [], VU = u?.statsEntries || [];
    // i server non sono tutti allo stesso secondo: una lettura più vecchia di quella già mostrata si salta
    const m = Math.max(lvMinuto(VB), lvMinuto(VU));
    if (m >= s.min) {
      if (b) { s.S = {}; metti(s.S, VB); s.base = Date.now() }
      metti(s.S, VU); s.min = m;
    }
    const f = Math.max(b?.eventCurrentStage?.eventStageTypeForLivenessEvaluation || 0, u?.eventCurrentStage?.eventStageTypeForLivenessEvaluation || 0);
    if (f) s.fase = f;
    s.manca = Object.keys(s.S.FOULS_COMMITTED || {}).some(g => !s.sq[g]);
    const P = poss?.findEventById?.updateSummaryOddsStats?.map(q => q.updateStats?.flatMap(x => x.values).find(x => x.type === 'ball_possession')?.label);
    if (P?.length === 2 && P.every(Boolean)) s.poss = P;
    s.letto = Date.now(); s.errore = false;
  } catch { s.errore = true }
  s.leggo = false;
}
const lvV = (s, k, g) => s.S[k]?.[g] || 0;
const lvDi = (s, g, voce) => voce === 'somma' ? lvV(s, 'FOULS_COMMITTED', g) + lvV(s, 'FOULS_SUFFERED', g) : voce === 'gialli' ? Math.min(1, lvV(s, 'CARDS_YELLOW', g) + lvV(s, 'CARDS_RED', g)) : lvV(s, {commessi: 'FOULS_COMMITTED', subiti: 'FOULS_SUFFERED', tiri: 'SHOTS_TOTAL', porta: 'SHOTS_ON_TARGET', terra: 'DUELS_GROUND_WON', tackle: 'TACKLES_WON', tentati: 'TACKLES_TOTAL'}[voce], g);
const lvRosa = (s, l) => Object.keys(s.S.FOULS_COMMITTED || {}).filter(g => s.sq[g] && (s.sq[g][0] === s.casa) === (l === 'n'));
const lvSomma = (s, l, k) => lvRosa(s, l).reduce((t, g) => t + lvV(s, k, g), 0);
const lvGol = (s, l) => lvSomma(s, l, 'GOALS') + lvSomma(s, l === 'n' ? 'c' : 'n', 'GOALS_OWN');
const lvSquadra = (s, l, voce) => ({tiri: () => lvSomma(s, l, 'SHOTS_TOTAL'), porta: () => lvSomma(s, l, 'SHOTS_ON_TARGET'), falli: () => lvSomma(s, l, 'FOULS_COMMITTED'), cartellini: () => lvSomma(s, l, 'CARDS_YELLOW') + lvSomma(s, l, 'CARDS_RED'), gol: () => lvGol(s, l)})[voce]?.() ?? null;
const lvPronta = s => s && Object.keys(s.S.FOULS_COMMITTED || {}).length > 0;

// ---- la giocata salvata, voce per voce ----
async function lvGiocata(p, a, T) {
  const t = memoria.leggi('giocata') || ''; if (lvVoci.t === t && lvVoci.id === p.id && lvVoci.letto === cal.letto) return lvVoci.v;
  const PG = cal.leghe.flatMap(l => l.giornate.flatMap(g => g.partite)), rosa = LL.flatMap(l => a[l].giocatori.map(g => ({id: g.id, nome: g.nome, corto: g.corto, l, undici: a[l].undici.includes(g.id)})));
  const v = LeggiGiocata.blocchi(t, PG).blocchi.filter(b => b.partita?.id === p.id).flatMap(b => b.voci).map(x => { const u = LeggiGiocata.interpreta(x, p, rosa); return u.errore ? u : calcolaVoce(u, a, T) });
  lvVoci = {t, id: p.id, letto: cal.letto, v}; return v;
}
// stato = presa, persa, corso, nd
function lvEsito(o, s) {
  const fine = s.fase === 3;
  if (!o.voce || /^corner/.test(o.voce)) return {stato: 'nd', testo: o.voce ? 'non in diretta' : 'non letta'};
  if (/esito|gg/.test(o.voce)) {
    const [i, j] = LL.map(l => lvGol(s, l)), si = o.voce === 'gg' ? (i > 0 && j > 0) === (o.scelta === 'si') : o.scelta.includes(i > j ? '1' : i === j ? 'X' : '2'), certo = o.voce === 'gg' && i > 0 && j > 0;
    return fine || certo ? {stato: si ? 'presa' : 'persa'} : {stato: 'corso', testo: si ? 'per ora sì' : 'per ora no'};
  }
  const x = o.tipo === 'giocatore' ? lvDi(s, o.giocatore.id, o.voce) : o.tipo === 'squadra' ? lvSquadra(s, o.lato, o.voce) : (() => { const v = LL.map(l => lvSquadra(s, l, o.voce)); return v.includes(null) ? null : v[0] + v[1] })();
  if (x === null) return {stato: 'nd', testo: 'non in diretta'};
  if (o.segno === 'under') { const max = Math.floor(o.linea); return x > o.linea ? {stato: 'persa', x, su: max, sotto: 1} : fine ? {stato: 'presa', x, su: max, sotto: 1} : {stato: 'corso', x, su: max, sotto: 1, testo: x === max ? 'al limite' : `ancora ${max - x}`} }
  const su = Math.floor(o.linea) + 1;
  return x >= su ? {stato: 'presa', x, su} : fine ? {stato: 'persa', x, su} : {stato: 'corso', x, su, testo: su - x === 1 ? 'manca 1' : 'mancano ' + (su - x)};
}
function lvHtmlGiocata(V, s) {
  if (!V.length) return '<div class="car"><h2>La tua giocata</h2><p>Non c\'è una giocata su questa partita. Analizzala nella sezione Giocata e qui la segui in diretta.</p><button class="primo" data-vai="giocata">Vai a Giocata</button></div>';
  const E = V.map(o => [o, lvEsito(o, s)]), n = k => E.filter(e => e[1].stato === k).length;
  return `<div class="car"><h2>La tua giocata</h2><p class="lv-s"><b>${n('presa')}</b> ${n('presa') === 1 ? 'voce presa' : 'voci prese'} su ${V.length}${n('persa') ? `, <b>${n('persa')}</b> ${n('persa') === 1 ? 'persa' : 'perse'}` : ''}</p>` + E.map(([o, e]) => `<div class="lv-v ${e.stato}"><div class="lv-c"><div><b>${o.sq ? sq(testoSicuro(o.titolo), o.sq.colori) : testoSicuro(o.titolo || 'Voce')}</b><small>${testoSicuro(o.cosa || o.righe || '')}</small></div><span class="lv-e">${e.stato === 'presa' ? '✓ presa' : e.stato === 'persa' ? '✕ persa' : e.testo}</span></div>${e.x === undefined ? '' : `<div class="lv-b"><i style="width:${Math.min(100, e.su ? e.x / e.su * 100 : e.x ? 100 : 0)}%"></i></div><div class="lv-n">${e.sotto ? `${e.x}, massimo ${e.su}` : `${e.x} di ${e.su}`}${o.voce === 'tentati' && o.giocatore ? `, tackle vinti ${lvV(s, 'TACKLES_WON', o.giocatore.id)}` : ''}</div>`}</div>`).join('') + '</div>';
}
const lvMediaTackle = (q, g, T) => { const v = Calcolo.conta(g.g).gare.map((m, i) => { const P = T[q.avversari?.[i]?.url?.split('mid=')[1]]; return Array.isArray(m) && m[0] !== null && P ? (P[g.id] || [0, 0])[1] : null }).filter(x => x !== null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : NaN };
function lvHtmlGiocatori(a, s, T) {
  const [, titolo, i] = LV_VOCI[lvVoce], R = LL.flatMap(l => lvRosa(s, l).filter(g => lvV(s, 'MATCH_MINUTES_PLAYED', g) || lvV(s, 'MATCH_MINUTES_PLAYED_LIVE', g)).map(id => { const g = a[l].giocatori.find(x => x.id === id), m = !g ? NaN : i === undefined ? lvMediaTackle(a[l], g, T) : Calcolo.conta(g.g).m(i); return {l, nome: g?.nome || s.sq[id][1], x: lvDi(s, id, lvVoce), t: lvV(s, 'DUELS_GROUND_TOTAL', id), w: lvV(s, 'TACKLES_WON', id), m} })).sort((p, q) => q.x - p.x || q.t - p.t || (p.nome < q.nome ? -1 : 1)), max = Math.max(1, ...R.map(r => r.x));
  return `<div class="lv-chips" role="group" aria-label="Statistica">${Object.entries(LV_VOCI).map(([k, v]) => `<button data-lv-voce="${k}" aria-pressed="${k === lvVoce}">${v[0]}</button>`).join('')}</div><div class="car"><h2>${titolo}</h2>${R.map(r => `<div class="lv-g"><span class="sq">${cr(a[r.l].colori)}<span>${testoSicuro(r.nome)}</span></span><div class="lv-b"><i style="width:${r.x / max * 100}%"></i></div><b>${r.x}</b><small>${lvVoce === 'terra' ? 'su ' + r.t + '<br>' : lvVoce === 'tentati' ? (r.w === 1 ? '1 vinto' : r.w + ' vinti') + '<br>' : ''}media ${z(r.m)}</small></div>`).join('')}</div>`;
}
function lvHtmlSquadre(a, s) {
  const col = Calcolo.barre(a.n.colori, a.c.colori), R = [['Tiri', 'SHOTS_TOTAL'], ['Tiri in porta', 'SHOTS_ON_TARGET'], ['Contrasti (tackle tentati)', 'TACKLES_TOTAL'], ['Tackle vinti', 'TACKLES_WON'], ['Duelli a terra vinti', 'DUELS_GROUND_WON'], ['Duelli aerei vinti', 'DUELS_AERIAL_WON'], ['Falli fatti', 'FOULS_COMMITTED'], ['Cartellini gialli', 'CARDS_YELLOW'], ['Cartellini rossi', 'CARDS_RED']].map(([n, k]) => [n, ...LL.map(l => lvSomma(s, l, k))]);
  if (s.poss) R.unshift(['Possesso', ...s.poss]);
  return `<div class="car"><h2>Le squadre</h2>${R.map(([n, x, y]) => { const t = (parseFloat(x) + parseFloat(y)) || 0; return `<div class="lv-t"><b>${x}</b><span>${n}</span><b>${y}</b><div class="lv-d">${t ? `<i style="width:${parseFloat(x) / t * 100}%;background:${col.n}"></i><i style="width:${parseFloat(y) / t * 100}%;background:${col.c}"></i>` : '<i class="zero"></i>'}</div></div>` }).join('')}<p class="tenue lv-n">I corner non sono disponibili in diretta.</p></div>`;
}
// la testata col punteggio: con "aperta" sì o no diventa un tasto che apre e chiude la partita
function lvScheda(p, aperta) {
  const s = lvStato[p.id], ok = lvPronta(s), tasto = aperta !== undefined, el = tasto ? 'button' : 'div';
  return `<${el} class="lv-tab"${tasto ? ` data-lv="${p.id}" aria-expanded="${aperta}"${aperta ? ' aria-controls="lv-aperta"' : ''}` : ''}><span class="sq${/\S{11}/.test(p.casa) ? ' lungo' : ''}">${cr(p.casa_colori)}${p.casa}</span><span class="lv-m"><span class="lv-p${s?.fase === 3 ? ' fine' : ''}">${ok ? s.fase === 3 ? 'Finita' : `<i></i>LIVE ${s.min}'` : 'In attesa'}</span><strong class="cond">${ok ? lvGol(s, 'n') + ' - ' + lvGol(s, 'c') : '–'}</strong></span><span class="sq${/\S{11}/.test(p.trasferta) ? ' lungo' : ''}">${cr(p.trasferta_colori)}${p.trasferta}</span>${tasto ? '<svg class="lv-f" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' : ''}</${el}>`;
}
async function lvDisegna() {
  if ($('p-live').hidden) return;
  const G = lvGare();
  if (!G.length) {
    const n = cal.leghe.flatMap(l => l.giornate.flatMap(g => g.partite)).filter(p => p.quando * 1000 > Date.now()).sort((a, b) => a.quando - b.quando)[0];
    $('lv-corpo').innerHTML = `<div class="car"><h2>Nessuna partita in corso</h2><p>${n ? `La prossima è <b>${n.casa} - ${n.trasferta}</b>, ${quando(n.data).replace('<br>', ' alle ')}.` : 'Le prossime partite arrivano con il prossimo aggiornamento.'}</p></div>`; return;
  }
  // una partita sola resta sempre aperta; con più partite ognuna è una scheda da toccare, aperta una alla volta
  const sola = G.length < 2; if (sola) lvScelta = G[0].id; else if (!G.some(p => p.id === lvScelta)) lvScelta = null;
  const p = G.find(x => x.id === lvScelta), s = p && lvStato[p.id], giro = ++lvGiro;
  if (!p) { $('lv-corpo').innerHTML = G.map(x => lvScheda(x, false)).join(''); return }
  let a; try { lette[p.k] ||= dati(p.k); a = (await lette[p.k])[p.id] } catch (x) { delete lette[p.k]; dico(x.message) }
  const T = await (lvTackle[p.k + cal.letto] ||= dati('tackle-' + p.k).catch(() => { delete lvTackle[p.k + cal.letto]; return {} }));
  if (!a || giro !== lvGiro) return;
  const V = lvPronta(s) ? await lvGiocata(p, a, T) : []; if (giro !== lvGiro) return;
  const ok = lvPronta(s), ora = s?.letto ? new Date(s.letto).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit', second: '2-digit'}) : '';
  const chipX = document.querySelector('.lv-chips')?.scrollLeft || 0, dentro = ''
    + (ok ? `<div class="seg lv-seg" role="group" aria-label="Vista">${[['giocata', 'Giocata'], ['giocatori', 'Giocatori'], ['squadre', 'Squadre']].map(([k, n]) => `<button data-lv-vista="${k}" aria-pressed="${k === lvVista}">${n}</button>`).join('')}</div>${lvVista === 'giocata' ? lvHtmlGiocata(V, s) : lvVista === 'giocatori' ? lvHtmlGiocatori(a, s, T) : lvHtmlSquadre(a, s)}` : `<div class="car"><p>${s?.errore ? 'Non riesco a leggere i dati in diretta. Riprovo tra poco.' : s?.letto ? 'I primi numeri arrivano pochi minuti dopo il fischio d\'inizio.' : 'Leggo i dati…'}</p></div>`)
    + (ora ? `<p class="tenue lv-ora" role="status">${s.errore ? 'Connessione persa, riprovo. ' : ''}Letto alle ${ora}${s.fase === 3 ? '' : ', si aggiorna da solo'}.</p>` : '');
  $('lv-corpo').innerHTML = sola ? lvScheda(p) + dentro : G.map(x => lvScheda(x, x === p) + (x === p ? `<div class="lv-dentro" id="lv-aperta">${dentro}</div>` : '')).join('');
  const c = document.querySelector('.lv-chips'); if (c) c.scrollLeft = chipX;
}
// si legge solo con la sezione aperta e lo schermo acceso: la partita scelta ogni 30 secondi, le altre ogni minuto
let lvPassi = 0;
async function lvBatti(subito) {
  clearTimeout(lvTimer); if ($('p-live').hidden || document.hidden || !cal) return;
  const G = lvGare(); if (subito) lvPassi = 0;
  await Promise.all(G.filter(p => p.id === lvScelta || lvPassi % 2 === 0).map(p => lvLeggi(p.id)));
  lvPassi++; await lvDisegna(); lvSegna();
  clearTimeout(lvTimer); if (!$('p-live').hidden && !document.hidden) lvTimer = setTimeout(lvBatti, 30e3);
}
const lvSegna = () => { const v = !!cal && lvGare().some(p => lvStato[p.id]?.fase !== 3 && Date.now() / 1000 - p.quando < 7200); $('n-live').classList.toggle('va', v) };
const paginaSenzaLive = pagina;
pagina = async p => { await paginaSenzaLive(p); lvSegna(); if (!$('p-live').hidden) { await lvDisegna(); lvBatti(true) } else clearTimeout(lvTimer) };
document.addEventListener('visibilitychange', () => { if (!document.hidden) lvBatti(true); else clearTimeout(lvTimer) });
setInterval(lvSegna, 60e3);
document.addEventListener('click', e => {
  const g = e.target.closest('[data-lv]'), v = e.target.closest('[data-lv-vista]'), k = e.target.closest('[data-lv-voce]');
  if (g) {
    const id = g.dataset.lv; lvScelta = lvScelta === id ? null : id;
    lvDisegna().then(() => { const t = document.querySelector(`[data-lv="${id}"]`); if (!t) return; t.focus({preventScroll: true}); if (lvScelta) t.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}) });
    if (lvScelta) lvBatti(true);
  }
  if (v) { lvVista = v.dataset.lvVista; lvDisegna() }
  if (k) { lvVoce = k.dataset.lvVoce; lvDisegna() }
});
addEventListener('hashchange', () => pagina(location.hash.slice(1)));
pagina(location.hash.slice(1));

// ==== solo per il sito proprio: app installabile, dati freschi al rientro ====
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
let controllo = Date.now();
async function rinfresca() {
  if (document.hidden || inCorso || !cal || Date.now() - controllo < 60e3) return;
  controllo = Date.now();
  const nuovo = await dati('calendario').catch(() => null);
  if (!nuovo || nuovo.letto === cal.letto) return;
  cal = nuovo; for (const k in lette) delete lette[k];
  if (!$('p-analisi').hidden && A && !corr) { const [s, u] = [an, sub]; await carica(A.file).then(() => { an = s; sub = u; note(); disegna(); dico('Dati aggiornati.') }).catch(() => {}) }
  else if (!$('p-inizio').hidden) disegnaProgramma();
  else if (!$('p-caldi').hidden) disegnaCaldi();
}
document.addEventListener('visibilitychange', rinfresca);
setInterval(rinfresca, 5 * 60e3);
// Invito a installare: Android offre un pulsante, su iPhone si passa da Condividi.
const installata = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
if (!installata) {
  const iphone = /iPhone|iPad/.test(navigator.userAgent), box = $('installa');
  if (iphone) { box.innerHTML = '<span>Per averla come app: <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>.</span>'; box.hidden = false }
  let invito;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invito = e; box.innerHTML = '<button class="primo" id="inst">Installa FOOTBRAIN</button>'; box.hidden = false; $('inst').onclick = async () => { invito.prompt(); await invito.userChoice; box.hidden = true } });
  addEventListener('appinstalled', () => box.hidden = true);
}

// ---- avvisi: il telefono crea un codice, chi gestisce l'app lo aggiunge all'elenco una volta sola ----
const CHIAVE = 'BE_vvNX-baS3Vj7DXClTW64ClBgieCFuldLNy83P1kMoqsgZ_1-f482Jsvozvygmu8GCP3YrENvs12x576XXRWk';
const daUrl = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const perUrl = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function avvisi() {
  const b = $('avvisi'), si = 'PushManager' in window && 'Notification' in window;
  if (!cal) return;
  if (!si) { b.innerHTML = `<h2>Avvisi</h2><p>${/iPhone|iPad/.test(navigator.userAgent) && !installata ? 'Prima aggiungi FOOTBRAIN alla schermata Home e aprila da lì.' : 'Questo browser non riceve avvisi.'}</p>`; return }
  b.innerHTML = `<h2>Avvisi della Serie A</h2><p>I duelli più caldi circa 4 ore prima della partita, e le formazioni ufficiali quando escono. Crea il codice e mandalo a chi ti ha dato l'app: serve una volta sola.</p><button class="primo" id="attiva">Attiva e crea il codice</button><div id="codice" hidden><textarea readonly rows="3" aria-label="Codice da mandare"></textarea><button id="manda">Manda il codice</button></div>`;
  $('attiva').onclick = async () => {
    const l = ['serie-a'];
    try {
      if (await Notification.requestPermission() !== 'granted') return dico('Gli avvisi sono bloccati. Attivali nelle impostazioni del telefono.');
      const r = await navigator.serviceWorker.ready, s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: daUrl(CHIAVE)});
      mostraCodice(s.endpoint, s.getKey('p256dh'), s.getKey('auth'), l);
    } catch { dico('Non riesco ad attivare gli avvisi. Riprova tra poco.') }
  };
}
function mostraCodice(e, p, a, l) {
  const t = 'FB1.' + perUrl(new TextEncoder().encode(JSON.stringify({e, p: perUrl(p), a: perUrl(a), l})));
  const c = $('codice'); c.hidden = false; c.querySelector('textarea').value = t;
  $('manda').onclick = async () => {
    try { if (navigator.share) return await navigator.share({text: t}); await navigator.clipboard.writeText(t); dico('Codice copiato.') }
    catch (x) { if (x.name !== 'AbortError') c.querySelector('textarea').select() }
  };
}
$('n-archivio').addEventListener('click', avvisi); if (location.hash === '#archivio') setTimeout(avvisi, 800);
const daAvviso = async id => { await dati('calendario').then(c => { cal = c; for (const k in lette) delete lette[k] }).catch(() => {}); if (id === 'caldi') vai('caldi'); else if (id) apri(id); else vai('inizio') };
navigator.serviceWorker?.addEventListener('message', e => { if (e.data && 'apri' in e.data) daAvviso(e.data.apri) });
{ const id = new URLSearchParams(location.search).get('apri'); if (id) { history.replaceState(null, '', location.pathname); daAvviso(id) } }
