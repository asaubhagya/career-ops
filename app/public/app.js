'use strict';

const view = document.getElementById('view');
let STATES = [];
const colorFor = (label) => (STATES.find((s) => s.label === label)?.color) || '#6b7280';

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function api(path, opts) {
  const r = await fetch(path, opts);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
  return r.json();
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}
function setActiveTab(tab) {
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
}
const artifactUrl = (p) => `/api/artifact?path=${encodeURIComponent(p)}`;

// ---------- Jobs list ----------
let jobFilter = 'all';
async function renderJobs() {
  setActiveTab('jobs');
  if (!STATES.length) STATES = (await api('/api/states')).states;
  const { jobs } = await api('/api/jobs');

  const groups = ['all', ...STATES.map((s) => s.label)];
  const counts = (label) => label === 'all' ? jobs.length : jobs.filter((j) => j.status === label).length;
  const chips = groups
    .filter((g) => g === 'all' || counts(g) > 0)
    .map((g) => `<div class="chip ${jobFilter === g ? 'active' : ''}" data-f="${esc(g)}">${esc(g)} ${counts(g)}</div>`)
    .join('');

  const shown = jobs
    .filter((j) => jobFilter === 'all' || j.status === jobFilter)
    .sort((a, b) => (b.score || 0) - (a.score || 0));

  const cards = shown.map((j) => `
    <a class="card" href="#/job/${encodeURIComponent(j.id)}">
      <div class="cardhead">
        <div>
          <div class="company">${esc(j.company)} ${j.priority ? `· ${esc(j.priority)}` : ''}</div>
          <h3>${esc(j.role)}</h3>
        </div>
        <span class="pill" style="background:${colorFor(j.status)}">${esc(j.status)}</span>
      </div>
      <div class="meta">${esc(j.location || '')}${j.score != null ? ` · <span class="score">${j.score.toFixed(1)}</span>/5` : ''}</div>
      ${j.nextStep ? `<div class="next">▶ ${esc(j.nextStep)}</div>` : ''}
    </a>`).join('') || `<p class="muted">No jobs in this view.</p>`;

  view.innerHTML = `
    <div class="section-title">Pipeline · ${shown.length} role${shown.length === 1 ? '' : 's'}</div>
    <div class="chips">${chips}</div>
    ${cards}`;

  view.querySelectorAll('.chip').forEach((c) => c.onclick = () => { jobFilter = c.dataset.f; renderJobs(); });
}

// ---------- Job detail ----------
async function renderJob(id) {
  setActiveTab('jobs');
  if (!STATES.length) STATES = (await api('/api/states')).states;
  const j = await api(`/api/jobs/${encodeURIComponent(id)}`);
  const a = j.artifacts || {};

  const artBtns = [
    a.resumePdf ? `<a class="btn primary" target="_blank" href="${artifactUrl(a.resumePdf)}">📄 Resume PDF</a>` : '',
    a.resumeDocUrl ? `<a class="btn" target="_blank" href="${esc(a.resumeDocUrl)}">📝 Resume Doc</a>` : '',
    a.resumeMd ? `<a class="btn ghost" target="_blank" href="${artifactUrl(a.resumeMd)}">md</a>` : '',
    j.url ? `<a class="btn ghost" target="_blank" href="${esc(j.url)}">🔗 Job posting</a>` : '',
  ].filter(Boolean).join('') || '<span class="muted">No tailored resume yet.</span>';

  const opts = STATES.map((s) => `<option value="${esc(s.label)}" ${s.label === j.status ? 'selected' : ''}>${esc(s.label)}</option>`).join('');

  const followups = (j.followups || []).map((f) => `
    <div class="followup"><div class="when">${esc(f.date)} · ${esc(f.channel)}</div>${esc(f.note)}</div>`).join('') || '<p class="muted">No follow-ups logged.</p>';

  const contacts = (j.contacts || []).map((c) => `
    <div class="followup"><strong>${esc(c.name || '')}</strong> ${esc(c.title || '')}${c.linkedin ? ` · <a target="_blank" href="${esc(c.linkedin)}">in</a>` : ''}<div class="when">${esc(c.note || '')}</div></div>`).join('') || '<p class="muted">No contacts yet.</p>';

  view.innerHTML = `
    <a class="back" href="#/jobs">‹ All jobs</a>
    <div class="detail">
      <div class="row" style="justify-content:space-between">
        <div>
          <div class="sub">${esc(j.company)}</div>
          <h1>${esc(j.role)}</h1>
          <div class="loc">${esc(j.location || '')}${j.archetype ? ` · ${esc(j.archetype)}` : ''}</div>
        </div>
        ${j.score != null ? `<div class="score big">${j.score.toFixed(1)}</div>` : ''}
      </div>

      <div class="panel">
        <h4>Artefacts</h4>
        <div class="btns">${artBtns}</div>
        <div id="reportSlot"></div>
      </div>

      <div class="panel">
        <h4>Status & next step</h4>
        <select id="statusSel">${opts}</select>
        <label class="field">Next step</label>
        <textarea id="nextStep">${esc(j.nextStep || '')}</textarea>
        <label class="field">Notes</label>
        <textarea id="notes">${esc(j.notes || '')}</textarea>
        <div class="btns" style="margin-top:10px"><button class="btn primary" id="saveBtn">Save</button></div>
      </div>

      <div class="panel">
        <h4>LinkedIn outreach</h4>
        ${j.linkedinMessage ? `<div class="msgbox" id="msg">${esc(j.linkedinMessage)}</div>
          <div class="btns" style="margin-top:10px"><button class="btn" id="copyBtn">Copy message</button></div>`
          : '<p class="muted">No message drafted yet.</p>'}
      </div>

      <div class="panel">
        <h4>Follow-ups</h4>
        ${followups}
        <label class="field">Add a follow-up</label>
        <input id="fuNote" placeholder="e.g. messaged hiring manager">
        <div class="row" style="margin-top:8px">
          <select id="fuChannel" style="max-width:150px">
            <option>linkedin</option><option>email</option><option>referral</option><option>note</option>
          </select>
          <button class="btn" id="fuBtn">Add</button>
        </div>
      </div>

      <div class="panel"><h4>Contacts</h4>${contacts}</div>
    </div>`;

  // report rendering
  if (a.reportPath) {
    const file = a.reportPath.split('/').pop();
    try {
      const rep = await api(`/api/reports/${encodeURIComponent(file)}`);
      const summary = rep.summary ? `<div class="chipset" style="margin:8px 0">` +
        Object.entries(rep.summary).filter(([, v]) => v && typeof v !== 'object')
          .map(([k, v]) => `<span class="tag">${esc(k)}: ${esc(v)}</span>`).join('') + `</div>` : '';
      document.getElementById('reportSlot').innerHTML = `<details style="margin-top:10px"><summary class="btn ghost">📑 Evaluation report</summary>${summary}<div class="md">${rep.html}</div></details>`;
    } catch {}
  }

  // interactions
  const save = async () => {
    const body = {
      status: document.getElementById('statusSel').value,
      nextStep: document.getElementById('nextStep').value,
      notes: document.getElementById('notes').value,
    };
    await api(`/api/jobs/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    toast('Saved');
  };
  document.getElementById('saveBtn').onclick = save;
  document.getElementById('statusSel').onchange = save;

  const copyBtn = document.getElementById('copyBtn');
  if (copyBtn) copyBtn.onclick = async () => {
    try { await navigator.clipboard.writeText(j.linkedinMessage); toast('Copied'); }
    catch { const r = document.createRange(); r.selectNode(document.getElementById('msg')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Selected — long-press to copy'); }
  };

  document.getElementById('fuBtn').onclick = async () => {
    const note = document.getElementById('fuNote').value.trim();
    if (!note) return;
    await api(`/api/jobs/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ addFollowup: { channel: document.getElementById('fuChannel').value, note } }) });
    toast('Follow-up added'); renderJob(id);
  };
}

