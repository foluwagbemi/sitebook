'use strict';
/* Client view and settings. */
reg('clientHome', { role: 'client', group: 'Client', label: 'Progress' }, () => {
  const pr = curP(); if (!pr) return { title: 'Progress', body: empty('No project', 'Open the link your contractor sent you.') };
  const c = stageCounts(pr); const pct = Math.round(((c.done + c.prog * .5) / pr.stages.length) * 100); const rs = reportsOf(pr.id);
  return {
    title: pr.name, sub: `${pr.location} · by ${S.company?.name || 'your contractor'}`, tabs: tabsFor('home'),
    body: `<div class="card tint"><div class="between"><h3>Overall progress</h3><b style="font-size:20px">${pct}%</b></div><div style="height:10px;border-radius:6px;background:var(--surface);overflow:hidden"><div style="width:${pct}%;height:100%;background:var(--brand)"></div></div><span class="sub">Now: ${esc(stageNow(pr).name)}</span></div>
    ${pr.share.stages ? `<div class="card"><h3>Stages</h3>${pr.stages.map(s => `<div class="between"><span>${esc(s.name)}</span>${tag(ST_LABEL[s.status], ST_CLS[s.status])}</div>`).join('')}</div>` : ''}
    <div class="list">${listItem('Weekly summary', 'This week at a glance', '', `data-go="weekly" data-p='${esc(JSON.stringify({ id: pr.id }))}'`)}${pr.share.materials ? listItem('Materials', 'What has been delivered and used', '', 'data-go="stock"') : ''}</div>
    ${pr.share.timeline ? `<div class="sect">Daily updates</div>${rs.length ? `<div class="list">${rs.map(reportRow).join('')}</div>` : empty('No updates yet', 'The first daily update will appear here.')}` : empty('Updates are private', 'Your contractor has not shared daily updates.')}
    <p class="hint">You are viewing a read-only link. You can comment on any update.</p>`
  };
});

/* ---------- settings ---------- */
reg('settings', { role: 'all', group: 'Settings', label: 'Settings home' }, () => {
  const r = S.ui.role; const u = S.user || { name: whoName(), phone: '' };
  const it = (t, s, go, p) => listItem(t, s, '', `data-go="${go}"${p ? ` data-p='${esc(JSON.stringify(p))}'` : ''}`);
  return {
    title: r === 'client' ? 'More' : 'Settings', tabs: tabsFor('settings'), body: `<div class="card tint" style="flex-direction:row;align-items:center;gap:12px"><span class="av" style="background:var(--surface)">${initials(r === 'client' ? S.ui.clientName : u.name)}</span><div><b>${esc(r === 'client' ? S.ui.clientName : u.name)}</b><br><span class="sub">${ROLE_LABEL[r]}${r === 'contractor' && S.company ? ' · ' + esc(S.company.name) : ''}</span></div></div>
    <div class="list">${r !== 'client' ? it('Profile', 'Name, phone, email', 'profile') : ''}${r === 'contractor' ? it('Company', 'Name shown to clients', 'company') + it('Team and roles', 'Who can do what', 'roles') : ''}
    ${r !== 'client' ? it('Notifications', 'Choose what you hear about', 'notifPrefs') + it('Data and offline', 'Photo quality, Wi-Fi only, storage', 'dataOffline') : ''}
    ${r === 'contractor' ? it('Plan and billing', 'Free during the pilot', 'billing') : ''}${it('Help and feedback', 'Questions, ideas, problems', 'help')}${it('About, terms, privacy', 'Version 0.1 prototype', 'about')}</div>
    ${btn('Log out', 'data-a="logout"', 'sec')}${r === 'contractor' ? `<button class="link" data-go="deleteAcct" style="color:var(--warn);align-self:center">Delete my account</button>` : ''}`
  };
});
A.logout = () => confirmDlg({ title: 'Log out?', msg: 'Reports waiting to send stay on this phone and send when you log back in.', ok: 'Log out', fn: () => { S.ui.authed = false; S.ui.role = 'contractor'; save(); go('welcome', {}, { root: true }); } });

