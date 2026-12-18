// Lens Day: Hersteller -> Linse -> Moment. Zustand steht im Hash (#hersteller/serie/brennweite/moment), damit Links teilbar sind.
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
      el('div', { class: 'kachel__schild' }, el('b', {}, h.name),   // Holger 18.12.: alle Karten gleich aufgebaut
        el('span', { class: 'kachel__zahl' }, `${linsen} Linsen · ${h.serien.length} ${h.serien.length === 1 ? 'Serie' : 'Serien'}`),
        el('span', { class: 'kachel__serien', title: h.serien.map((s) => s.serie).join(' · ') }, h.serien.map((s) => s.serie).join(' · '))));
  }));
}

function zeichneBild() {
  const { h, s, l, m } = aktuell();
  zoomSetzen();
  $('bild').alt = `${s.marke} ${s.serie} ${l.brennweite}, Moment: ${m.titel}`;
  $('momente').replaceChildren(...l.momente.map((x, i) =>
    el('button', { class: 'moment', role: 'tab', 'aria-selected': String(i === z.m), onclick: () => { z.m = i; zeichneBild(); hashSetzen(); } },
      el('img', { src: x.bild, alt: '', loading: 'lazy' }), el('span', {}, x.titel))));
  // nächsten Moment vorladen
  new Image().src = l.momente[(z.m + 1) % l.momente.length].bild;
}

// Holger 18.12.: Zoom 100 → 200 → 400 %, Ausschnitt um das Gesicht, am Bildrand angehalten (kein leerer Rand)
let zoom = 1;
const zoomForm = (l, z) => {
  const [gx, gy] = l.gesicht || [0.5, 0.5];
  const mitte = (g) => Math.min(1 - 0.5 / z, Math.max(0.5 / z, g));
  return z === 1 ? '' : `scale(${z}) translate(${(0.5 - mitte(gx)) * 100}%, ${(0.5 - mitte(gy)) * 100}%)`;
};
const zoomKnopf = (k, z) => { k.textContent = `${z * 100} %`; k.setAttribute('aria-pressed', String(z > 1)); };
// Holger 18.12.: Seite lädt 1600 px; erst beim Zoom das UHD-Bild (JPEG 80) nachladen und tauschen, wenn es da ist
const bildSetzen = (img, bild, z) => {
  const u = bild.replace('bilder/', 'bilder_uhd/');
  if (img.getAttribute('src') !== u) img.src = bild; // schon scharf: nicht zurück auf 1600 springen
  if (z === 1 || img.getAttribute('src') === u) return;
  const n = new Image(); n.onload = () => { if (img.getAttribute('src') === bild) img.src = u; }; n.src = u;
};
function zoomSetzen() { bildSetzen($('bild'), aktuell().m.bild, zoom); $('bild').style.transform = zoomForm(aktuell().l, zoom); zoomKnopf($('zoom'), zoom); }
$('zoom').onclick = () => { zoom = zoom === 4 ? 1 : zoom * 2; zoomSetzen(); };

function zeichneKarte() {
  const { h, s, l } = aktuell();
  $('titel').textContent = h.name === s.marke ? `${s.marke} ${s.serie}` : `${h.name} / ${s.marke}`;
  $('titel').textContent = $('titel').textContent.replace(/-/g, '‑');   // geschützter Bindestrich: „25-75“ bricht nicht um
  $('w-brennweite').textContent = l.brennweite;
  $('w-blende').textContent = l.blende;
  // shortcut: Vimeo erlaubt im Artifact nur Link, kein iframe; Feld vimeo in daten.json nachtragen, sobald hochgeladen
  $('w-video').replaceChildren(l.vimeo ? el('a', { href: l.vimeo, target: '_blank', rel: 'noopener' }, '▶ Auf Vimeo') : 'folgt');
  // Holger 18.12.: Focus Breathing je Linse (DaVinci-Messung, breathing.json); fehlt der Wert, bleibt die Zeile weg
  const b = l.breathing;
  $('w-breathing').hidden = !b;
  if (b) $('w-breathing').textContent = `Focus Breathing: ${b.stufe} (${String(b.prozent).replace('.', ',')} %)`;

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
    ...fakt('Bauart', s.bauart), ...fakt('Stauchung', s.stauchung),
    ...fakt('Lichtstärke', s.lichtstaerke, true), ...fakt('Bildkreis', s.bildkreis), ...fakt('Mount', s.mount),
    ...fakt('Gewicht', s.gewicht, true), ...fakt('Brennweiten der Serie', s.brennweiten_verfuegbar, true));

  const quellen = (s.quellen || []).map((q, i) => el('a', { href: q, target: '_blank', rel: 'noopener' }, `[${i + 1}]`));
  $('text').replaceChildren(
    el('h3', {}, 'Besonderheiten'), el('p', {}, s.besonderheiten || '–'),
    el('h3', {}, 'Charakter ', el('small', {}, '(Einschätzung)')), el('p', {}, s.charakter || '–'),
    ...(quellen.length ? [el('h3', {}, 'Quellen'), el('p', {}, ...quellen.flatMap((a) => [a, ' ']))] : []));
}

