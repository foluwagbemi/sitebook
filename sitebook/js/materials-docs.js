'use strict';
/* Materials stock and building plans. */
const UNITS = ['bags', 'pieces', 'trips', 'lengths', 'tonnes', 'litres', 'buckets', 'rolls'];
const KIND_ICON = { pdf: 'PDF', img: 'IMG', xls: 'XLS', sample: 'DWG', other: 'FILE' };
const fsize = mb => mb < 1 ? Math.round(mb * 1000) + ' KB' : mb.toFixed(1) + ' MB';

/* ---------- materials ---------- */
reg('stock', { role: 'all', group: 'Materials', label: 'Materials stock' }, () => {
  const pr = curP(); if (!pr) return { title: 'Materials', tabs: tabsFor('stock'), body: empty('No project yet', 'You are not on a project.') }; const ms = matsOf(pr.id); const client = S.ui.role === 'client'; const low = lowMats(pr.id);
  if (client && !pr.share.materials) return { title: 'Materials', sub: pr.name, tabs: tabsFor('stock'), body: empty('Not shared', 'Your contractor has not shared materials with you.') };
  return {
    title: 'Materials', sub: pr.name, tabs: client ? null : tabsFor(S.ui.role === 'supervisor' ? 'stock' : 'projects'), action: !client ? { label: '+ Add', attrs: 'data-go="materialEdit"' } : null,
    body: `${low.length ? `<div class="banner bad">Running low: ${low.map(m => esc(m.name)).join(', ')}</div>` : ''}${ms.length ? `<table class="tbl"><thead><tr><th>Material</th><th>Received</th><th>Used</th><th>Left</th></tr></thead><tbody>${ms.map(m => { const t = matTotals(m); const l = matLeft(m); return `<tr style="cursor:pointer" data-go="materialDetail" data-p='${esc(JSON.stringify({ id: m.id }))}'><td>${esc(m.name)}<br><small class="sub" style="font-weight:400">${esc(m.unit)}</small></td><td>${num(t.del)}</td><td>${num(t.used)}</td><td class="${l <= m.low ? 'low' : ''}">${num(l)}</td></tr>`; }).join('')}</tbody></table><p class="hint">Left = opening stock + delivered − used ± counts. Tap a row for its history.</p>` : empty('No materials yet', 'Add the materials you want to track, like cement, sand and blocks.', btn('Add a material', 'data-go="materialEdit"'))}`
  };
});

reg('materialEdit', { role: 'contractor', group: 'Materials', label: 'Add or edit material' }, p => {
  if (!D.me || D.me._for !== (p.id || 'new')) { const m = p.id && S.materials.find(x => x.id === p.id); D.me = m ? { ...m, _for: m.id } : { _for: 'new', name: '', unit: 'bags', opening: '', low: '' }; }
  return {
    title: p.id ? 'Edit material' : 'Add material', sub: curP().name, body: `${field('Material', 'D.me.name', { ph: 'e.g. Cement' })}
    <div class="field"><label>Unit</label>${chips('D.me.unit', UNITS)}</div>
    ${field('Opening stock already on site', 'D.me.opening', { mode: 'numeric', ph: '0' })}${field('Warn me when less than', 'D.me.low', { mode: 'numeric', ph: '0', hint: 'You get an alert when stock drops to this number.' })}`,
    footer: btn('Save material', 'data-a="meSave"') + (p.id && S.ui.role === 'contractor' ? btn('Remove material', `data-a="meDel" data-id="${p.id}"`, 'danger') : '')
  };
});
A.meSave = () => {
  const m = D.me; if (!m.name.trim()) return toast('Enter the material name'); const pr = curP();
  const o = { name: m.name.trim(), unit: m.unit, opening: Math.max(0, +m.opening || 0), low: Math.max(0, +m.low || 0) };
  if (m._for === 'new') { S.materials.push({ id: uid('m'), pid: pr.id, ...o }); logAdd(pr.id, 'material', `Added material ${o.name}`); } else { Object.assign(S.materials.find(x => x.id === m._for), o); logAdd(pr.id, 'material', `Edited material ${o.name}`); }
  D.me = null; save(); back(); toast('Material saved');
};
A.meDel = el => confirmDlg({ title: 'Remove this material?', msg: 'Past reports keep their numbers, but the material stops being tracked.', ok: 'Remove', danger: 1, fn: () => { S.materials = S.materials.filter(m => m.id !== el.dataset.id); D.me = null; save(); go('stock', {}, { replace: true }); toast('Material removed'); } });

