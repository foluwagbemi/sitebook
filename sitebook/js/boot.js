'use strict';
/* Start up, demo panel and screen jump list. */
function load() {
  try { const raw = localStorage.getItem('sitebook.v1'); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1 && Array.isArray(s.projects)) return s; } } catch (e) { }
  const s = seedState(); s.sample = true; return s;
}
const GROUP_ORDER = ['Start', 'Create project', 'Contractor', 'Project', 'Supervisor', 'Reports', 'Materials', 'Plans', 'Client', 'Alerts', 'Settings'];
function jumpParams(n) {
  const pr = curP(); const id = pr?.id;
  const m = {
    reportDetail: () => ({ id: reportsOf(id)[0]?.id }), materialDetail: () => ({ id: matsOf(id)[0]?.id }), docViewer: () => ({ id: docsOf(id)[0]?.id }),
    versions: () => ({ gid: (S.docs.find(d => d.pid === id && d.version > 1) || S.docs.find(d => d.pid === id))?.gid }), legal: () => ({ k: 'terms' }),
    stages: () => ({ id }), team: () => ({ id }), share: () => ({ id }), projectSettings: () => ({ id }), issues: () => ({ id }), activity: () => ({ id }), weekly: () => ({ id }), project: () => ({ id }), projectCreated: () => ({ id }),
    reportSaved: () => ({ id: reportsOf(id)[0]?.id }), otp: () => ({ phone: '0801 234 5678' }), materialEdit: () => ({})
  };
  return m[n] ? m[n]() : {};
}
function jumpTo(n) {
  const mt = meta[n]; if (mt.group !== 'Start') { if (mt.role && mt.role !== 'all' && S.ui.role !== mt.role) setRole(mt.role, true); S.ui.authed = true; }
  if (n === 'newProject') A.newProj(); else if (n === 'newReport') { A.newReport(); } else if (n === 'reportMaterials' || n === 'reportReview') { if (!D.rp) startReport(); go(n); }
  else if (n === 'newShare') { if (!D.np) { A.newProj(); } go(n); } else if (n === 'stages' && mt.label.startsWith('2')) { if (!D.np) A.newProj(); go('stages', { mode: 'new' }); }
  else if (n === 'team' && mt.label.startsWith('3')) { if (!D.np) A.newProj(); go('team', { mode: 'new' }); }
  else go(n, jumpParams(n), { root: true });
}
function setRole(r, quiet) {
  S.ui.role = r; const ps = myProjects();
  if (r === 'supervisor') { const t = S.projects.flatMap(p => p.team).find(t => t.role !== 'client'); if (!S.ui.supId || !S.projects.some(p => p.team.some(x => x.id === S.ui.supId))) S.ui.supId = t?.id || null; }
  const mine = myProjects(); if (mine.length && !mine.some(p => p.id === S.ui.pid)) S.ui.pid = mine[0].id;
  if (r === 'client') S.ui.clientName = P(S.ui.pid)?.client?.name || 'Client';
  save(); if (!quiet) { S.ui.authed = true; go(homeFor(r), {}, { root: true }); }
}
Object.assign(A, {
  setRole: el => { overlay = ''; setRole(el.dataset.r); },
  jump: el => { overlay = ''; jumpTo(el.dataset.n); },
  toggleNet: () => { S.ui.offline = !S.ui.offline; const n = S.ui.offline ? 0 : syncWaiting(); save(); rerender(); toast(S.ui.offline ? 'Phone is offline' : n ? `Back online. ${plural(n, 'report')} sent.` : 'Back online'); },
  loadSample: () => { const net = S.ui.offline; S = seedState(); S.sample = true; S.ui.offline = net; save(); D = {}; overlay = ''; go('welcome', {}, { root: true }); toast('Sample data loaded'); },
  resetEmpty: () => { S = blankState(); save(); D = {}; overlay = ''; go('welcome', {}, { root: true }); toast('Empty account'); },
  demoSheet: () => openSheet(`<h2>Prototype tools</h2>${panelHTML(true)}${btn('Close', 'data-a="ovClose" data-force', 'ghost')}`)
});
function panelHTML(compact) {
  const r = S.ui.role; const groups = {}; Object.keys(meta).forEach(n => (groups[meta[n].group] ||= []).push(n));
  const here = cur()?.name;
  return `<div class="${compact ? '' : 'sp'}"><h2>Viewing as</h2><div class="seg">${['contractor', 'supervisor', 'client'].map(x => `<button class="${r === x ? 'on' : ''}" data-a="setRole" data-r="${x}">${x === 'supervisor' ? 'Supervisor' : x === 'client' ? 'Client' : 'Contractor'}</button>`).join('')}</div>
  <button class="tog" data-a="toggleNet" role="switch" aria-checked="${S.ui.offline}"><span>Phone has no signal<small>Reports wait and send later</small></span><span class="sw ${S.ui.offline ? 'on' : ''}"></span></button>
  <div class="two">${btn('Sample data', 'data-a="loadSample"', 'sm sec')}${btn('Empty account', 'data-a="resetEmpty"', 'sm ghost')}</div></div>
  <div class="${compact ? '' : 'sp'}"><h2>Jump to a screen</h2><p>${Object.keys(meta).length} screens. Some need the sample data.</p>${GROUP_ORDER.filter(g => groups[g]).map(g => `<div><p style="font-weight:700;margin:6px 0 4px">${g}</p><div class="jump">${groups[g].map(n => `<button class="${n === here ? 'on' : ''}" data-a="jump" data-n="${n}">${esc(meta[n].label)}</button>`).join('')}</div></div>`).join('')}</div>`;
}
function renderSide() { const s = $('#side'); if (s) s.innerHTML = panelHTML(false); }

S = load();
if (S.sample === undefined && !S.user) S.sample = false;
const origOtp = A.otpOk; A.otpOk = () => { if (S.sample) { const net = S.ui.offline; S = blankState(); S.ui.offline = net; } origOtp(); };
if (S.ui.authed && myProjects) go(homeFor(S.ui.role), {}, { root: true }); else go('welcome', {}, { root: true });
