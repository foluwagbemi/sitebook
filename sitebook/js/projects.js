'use strict';
/* Contractor home, create project, stages, team, client link, project overview, issues, activity, alerts, supervisor home. */
const ST_LABEL = { todo: 'Not started', prog: 'In progress', done: 'Done' };
const ST_CLS = { todo: '', prog: 'amber', done: 'ok' };
const projCard = p => {
  const days = daysSince(p.id), iss = openIssues(p.id).length, low = lowMats(p.id).length; const c = stageCounts(p);
  const flag = days >= 2 ? tag(days >= 99 ? 'No reports yet' : `No report in ${days} days`, 'warn') : tag(todayReport(p.id) ? 'Reported today' : 'Reported ' + (days === 1 ? 'yesterday' : 'today'), 'ok');
  return `<button class="card" data-a="openProject" data-id="${p.id}" style="text-align:left"><div class="between"><h3>${esc(p.name)}</h3><span class="go" style="color:var(--ink-3);font-size:20px">›</span></div>
  <span class="sub">${esc(p.location)} · Now: <b>${esc(stageNow(p).name)}</b></span>
  <div class="meta">${flag}${iss ? tag(plural(iss, 'open issue'), 'amber') : ''}${low ? tag(plural(low, 'low material'), 'amber') : ''}<span class="tag">${c.done}/${p.stages.length} stages</span></div></button>`;
};
A.openProject = el => { D.pt = 'overview'; S.ui.pid = el.dataset.id; save(); go('project', { id: el.dataset.id }); };

reg('projects', { role: 'contractor', group: 'Contractor', label: 'Projects' }, () => {
  const ps = myProjects();
  const need = ps.filter(p => daysSince(p.id) >= 2 || openIssues(p.id).length);
  return {
    title: S.company?.name || 'Projects', sub: plural(ps.length, 'active project'), action: { label: '+ New', attrs: 'data-a="newProj"' }, tabs: tabsFor('projects'),
    body: !ps.length ? empty('No projects yet', 'Create your first project, add your supervisor, and daily reports start arriving here.', btn('Create a project', 'data-a="newProj"')) :
      `${need.length ? `<div class="banner">${plural(need.length, 'project')} need your attention</div>` : ''}${ps.map(projCard).join('')}
      <button class="link" data-go="archived" style="align-self:center">Archived projects</button>`
  };
});
A.newProj = () => { D.np = { name: '', location: '', clientName: '', clientPhone: '', budget: '', start: inputDate(Date.now()), end: '', stages: STAGES_DEFAULT.map(n => ({ id: uid('s'), name: n, status: 'todo' })), team: [] }; go('newProject'); };

reg('archived', { role: 'contractor', group: 'Contractor', label: 'Archived projects' }, () => {
  const a = S.projects.filter(p => p.status === 'archived');
  return { title: 'Archived projects', body: a.length ? a.map(p => listItem(esc(p.name), esc(p.location), btn('Restore', `data-a="restore" data-id="${p.id}"`, 'sm sec'))).join('') : empty('Nothing archived', 'Finished projects you archive stay here with all their reports.') };
});
A.restore = el => { P(el.dataset.id).status = 'active'; save(); rerender(); toast('Project restored'); };

/* ---------- create project: 4 steps ---------- */
reg('newProject', { role: 'contractor', group: 'Create project', label: '1 · Project details' }, () => {
  D.np ||= { name: '', location: '', clientName: '', clientPhone: '', budget: '', start: inputDate(Date.now()), end: '', stages: STAGES_DEFAULT.map(n => ({ id: uid('s'), name: n, status: 'todo' })), team: [] };
  return { title: 'New project', sub: 'Step 1 of 4 · Details', body: `${steps(1, 4)}
  ${field('Project name', 'D.np.name', { ph: 'e.g. Lekki Duplex' })}${field('Location', 'D.np.location', { ph: 'e.g. Lekki Phase 1, Lagos' })}
  ${field('Client name', 'D.np.clientName', { ph: 'Who is this for?' })}${field('Client phone (optional)', 'D.np.clientPhone', { type: 'tel', mode: 'tel' })}
  ${field('Budget in ₦ (optional)', 'D.np.budget', { mode: 'numeric', ph: '85000000', hint: 'Only you see the budget.' })}
  <div class="two">${field('Start date', 'D.np.start', { type: 'date' })}${field('Planned end', 'D.np.end', { type: 'date' })}</div>`,
    footer: btn('Next: stages', 'data-a="np1"') };
});
A.np1 = () => { if (!(D.np.name || '').trim()) return toast('Give the project a name'); if (!(D.np.location || '').trim()) return toast('Add the location'); go('stages', { mode: 'new' }); };

