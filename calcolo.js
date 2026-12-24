'use strict';
// Posizioni, duelli e medie. Nessun numero viene stimato: tutto parte
// dalle partite lette. Usato dalla finestra del programma e dalle prove.
const Calcolo = (() => {
  // Posizioni della squadra in alto, da destra a sinistra per ogni linea (x cresce verso destra dello schermo).
  const NOTI = {
    '4-2-3-1': [[13, 16], [37, 14.5], [63, 14.5], [87, 16], [34, 25], [66, 25], [15, 35.5], [50, 34.5], [85, 35.5], [50, 44.5]],
    '4-3-3': [[13, 16], [37, 14.5], [63, 14.5], [87, 16], [25, 27], [50, 25], [75, 27], [15, 40], [50, 43], [85, 40]],
    '4-4-2': [[13, 16], [37, 14.5], [63, 14.5], [87, 16], [13, 30], [37, 28], [63, 28], [87, 30], [36, 43], [64, 43]],
    '3-5-2': [[24, 15], [50, 15], [76, 15], [12, 34.5], [30, 28], [50, 21.5], [70, 28], [88, 34.5], [36, 43], [64, 43]],
    '3-4-2-1': [[24, 15], [50, 15], [76, 15], [12, 28], [37, 25], [63, 25], [88, 28], [33, 35.5], [67, 35.5], [50, 44.5]],
    '3-4-1-2': [[24, 15], [50, 15], [76, 15], [12, 28], [37, 24], [63, 24], [88, 28], [50, 34], [33, 43], [67, 43]],
    '3-4-3': [[24, 15], [50, 15], [76, 15], [12, 28], [37, 25.5], [63, 25.5], [88, 28], [15, 40], [50, 43], [85, 40]],
    '4-1-4-1': [[13, 15], [37, 13.5], [63, 13.5], [87, 15], [50, 23], [13, 34.5], [37, 32.5], [63, 32.5], [87, 34.5], [50, 44.5]],
    '4-3-1-2': [[13, 16], [37, 14.5], [63, 14.5], [87, 16], [25, 26], [50, 24], [75, 26], [50, 34], [33, 43], [67, 43]],
    '4-3-2-1': [[13, 16], [37, 14.5], [63, 14.5], [87, 16], [25, 26], [50, 24.5], [75, 26], [33, 35.5], [67, 35.5], [50, 44.5]],
    '4-4-1-1': [[13, 15], [37, 13.5], [63, 13.5], [87, 15], [13, 26], [37, 24], [63, 24], [87, 26], [50, 34.5], [50, 44.5]],
    '5-3-2': [[10, 20], [29, 14.5], [50, 14], [71, 14.5], [90, 20], [25, 29], [50, 27], [75, 29], [36, 43], [64, 43]],
    '5-4-1': [[10, 20], [29, 14.5], [50, 14], [71, 14.5], [90, 20], [13, 33], [37, 30], [63, 30], [87, 33], [50, 43.5]]
  };
  const X = {1: [50], 2: [34, 66], 3: [18, 50, 82], 4: [13, 37, 63, 87], 5: [10, 30, 50, 70, 90], 6: [8, 25, 42, 58, 75, 92]};
  const valido = m => /^[1-6](-[1-6]){1,4}$/.test(m) && m.split('-').reduce((a, b) => a + +b, 0) === 10;
  function posizioni(m) {
    if (NOTI[m]) return [[50, 5], ...NOTI[m]];
    const l = m.split('-').map(Number), out = [[50, 5]];
    l.forEach((n, i) => {
      const y = 15 + i * 29 / (l.length - 1);
      // le linee affollate vengono sfalsate per non far toccare i nomi
      X[n].forEach((x, k) => out.push([x, n >= 5 ? y + (k % 2 ? -2.6 : 2.6) : y]));
    });
    return out;
  }

  // Ogni casella vale (x, avanzamento). Un duello è buono se i due giocano sulla
  // stessa fascia e uno difende dove l'altro attacca. Si cerca la combinazione
  // migliore su tutti e dieci gli uomini di movimento.
  function accoppia(mn, mc) {
    const N = posizioni(mn).slice(1), C = posizioni(mc).slice(1).map(([x, y]) => [100 - x, y]);
    const costo = (a, b) => Math.abs(a[0] - b[0]) + 1.6 * Math.abs(a[1] + b[1] - 57);
    const K = 1 << 10, best = new Float64Array(K).fill(Infinity), da = new Int32Array(K);
    best[0] = 0;
    const conta = s => { let c = 0; for (; s; s &= s - 1) c++; return c };
    for (let s = 0; s < K; s++) {
      if (best[s] === Infinity) continue;
      const i = conta(s);
      if (i === 10) continue;
      for (let j = 0; j < 10; j++) if (!(s >> j & 1)) {
        const t = s | 1 << j, v = best[s] + costo(N[i], C[j]) ** 1.5;
        if (v < best[t]) { best[t] = v; da[t] = j }
      }
    }
    const out = [];
    for (let s = K - 1, i = 9; s; i--) { const j = da[s]; out.unshift([i + 1, j + 1, costo(N[i], C[j])]); s ^= 1 << j }
    return out.filter(d => d[2] <= 32).map(d => [d[0], d[1]]);
  }

  // ---- colori ----
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0)) };
  const chiaro = h => { const [r, g, b] = rgb(h); return .299 * r + .587 * g + .114 * b > 150 };
  function maglie(cn, cc) {
    const fai = (a, b, v) => [a, dist(a, b) < 40 ? (chiaro(a) ? '#1C1C1A' : '#FFFFFF') : b, chiaro(a) ? '#1C1C1A' : '#FFFFFF', v === 1 ? 1 : 0];
    const n = fai(cn.a, cn.b, cn.v);
    if (dist(cn.a, cc.a) >= 120) return [n, fai(cc.a, cc.b, cc.v)];
    // colori simili: chi gioca fuori casa cambia maglia
    const alt = ['#FFFFFF', cc.b, '#1C1C1A', '#F2C230'].find(x => dist(x, cn.a) >= 150);
    return [n, fai(alt, cc.a, 0)];
  }
  // Colori delle barre: quello più riconoscibile di ogni squadra, leggibile sul bianco.
  function barre(cn, cc) {
    const buoni = c => [c.a, c.b].filter(x => !chiaro(x)), n = buoni(cn)[0] || '#66675F';
    return {n, c: [...buoni(cc), '#1C8A4B', '#B5152B'].find(x => dist(x, n) >= 90)};
  }

  // ---- medie ----
  // Una gara diventa [terra vinti, totali, aerei vinti, totali, falli fatti, subiti,
  // gialli, rossi, tiri, in porta, cross riusciti, tentati]; null = dato mancante,
  // 'x' = non ha giocato. Le analisi della versione 1 hanno solo i primi sei valori.
  const gara = m => {
    if (m === 'x') return m;
    const [t, a, f, s, ...altri] = m === 'nd' ? [] : m.split(' '), due = v => v && v !== '-' ? v.split('/').map(Number) : [null, null];
    return [...due(t), ...due(a), f === undefined ? null : +f, s === undefined ? null : +s, ...due(altri[0]), ...due(altri[1]), ...due(altri[2])];
  };
  function conta(g) {
    const gare = g.map(gara), o = gare.filter(Array.isArray), v = i => o.map(m => m[i]).filter(x => x !== null);
    const t = i => v(i).reduce((s, x) => s + x, 0);
    return {gare, n: o.filter(m => m[0] !== null).length, t, m: i => t(i) / v(i).length, ha: i => v(i).length};
  }

  // Nomi unici sulle 22 maglie: in caso di omonimi torna l'iniziale, poi la squadra.
  function nomi(gn, gc) {
    const tutti = [...gn.map(g => [g, 0]), ...gc.map(g => [g, 1])], out = tutti.map(([g]) => g.corto || g.nome);
    const doppi = l => l.map((x, i) => l.some((y, j) => j !== i && x === y));
    doppi(out).forEach((d, i) => { if (d) out[i] = tutti[i][0].nome });
    doppi(out).forEach((d, i) => { if (d) out[i] += ` (${tutti[i][0].num || (tutti[i][1] ? 'F' : 'C')})` });
    doppi(out).forEach((d, i) => { if (d) out[i] += ' ' + (i + 1) });
    return [out.slice(0, 11), out.slice(11)];
  }

  // scelta = {n:{modulo,undici:[id]}, c:{...}, duelli:[[id n, id c]]}
  function proposta(an) {
    const s = {n: {modulo: an.n.modulo, undici: [...an.n.undici]}, c: {modulo: an.c.modulo, undici: [...an.c.undici]}};
    s.duelli = duelli(s);
    return s;
  }
  const duelli = s => accoppia(s.n.modulo, s.c.modulo).map(([i, j]) => [s.n.undici[i], s.c.undici[j]]);

  return {posizioni, valido, accoppia, maglie, barre, gara, conta, nomi, proposta, duelli, moduli: Object.keys(NOTI)};
})();
if (typeof module !== 'undefined') module.exports = Calcolo;