reg('materialDetail', { role: 'all', group: 'Materials', label: 'Material history' }, p => {
  const m = S.materials.find(x => x.id === p.id); if (!m) return { title: 'Material', body: empty('Not found', 'This material was removed.') };
  const t = matTotals(m); const l = matLeft(m);
  const ev = [{ ts: 0, label: 'Opening stock', d: m.opening }];
  S.reports.filter(r => r.pid === m.pid).forEach(r => r.mats.filter(x => x.mid === m.id).forEach(x => { if (x.del) ev.push({ ts: r.ts, label: 'Delivered', d: x.del, rid: r.id }); if (x.used) ev.push({ ts: r.ts, label: 'Used', d: -x.used, rid: r.id }); }));
  S.adjust.filter(a => a.mid === m.id).forEach(a => ev.push({ ts: a.ts, label: 'Stock count', d: a.delta, note: a.note, by: a.by }));
  ev.sort((a, b) => a.ts - b.ts); let run = 0; ev.forEach(e => { run += e.d; e.run = run; });
  return {
    title: m.name, sub: pr_(m.pid), action: S.ui.role === 'contractor' ? { label: 'Edit', attrs: `data-go="materialEdit" data-p='${esc(JSON.stringify({ id: m.id }))}'` } : null,
    body: `<div class="stats"><div class="stat"><b>${num(t.del)}</b><span>Received</span></div><div class="stat"><b>${num(t.used)}</b><span>Used</span></div><div class="stat ${l <= m.low ? 'w' : ''}"><b>${num(l)}</b><span>Left (${esc(m.unit)})</span></div></div>
    ${l <= m.low ? `<div class="banner bad">Running low. Alert level is ${num(m.low)} ${esc(m.unit)}.</div>` : ''}
    ${S.ui.role !== 'client' ? btn('Count stock on site', `data-a="countStock" data-id="${m.id}"`, 'sec') : ''}
    <div class="sect">History</div><table class="tbl"><thead><tr><th>Date</th><th>What</th><th>Qty</th><th>Left</th></tr></thead><tbody>${ev.slice().reverse().map(e => `<tr${e.rid ? ` style="cursor:pointer" data-go="reportDetail" data-p='${esc(JSON.stringify({ id: e.rid }))}'` : ''}><td>${e.ts ? fdate(e.ts) : '–'}</td><td>${e.label}${e.note ? `<br><small class="sub" style="font-weight:400">${esc(e.note)}</small>` : ''}</td><td>${e.d > 0 ? '+' : ''}${num(e.d)}</td><td>${num(e.run)}</td></tr>`).join('')}</tbody></table>`
  };
});
const pr_ = id => P(id)?.name || '';
A.countStock = el => { const m = S.materials.find(x => x.id === el.dataset.id); D.cs = { id: m.id, n: String(matLeft(m)), note: '' }; openSheet(`<h2>Count ${esc(m.name)}</h2><p class="hint">The app says ${num(matLeft(m))} ${esc(m.unit)} should be left. Enter what you actually count on site.</p>${field('Counted on site', 'D.cs.n', { mode: 'numeric' })}${field('Note (optional)', 'D.cs.note', { ph: 'e.g. 12 bags damaged by rain' })}${btn('Save count', 'data-a="csSave"')}${btn('Cancel', 'data-a="ovClose" data-force', 'ghost')}`); };
A.csSave = () => {
  const m = S.materials.find(x => x.id === D.cs.id); const n = parseInt(D.cs.n, 10); if (isNaN(n) || n < 0) return toast('Enter a number');
  const delta = n - matLeft(m); if (!delta) { closeSheet(); return toast('Count matches. Nothing to change.'); }
  S.adjust.push({ id: uid('a'), mid: m.id, ts: Date.now(), delta, note: D.cs.note, by: whoName() }); logAdd(m.pid, 'material', `Counted ${m.name}: ${n} ${m.unit} (${delta > 0 ? '+' : ''}${delta})${D.cs.note ? ', ' + D.cs.note : ''}`);
  if (matLeft(m) <= m.low) notify(m.pid, 'lowStock', `${m.name} is running low on ${pr_(m.pid)}: ${num(matLeft(m))} ${m.unit} left.`, { name: 'materialDetail', p: { id: m.id } });
  save(); closeSheet(); toast('Count saved');
};