/* stages: used while creating (draft) and later (live) */
const stagesRef = p => p.mode === 'new' ? D.np.stages : P(p.id).stages;
reg('stages', { role: 'contractor', group: 'Create project', label: '2 · Stages (or edit stages)' }, p => {
  const arr = stagesRef(p); const isNew = p.mode === 'new'; const own = isNew || S.ui.role === 'contractor';
  return {
    title: isNew ? 'New project' : 'Stages', sub: isNew ? 'Step 2 of 4 · Stages' : P(p.id).name, body: `${isNew ? steps(2, 4) : ''}
    <p class="hint">${isNew ? 'These are the usual stages. Rename, reorder, add or remove to match this job.' : 'Set where each stage stands. Clients see this on their link.'}</p>
    <div class="list">${arr.map((s, i) => `<div class="li" style="flex-wrap:wrap"><span class="av" style="width:32px;height:32px;font-size:13px">${i + 1}</span>
      <input class="input" style="flex:1;min-height:40px;padding:6px 10px" value="${esc(s.name)}" ${own ? '' : 'readonly'} data-a-input="stName" data-i="${i}" aria-label="Stage ${i + 1} name">
      ${own ? `<button class="btn sm ghost" data-a="stMove" data-i="${i}" data-d="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button><button class="btn sm ghost" data-a="stMove" data-i="${i}" data-d="1" aria-label="Move down" ${i === arr.length - 1 ? 'disabled' : ''}>↓</button>
      <button class="btn sm danger" data-a="stDel" data-i="${i}" aria-label="Remove stage">✕</button>` : ''}
      ${isNew ? '' : `<div class="seg" style="width:100%;margin-top:6px">${['todo', 'prog', 'done'].map(k => `<button class="${s.status === k ? 'on' : ''}" data-a="stStatus" data-i="${i}" data-v="${k}">${ST_LABEL[k]}</button>`).join('')}</div>`}</div>`).join('')}</div>
    ${own ? btn('+ Add a stage', 'data-a="stAdd" data-mode="' + (isNew ? 'new' : P(p.id).id) + '"', 'sec') : ''}`,
    footer: isNew ? btn('Next: team', 'data-a="np2"') : btn('Done', 'data-a="back"')
  };
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset?.aInput === 'stName') { const p = cur().p; stagesRef(p)[+t.dataset.i].name = t.value; save(); } });
const stMeta = () => cur().p;
Object.assign(A, {
  stMove: el => { const a = stagesRef(stMeta()), i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); rerender(); },
  stDel: el => { const a = stagesRef(stMeta()); if (a.length <= 1) return toast('Keep at least one stage'); a.splice(+el.dataset.i, 1); save(); rerender(); },
  stAdd: () => { stagesRef(stMeta()).push({ id: uid('s'), name: 'New stage', status: 'todo' }); save(); rerender(); setTimeout(() => { const ins = $$('input[data-a-input="stName"]'); const l = ins[ins.length - 1]; l?.focus(); l?.select(); }, 30); },
  stStatus: el => {
    const pr = P(stMeta().id), s = pr.stages[+el.dataset.i]; if (s.status === el.dataset.v) return; s.status = el.dataset.v;
    logAdd(pr.id, 'stage', `Marked ${s.name} as ${ST_LABEL[s.status].toLowerCase()}`); save(); rerender();
  },
  np2: () => go('team', { mode: 'new' })
});

