'use strict';
/* Daily report: write (3 steps), saved, history, detail with comments, weekly summary. */
const pj = id => P(id)?.name || '';
function reportRow(r) {
  const th = r.photos[0] ? `<img src="${r.photos[0]}" alt="" style="width:52px;height:52px;border-radius:10px;object-fit:cover;flex:none">` : `<span class="av" style="border-radius:10px;width:52px;height:52px">✎</span>`;
  const st = r.status === 'waiting' ? tag('Waiting for signal', 'amber') : r.issue && r.issue.status === 'open' && S.ui.role !== 'client' ? tag('Issue', 'amber') : '';
  return listItem(`${fdate(r.ts)} · ${esc(r.stage)}`, `${plural(r.workers, 'worker')} · ${plural(r.photos.length, 'photo')} · ${esc(r.by)}<br>${esc(r.note.slice(0, 70))}${r.note.length > 70 ? '…' : ''}`, st || '<span class="go">›</span>', `data-go="reportDetail" data-p='${esc(JSON.stringify({ id: r.id }))}'`, th);
}

/* ---------- write a report ---------- */
function startReport(edit) {
  const pr = curP(); const last = reportsOf(pr.id)[0];
  if (edit) {
    const r = S.reports.find(x => x.id === edit);
    D.rp = { editId: r.id, pid: r.pid, stage: r.stage, workers: r.workers, note: r.note, photos: r.photos.slice(), mats: Object.fromEntries(r.mats.map(x => [x.mid, { del: x.del, used: x.used }])), issueOn: !!r.issue, issue: r.issue ? { ...r.issue } : { text: '', sev: 'Medium' } };
  } else D.rp = { pid: pr.id, stage: stageNow(pr).name, workers: last ? last.workers : 8, note: '', photos: [], mats: {}, issueOn: false, issue: { text: '', sev: 'Medium' } };
}
A.newReport = () => { startReport(); go('newReport'); };
A.editReport = el => { startReport(el.dataset.id); go('newReport'); };

reg('newReport', { role: 'supervisor', group: 'Supervisor', label: 'New report · 1 Site' }, () => {
  if (!D.rp) startReport(); const r = D.rp; const pr = P(r.pid);
  return {
    title: r.editId ? 'Edit report' : 'Daily report', sub: `${pr.name} · ${fdate(Date.now())}`, body: `${steps(1, 3)}
    <div class="field"><label>Stage today</label>${chips('D.rp.stage', pr.stages.map(s => s.name))}</div>
    <div class="field"><label>Workers on site</label>${stepper('D.rp.workers')}</div>
    <div class="field"><label>Photos (${r.photos.length}/8)</label><div class="photos">${r.photos.map((p, i) => `<div class="ph"><img src="${p}" alt="Photo ${i + 1}" data-a="photo"><button class="x" data-a="rmPhoto" data-i="${i}" aria-label="Remove photo ${i + 1}">×</button></div>`).join('')}
      ${r.photos.length < 8 ? `<button class="ph add" data-a="addPhoto" aria-label="Add photo">+</button>` : ''}</div>
      <input type="file" id="file-ph" accept="image/*" capture="environment" multiple hidden>
      <span class="hint">Photos are stamped with the date, time and project, so they cannot be passed off as another day.</span>
      <button class="link" data-a="samplePh" style="align-self:flex-start">Add a sample photo (prototype)</button></div>
    ${field('What was done today?', 'D.rp.note', { area: 1, ph: 'e.g. Block work to window level on the east wall.' })}`,
    footer: btn('Next: materials', 'data-a="rp1"') + `<button class="link" data-a="saveDraft" style="text-align:center">Cancel</button>`,
    mount() { const f = $('#file-ph'); f?.addEventListener('change', async () => { const files = [...f.files].slice(0, 8 - r.photos.length); const t = Date.now(); for (const file of files) { try { r.photos.push(await photoFromFile(file, `${fdateLong(t)} ${ftime(t)} · ${pr.name}`, S.settings.quality)); } catch (e) { toast('Could not read that photo'); } } rerender(); }); }
  };
});
A.addPhoto = () => $('#file-ph')?.click();
A.samplePh = () => { const r = D.rp; if (r.photos.length >= 8) return toast('8 photos is the limit'); const t = Date.now(); r.photos.push(samplePhoto(`${fdateLong(t)} ${ftime(t)} · ${pj(r.pid)}`, r.photos.length + 2)); rerender(); };
A.rmPhoto = (el, e) => { e.stopPropagation(); D.rp.photos.splice(+el.dataset.i, 1); rerender(); };
A.saveDraft = () => { D.rp = null; back(); };
A.rp1 = () => { if (!D.rp.note.trim()) return toast('Add a line about what was done'); if (!D.rp.photos.length) return toast('Add at least one photo'); go('reportMaterials'); };