// Vergleich: zwei beliebige Linsen (auch über Hersteller hinweg) im selben Moment, Trennlinie per Regler
const name = (h, s) => (h.name === s.marke ? `${s.marke} ${s.serie}` : `${h.name} / ${s.marke}`);
let L = [], v = { a: 0, b: 0, m: 2, z: 1 };
function vergleichVorbereiten() {
  L = D.flatMap((h) => h.serien.flatMap((s) => s.linsen.map((l) => ({ h, s, l }))));
  v.b = Math.max(0, L.findIndex((x) => x.h !== L[0].h)); // rechts standardmäßig ein anderer Hersteller
  const opt = (h, s, sel) => s.linsen.map((l) => { const i = L.findIndex((x) => x.l === l); const o = el('option', { value: i }, `${name(h, s)} ${l.brennweite} ${l.blende}${s.stauchung ? ` · ${s.stauchung}` : ''}`); o.selected = i === sel; return o; });
  // Holger 18.12.: Rehousings (Marke ≠ Hersteller, z. B. Zero Optics) in einer Gruppe unter dem Hersteller
  const gruppen = (sel, bauart) => D.flatMap((h) => { const ss = h.serien.filter((s) => s.bauart === bauart); return !ss.length ? [] : ss.some((s) => s.marke !== h.name)
    ? [el('optgroup', { label: h.name }, ...ss.flatMap((s) => opt(h, s, sel)))]
    : ss.map((s) => el('optgroup', { label: name(h, s) }, ...opt(h, s, sel))); });
  // Holger 18.12.: Liste in Sphärisch / Anamorphotisch geteilt; optgroups lassen sich nicht schachteln -> Kopfzeile als gesperrte Option
  const optionen = (sel) => ['Sphärisch', 'Anamorphotisch'].flatMap((b) => [el('option', { disabled: '' }, `── ${b.toUpperCase()} ──`), ...gruppen(sel, b)]);
  $('v-wahl-a').replaceChildren(...optionen(v.a));
  $('v-wahl-b').replaceChildren(...optionen(v.b));
  $('v-wahl-a').onchange = (e) => { v.a = +e.target.value; zeichneVergleich(); };
  $('v-wahl-b').onchange = (e) => { v.b = +e.target.value; zeichneVergleich(); };
  $('v-zoom').onclick = () => { v.z = v.z === 4 ? 1 : v.z * 2; zeichneVergleich(); }; // Holger 18.12.: Zoom auch im Split, jede Seite um ihr eigenes Gesicht
  $('v-regler').oninput = (e) => $('v-bild').style.setProperty('--teil', `${e.target.value}%`);
  zeichneVergleich();
}
function zeichneVergleich() {
  for (const [seite, i] of [['a', v.a], ['b', v.b]]) {
    const { h, s, l } = L[i], m = l.momente[v.m];
    bildSetzen($(`v-${seite}`), m.bild, v.z);
    $(`v-${seite}`).style.transform = zoomForm(l, v.z);
    $(`v-schild-${seite}`).textContent = `${name(h, s)} · ${l.brennweite} · ${l.blende}`;
    $(`v-${seite}`).alt =`${seite === 'a' ? 'Links' : 'Rechts'}: ${name(h, s)} ${l.brennweite}, ${m.titel}`;
  }
  zoomKnopf($('v-zoom'), v.z);
  $('v-momente').replaceChildren(...L[v.a].l.momente.map((x, i) =>
    el('button', { class: 'chip', 'aria-pressed': String(i === v.m), onclick: () => { v.m = i; zeichneVergleich(); } }, x.titel)));
}

// iPhone: Kacheln stehen untereinander, ohne Sprung sieht man die gewählte Linse nicht
const bühneZeigen = () => { const b = document.querySelector('.buehne'); if (b.getBoundingClientRect().top > innerHeight / 2) b.scrollIntoView({ behavior: 'smooth' }); };
function alles() { zeichneHersteller(); zeichneBild(); zeichneKarte(); hashSetzen(); }
const schritt = (d) => { z.m = (z.m + d + 5) % 5; zeichneBild(); hashSetzen(); };

$('zurueck').onclick = () => schritt(-1);
$('vor').onclick = () => schritt(1);
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select')) return; // Regler und Auswahl behalten ihre eigenen Pfeiltasten
  if (e.key === 'ArrowRight') schritt(1);
  if (e.key === 'ArrowLeft') schritt(-1);
});

fetch('daten.json').then((r) => r.json()).then((d) => { D = d; hashLesen(); alles(); vergleichVorbereiten(); })
  .catch(() => { $('titel').textContent = 'Daten nicht geladen'; });
// geteilte Links und Zurück-Taste (replaceState löst kein hashchange aus, also keine Schleife)
addEventListener('hashchange', () => { if (D) { hashLesen(); alles(); } });