/* team */
const teamRef = p => p.mode === 'new' ? D.np.team : P(p.id).team;
reg('team', { role: 'contractor', group: 'Create project', label: '3 · Team (or project team)' }, p => {
  const isNew = p.mode === 'new'; const t = teamRef(p);
  return {
    title: isNew ? 'New project' : 'Project team', sub: isNew ? 'Step 3 of 4 · Team' : P(p.id).name, action: isNew ? null : { label: '+ Add', attrs: 'data-a="addMember"' },
    body: `${isNew ? steps(3, 4) : ''}<p class="hint">Invite the site supervisor who will write the daily reports. They get a link by SMS or WhatsApp.</p>
    ${t.length ? `<div class="list">${t.map((m, i) => listItem(esc(m.name), `${ROLE_LABEL[m.role] || m.role} · ${esc(m.phone || 'no phone')}`, `${tag(m.status === 'invited' ? 'Invited' : 'Active', m.status === 'invited' ? 'amber' : 'ok')}`, `data-a="member" data-i="${i}"`, `<span class="av">${initials(m.name)}</span>`)).join('')}</div>` : empty('No one added yet', 'You can skip this and invite people later.')}
    ${btn('+ Add a person', 'data-a="addMember"', 'sec')}`,
    footer: isNew ? btn('Next: client link', 'data-a="np3"') + `<button class="link" data-a="np3" style="text-align:center">Skip for now</button>` : ''
  };
});
const memberForm = (title, ok) => `<h2>${title}</h2>${field('Full name', 'D.mm.name', { ph: 'e.g. Chidi Okafor' })}${field('Phone number', 'D.mm.phone', { type: 'tel', mode: 'tel' })}
  <div class="field"><label>Role</label>${seg('D.mm.role', [['supervisor', 'Supervisor'], ['engineer', 'Engineer']])}</div>${btn(ok, 'data-a="mmSave"')}${btn('Cancel', 'data-a="ovClose" data-force', 'ghost')}`;
A.addMember = () => { D.mm = { name: '', phone: '', role: 'supervisor', i: null }; openSheet(memberForm('Invite someone', 'Send invite')); };
A.member = el => {
  const m = teamRef(stMeta())[+el.dataset.i]; D.mm = { ...m, i: +el.dataset.i };
  openSheet(`<h2>${esc(m.name)}</h2><p class="hint">${ROLE_LABEL[m.role]} · ${esc(m.phone || '')}</p>${m.status === 'invited' ? btn('Send invite again', 'data-a="mmResend"', 'sec') : ''}${btn('Edit details', 'data-a="mmEdit"', 'sec')}${btn('Remove from project', 'data-a="mmRemove"', 'danger')}${btn('Close', 'data-a="ovClose" data-force', 'ghost')}`);
};
A.mmEdit = () => openSheet(memberForm('Edit person', 'Save'));
A.mmResend = () => { closeSheet(); toast('Invite sent again'); };
A.mmRemove = () => confirmDlg({ title: 'Remove ' + D.mm.name + '?', msg: 'They can no longer write reports for this project. Reports they already sent stay.', ok: 'Remove', danger: 1, fn: () => { const a = teamRef(stMeta()); const i = a.findIndex(x => x.id === D.mm.id); if (i > -1) a.splice(i, 1); const pr = stMeta().id && P(stMeta().id); if (pr) logAdd(pr.id, 'team', `Removed ${D.mm.name} from the project`); save(); rerender(); } });
A.mmSave = () => {
  const m = D.mm; if (!m.name.trim()) return toast('Enter a name'); if (!/^\+?[\d\s]{10,}$/.test(m.phone || '')) return toast('Enter a valid phone number');
  const a = teamRef(stMeta()); const pr = stMeta().id && P(stMeta().id);
  if (m.i != null) { Object.assign(a[m.i], { name: m.name, phone: m.phone, role: m.role }); }
  else { a.push({ id: uid('t'), name: m.name, phone: m.phone, role: m.role, status: 'invited' }); if (pr) logAdd(pr.id, 'team', `Invited ${m.name} as ${ROLE_LABEL[m.role].toLowerCase()}`); }
  save(); closeSheet(); toast(m.i != null ? 'Saved' : 'Invite sent');
};
A.np3 = () => go('newShare');

