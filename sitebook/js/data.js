'use strict';
/* State shape, sample data and the calculations every screen shares. */
const STAGES_DEFAULT = ['Foundation', 'Block work', 'Roofing', 'Plumbing', 'Electrical', 'Finishing'];
const ROLE_LABEL = { contractor: 'Contractor', supervisor: 'Site supervisor', engineer: 'Site engineer', client: 'Client' };
const LINK_BASE = 'app.example/p/';

function blankState() {
  return {
    v: 1, user: null, company: null, projects: [], reports: [], materials: [], adjust: [], docs: [], comments: [], log: [], notes: [], feedback: [],
    settings: { wifiOnly: false, quality: 'medium', notif: { newReport: true, issues: true, lowStock: true, missed: true, comments: true } },
    ui: { role: 'contractor', authed: false, offline: false, pid: null, supId: null, clientName: 'Client' }
  };
}

function seedState() {
  const s = blankState(); const now = Date.now();
  const at = (ago, h, m = 0) => { const d = new Date(now - ago * DAY); d.setHours(h, m, 0, 0); return d.getTime(); };
  s.user = { id: 'u1', name: 'Adebayo Johnson', phone: '+234 801 234 5678', email: '' };
  s.company = { name: 'Adebayo Builds', city: 'Lagos' };
  s.ui = { role: 'contractor', authed: false, offline: false, pid: 'p1', supId: 't1', clientName: 'Mrs. Eze' };
  const stages = (...st) => STAGES_DEFAULT.map((n, i) => ({ id: uid('s'), name: n, status: st[i] || 'todo' }));
  s.projects = [
    { id: 'p1', name: 'Lekki Duplex', location: 'Lekki Phase 1, Lagos', client: { name: 'Mrs. Eze', phone: '0802 345 6789' }, budget: 85000000, start: at(60, 9), end: at(-200, 9), status: 'active',
      stages: stages('done', 'prog'), code: 'lekki-duplex-k7m2', share: { timeline: true, stages: true, plans: true, materials: false },
      team: [{ id: 't1', name: 'Chidi Okafor', phone: '+234 803 456 7890', role: 'supervisor', status: 'active' }, { id: 't2', name: 'Emeka Nwosu', phone: '+234 805 111 2233', role: 'engineer', status: 'active' }] },
    { id: 'p2', name: 'Ikoyi Boundary Wall', location: 'Ikoyi, Lagos', client: { name: 'Mr. Bello', phone: '0803 222 3344' }, budget: 18500000, start: at(30, 9), end: at(-90, 9), status: 'active',
      stages: stages('prog'), code: 'ikoyi-wall-q4w8', share: { timeline: true, stages: true, plans: true, materials: false },
      team: [{ id: 't3', name: 'Ibrahim Musa', phone: '+234 806 777 8899', role: 'supervisor', status: 'active' }] },
    { id: 'p3', name: 'Ajah Shop Extension', location: 'Ajah, Lagos', client: { name: 'Mr. Ade', phone: '0805 666 7788' }, budget: 32000000, start: at(120, 9), end: at(-20, 9), status: 'active',
      stages: stages('done', 'done', 'done', 'done', 'done', 'prog'), code: 'ajah-shop-m3d9', share: { timeline: true, stages: true, plans: false, materials: false },
      team: [{ id: 't4', name: 'Ngozi Obi', phone: '+234 807 123 4567', role: 'supervisor', status: 'active' }] }
  ];
  s.materials = [
    { id: 'm1', pid: 'p1', name: 'Cement', unit: 'bags', opening: 60, low: 20 },
    { id: 'm2', pid: 'p1', name: 'Sharp sand', unit: 'trips', opening: 2, low: 1 },
    { id: 'm3', pid: 'p1', name: '9-inch blocks', unit: 'pieces', opening: 300, low: 200 },
    { id: 'm4', pid: 'p1', name: 'Rebar 12mm', unit: 'lengths', opening: 60, low: 25 },
    { id: 'm5', pid: 'p1', name: 'Granite', unit: 'trips', opening: 4, low: 1 },
    { id: 'm6', pid: 'p2', name: 'Cement', unit: 'bags', opening: 40, low: 10 },
    { id: 'm7', pid: 'p3', name: 'Paint', unit: 'buckets', opening: 20, low: 5 }
  ];
  const stamp = (pj, ts, i) => `${fdateLong(ts)} ${ftime(ts)} · ${pj}`;
  let seed = 0;
  const R = (pid, ago, h, stage, workers, note, mats, issue, by) => {
    const ts = at(ago, h, 10 + seed * 3); seed++;
    const pj = s.projects.find(p => p.id === pid).name;
    s.reports.push({ id: uid('r'), pid, ts, createdAt: ts, stage, workers, note, by, status: 'sent', photos: [samplePhoto(stamp(pj, ts), seed), ...(seed % 3 === 0 ? [samplePhoto(stamp(pj, ts), seed + 5)] : [])],
      mats: mats.map(([m, d, u]) => ({ mid: m, del: d, used: u })), issue: issue ? { text: issue, sev: 'Medium', status: 'open' } : null });
  };
  R('p1', 7, 16, 'Foundation', 9, 'Foundation concrete poured on the south side. Curing started.', [['m1', 0, 25], ['m4', 0, 20], ['m5', 0, 2]], null, 'Chidi Okafor');
  R('p1', 5, 15, 'Foundation', 11, 'Foundation complete. Backfilling started.', [['m1', 100, 18], ['m4', 0, 10], ['m5', 0, 2]], null, 'Chidi Okafor');
  R('p1', 4, 16, 'Block work', 10, 'Set out the walls. First course laid on the north wall.', [['m3', 1500, 0], ['m1', 0, 15]], null, 'Chidi Okafor');
  R('p1', 3, 17, 'Block work', 12, 'Block work to knee height on all walls.', [['m2', 3, 2], ['m3', 0, 420], ['m1', 0, 22]], null, 'Chidi Okafor');
  R('p1', 2, 16, 'Block work', 12, 'Walls at window level on the north and west sides.', [['m3', 0, 450], ['m1', 0, 20]], null, 'Chidi Okafor');
  R('p1', 1, 16, 'Block work', 10, 'Block work to window level on the east wall. Rain stopped work after 2pm.', [['m3', 0, 450], ['m1', 0, 20]], 'Rain delay, east wall left exposed overnight.', 'Chidi Okafor');
  R('p2', 4, 15, 'Foundation', 6, 'Trench excavation finished on the front side.', [['m6', 0, 5]], null, 'Ibrahim Musa');
  R('p2', 3, 16, 'Foundation', 7, 'Reinforcement placed in the first trench.', [['m6', 0, 6]], null, 'Ibrahim Musa');
  R('p3', 2, 15, 'Finishing', 8, 'First coat of paint on the front.', [['m7', 0, 4]], null, 'Ngozi Obi');
  R('p3', 1, 15, 'Finishing', 8, 'Second coat on the front, started the side wall.', [['m7', 0, 4]], null, 'Ngozi Obi');
  R('p3', 0, 8, 'Finishing', 9, 'Side wall painting and touch-ups.', [['m7', 0, 3]], null, 'Ngozi Obi');
  const lastP1 = s.reports.filter(r => r.pid === 'p1').sort((a, b) => b.ts - a.ts)[0];
  s.comments = [
    { id: uid('c'), rid: lastP1.id, who: 'Mrs. Eze', role: 'client', ts: lastP1.ts + 36e5, text: 'Is the east wall safe after the rain?' },
    { id: uid('c'), rid: lastP1.id, who: 'Adebayo Johnson', role: 'contractor', ts: lastP1.ts + 72e5, text: 'Yes. We covered it and will inspect it first thing tomorrow.' }
  ];
  const doc = (o) => s.docs.push(Object.assign({ id: uid('d'), pid: 'p1', current: true, offline: false, data: null }, o));
  const gid = uid('g');
  doc({ gid, name: 'Architectural plan', type: 'Architectural', version: 1, by: 'Adebayo Johnson', byRole: 'contractor', ts: at(20, 10), size: 3.1, kind: 'pdf', current: false });
  doc({ gid, name: 'Architectural plan', type: 'Architectural', version: 2, by: 'Adebayo Johnson', byRole: 'contractor', ts: at(11, 10), size: 3.4, kind: 'pdf', offline: true });
  doc({ gid: uid('g'), name: 'Structural drawings', type: 'Structural', version: 1, by: 'Adebayo Johnson', byRole: 'contractor', ts: at(13, 9), size: 5.1, kind: 'pdf', offline: true });
  doc({ gid: uid('g'), name: 'Site layout sketch', type: 'Other', version: 1, by: 'Chidi Okafor', byRole: 'supervisor', ts: at(3, 11), size: .8, kind: 'img' });
  doc({ gid: uid('g'), name: 'Bill of quantities', type: 'Other', version: 1, by: 'Adebayo Johnson', byRole: 'contractor', ts: at(14, 9), size: .2, kind: 'xls' });
  s.notes = [
    { id: uid('n'), pid: 'p1', ts: lastP1.ts + 1000, type: 'issue', text: 'Issue reported on Lekki Duplex: rain delay, east wall left exposed overnight.', read: false, go: { name: 'reportDetail', p: { id: lastP1.id } } },
    { id: uid('n'), pid: 'p1', ts: lastP1.ts + 36e5, type: 'comment', text: 'Mrs. Eze asked a question on the Lekki Duplex report.', read: false, go: { name: 'reportDetail', p: { id: lastP1.id } } },
    { id: uid('n'), pid: 'p2', ts: at(0, 7), type: 'missed', text: 'No report from Ikoyi Boundary Wall in 3 days.', read: false, go: { name: 'project', p: { id: 'p2' } } }
  ];
  s.log = [
    { id: uid('l'), ts: at(5, 16), pid: 'p1', who: 'Chidi Okafor', type: 'stage', text: 'Marked Foundation as done' },
    { id: uid('l'), ts: at(4, 8), pid: 'p1', who: 'Chidi Okafor', type: 'stage', text: 'Started Block work' },
    { id: uid('l'), ts: at(11, 10), pid: 'p1', who: 'Adebayo Johnson', type: 'doc', text: 'Uploaded Architectural plan, version 2' }
  ];
  return s;
}