/* ---------- plans ---------- */
const docRow = d => listItem(esc(d.name), `Version ${d.version} · ${esc(d.by)} · ${fdate(d.ts)} · ${fsize(d.size)}`, d.offline ? tag('Offline', 'ok') : '<span class="go">›</span>', `data-go="docViewer" data-p='${esc(JSON.stringify({ id: d.id }))}'`, `<span class="av" style="border-radius:10px;font-size:11px">${KIND_ICON[d.kind] || 'FILE'}</span>`);
reg('plans', { role: 'all', group: 'Plans', label: 'Plans and documents' }, () => {
  const pr = curP(); if (!pr) return { title: 'Plans', tabs: tabsFor('plans'), body: empty('No project yet', 'You are not on a project.') }; const client = S.ui.role === 'client'; const ds = docsOf(pr.id); D.pf ||= 'All';
  const types = ['All', 'Architectural', 'Structural', 'Other']; const list = D.pf === 'All' ? ds : ds.filter(d => d.type === D.pf);
  if (client && !pr.share.plans) return { title: 'Plans', sub: pr.name, tabs: tabsFor('plans'), body: empty('Not shared', 'Your contractor has not shared plans with you.') };
  return {
    title: 'Plans', sub: pr.name, tabs: client ? tabsFor('plans') : null, action: !client ? { label: '+ Upload', attrs: 'data-a="upload"' } : null,
    body: `${chips('D.pf', types)}${list.length ? `<div class="list">${list.map(docRow).join('')}</div><p class="hint">Only the latest version of each plan is listed. Open one to see older versions. "Offline" files are saved on this phone for use without signal.</p>` : empty('No plans here', client ? 'Nothing has been shared yet.' : 'Upload drawings so everyone works from the latest version.', client ? '' : btn('Upload a plan', 'data-a="upload"'))}`
  };
});
A.upload = (el) => {
  const pr = curP(); const gid = el?.dataset?.gid || ''; const base = gid && S.docs.find(d => d.gid === gid && d.current);
  D.up = { name: base ? base.name : '', type: base ? base.type : 'Architectural', gid, file: null };
  uploadSheet();
};
function uploadSheet() {
  const u = D.up; const pr = curP(); const groups = docsOf(pr.id);
  openSheet(`<h2>Upload a plan</h2><div class="field"><label>Choose a file</label><button class="btn sec" data-a="pickFile">${u.file ? '✓ ' + esc(u.file.name) : 'Choose PDF or image'}</button><input type="file" id="file-doc" accept=".pdf,image/*,.xlsx,.xls,.dwg" hidden>${u.file ? `<span class="hint">${fsize(u.file.size / 1e6)}</span>` : ''}</div>
  <button class="link" data-a="upSample" style="align-self:flex-start">Use a sample drawing instead (prototype)</button>
  ${field('Name', 'D.up.name', { ph: 'e.g. First floor plan' })}<div class="field"><label>Type</label>${chips('D.up.type', ['Architectural', 'Structural', 'Other'])}</div>
  <div class="field"><label>Is this a new version of an existing plan?</label><select class="input" data-bind="D.up.gid"><option value="">No, it is a new plan</option>${groups.map(d => `<option value="${d.gid}" ${u.gid === d.gid ? 'selected' : ''}>${esc(d.name)} (now v${d.version})</option>`).join('')}</select></div>
  ${btn('Save to project', 'data-a="upSave"')}${btn('Cancel', 'data-a="ovClose" data-force', 'ghost')}`);
  $('#file-doc')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return; const img = f.type.startsWith('image/');
    u.file = { name: f.name, size: f.size, kind: img ? 'img' : /pdf$/i.test(f.name) ? 'pdf' : /xls/i.test(f.name) ? 'xls' : 'other' };
    if (img) { try { u.file.data = await photoFromFile(f, '', 'high'); } catch (x) { } }
    if (!u.name) u.name = f.name.replace(/\.[^.]+$/, ''); uploadSheet();
  });
}
A.pickFile = () => $('#file-doc')?.click();
A.upSample = () => { D.up.file = { name: 'sample-drawing.pdf', size: 2.2e6, kind: 'sample' }; if (!D.up.name) D.up.name = 'First floor plan'; uploadSheet(); };
A.upSave = () => {
  const u = D.up; if (!u.file) return toast('Choose a file first'); if (!u.name.trim()) return toast('Give the plan a name'); const pr = curP();
  let version = 1, gid = u.gid;
  if (gid) { const olds = S.docs.filter(d => d.gid === gid); version = Math.max(...olds.map(d => d.version)) + 1; olds.forEach(d => d.current = false); } else gid = uid('g');
  S.docs.push({ id: uid('d'), pid: pr.id, gid, name: u.name.trim(), type: u.type, version, by: whoName(), byRole: S.ui.role, ts: Date.now(), size: u.file.size / 1e6, kind: u.file.kind, data: u.file.data || null, current: true, offline: false });
  logAdd(pr.id, 'doc', `Uploaded ${u.name.trim()}, version ${version}`); D.up = null; save(); closeSheet(); toast(version > 1 ? `Version ${version} is now the current plan` : 'Plan uploaded');
};