/* share / client link */
const shareMsg = p => `Hello ${p.client?.name || ''}, you can follow progress on ${p.name} from this link. You will see daily photos and updates, no sign-in needed:\n${linkOf(p)}`;
reg('newShare', { role: 'contractor', group: 'Create project', label: '4 · Client link' }, () => {
  const n = D.np; n.share ||= { timeline: true, stages: true, plans: true, materials: false }; const preview = { name: n.name, code: (n.name || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18) + '-xxxx', client: { name: n.clientName } };
  return { title: 'New project', sub: 'Step 4 of 4 · Client link', body: `${steps(4, 4)}
  <p>Your client follows progress from a private link. They can look and comment but not change anything.</p>
  <div class="card tint"><span class="sub">Client link</span><b style="word-break:break-all">${esc(LINK_BASE + preview.code)}</b></div>
  <div class="card"><h3>What can the client see?</h3>${toggle('D.np.share.timeline', 'Daily reports and photos')}${toggle('D.np.share.stages', 'Stage progress')}${toggle('D.np.share.plans', 'Building plans')}${toggle('D.np.share.materials', 'Materials stock', 'Off by default')}</div>
  <p class="hint">Budget and costs are never shown to the client.</p>`,
    footer: btn('Create project', 'data-a="npCreate"')
  };
});
A.npCreate = () => {
  const n = D.np; const code = (n.name || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18).replace(/-$/, '') + '-' + Math.random().toString(36).slice(2, 6);
  const p = { id: uid('p'), name: n.name.trim(), location: n.location.trim(), client: { name: n.clientName, phone: n.clientPhone }, budget: +n.budget || 0, start: n.start ? new Date(n.start).getTime() : Date.now(), end: n.end ? new Date(n.end).getTime() : null, status: 'active', stages: n.stages, code, share: n.share || { timeline: true, stages: true, plans: true, materials: false }, team: n.team };
  S.projects.push(p); S.ui.pid = p.id; logAdd(p.id, 'project', 'Created the project'); D.np = null; save();
  go('projectCreated', { id: p.id }, { root: true });
};
reg('projectCreated', { role: 'contractor', group: 'Create project', label: 'Project created' }, p => {
  const pr = P(p.id) || curP();
  return { bare: false, title: 'Project created', back: false, body: `<div class="logo" style="margin-top:12px">✓</div><div style="text-align:center"><h2 class="big-h" style="font-size:22px">${esc(pr.name)} is ready</h2><p class="hint" style="margin-top:6px">Share the link with your client and your supervisor can start reporting.</p></div>
  <div class="card tint"><span class="sub">Client link</span><b style="word-break:break-all">${esc(linkOf(pr))}</b></div>${btn('Copy message for WhatsApp', `data-a="copy" data-text="${esc(shareMsg(pr))}" data-msg="Message copied"`)}`,
    footer: btn('Open project', `data-a="openProject" data-id="${pr.id}"`) + btn('Back to projects', 'data-go="projects"', 'ghost') };
});

reg('share', { role: 'contractor', group: 'Project', label: 'Client link' }, p => {
  const pr = P(p.id); return {
    title: 'Client link', sub: pr.name, body: `<div class="card tint"><span class="sub">Anyone with this link can view. No sign-in.</span><b style="word-break:break-all">${esc(linkOf(pr))}</b></div>
    ${btn('Copy message for WhatsApp', `data-a="copy" data-text="${esc(shareMsg(pr))}" data-msg="Message copied"`)}${btn('Copy link only', `data-a="copy" data-text="${esc(linkOf(pr))}" data-msg="Link copied"`, 'sec')}
    <div class="card"><h3>What the client sees</h3>${['timeline|Daily reports and photos', 'stages|Stage progress', 'plans|Building plans', 'materials|Materials stock'].map(x => { const [k, l] = x.split('|'); return toggle('S.projects.' + S.projects.indexOf(pr) + '.share.' + k, l); }).join('')}</div>
    ${btn('Preview as client', `data-a="asClient" data-id="${pr.id}"`, 'sec')}
    <button class="link" data-a="newLink" data-id="${pr.id}" style="align-self:flex-start">Make a new link (the old one stops working)</button>`
  };
});
A.asClient = el => { S.ui.pid = el.dataset.id; S.ui.role = 'client'; S.ui.clientName = P(el.dataset.id).client?.name || 'Client'; save(); go('clientHome', {}, { root: true }); };
A.newLink = el => confirmDlg({ title: 'Make a new link?', msg: 'Your client will need the new link. The old one stops working right away.', ok: 'Make new link', fn: () => { const p = P(el.dataset.id); p.code = p.code.replace(/-[a-z0-9]+$/, '') + '-' + Math.random().toString(36).slice(2, 6); logAdd(p.id, 'project', 'Made a new client link'); save(); rerender(); toast('New link ready'); } });

