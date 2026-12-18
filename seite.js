const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kinder) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
  e.append(...kinder);
  return e;
};
let D = [], z = { h: 0, s: 0, l: 0, m: 0 };

const aktuell = () => {
  const h = D[z.h], s = h.serien[z.s], l = s.linsen[z.l];
  return { h, s, l, m: l.momente[z.m] };
};
const hashSetzen = () => {
  const { h, s, l } = aktuell();
  history.replaceState(null, '', `#${h.id}/${s.id}/${l.id}/${z.m + 1}`);
};
const hashLesen = () => {
  const [hi, si, li, mi] = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } })().split('/');
  const h = Math.max(0, D.findIndex((x) => x.id === hi));
  const s = Math.max(0, D[h].serien.findIndex((x) => x.id === si));
  const l = Math.max(0, D[h].serien[s].linsen.findIndex((x) => x.id === li));
  const m = Math.min(4, Math.max(0, (parseInt(mi, 10) || 1) - 1));
  z = { h, s, l, m };
};

function zeichneHersteller() {
  $('hersteller').replaceChildren(...D.map((h, i) => {
    const linsen = h.serien.reduce((n, s) => n + s.linsen.length, 0);
    return el('button', { class: 'kachel', 'aria-current': String(i === z.h), onclick: () => { z = { h: i, s: 0, l: 0, m: 0 }; alles(); bühneZeigen(); } },
      el('img', { src: h.serien[0].linsen[0].momente[2].bild, alt: '', loading: 'lazy' }),
      el('div', { class: 'kachel__schild' }, el('b', {}, h.name),
        el('span', { class: 'kachel__zahl' }, `${linsen} Linsen · ${h.serien.length} ${h.serien.length === 1 ? 'Serie' : 'Serien'}`),
        el('span', { class: 'kachel__serien', title: h.serien.map((s) => s.serie).join(' · ') }, h.serien.map((s) => s.serie).join(' · '))));
  }));
}

function zeichneBild() {
  const { h, s, l, m } = aktuell();
  $('bild').src = m.bild;
  zoomSetzen();
  $('bild').alt = `${s.marke} ${s.serie} ${l.brennweite}, Moment: ${m.titel}`;
  $('momente').replaceChildren(...l.momente.map((x, i) =>
    el('button', { class: 'moment', role: 'tab', 'aria-selected': String(i === z.m), onclick: () => { z.m = i; zeichneBild(); hashSetzen(); } },
      el('img', { src: x.bild, alt: '', loading: 'lazy' }), el('span', {}, x.titel))));
  new Image().src = l.momente[(z.m + 1) % l.momente.length].bild;
}
let zoom = 1;
function zoomSetzen() {
  const [gx, gy] = aktuell().l.gesicht || [0.5, 0.5];
  const mitte = (g) => Math.min(1 - 0.5 / zoom, Math.max(0.5 / zoom, g));
  $('bild').style.transform = zoom === 1 ? '' : `scale(${zoom}) translate(${(0.5 - mitte(gx)) * 100}%, ${(0.5 - mitte(gy)) * 100}%)`;
  $('zoom').textContent = `${zoom * 100} %`;
  $('zoom').setAttribute('aria-pressed', String(zoom > 1));
}
$('zoom').onclick = () => { zoom = zoom === 4 ? 1 : zoom * 2; zoomSetzen(); };