reg('docViewer', { role: 'all', group: 'Plans', label: 'Plan viewer' }, p => {
  const d = S.docs.find(x => x.id === p.id); if (!d) return { title: 'Plan', body: empty('Not found', 'This file was removed.') };
  const client = S.ui.role === 'client'; const vs = S.docs.filter(x => x.gid === d.gid).length;
  const view = d.data ? `<img class="hero-img" src="${d.data}" alt="${esc(d.name)}" data-a="photo" style="aspect-ratio:auto;cursor:zoom-in">` :
    `<div class="plan" role="img" aria-label="Stand-in drawing"><div class="w" style="left:12%;top:14%;width:76%;height:60%"></div><div class="w" style="left:12%;top:44%;width:40%;height:0"></div><div class="w" style="left:52%;top:14%;width:0;height:30%"></div><span style="left:20%;top:24%">Living</span><span style="left:60%;top:24%">Kitchen</span><span style="left:22%;top:56%">Bedroom 1</span><span style="left:58%;top:56%">Bedroom 2</span><span style="left:12%;top:82%">${esc(d.name)} · v${d.version}</span></div><span class="hint">Prototype: PDF preview is not available here, so this is a stand-in drawing. In the real app, the PDF opens full screen with pinch to zoom.</span>`;
  return {
    title: d.name, sub: `Version ${d.version}${d.current ? ' · current' : ' · old version'}`, body: `${!d.current ? `<div class="banner bad">This is an old version. Do not build from it.</div>` : ''}${view}
    <div class="card"><div class="between"><span class="sub">Type</span><b>${esc(d.type)}</b></div><div class="between"><span class="sub">Uploaded by</span><b>${esc(d.by)}</b></div><div class="between"><span class="sub">Date</span><b>${fdate(d.ts)}, ${ftime(d.ts)}</b></div><div class="between"><span class="sub">Size</span><b>${fsize(d.size)}</b></div></div>
    ${toggle('S.docs.' + S.docs.indexOf(d) + '.offline', 'Keep on this phone', 'Opens without signal')}
    ${vs > 1 ? btn(`Version history (${vs})`, `data-go="versions" data-p='${esc(JSON.stringify({ gid: d.gid }))}'`, 'sec') : ''}
    ${!client && d.current ? btn('Upload a new version', `data-a="upload" data-gid="${d.gid}"`, 'sec') : ''}${S.ui.role === 'contractor' ? btn('Remove this file', `data-a="docDel" data-id="${d.id}"`, 'danger') : ''}`
  };
});
A.docDel = el => confirmDlg({ title: 'Remove this file?', msg: 'The supervisor and client will no longer see it.', ok: 'Remove', danger: 1, fn: () => { const d = S.docs.find(x => x.id === el.dataset.id); S.docs = S.docs.filter(x => x.id !== d.id); if (d.current) { const prev = S.docs.filter(x => x.gid === d.gid).sort((a, b) => b.version - a.version)[0]; if (prev) prev.current = true; } logAdd(d.pid, 'doc', `Removed ${d.name}, version ${d.version}`); save(); go('plans', {}, { root: true }); toast('File removed'); } });

reg('versions', { role: 'all', group: 'Plans', label: 'Version history' }, p => {
  const vs = S.docs.filter(d => d.gid === p.gid).sort((a, b) => b.version - a.version);
  return { title: 'Version history', sub: vs[0]?.name || '', body: `<p class="hint">Every upload is kept. The newest is what the site should build from.</p><div class="list">${vs.map(d => listItem(`Version ${d.version} ${d.current ? tag('Current', 'ok') : ''}`, `${esc(d.by)} · ${fdate(d.ts)} ${ftime(d.ts)} · ${fsize(d.size)}`, S.ui.role === 'contractor' && !d.current ? btn('Make current', `data-a="mkCur" data-id="${d.id}"`, 'sm sec') : '<span class="go">›</span>', `data-go="docViewer" data-p='${esc(JSON.stringify({ id: d.id }))}'`)).join('')}</div>` };
});
A.mkCur = (el, e) => { e.stopPropagation(); const d = S.docs.find(x => x.id === el.dataset.id); S.docs.filter(x => x.gid === d.gid).forEach(x => x.current = x.id === d.id); logAdd(d.pid, 'doc', `Made ${d.name} version ${d.version} current again`); save(); rerender(); toast(`Version ${d.version} is current`); };