/* project overview */
reg('project', { role: 'contractor', group: 'Project', label: 'Project overview' }, p => {
  const pr = P(p.id) || curP(); S.ui.pid = pr.id; const tab = D.pt || 'overview'; const rs = reportsOf(pr.id); const c = stageCounts(pr);
  const ms = matsOf(pr.id); const iss = openIssues(pr.id);
  let body = '';
  if (tab === 'overview') body = `<div class="stats"><div class="stat"><b>${c.done}/${pr.stages.length}</b><span>Stages done</span></div><div class="stat"><b>${rs.length}</b><span>Reports</span></div><div class="stat ${iss.length ? 'w' : ''}"><b>${iss.length}</b><span>Open issues</span></div></div>
    <div class="card"><div class="between"><h3>Stages</h3><button class="link" data-go="stages" data-p='${esc(JSON.stringify({ id: pr.id }))}'>Update</button></div>
    ${pr.stages.map(s => `<div class="between"><span>${esc(s.name)}</span>${tag(ST_LABEL[s.status], ST_CLS[s.status])}</div>`).join('')}</div>
    ${daysSince(pr.id) >= 2 ? `<div class="banner bad">${daysSince(pr.id) >= 99 ? 'No report yet.' : `No report for ${daysSince(pr.id)} days.`} ${btn('Remind supervisor', `data-a="remind" data-id="${pr.id}"`, 'sm sec')}</div>` : ''}
    ${iss.length ? `<button class="card" data-go="issues" data-p='${esc(JSON.stringify({ id: pr.id }))}' style="text-align:left"><h3>${plural(iss.length, 'open issue')}</h3><span class="sub">${esc(iss[0].issue.text)}</span></button>` : ''}
    <div class="card"><h3>People</h3>${pr.team.map(m => `<div class="between"><span>${esc(m.name)}</span><span class="sub">${ROLE_LABEL[m.role]}</span></div>`).join('') || '<span class="sub">No one invited yet</span>'}
    <button class="link" data-go="team" data-p='${esc(JSON.stringify({ id: pr.id }))}' style="align-self:flex-start">Manage team</button></div>
    <div class="list">${listItem('Weekly summary', 'Send to your client every week', '', `data-go="weekly" data-p='${esc(JSON.stringify({ id: pr.id }))}'`)}${listItem('Client link', 'Share and choose what they see', '', `data-go="share" data-p='${esc(JSON.stringify({ id: pr.id }))}'`)}${listItem('Activity log', 'Who did what and when', '', `data-go="activity" data-p='${esc(JSON.stringify({ id: pr.id }))}'`)}${listItem('Project settings', 'Edit, archive or delete', '', `data-go="projectSettings" data-p='${esc(JSON.stringify({ id: pr.id }))}'`)}</div>`;
  if (tab === 'reports') body = rs.length ? rs.map(reportRow).join('') : empty('No reports yet', 'Reports from your supervisor show here the moment they are sent.');
  if (tab === 'materials') body = ms.length ? `<div class="list">${ms.map(m => { const l = matLeft(m); return listItem(esc(m.name), `Opening ${num(m.opening)} ${m.unit}`, `<b class="${l <= m.low ? 'low' : ''}">${num(l)} left</b>`, `data-go="materialDetail" data-p='${esc(JSON.stringify({ id: m.id }))}'`); }).join('')}</div>${btn('Open stock', 'data-go="stock"', 'sec')}` : empty('No materials yet', 'Add the materials you track, like cement and blocks.', btn('Add material', 'data-go="materialEdit"'));
  if (tab === 'plans') { const ds = docsOf(pr.id); body = ds.length ? `<div class="list">${ds.map(docRow).join('')}</div>${btn('Open plans', 'data-go="plans"', 'sec')}` : empty('No plans yet', 'Upload architectural and structural drawings so the site always has the latest.', btn('Upload a plan', 'data-go="plans"')); }
  return {
    title: pr.name, sub: pr.location, tabs: tabsFor('projects'), action: { label: 'Share', attrs: `data-go="share" data-p='${esc(JSON.stringify({ id: pr.id }))}'` },
    body: seg('D.pt', [['overview', 'Overview'], ['reports', 'Reports'], ['materials', 'Materials'], ['plans', 'Plans']]) + body
  };
});
A.remind = el => { const p = P(el.dataset.id); toast('Reminder sent to ' + (p.team[0]?.name || 'the supervisor')); logAdd(p.id, 'project', 'Sent a reminder to report'); save(); };