function zeichneKarte() {
  const { h, s, l } = aktuell();
  $('titel').textContent = h.name === s.marke ? `${s.marke} ${s.serie}` : `${h.name} / ${s.marke}`;
  $('titel').textContent = $('titel').textContent.replace(/-/g, '‑');
  $('w-brennweite').textContent = l.brennweite;
  $('w-blende').textContent = l.blende;
  $('w-video').replaceChildren(l.vimeo ? el('a', { href: l.vimeo, target: '_blank', rel: 'noopener' }, '▶ Auf Vimeo') : 'folgt');

  const reihen = [];
  h.serien.forEach((se, si) => {
    reihen.push(el('div', { class: 'linse__gruppe' }, `${se.marke} ${se.serie}`));
    se.linsen.forEach((li, lj) => reihen.push(el('button', {
      class: 'linse', 'aria-current': String(si === z.s && lj === z.l),
      onclick: () => { z.s = si; z.l = lj; zeichneBild(); zeichneKarte(); hashSetzen(); },
    }, el('span', {}, li.brennweite), el('small', {}, li.blende))));
  });
  $('linsen').replaceChildren(...reihen);

  const fakt = (t, v, breit) => v ? [el('div', { class: breit ? 'breit' : '' }, el('dt', {}, t), el('dd', {}, v))] : [];
  $('fakten').replaceChildren(
    ...fakt('Lichtstärke', s.lichtstaerke, true), ...fakt('Bildkreis', s.bildkreis), ...fakt('Mount', s.mount),
    ...fakt('Gewicht', s.gewicht, true), ...fakt('Brennweiten der Serie', s.brennweiten_verfuegbar, true));

  const quellen = (s.quellen || []).map((q, i) => el('a', { href: q, target: '_blank', rel: 'noopener' }, `[${i + 1}]`));
  $('text').replaceChildren(
    el('h3', {}, 'Besonderheiten'), el('p', {}, s.besonderheiten || '–'),
    el('h3', {}, 'Charakter ', el('small', {}, '(Einschätzung)')), el('p', {}, s.charakter || '–'),
    ...(quellen.length ? [el('h3', {}, 'Quellen'), el('p', {}, ...quellen.flatMap((a) => [a, ' ']))] : []));
}
const name = (h, s) => (h.name === s.marke ? `${s.marke} ${s.serie}` : `${h.name} / ${s.marke}`);
let L = [], v = { a: 0, b: 0, m: 2 };
function vergleichVorbereiten() {
  L = D.flatMap((h) => h.serien.flatMap((s) => s.linsen.map((l) => ({ h, s, l }))));
  v.b = Math.max(0, L.findIndex((x) => x.h !== L[0].h));
  const opt = (h, s, sel) => s.linsen.map((l) => { const i = L.findIndex((x) => x.l === l); const o = el('option', { value: i }, `${name(h, s)} ${l.brennweite} ${l.blende}`); o.selected = i === sel; return o; });
  const optionen = (sel) => D.flatMap((h) => h.serien.some((s) => s.marke !== h.name)
    ? [el('optgroup', { label: h.name }, ...h.serien.flatMap((s) => opt(h, s, sel)))]
    : h.serien.map((s) => el('optgroup', { label: name(h, s) }, ...opt(h, s, sel))));
  $('v-wahl-a').replaceChildren(...optionen(v.a));
  $('v-wahl-b').replaceChildren(...optionen(v.b));
  $('v-wahl-a').onchange = (e) => { v.a = +e.target.value; zeichneVergleich(); };
  $('v-wahl-b').onchange = (e) => { v.b = +e.target.value; zeichneVergleich(); };
  $('v-regler').oninput = (e) => $('v-bild').style.setProperty('--teil', `${e.target.value}%`);
  zeichneVergleich();
}
function zeichneVergleich() {
  for (const [seite, i] of [['a', v.a], ['b', v.b]]) {
    const { h, s, l } = L[i], m = l.momente[v.m];
    $(`v-${seite}`).src = m.bild;
    $(`v-schild-${seite}`).textContent = `${name(h, s)} · ${l.brennweite} · ${l.blende}`;
    $(`v-${seite}`).alt =`${seite === 'a' ? 'Links' : 'Rechts'}: ${name(h, s)} ${l.brennweite}, ${m.titel}`;
  }
  $('v-momente').replaceChildren(...L[v.a].l.momente.map((x, i) =>
    el('button', { class: 'chip', 'aria-pressed': String(i === v.m), onclick: () => { v.m = i; zeichneVergleich(); } }, x.titel)));
}
const bühneZeigen = () => { const b = document.querySelector('.buehne'); if (b.getBoundingClientRect().top > innerHeight / 2) b.scrollIntoView({ behavior: 'smooth' }); };
function alles() { zeichneHersteller(); zeichneBild(); zeichneKarte(); hashSetzen(); }
const schritt = (d) => { z.m = (z.m + d + 5) % 5; zeichneBild(); hashSetzen(); };

$('zurueck').onclick = () => schritt(-1);
$('vor').onclick = () => schritt(1);
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select')) return;
  if (e.key === 'ArrowRight') schritt(1);
  if (e.key === 'ArrowLeft') schritt(-1);
});

fetch('daten.json').then((r) => r.json()).then((d) => { D = d; hashLesen(); alles(); vergleichVorbereiten(); })
  .catch(() => { $('titel').textContent = 'Daten nicht geladen'; });
addEventListener('hashchange', () => { if (D) { hashLesen(); alles(); } });