reg('reportMaterials', { role: 'supervisor', group: 'Supervisor', label: 'New report · 2 Materials' }, () => {
  const r = D.rp; const ms = matsOf(r.pid);
  return {
    title: 'Materials today', sub: 'Step 2 of 3 · optional', body: `${steps(2, 3)}<p class="hint">Enter what arrived and what was used. "Left" updates as you type.</p>
    ${ms.length ? ms.map(m => { const x = (r.mats[m.id] ||= { del: 0, used: 0 }); const before = matLeft(m, Infinity, r.editId); const left = before + (+x.del || 0) - (+x.used || 0);
      return `<div class="mat"><div class="between"><b>${esc(m.name)}</b><span class="sub">${esc(m.unit)} · was ${num(before)}</span></div><div class="cols">
      <div><small class="l">Delivered</small><input class="input" inputmode="numeric" data-mat="${m.id}" data-k="del" value="${x.del || ''}" placeholder="0" aria-label="${esc(m.name)} delivered"></div>
      <div><small class="l">Used</small><input class="input" inputmode="numeric" data-mat="${m.id}" data-k="used" value="${x.used || ''}" placeholder="0" aria-label="${esc(m.name)} used"></div>
      <div class="left ${left <= m.low ? 'low' : ''}" id="left-${m.id}" data-before="${before}" data-low="${m.low}"><small class="l" style="text-align:center;margin:0">Left</small>${num(left)}</div></div>
      ${left < 0 ? `<span class="err">Used more than is in stock. Check the numbers or count the stock.</span>` : ''}</div>`; }).join('') : empty('No materials set up', 'Your contractor adds materials to track. You can still send the report.')}
    ${btn('+ Add a material', 'data-go="materialEdit"', 'sec')}`,
    footer: btn('Next: issues and review', 'data-a="rp2"') + `<button class="link" data-a="rp2" style="text-align:center">Skip materials</button>`,
    mount() { $$('input[data-mat]').forEach(i => i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); const id = i.dataset.mat; const x = D.rp.mats[id] ||= { del: 0, used: 0 }; x[i.dataset.k] = +i.value || 0; const box = $('#left-' + id); const l = +box.dataset.before + x.del - x.used; box.classList.toggle('low', l <= +box.dataset.low); box.lastChild.textContent = num(l); })); }
  };
});
A.rp2 = () => go('reportReview');