reg('projectSettings', { role: 'contractor', group: 'Project', label: 'Project settings' }, p => {
  const i = S.projects.findIndex(x => x.id === p.id), pr = S.projects[i];
  return {
    title: 'Project settings', sub: pr.name, body: `${field('Project name', `S.projects.${i}.name`)}${field('Location', `S.projects.${i}.location`)}${field('Client name', `S.projects.${i}.client.name`)}${field('Budget in ₦', `S.projects.${i}.budget`, { mode: 'numeric' })}
    <p class="hint">Changes save as you type.</p>${btn('Archive project', `data-a="archive" data-id="${pr.id}"`, 'sec')}${btn('Delete project', `data-a="delProj" data-id="${pr.id}"`, 'danger')}`
  };
});
A.archive = el => confirmDlg({ title: 'Archive this project?', msg: 'It moves out of your list. All reports and photos are kept and you can restore it.', ok: 'Archive', fn: () => { const p = P(el.dataset.id); p.status = 'archived'; logAdd(p.id, 'project', 'Archived the project'); save(); go('projects', {}, { root: true }); toast('Project archived'); } });
A.delProj = el => confirmDlg({ title: 'Delete this project?', msg: 'This removes the project, its reports, photos, materials and plans for good.', ok: 'Delete everything', danger: 1, fn: () => { const id = el.dataset.id; S.projects = S.projects.filter(p => p.id !== id); S.reports = S.reports.filter(r => r.pid !== id); S.materials = S.materials.filter(m => m.pid !== id); S.docs = S.docs.filter(d => d.pid !== id); S.log = S.log.filter(l => l.pid !== id); S.notes = S.notes.filter(n => n.pid !== id); save(); go('projects', {}, { root: true }); toast('Project deleted'); } });

/* issues and activity */
reg('issues', { role: 'contractor', group: 'Project', label: 'Issues' }, p => {
  const pr = P(p.id) || curP(); const all = reportsOf(pr.id).filter(r => r.issue);
  const row = r => `<div class="card"><div class="between"><b>${fdate(r.ts)}</b>${tag(r.issue.status === 'open' ? r.issue.sev : 'Resolved', r.issue.status === 'open' ? 'amber' : 'ok')}</div><span>${esc(r.issue.text)}</span><span class="sub">Reported by ${esc(r.by)}</span>
    <div class="between"><button class="link" data-go="reportDetail" data-p='${esc(JSON.stringify({ id: r.id }))}'>Open report</button>${r.issue.status === 'open' && S.ui.role !== 'client' ? btn('Mark resolved', `data-a="resolve" data-id="${r.id}"`, 'sm') : ''}</div></div>`;
  return { title: 'Issues', sub: pr.name, body: all.length ? all.map(row).join('') : empty('No issues reported', 'When a supervisor flags a problem, it appears here until you resolve it.') };
});
A.resolve = el => { const r = S.reports.find(x => x.id === el.dataset.id); r.issue.status = 'resolved'; logAdd(r.pid, 'issue', `Resolved an issue: ${r.issue.text}`); save(); rerender(); toast('Marked resolved'); };

const LOG_ICON = { stage: '▮', doc: '▤', report: '✎', issue: '!', team: '☺', project: '⌂', material: '▥', comment: '✉' };
reg('activity', { role: 'contractor', group: 'Project', label: 'Activity log' }, p => {
  const pr = P(p.id) || curP(); const l = S.log.filter(x => x.pid === pr.id).sort((a, b) => b.ts - a.ts);
  return { title: 'Activity log', sub: pr.name, body: `<p class="hint">Every change is recorded with who did it and when. Entries cannot be edited or deleted.</p>${l.length ? `<div class="list">${l.map(x => listItem(esc(x.text), `${esc(x.who)} · ${fdate(x.ts)} ${ftime(x.ts)}`, '', 'style="cursor:default"', `<span class="av" style="font-size:16px">${LOG_ICON[x.type] || '•'}</span>`)).join('')}</div>` : empty('Nothing yet', 'Actions like reports, stage changes and uploads will be listed here.')}` };
});