/* ---------- selectors and calculations ---------- */
const P = id => S.projects.find(p => p.id === id);
const curP = () => { const m = myProjects(); return m.find(p => p.id === S.ui.pid) || m[0] || null; };
function myProjects() {
  const act = S.projects.filter(p => p.status !== 'archived');
  if (S.ui.role === 'supervisor') return act.filter(p => p.team.some(t => t.id === S.ui.supId));
  if (S.ui.role === 'client') return act.filter(p => p.id === S.ui.pid);
  return act;
}
const reportsOf = pid => S.reports.filter(r => r.pid === pid).sort((a, b) => b.ts - a.ts);
const matsOf = pid => S.materials.filter(m => m.pid === pid);
const docsOf = (pid, all) => S.docs.filter(d => d.pid === pid && (all || d.current)).sort((a, b) => b.ts - a.ts);
const supName = () => { for (const p of S.projects) { const t = p.team.find(t => t.id === S.ui.supId); if (t) return t.name; } return 'Site supervisor'; };
const whoName = () => S.ui.role === 'contractor' ? (S.user?.name || 'Contractor') : S.ui.role === 'supervisor' ? supName() : (S.ui.clientName || 'Client');
function matLeft(m, before = Infinity, skipRid) {
  let n = m.opening;
  for (const r of S.reports) if (r.pid === m.pid && r.ts < before && r.id !== skipRid) for (const x of r.mats) if (x.mid === m.id) n += (x.del || 0) - (x.used || 0);
  for (const a of S.adjust) if (a.mid === m.id && a.ts < before) n += a.delta;
  return n;
}
const matTotals = m => { let del = m.opening, used = 0; for (const r of S.reports) if (r.pid === m.pid) for (const x of r.mats) if (x.mid === m.id) { del += x.del || 0; used += x.used || 0; } return { del, used }; };
const lowMats = pid => matsOf(pid).filter(m => matLeft(m) <= m.low);
const openIssues = pid => reportsOf(pid).filter(r => r.issue && r.issue.status === 'open');
const todayReport = pid => reportsOf(pid).find(r => sameDay(r.ts, Date.now()));
const daysSince = pid => { const r = reportsOf(pid)[0]; return r ? Math.floor((Date.now() - r.ts) / DAY) : 99; };
const stageNow = p => p.stages.find(s => s.status === 'prog') || p.stages.find(s => s.status === 'todo') || p.stages[p.stages.length - 1];
const stageCounts = p => ({ done: p.stages.filter(s => s.status === 'done').length, prog: p.stages.filter(s => s.status === 'prog').length, todo: p.stages.filter(s => s.status === 'todo').length });
const stageLine = p => { const c = stageCounts(p); return `${c.done} done · ${c.prog} in progress · ${c.todo} not started`; };
const linkOf = p => LINK_BASE + p.code;
const canEdit = r => Date.now() - r.createdAt < DAY && (S.ui.role === 'contractor' || r.by === whoName());
const unreadCount = () => S.notes.filter(n => !n.read).length;
const photoStamp = pj => `${fdateLong(Date.now())} ${ftime(Date.now())} · ${pj}`;