reg('reportReview', { role: 'supervisor', group: 'Supervisor', label: 'New report · 3 Review' }, () => {
  const r = D.rp; const pr = P(r.pid); const used = Object.entries(r.mats).filter(([, x]) => x.del || x.used);
  return {
    title: 'Review and send', sub: 'Step 3 of 3', body: `${steps(3, 3)}
    <div class="card"><div class="between"><h3>Is there a problem to flag?</h3></div>${toggle('D.rp.issueOn', 'Report an issue', 'Delays, damage, theft, weather, safety')}
    ${r.issueOn ? `${field('What happened?', 'D.rp.issue.text', { area: 1, ph: 'e.g. Rain stopped work after 2pm.' })}<div class="field"><label>How serious?</label>${seg('D.rp.issue.sev', [['Low', 'Low'], ['Medium', 'Medium'], ['High', 'High']])}</div>` : ''}</div>
    <div class="card"><h3>Summary</h3><div class="between"><span class="sub">Stage</span><b>${esc(r.stage)}</b></div><div class="between"><span class="sub">Workers</span><b>${r.workers}</b></div><div class="between"><span class="sub">Photos</span><b>${r.photos.length}</b></div>
    <div class="between"><span class="sub">Materials</span><b>${used.length ? plural(used.length, 'item') : 'None entered'}</b></div><span>${esc(r.note)}</span></div>
    ${S.ui.offline ? `<div class="banner">No signal. The report will wait on your phone and send on its own when you are back online.</div>` : ''}
    <p class="hint">${r.editId ? 'This edit is recorded in the report history.' : 'After sending, you can edit for 24 hours. Edits are recorded. Then it locks.'}</p>`,
    footer: btn(r.editId ? 'Save changes' : S.ui.offline ? 'Save to send later' : 'Send report', 'data-a="rpSend"')
  };
});
A.rpSend = () => {
  const r = D.rp; if (r.issueOn && !r.issue.text.trim()) return toast('Describe the issue, or turn it off');
  const mats = Object.entries(r.mats).filter(([, x]) => x.del || x.used).map(([mid, x]) => ({ mid, del: +x.del || 0, used: +x.used || 0 }));
  const issue = r.issueOn ? { text: r.issue.text.trim(), sev: r.issue.sev, status: r.editId ? (S.reports.find(x => x.id === r.editId).issue?.status || 'open') : 'open' } : null;
  const pr = P(r.pid); let rep;
  if (r.editId) {
    rep = S.reports.find(x => x.id === r.editId); const ch = [];
    if (rep.note !== r.note) ch.push('notes'); if (rep.workers !== r.workers) ch.push('workers'); if (rep.stage !== r.stage) ch.push('stage'); if (rep.photos.length !== r.photos.length) ch.push('photos'); if (JSON.stringify(rep.mats) !== JSON.stringify(mats)) ch.push('materials'); if (!!rep.issue !== !!issue) ch.push('issue');
    Object.assign(rep, { stage: r.stage, workers: r.workers, note: r.note, photos: r.photos, mats, issue });
    (rep.edits ||= []).push({ ts: Date.now(), who: whoName(), what: ch.length ? 'Changed ' + ch.join(', ') : 'Saved without changes' });
    logAdd(pr.id, 'report', `Edited the report for ${fdate(rep.ts)} (${ch.join(', ') || 'no changes'})`);
  } else {
    rep = { id: uid('r'), pid: r.pid, ts: Date.now(), createdAt: Date.now(), stage: r.stage, workers: r.workers, note: r.note.trim(), by: whoName(), status: S.ui.offline ? 'waiting' : 'sent', photos: r.photos, mats, issue };
    S.reports.push(rep); logAdd(pr.id, 'report', `Sent the daily report (${plural(rep.photos.length, 'photo')})`);
    if (!S.ui.offline) { notify(pr.id, 'newReport', `New report on ${pr.name} from ${rep.by}.`, { name: 'reportDetail', p: { id: rep.id } }); if (issue) notify(pr.id, 'issue', `Issue reported on ${pr.name}: ${issue.text}`, { name: 'reportDetail', p: { id: rep.id } }); }
    matsOf(pr.id).filter(m => matLeft(m) <= m.low && mats.some(x => x.mid === m.id)).forEach(m => notify(pr.id, 'lowStock', `${m.name} is running low on ${pr.name}: ${num(matLeft(m))} ${m.unit} left.`, { name: 'stock', p: {} }));
  }
  D.rp = null; save(); go('reportSaved', { id: rep.id }, { root: true });
};

reg('reportSaved', { role: 'supervisor', group: 'Supervisor', label: 'Report sent' }, p => {
  const r = S.reports.find(x => x.id === p.id) || reportsOf(S.ui.pid)[0]; const w = r.status === 'waiting';
  return { title: w ? 'Saved on your phone' : 'Report sent', back: false, tabs: tabsFor('home'), body: `<div class="logo" style="margin-top:16px;${w ? 'background:var(--amber-tint);color:var(--amber)' : ''}">${w ? '◔' : '✓'}</div>
  <div style="text-align:center"><h2 class="big-h" style="font-size:22px">${w ? 'Waiting for signal' : 'Your contractor can see it now'}</h2><p class="hint" style="margin-top:6px">${w ? 'Do not worry, nothing is lost. It sends by itself when your phone is online.' : `${pj(r.pid)} · ${fdate(r.ts)} · ${ftime(r.ts)}`}</p></div>
  ${w && !S.ui.offline ? btn('Send now', 'data-a="syncNow"') : ''}${btn('View report', `data-go="reportDetail" data-p='${esc(JSON.stringify({ id: r.id }))}'`, 'sec')}${btn('Back to today', 'data-go="supHome"', 'ghost')}` };
});