reg('profile', { role: 'all', group: 'Settings', label: 'Profile' }, () => ({
  title: 'Profile', body: `${field('Full name', 'S.user.name', { auto: 'name' })}${field('Phone number', 'S.user.phone', { type: 'tel', mode: 'tel' })}${field('Email (optional)', 'S.user.email', { type: 'email', auto: 'email', hint: 'Used for weekly summaries and receipts.' })}
  <p class="hint">Changes save as you type.</p>`
}));
reg('company', { role: 'contractor', group: 'Settings', label: 'Company profile' }, () => ({
  title: 'Company', body: `<div class="logo" style="width:64px;height:64px;font-size:30px;margin:0">${initials(S.company?.name || 'C')[0]}</div>${field('Company name', 'S.company.name')}${field('City', 'S.company.city')}<p class="hint">Clients see the company name on their progress link and weekly summaries.</p>`
}));

reg('roles', { role: 'contractor', group: 'Settings', label: 'Team and roles' }, () => {
  const all = S.projects.flatMap(p => p.team.map(t => ({ ...t, pn: p.name })));
  const Y = '<b style="color:var(--good)">✓</b>', N = '<span style="color:var(--ink-3)">–</span>';
  return {
    title: 'Team and roles', body: `${all.length ? `<div class="list">${all.map(t => listItem(esc(t.name), `${ROLE_LABEL[t.role]} · ${esc(t.pn)}`, tag(t.status === 'invited' ? 'Invited' : 'Active', t.status === 'invited' ? 'amber' : 'ok'), '', `<span class="av">${initials(t.name)}</span>`)).join('')}</div>` : empty('No team yet', 'Invite people from inside a project.')}
    <div class="sect">What each role can do</div><table class="tbl"><thead><tr><th>Action</th><th>You</th><th>Super.</th><th>Client</th></tr></thead><tbody>
    <tr><td>Write reports</td><td>${Y}</td><td>${Y}</td><td>${N}</td></tr><tr><td>Edit own report (24h)</td><td>${Y}</td><td>${Y}</td><td>${N}</td></tr><tr><td>Enter materials</td><td>${Y}</td><td>${Y}</td><td>${N}</td></tr><tr><td>Upload plans</td><td>${Y}</td><td>${Y}</td><td>${N}</td></tr>
    <tr><td>Comment on reports</td><td>${Y}</td><td>${Y}</td><td>${Y}</td></tr><tr><td>See budget</td><td>${Y}</td><td>${N}</td><td>${N}</td></tr><tr><td>Manage team</td><td>${Y}</td><td>${N}</td><td>${N}</td></tr><tr><td>Delete anything</td><td>${Y}</td><td>${N}</td><td>${N}</td></tr></tbody></table>`
  };
});

reg('notifPrefs', { role: 'all', group: 'Settings', label: 'Notification preferences' }, () => ({
  title: 'Notifications', body: `<p class="hint">Alerts appear in the app. Turn off the ones you do not need.</p><div class="card">${toggle('S.settings.notif.newReport', 'New daily report')}${toggle('S.settings.notif.issues', 'Issues flagged')}${toggle('S.settings.notif.lowStock', 'Materials running low')}${toggle('S.settings.notif.missed', 'No report for 2 days')}${toggle('S.settings.notif.comments', 'Comments')}</div>`
}));

reg('dataOffline', { role: 'all', group: 'Settings', label: 'Data and offline' }, () => {
  const bytes = JSON.stringify(S).length; const waiting = S.reports.filter(r => r.status === 'waiting').length;
  return {
    title: 'Data and offline', body: `<div class="card"><h3>Photo quality</h3>${seg('S.settings.quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}<span class="hint">${{ low: 'Smallest files. Best for weak signal.', medium: 'Clear photos, small files. Recommended.', high: 'Sharper detail, uses more data.' }[S.settings.quality]}</span></div>
    <div class="card">${toggle('S.settings.wifiOnly', 'Send photos on Wi-Fi only', 'Reports text sends on mobile data')}</div>
    <div class="card"><h3>On this phone</h3><div class="between"><span class="sub">Stored data</span><b>${(bytes / 1e6).toFixed(2)} MB</b></div><div class="between"><span class="sub">Reports waiting to send</span><b>${waiting}</b></div><div class="between"><span class="sub">Plans kept offline</span><b>${S.docs.filter(d => d.offline).length}</b></div>
    ${waiting && !S.ui.offline ? btn('Send waiting reports', 'data-a="syncNow"', 'sm') : ''}</div>`
  };
});