function logAdd(pid, type, text) { S.log.unshift({ id: uid('l'), ts: Date.now(), pid, who: whoName(), type, text }); }
function notify(pid, type, text, go) {
  const key = { issue: 'issues', newReport: 'newReport', lowStock: 'lowStock', missed: 'missed', comment: 'comments' }[type];
  if (key && S.settings.notif[key] === false) return;
  S.notes.unshift({ id: uid('n'), pid, ts: Date.now(), type, text, read: false, go });
}
function syncWaiting() {
  if (S.ui.offline) return 0;
  const w = S.reports.filter(r => r.status === 'waiting'); w.forEach(r => { r.status = 'sent'; r.sentAt = Date.now(); });
  if (w.length) save(); return w.length;
}

/* weekly summary */
const weekStart = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
function weekSummary(pid, ws) {
  const we = ws + 7 * DAY; const rs = reportsOf(pid).filter(r => r.ts >= ws && r.ts < we);
  const days = new Set(rs.map(r => dayKey(r.ts))).size;
  const mats = {}; rs.forEach(r => r.mats.forEach(x => { if (x.used) mats[x.mid] = (mats[x.mid] || 0) + x.used; }));
  const stageEvents = S.log.filter(l => l.pid === pid && l.type === 'stage' && l.ts >= ws && l.ts < we).map(l => l.text);
  return { rs, days, avg: rs.length ? Math.round(rs.reduce((a, r) => a + r.workers, 0) / rs.length) : 0, issues: rs.filter(r => r.issue).length,
    mats: Object.entries(mats).map(([id, n]) => { const m = S.materials.find(m => m.id === id); return `${num(n)} ${m.unit} ${m.name.toLowerCase()}`; }),
    stageEvents, photos: rs.flatMap(r => r.photos).slice(0, 6) };
}
function summaryText(p, ws) {
  const w = weekSummary(p.id, ws);
  return [`${p.name} weekly summary`, `${fdate(ws)} to ${fdate(ws + 6 * DAY)}`, '', `Days reported: ${w.days} of 6`, `Average workers on site: ${w.avg}`, `Issues reported: ${w.issues}`, `Current stage: ${stageNow(p).name}`,
    w.mats.length ? `Materials used: ${w.mats.join(', ')}` : '', w.stageEvents.length ? `Progress: ${w.stageEvents.join('; ')}` : '', '', `Follow the project: ${linkOf(p)}`].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