/* ---------- history ---------- */
reg('history', { role: 'supervisor', group: 'Supervisor', label: 'Report history' }, () => {
  const pr = curP(); if (!pr) return { title: 'Reports', tabs: tabsFor('history'), body: empty('No project yet', 'You are not on a project.') }; D.hf ||= 'all'; let rs = reportsOf(pr.id); if (D.hf === 'issues') rs = rs.filter(r => r.issue); if (D.hf === 'photos') rs = rs.filter(r => r.photos.length > 1);
  return { title: 'Reports', sub: pr.name, tabs: tabsFor('history'), body: `${seg('D.hf', [['all', 'All'], ['issues', 'With issues'], ['photos', '2+ photos']])}${rs.length ? `<div class="list">${rs.map(reportRow).join('')}</div>` : empty('No reports here', D.hf === 'all' ? 'Your first report will show here.' : 'Nothing matches this filter.')}` };
});

/* ---------- detail ---------- */
reg('reportDetail', { role: 'all', group: 'Reports', label: 'Report detail' }, p => {
  const r = S.reports.find(x => x.id === p.id); if (!r) return { title: 'Report', body: empty('Report not found', 'It may have been deleted.') };
  const client = S.ui.role === 'client'; const pr = P(r.pid); const cs = S.comments.filter(c => c.rid === r.id).sort((a, b) => a.ts - b.ts);
  const showMats = !client || pr.share.materials; const left = canEdit(r) ? Math.max(0, Math.ceil((DAY - (Date.now() - r.createdAt)) / 36e5)) : 0;
  return {
    title: fdateLong(r.ts), sub: `${pr.name} · ${ftime(r.ts)}`, action: !client && canEdit(r) ? { label: 'Edit', attrs: `data-a="editReport" data-id="${r.id}"` } : null,
    body: `<div class="meta">${tag(r.stage, 'brand')}${tag(plural(r.workers, 'worker'))}${r.status === 'waiting' ? tag('Waiting for signal', 'amber') : tag('Sent ' + ftime(r.ts), 'ok')}${r.edits ? tag('Edited', 'amber') : ''}</div>
    <div class="pgrid">${r.photos.map((src, i) => `<img src="${src}" alt="Site photo ${i + 1}" data-a="photo" data-cap="${esc(fdateLong(r.ts) + ' · ' + pr.name)}" style="cursor:zoom-in">`).join('')}</div>
    <div class="card"><span class="lbl">What was done</span><p>${esc(r.note)}</p><span class="sub">By ${esc(r.by)}</span></div>
    ${r.issue && !client ? `<div class="banner ${r.issue.status === 'open' ? 'bad' : 'ok'}"><b>${r.issue.status === 'open' ? r.issue.sev + ' issue' : 'Issue resolved'}:</b> ${esc(r.issue.text)} ${S.ui.role === 'contractor' && r.issue.status === 'open' ? btn('Mark resolved', `data-a="resolve" data-id="${r.id}"`, 'sm') : ''}</div>` : ''}
    ${showMats && r.mats.length ? `<div class="card"><span class="lbl">Materials</span><table class="tbl"><thead><tr><th>Item</th><th>In</th><th>Used</th></tr></thead><tbody>${r.mats.map(x => { const m = S.materials.find(m => m.id === x.mid); return m ? `<tr><td>${esc(m.name)}</td><td>${x.del ? '+' + num(x.del) : '–'}</td><td>${x.used ? num(x.used) : '–'}</td></tr>` : ''; }).join('')}</tbody></table></div>` : ''}
    ${!client ? `<div class="sticky">${canEdit(r) ? `You can edit this report for about ${left} more ${left === 1 ? 'hour' : 'hours'}. Edits are recorded.` : 'This report is locked. It was sent more than 24 hours ago and cannot be changed.'}${r.edits ? `<br><br><b>Edit history</b><br>${r.edits.map(e => `${esc(e.who)}, ${fdate(e.ts)} ${ftime(e.ts)}: ${esc(e.what)}`).join('<br>')}` : ''}</div>` : ''}
    <div class="sect">Comments</div><div class="thread">${cs.length ? cs.map(c => `<div class="msg ${c.who === whoName() ? 'me' : ''}"><small>${esc(c.who)} · ${fdate(c.ts)} ${ftime(c.ts)}</small>${esc(c.text)}</div>`).join('') : '<span class="hint">No comments yet.</span>'}</div>
    <div class="field">${field('Add a comment', 'D.cm', { area: 1, ph: client ? 'Ask a question or say what you think' : 'Reply to the team' })}</div>${btn('Post comment', `data-a="postComment" data-id="${r.id}"`, 'sec')}`
  };
});
A.postComment = el => {
  const t = (D.cm || '').trim(); if (!t) return toast('Write a comment first'); const r = S.reports.find(x => x.id === el.dataset.id); const pr = P(r.pid);
  S.comments.push({ id: uid('c'), rid: r.id, who: whoName(), role: S.ui.role, ts: Date.now(), text: t }); logAdd(pr.id, 'comment', `Commented on the report for ${fdate(r.ts)}`);
  if (S.ui.role !== 'contractor') notify(pr.id, 'comment', `${whoName()} commented on the ${pr.name} report for ${fdate(r.ts)}.`, { name: 'reportDetail', p: { id: r.id } });
  D.cm = ''; save(); rerender(); toast('Comment posted');
};

