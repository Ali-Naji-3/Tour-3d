// Everything on the page that does not need WebGL.
import { SPECS, TORQUE, VARIANTS, YEARS, POWER, WATCH, SOURCES } from './data.js';
const put = (id, list, f) => { document.getElementById(id).innerHTML = list.map(f).join(''); };

put('speclist', SPECS, ([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`);
put('output', [
  ['Japan', '276 hp', '280 PS at 5,600 rpm'],
  ['Export', '320 hp', 'at 5,600 rpm'],
  ['Japan, before VVT-i', '434 N·m', '44.3 kg·m at 4,000 rpm'],
  ['Japan, with VVT-i', '451 N·m', '46 kg·m, from 1997'],
], ([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`);
put('torque', TORQUE, ([n, nm, turns]) => `<li><span>${n}</span><b>${nm} N·m</b>${'<i>+ 90°</i>'.repeat(turns)}</li>`);
put('variants', VARIANTS, (v) => `<article><h3>${v.name}</h3><p class="tag">${v.tag}</p><p>${v.note}</p><dl><div><dt>Power</dt><dd>${v.hp}</dd></div><div><dt>Compression</dt><dd>${v.ratio}</dd></div><div><dt>Found in</dt><dd>${v.cars}</dd></div></dl></article>`);
put('years', YEARS, ([y, t, d]) => `<li><b>${y}</b><h3>${t}</h3><p>${d}</p></li>`);
put('power', POWER, ([n, hp, d]) => `<div class="bar"><p><b>${n}</b> ${d}</p><div style="width:${hp / 10}%"><span>${hp === 1000 ? '1,000+' : hp}</span></div></div>`);
put('watch', WATCH, ([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`);
put('sources', SOURCES, ([t, u]) => `<li><a href="${u}">${t}</a></li>`);

let ticks = '';
for (let k = 0; k <= 8; k++) {
  const a = ((-120 + k * 30) * Math.PI) / 180, s = Math.sin(a), c = -Math.cos(a);
  ticks += `<line x1="${100 + s * 70}" y1="${100 + c * 70}" x2="${100 + s * 62}" y2="${100 + c * 62}"/><text x="${100 + s * 51}" y="${104 + c * 51}">${k}</text>`;
}
document.getElementById('ticks').innerHTML = ticks;