// ---------- Profile ----------
async function renderProfile() {
  setActiveTab('profile');
  const p = await api('/api/profile');
  const c = p.candidate || {}, comp = p.compensation || {}, loc = p.location || {};
  const tr = (p.target_roles && p.target_roles.primary) || [];
  view.innerHTML = `
    <div class="panel">
      <h4>${esc(c.full_name || 'Profile')}</h4>
      <div class="kv">
        <div class="k">Location</div><div>${esc(c.location || loc.city || '')}</div>
        <div class="k">Email</div><div>${esc(c.email || '')}</div>
        <div class="k">LinkedIn</div><div><a target="_blank" href="https://${esc((c.linkedin||'').replace(/^https?:\/\//,''))}">${esc(c.linkedin || '')}</a></div>
      </div>
    </div>
    ${tr.length ? `<div class="panel"><h4>Target roles</h4><div class="chipset">${tr.map((r) => `<span class="tag">${esc(r)}</span>`).join('')}</div></div>` : ''}
    <div class="panel"><h4>Compensation</h4><div class="kv">
      <div class="k">Current</div><div>${esc(comp.current_tc || '—')}</div>
      <div class="k">Target</div><div>${esc(comp.target_range || '—')}</div>
      <div class="k">Minimum</div><div>${esc(comp.minimum || '—')}</div>
    </div></div>
    <div class="panel"><h4>CV</h4><div class="md">${p.cvHtml}</div></div>
    ${p.positioningHtml ? `<div class="panel"><h4>Positioning & strategy</h4><div class="md">${p.positioningHtml}</div></div>` : ''}`;
}

// ---------- Interview prep ----------
async function renderPrep(file) {
  setActiveTab('prep');
  if (file) {
    const r = await api(`/api/interview-prep?file=${encodeURIComponent(file)}`);
    view.innerHTML = `<a class="back" href="#/prep">‹ Prep files</a><div class="panel"><div class="md">${r.html}</div></div>`;
    return;
  }
  const idx = await api('/api/interview-prep');
  const list = (idx.files || []).filter((f) => f !== 'story-bank.md');
  view.innerHTML = `
    ${idx.storyBank ? `<div class="panel"><h4>Story bank</h4><div class="md">${idx.storyBank.html}</div></div>` : ''}
    <div class="section-title">Company prep</div>
    ${list.length ? list.map((f) => `<a class="card" href="#/prep/${encodeURIComponent(f)}"><h3>${esc(f.replace(/\.md$/, ''))}</h3></a>`).join('')
      : '<p class="muted">No company prep files yet. Generate one with <code>/career-ops interview-prep</code>, and it shows up here.</p>'}`;
}

// ---------- router ----------
async function route() {
  const h = location.hash.replace(/^#/, '') || '/jobs';
  view.innerHTML = '<div class="loading">Loading…</div>';
  try {
    let m;
    if ((m = h.match(/^\/job\/(.+)$/))) await renderJob(decodeURIComponent(m[1]));
    else if ((m = h.match(/^\/prep\/(.+)$/))) await renderPrep(decodeURIComponent(m[1]));
    else if (h.startsWith('/profile')) await renderProfile();
    else if (h.startsWith('/prep')) await renderPrep();
    else await renderJobs();
  } catch (e) {
    view.innerHTML = `<div class="panel"><h4>Error</h4><p class="muted">${esc(e.message)}</p></div>`;
  }
}
window.addEventListener('hashchange', route);
route();