reg('notifications', { role: 'contractor', group: 'Alerts', label: 'Notifications' }, () => {
  const ns = S.notes.slice().sort((a, b) => b.ts - a.ts);
  const IC = { issue: '!', comment: '✉', missed: '◔', newReport: '✎', lowStock: '▥' };
  return { title: 'Alerts', tabs: tabsFor('alerts'), action: ns.some(n => !n.read) ? { label: 'Mark all read', attrs: 'data-a="readAll"' } : null,
    body: ns.length ? `<div class="list">${ns.map(n => listItem(`<span style="${n.read ? 'font-weight:400' : ''}">${esc(n.text)}</span>`, `${P(n.pid)?.name || ''} · ${fdate(n.ts)} ${ftime(n.ts)}`, n.read ? '' : '<span class="tag brand">New</span>', `data-a="openNote" data-id="${n.id}"`, `<span class="av">${IC[n.type] || '•'}</span>`)).join('')}</div>` : empty('All quiet', 'Alerts for new reports, issues, comments and low materials show up here.') };
});
A.readAll = () => { S.notes.forEach(n => n.read = true); save(); rerender(); };
A.openNote = el => { const n = S.notes.find(x => x.id === el.dataset.id); n.read = true; save(); if (n.go) { if (n.pid) S.ui.pid = n.pid; go(n.go.name, n.go.p); } else rerender(); };

/* supervisor home */
reg('supHome', { role: 'supervisor', group: 'Supervisor', label: 'Home' }, () => {
  const ps = myProjects(); const pr = curP();
  if (!pr) return { title: 'Today', tabs: tabsFor('home'), body: empty('No project yet', 'Your contractor will invite you to a project. Open the invite link to join.', btn('I have an invite link', 'data-go="invite"')) };
  const t = todayReport(pr.id); const waiting = S.reports.filter(r => r.status === 'waiting').length; const last = reportsOf(pr.id)[0];
  return {
    title: pr.name, sub: fdate(Date.now()) + ' · ' + pr.location, tabs: tabsFor('home'),
    body: `${ps.length > 1 ? `<div class="chips">${ps.map(x => `<button class="chip ${x.id === pr.id ? 'on' : ''}" data-a="pickProj" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
    ${waiting ? `<div class="banner">${plural(waiting, 'report')} waiting for signal. ${S.ui.offline ? 'It sends on its own when you are back online.' : ''} ${!S.ui.offline ? btn('Send now', 'data-a="syncNow"', 'sm') : ''}</div>` : ''}
    <div class="card ${t ? 'tint' : ''}"><h3>${t ? 'Today\'s report is in ✓' : 'No report yet today'}</h3><span class="sub">${t ? `Sent ${ftime(t.ts)} · ${plural(t.photos.length, 'photo')}` : 'Takes about two minutes. Photos, workers, materials.'}</span>
    ${btn(t ? 'Add another report' : 'Write today\'s report', 'data-a="newReport"', t ? 'sec' : 'big')}</div>
    <div class="card"><div class="between"><h3>Current stage</h3>${tag(stageNow(pr).name, 'brand')}</div><span class="sub">${stageLine(pr)}</span><button class="link" data-go="stages" data-p='${esc(JSON.stringify({ id: pr.id }))}' style="align-self:flex-start">Update stages</button></div>
    <div class="list">${listItem('Building plans', plural(docsOf(pr.id).length, 'file'), '', 'data-go="plans"')}${listItem('Issues', plural(openIssues(pr.id).length, 'open issue'), '', `data-go="issues" data-p='${esc(JSON.stringify({ id: pr.id }))}'`)}</div>
    ${lowMats(pr.id).length ? `<button class="card" data-go="stock" style="text-align:left;border-color:var(--warn)"><h3 style="color:var(--warn)">Running low</h3><span class="sub">${lowMats(pr.id).map(m => `${esc(m.name)} (${num(matLeft(m))} ${m.unit})`).join(', ')}</span></button>` : ''}
    ${last ? `<div class="sect">Last report</div>${reportRow(last)}` : ''}`
  };
});
A.pickProj = el => { S.ui.pid = el.dataset.id; save(); rerender(); };
A.syncNow = () => { const n = syncWaiting(); toast(n ? `${plural(n, 'report')} sent` : 'Nothing to send'); rerender(); };
