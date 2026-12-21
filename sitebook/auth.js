'use strict';
/* Welcome, sign up, verify, log in, forgot password, company setup, accept invite. */
const homeFor = role => role === 'supervisor' ? 'supHome' : role === 'client' ? 'clientHome' : 'projects';
function enter(role) {
  S.ui.role = role || S.ui.role; S.ui.authed = true;
  const ps = myProjects(); if (ps.length && !ps.find(p => p.id === S.ui.pid)) S.ui.pid = ps[0].id;
  save(); go(homeFor(S.ui.role), {}, { root: true });
}
function tabsFor(on) {
  const r = S.ui.role, n = unreadCount();
  if (r === 'supervisor') return { on, items: [
    { id: 'home', go: 'supHome', icon: '⌂', label: 'Today' }, { id: 'history', go: 'history', icon: '☰', label: 'Reports' },
    { id: 'stock', go: 'stock', icon: '▤', label: 'Materials' }, { id: 'settings', go: 'settings', icon: '⚙', label: 'Settings' }] };
  if (r === 'client') return { on, items: [
    { id: 'home', go: 'clientHome', icon: '⌂', label: 'Progress' }, { id: 'plans', go: 'plans', icon: '▦', label: 'Plans' },
    { id: 'settings', go: 'settings', icon: '⚙', label: 'More' }] };
  return { on, items: [
    { id: 'projects', go: 'projects', icon: '⌂', label: 'Projects' }, { id: 'alerts', go: 'notifications', icon: '◔', label: 'Alerts', badge: n || '' },
    { id: 'settings', go: 'settings', icon: '⚙', label: 'Settings' }] };
}

reg('welcome', { role: 'all', group: 'Start', label: 'Welcome' }, () => ({
  bare: true, center: true,
  body: `<div class="logo">S</div><div><h1 class="big-h">Sitebook</h1><p class="hint" style="margin-top:6px">Daily site reports, materials and plans. In one place, from the phone.</p></div>
  <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">${btn('Create account', 'data-go="signup"')}${btn('Log in', 'data-go="login"', 'sec')}
  ${btn('I have an invite link', 'data-go="invite"', 'ghost')}</div>
  <div class="sect">Try the demo</div><div style="display:flex;flex-direction:column;gap:8px">${[['contractor', 'Contractor'], ['supervisor', 'Supervisor'], ['client', 'Client']].map(([r, l]) => btn('Try as ' + l, `data-a="demo" data-r="${r}"`, 'sm sec')).join('')}</div>
  <p class="hint">Free during the pilot. No card needed.</p>`
}));

reg('signup', { role: 'all', group: 'Start', label: 'Sign up' }, () => {
  D.su ||= {};
  return {
    title: 'Create your account', sub: 'For contractors and site owners', body: `${steps(1, 3)}
    ${field('Your name', 'D.su.name', { auto: 'name', ph: 'e.g. Adebayo Johnson' })}
    ${field('Phone number', 'D.su.phone', { type: 'tel', mode: 'tel', auto: 'tel', ph: '0801 234 5678', hint: 'We send a 6 digit code to this number.' })}
    ${field('Password', 'D.su.pw', { type: 'password', auto: 'new-password', hint: 'At least 6 characters' })}
    <p class="hint">By continuing you accept the <button class="link" data-go="legal" data-p='{"k":"terms"}'>Terms</button> and <button class="link" data-go="legal" data-p='{"k":"privacy"}'>Privacy policy</button>.</p>`,
    footer: btn('Send code', 'data-a="suSend"') + `<button class="link" data-go="login" style="text-align:center">Already have an account? Log in</button>`
  };
});
A.suSend = () => { const s = D.su || {}; if (!s.name) return toast('Enter your name'); if (!/^\+?[\d\s]{10,}$/.test(s.phone || '')) return toast('Enter a valid phone number'); if ((s.pw || '').length < 6) return toast('Password needs 6 or more characters'); D.otp = ''; go('otp', { phone: s.phone }); };

reg('otp', { role: 'all', group: 'Start', label: 'Verify code' }, p => ({
  title: 'Verify your number', body: `${steps(2, 3)}<p>We sent a 6 digit code to <b>${esc(p.phone || D.su?.phone || 'your phone')}</b>.</p>
  <div class="otp" id="otp">${[0, 1, 2, 3, 4, 5].map(i => `<input inputmode="numeric" maxlength="1" aria-label="Digit ${i + 1}" value="${esc((D.otp || '')[i] || '')}">`).join('')}</div>
  <p class="hint" style="text-align:center">Prototype: type any 6 digits.</p><button class="link" data-a="otpResend" style="align-self:center">Send the code again</button>`,
  footer: btn('Verify', `id="otp-go" data-a="otpOk" ${(D.otp || '').length === 6 ? '' : 'disabled'}`),
  mount() {
    const ins = $$('#otp input'); const upd = () => { D.otp = ins.map(i => i.value).join(''); const b = $('#otp-go'); if (b) b.disabled = D.otp.length !== 6; };
    ins.forEach((el, i) => {
      el.addEventListener('input', () => { el.value = el.value.replace(/\D/g, '').slice(0, 1); if (el.value && ins[i + 1]) ins[i + 1].focus(); upd(); });
      el.addEventListener('keydown', e => { if (e.key === 'Backspace' && !el.value && ins[i - 1]) ins[i - 1].focus(); });
      el.addEventListener('paste', e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!t) return; e.preventDefault(); ins.forEach((x, k) => x.value = t[k] || ''); upd(); });
    });
  }
}));
A.otpResend = () => toast('Code sent again');
A.otpOk = () => {
  if ((D.otp || '').length !== 6) return;
  const s = D.su || {}; S.user = { id: uid('u'), name: s.name, phone: s.phone, email: '' }; save();
  D.co = { name: '', city: '' }; go('companySetup');
};