reg('billing', { role: 'contractor', group: 'Settings', label: 'Plan and billing' }, () => ({
  title: 'Plan and billing', body: `<div class="card tint"><span class="sub">Current plan</span><h3>Pilot · Free</h3><span>Unlimited reports, 3 projects, your whole team. No card needed.</span></div>
  <div class="card"><h3>After the pilot</h3><span class="sub">Planned: a simple monthly price per active project, paid by bank transfer or card. We will tell you well before anything changes.</span></div>${btn('Tell us what a fair price is', 'data-go="help"', 'sec')}`
}));

const FAQ = [['Does it work without signal?', 'Yes. You write the report and it saves on the phone. It sends on its own when signal returns.'], ['Can a supervisor fake a report?', 'The app records what was reported, it does not prove it. Photos are stamped with date, time and project, reports lock after 24 hours, and every edit is logged. Suspicious patterns show up as flags.'], ['Can my client see my budget?', 'Never. Clients only see what you switch on in the client link: updates, stages, plans, materials.'], ['How do I invite my supervisor?', 'Open the project, then Team, then Add. They receive a link by SMS or WhatsApp.'], ['What if I make a mistake in a report?', 'Edit it within 24 hours. The change is recorded. After that it is locked.']];
reg('help', { role: 'all', group: 'Settings', label: 'Help and feedback' }, () => ({
  title: 'Help and feedback', body: `<div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  <div class="sect">Send feedback</div><div class="field"><label>Type</label>${chips('D.fb.kind', ['Idea', 'Problem', 'Question'])}</div>${field('Your message', 'D.fb.text', { area: 1, ph: 'What would make this better for you?' })}${btn('Send feedback', 'data-a="fbSend"')}`,
  mount() { D.fb ||= { kind: 'Idea', text: '' }; }
}));
A.fbSend = () => { if (!(D.fb?.text || '').trim()) return toast('Write your message first'); S.feedback.push({ ts: Date.now(), ...D.fb }); D.fb = { kind: 'Idea', text: '' }; save(); rerender(); toast('Thank you. We read every message.'); };

reg('about', { role: 'all', group: 'Settings', label: 'About, terms, privacy' }, () => ({
  title: 'About', body: `<div class="logo">S</div><div style="text-align:center"><h2 class="big-h" style="font-size:22px">Sitebook</h2><span class="hint">Version 0.1 · working name</span></div>
  <p>Sitebook helps small construction teams report from site in minutes and helps owners see what is happening without driving there.</p><div class="list">${listItem('Terms of use', '', '', 'data-go="legal" data-p=\'{"k":"terms"}\'')}${listItem('Privacy policy', '', '', 'data-go="legal" data-p=\'{"k":"privacy"}\'')}</div>`
}));
reg('legal', { role: 'all', group: 'Settings', label: 'Terms and privacy' }, p => ({
  title: p.k === 'privacy' ? 'Privacy policy' : 'Terms of use', body: p.k === 'privacy'
    ? `<p><b>What we keep.</b> Your account details, reports, photos, materials and plans.</p><p><b>Who sees it.</b> Only people on your project. Clients see only what you share. Budgets are never shared.</p><p><b>Your control.</b> You can export or delete your data at any time.</p><p class="hint">Prototype text. A lawyer should review the final version.</p>`
    : `<p><b>Your content.</b> Reports and photos belong to you and your company.</p><p><b>Accuracy.</b> Sitebook records what people report. It does not verify that reports are true.</p><p><b>Use.</b> Do not upload anything illegal or share another person's data without permission.</p><p class="hint">Prototype text. A lawyer should review the final version.</p>`
}));

reg('deleteAcct', { role: 'contractor', group: 'Settings', label: 'Delete account' }, () => ({
  title: 'Delete account', body: `<div class="banner bad">This removes your company, projects, reports, photos and plans for good.</div><p>Before you go, you can copy a summary of each project to keep.</p>${S.projects.map(p => btn('Copy ' + esc(p.name) + ' summary', `data-a="copy" data-text="${esc(summaryText(p, weekStart(Date.now())))}" data-msg="Summary copied"`, 'sec')).join('')}`,
  footer: btn('Delete everything', 'data-a="delAcct"', 'danger') + btn('Keep my account', 'data-a="back"', 'ghost')
}));
A.delAcct = () => confirmDlg({ title: 'Delete your account?', msg: 'This cannot be undone.', ok: 'Yes, delete', danger: 1, fn: () => { S = blankState(); save(); D = {}; go('welcome', {}, { root: true }); toast('Account deleted'); } });