/* ---------- weekly summary ---------- */
reg('weekly', { role: 'all', group: 'Reports', label: 'Weekly summary' }, p => {
  const pr = P(p.id) || curP(); D.wk ??= 0; const ws = weekStart(Date.now()) + D.wk * 7 * DAY; const w = weekSummary(pr.id, ws);
  const client = S.ui.role === 'client';
  if (client && !pr.share.timeline) { w.days = w.avg = '–'; w.photos = []; }
  if (client) w.issues = '–';
  if (client && !pr.share.stages) w.stageEvents = [];
  return {
    title: 'Weekly summary', sub: pr.name, body: `<div class="between"><button class="btn sm ghost" data-a="wkMove" data-d="-1" aria-label="Previous week">‹</button><b>${fdate(ws)} – ${fdate(ws + 6 * DAY)}</b><button class="btn sm ghost" data-a="wkMove" data-d="1" aria-label="Next week" ${D.wk >= 0 ? 'disabled' : ''}>›</button></div>
    <div class="stats"><div class="stat"><b>${w.days}</b><span>Days reported</span></div><div class="stat"><b>${w.avg}</b><span>Avg workers</span></div>${client ? '' : `<div class="stat ${w.issues ? 'w' : ''}"><b>${w.issues}</b><span>Issues</span></div>`}</div>
    ${client && !pr.share.stages ? '' : `<div class="card"><span class="lbl">Current stage</span><b>${esc(stageNow(pr).name)}</b><span class="sub">${stageLine(pr)}</span>${w.stageEvents.length ? `<span>${w.stageEvents.map(esc).join('<br>')}</span>` : ''}</div>`}
    ${w.mats.length && (S.ui.role !== 'client' || pr.share.materials) ? `<div class="card"><span class="lbl">Materials used</span><span>${w.mats.map(esc).join('<br>')}</span></div>` : ''}
    ${w.photos.length ? `<div class="pgrid">${w.photos.map(src => `<img src="${src}" alt="Week photo" data-a="photo">`).join('')}</div>` : ''}
    ${!w.rs.length ? empty('No reports this week', 'Nothing was reported between these dates.') : ''}`,
    footer: client ? '' : btn('Copy summary for WhatsApp', `data-a="copy" data-text="${esc(summaryText(pr, ws))}" data-msg="Summary copied"`)
  };
});
A.wkMove = el => { D.wk = Math.min(0, (D.wk || 0) + +el.dataset.d); rerender(); };