reg('companySetup', { role: 'contractor', group: 'Start', label: 'Company setup' }, () => ({
  title: 'About your company', sub: 'Step 3 of 3', body: `${steps(3, 3)}
  ${field('Company name', 'D.co.name', { ph: 'e.g. Adebayo Builds' })}${field('City', 'D.co.city', { ph: 'e.g. Lagos' })}
  <p class="hint">Clients see this name on their progress link.</p>`,
  footer: btn('Finish', 'data-a="coDone"') + `<button class="link" data-a="coSkip" style="text-align:center">Skip for now</button>`
}));
A.coDone = () => { const c = D.co || {}; S.company = { name: c.name || (S.user?.name || 'My') + ' Builds', city: c.city || '' }; S.ui.role = 'contractor'; enter('contractor'); toast('Account ready'); };
A.coSkip = () => { S.company = { name: (S.user?.name || 'My') + ' Builds', city: '' }; enter('contractor'); };

reg('login', { role: 'all', group: 'Start', label: 'Log in' }, () => {
  D.li ||= {};
  return {
    title: 'Welcome back', body: `${field('Phone number', 'D.li.phone', { type: 'tel', mode: 'tel', auto: 'tel', ph: '0801 234 5678' })}
    ${field('Password', 'D.li.pw', { type: 'password', auto: 'current-password' })}
    <button class="link" data-go="forgot" style="align-self:flex-start">Forgot password?</button>
    <p class="hint">Prototype: any password works.${S.sample ? ' Try 0801 234 5678 (contractor), 0803 456 7890 (supervisor) or 0802 345 6789 (client).' : ''}</p>`,
    footer: btn('Log in', 'data-a="liGo"') + btn('Create account', 'data-go="signup"', 'ghost')
  };
});
const phoneKey = x => String(x || '').replace(/\D/g, '').slice(-10);
A.liGo = () => {
  if (!D.li?.phone || !D.li?.pw) return toast('Enter your phone and password');
  const k = phoneKey(D.li.phone); const live = S.projects.filter(p => p.status !== 'archived');
  if (S.user && phoneKey(S.user.phone) === k) return enter('contractor');
  const sp = live.find(p => p.team.some(t => t.status === 'active' && phoneKey(t.phone) === k));
  if (sp) { S.ui.supId = sp.team.find(t => phoneKey(t.phone) === k).id; S.ui.pid = sp.id; return enter('supervisor'); }
  const cp = live.find(p => phoneKey(p.client?.phone) === k);
  if (cp) { S.ui.pid = cp.id; S.ui.clientName = cp.client.name || 'Client'; return enter('client'); }
  toast('No account with that number');
};

reg('forgot', { role: 'all', group: 'Start', label: 'Forgot password' }, () => ({
  title: 'Reset password', body: `<p>Enter your phone number and we send a code to set a new password.</p>${field('Phone number', 'D.fp.phone', { type: 'tel', mode: 'tel', ph: '0801 234 5678' })}`,
  footer: btn('Send reset code', 'data-a="fpSend"')
}));
A.fpSend = () => { if (!(D.fp?.phone || '').trim()) return toast('Enter your phone number first'); openSheet(`<h2>Code sent</h2><p class="hint">Check your messages for the reset code. In this prototype, tap below to continue.</p>${btn('Set a new password', 'data-a="fpNew"')}`); };
A.fpNew = () => { closeSheet(); go('login', {}, { replace: true }); toast('Password reset. Log in with the new one.'); };

reg('invite', { role: 'supervisor', group: 'Start', label: 'Accept invite' }, () => {
  const pr = S.projects.find(p => p.team.some(t => t.status === 'invited'));
  const inv = pr && pr.team.find(t => t.status === 'invited');
  if (!pr) return { title: 'Invite', body: empty('No invite found', 'Ask the contractor to invite you.', btn('Back', 'data-a="back"', 'sec')) };
  return {
    title: 'You are invited', body: `<div class="card tint"><span class="sub">${esc(S.company?.name || 'A contractor')} invited you to report on</span><h3>${esc(pr.name)}</h3><span class="sub">${esc(pr.location)}</span><div class="meta">${tag(ROLE_LABEL[inv.role] || 'Site supervisor', 'brand')}</div></div>
    ${field('Your name', 'D.inv.name', { ph: inv.name })}${field('Password', 'D.inv.pw', { type: 'password', hint: 'At least 6 characters' })}
    <p class="hint">You can write a daily report in about two minutes, even with poor signal.</p>`,
    footer: btn('Join project', `data-a="invOk" data-pid="${pr.id}" data-tid="${inv.id}"`)
  };
});
A.invOk = el => {
  const pr = P(el.dataset.pid), t = pr.team.find(x => x.id === el.dataset.tid);
  if ((D.inv?.pw || '').length < 6) return toast('Choose a password with 6 or more characters');
  t.status = 'active'; if (D.inv.name) t.name = D.inv.name; S.ui.supId = t.id; S.ui.pid = pr.id; logAdd(pr.id, 'team', `${t.name} joined the project`);
  enter(t.role === 'engineer' ? 'supervisor' : 'supervisor'); toast('Welcome to ' + pr.name);
};

A.demo = el => {
  const r = el.dataset.r;
  const start = () => { S = seedState(); S.sample = true; D = {}; enter(r); };
  if (S.user && !S.sample) confirmDlg({ title: 'Open the demo?', msg: 'This replaces the account and reports saved on this device.', ok: 'Open demo', fn: start });
  else start();
};
