'use strict';

/* ── Rendering ── */
function weekLabelText(){
  const a = S.weekStart, b = addDays(a, 6);
  const yr = (a.getFullYear() !== new Date().getFullYear()) ? ' ' + a.getFullYear() : '';
  if (a.getMonth() === b.getMonth()) return MONTHS[a.getMonth()] + ' ' + a.getDate() + ' – ' + b.getDate() + yr;
  return MONTHS[a.getMonth()] + ' ' + a.getDate() + ' – ' + MONTHS[b.getMonth()] + ' ' + b.getDate() + yr;
}
function renderBlockStrip(cur){
  const bs = el.blockstrip;
  if (!cur){
    bs.classList.add('empty');
    const nb = S.program ? nextBlockAfter(S.program, wsStr()) : null;
    const d = nb ? parseDate(nb.start) : null;
    bs.innerHTML = '<div class="bs-top"><span class="bs-week">No block this week</span></div>' +
      '<p class="bs-focus">' + (nb ? escapeHtml(nb.name) + ' starts ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + '.' : 'A rest week, or the next block isn\u2019t in yet. <u>Add it in settings</u>.') + '</p>';
    return;
  }
  bs.classList.remove('empty');
  const w = (cur.block.weeks || [])[cur.weekIdx - 1] || {};
  const t = weekTally(cur);
  const tally = t.total ? '<p class="bs-tally"><b class="d">' + t.done + ' done</b>' + (t.skipped ? ' \u00b7 <b class="s">' + t.skipped + ' skipped</b>' : '') + ' \u00b7 ' + t.open + ' to go' + ' <small>of ' + t.total + ' training days</small></p>' : '';
  bs.innerHTML = '<div class="bs-top"><span class="bs-week">Week <b>' + cur.weekIdx + '</b> of ' + cur.nWeeks + (w.label ? ' \u00b7 ' + escapeHtml(w.label) : '') + '</span><span class="bs-name">' + escapeHtml(cur.block.name) + '</span></div>' +
    (w.focus ? '<p class="bs-focus">' + escapeHtml(w.focus) + '</p>' : '') + tally;
}
function renderSpine(cur){
  const todayStr = fmtDate(new Date());
  const order = orderFor(S.state, wsStr());
  let h = '';
  for (let i = 0; i < 7; i++){
    const d = addDays(S.weekStart, i), ds = fmtDate(d);
    const isToday = ds === todayStr;
    h += '<div class="dayrow' + (isToday ? ' today' : '') + '" data-idx="' + i + '">' +
      '<div class="rail"><span class="dw">' + DOWS[i].toUpperCase() + '</span><span class="dn">' + d.getDate() + '</span></div>';
    if (!cur){
      h += '<div class="card empty" data-kind="rest">Nothing planned</div><button class="grip" disabled aria-hidden="true"></button>';
    } else {
      const day = dayAt(cur, order, i);
      const total = day.sessions.length;
      const doneN = day.sessions.filter(x => isDone(day.slot, x.sid)).length;
      const moved = day.slot !== i;
      const skip = total ? skipReason(day.slot) : '';
      let chips = '';
      for (const x of day.sessions){
        const dn = isDone(day.slot, x.sid);
        chips += '<span class="chip' + (dn ? ' done' : '') + '"><i>' + (dn ? '\u2713' : '') + '</i>' + escapeHtml(x.s.title) + '</span>';
      }
      h += '<button class="card' + (skip ? ' skipped' : (total && doneN === total ? ' alldone' : '')) + '" data-kind="' + escapeHtml(day.dt.kind || 'rest') + '" data-idx="' + i + '" aria-label="' + DOWFULL[i] + ' ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ': ' + escapeHtml(day.dt.label) + (skip ? ', skipped (' + escapeHtml(skip) + ')' : (total && doneN === total ? ', done' : '')) + (moved ? ', moved from ' + DOWFULL[day.slot] : '') + '">' +
        (skip ? '<span class="moved tag-skip">skipped \u00b7 ' + escapeHtml(skip) + '</span>' : (total && doneN === total ? '<span class="moved tag-done">\u2713 done</span>' : (moved ? '<span class="moved">from ' + DOWS[day.slot] + '</span>' : ''))) +
        '<span class="ttl">' + escapeHtml(day.dt.label) + '</span>' +
        '<span class="chips">' + chips + '</span></button>' +
        '<button class="grip" data-idx="' + i + '" aria-label="Drag to move ' + DOWFULL[i] + '"><svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor"><circle cx="4" cy="3" r="1.6"/><circle cx="10" cy="3" r="1.6"/><circle cx="4" cy="9" r="1.6"/><circle cx="10" cy="9" r="1.6"/><circle cx="4" cy="15" r="1.6"/><circle cx="10" cy="15" r="1.6"/></svg></button>';
    }
    h += '</div>';
  }
  el.spine.innerHTML = h;
}
function renderStatus(){
  const m = el.statusMode;
  if (!S.repoCfg){ m.textContent = 'Local only'; m.classList.add('warn'); el.statusSync.innerHTML = ''; return; }
  if (!S.token){ m.textContent = 'Read-only'; m.classList.add('warn'); }
  else { m.textContent = S.local ? 'Unsaved changes' : 'Synced'; m.classList.toggle('warn', S.local); }
  if (S.loadError){ el.statusSync.innerHTML = (S.fromCache ? 'Showing saved copy \u00b7 ' : '') + '<u>Retry</u>'; return; }
  const t = S.lastSync ? S.lastSync.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }) : '\u2014';
  el.statusSync.innerHTML = t + ' &nbsp;<u>&#8635;</u>';
}
function render(){
  el.weekLabel.textContent = weekLabelText();
  el.btnToday.disabled = fmtDate(S.weekStart) === fmtDate(startOfWeek(new Date()));
  const cur = current();
  renderBlockStrip(cur);
  renderSpine(cur);
  renderStatus();
}

/* ── Sheets ── */
function openOverlay(which){ el.backdrop.classList.add('show'); which.classList.add('show'); which.scrollTop = 0; }
function closeOverlays(){ el.backdrop.classList.remove('show'); el.sheet.classList.remove('show'); el.settings.classList.remove('show'); S.open = null; }
el.backdrop.addEventListener('click', closeOverlays);

function openDay(i){
  const cur = current(); if (!cur) return;
  const order = orderFor(S.state, wsStr());
  const day = dayAt(cur, order, i);
  const d = addDays(S.weekStart, i);
  S.open = { kind:'day', i };
  const sids = day.sessions.map(x => x.sid);
  const dst = dayStatus(S.state, wsStr(), day.slot, sids);
  const label = DOWS[i] + ' ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  let h = '<h2 class="sh-title">' + DOWFULL[i] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + '</h2>' +
    '<p class="sh-sub">' + escapeHtml(day.dt.label) + (day.slot !== i ? ' \u2014 moved here from ' + DOWFULL[day.slot] : '') + (day.dt.note ? '. ' + escapeHtml(day.dt.note) : '') + '</p>';
  if (sids.length && day.dt.kind !== 'rest'){
    if (dst === 'skipped'){
      h += '<div class="dayact"><div class="daystate skip">Skipped \u00b7 ' + escapeHtml(skipReason(day.slot)) + '</div><button class="btn ghost" id="btnUnskip">Undo skip</button></div>';
    } else if (dst === 'done'){
      h += '<div class="dayact"><button class="donebtn is-done" id="btnDayUndo">\u2713 Done \u2014 tap to undo</button></div>';
    } else {
      h += '<div class="dayact"><button class="donebtn" id="btnDayDone">\u2713 Done</button><button class="btn ghost" id="btnSkip">Skip</button></div>' +
        '<div class="skipreasons" id="skipReasons" hidden><em>Why?</em>' + ['travel','sick','tired','life'].map(r => '<button type="button" class="reason" data-r="' + r + '">' + r + '</button>').join('') + '</div>';
    }
  }
  h += '<div class="slist">';
  for (const x of day.sessions){
    const dn = isDone(day.slot, x.sid);
    h += '<button class="srow' + (dn ? ' done' : '') + '" data-kind="' + escapeHtml(x.s.kind || '') + '" data-sid="' + escapeHtml(x.sid) + '"><span><span class="st">' + escapeHtml(x.s.title) + '</span><span class="ss">' + escapeHtml([x.s.subtitle, x.s.duration].filter(Boolean).join(' \u00b7 ')) + '</span></span><span class="mark">' + (dn ? '\u2713' : '') + '</span></button>';
  }
  if (!day.sessions.length) h += '<p class="hint">Nothing scheduled.</p>';
  h += '</div>';
  h += '<div class="h3">Move this day</div><div class="movegrid">';
  for (let j = 0; j < 7; j++){
    const dj = addDays(S.weekStart, j);
    h += '<button class="movebtn' + (j === i ? ' cur' : '') + '" data-to="' + j + '"' + (j === i ? ' disabled' : '') + '>' + DOWS[j] + '<small>' + dj.getDate() + '</small></button>';
  }
  h += '</div><p class="hint">Swaps this day with the one you pick, for this week only.' + (!isDefaultOrder(order) ? ' <b>This week has been rearranged.</b>' : '') + '</p>';
  if (!isDefaultOrder(order)) h += '<div class="sh-actions"><button class="btn ghost" id="btnResetWeek">Reset week to plan</button></div>';
  el.sheetBody.innerHTML = h;
  el.sheetBody.querySelectorAll('.srow').forEach(b => b.addEventListener('click', () => openSession(i, b.dataset.sid)));
  const bDone = $('btnDayDone'), bUndo = $('btnDayUndo'), bSkip = $('btnSkip'), bUnskip = $('btnUnskip');
  if (bDone) bDone.addEventListener('click', () => { setDayDone(day.slot, sids, true, label); openDay(i); });
  if (bUndo) bUndo.addEventListener('click', () => { setDayDone(day.slot, sids, false, label); openDay(i); });
  if (bSkip) bSkip.addEventListener('click', () => { const r = $('skipReasons'); r.hidden = !r.hidden; });
  if (bUnskip) bUnskip.addEventListener('click', () => { unskipDay(day.slot, label); openDay(i); });
  el.sheetBody.querySelectorAll('.reason').forEach(b => b.addEventListener('click', () => { skipDay(day.slot, sids, b.dataset.r, label); openDay(i); }));
  el.sheetBody.querySelectorAll('.movebtn').forEach(b => b.addEventListener('click', () => { moveDay(i, +b.dataset.to); closeOverlays(); }));
  const r = $('btnResetWeek'); if (r) r.addEventListener('click', () => { resetWeek(); closeOverlays(); });
  openOverlay(el.sheet);
}
function openSession(i, sid){
  const cur = current(); if (!cur) return;
  const order = orderFor(S.state, wsStr());
  const day = dayAt(cur, order, i);
  const s = cur.block.sessions[sid]; if (!s) return;
  S.open = { kind:'session', i, sid };
  const dn = isDone(day.slot, sid);
  const ds = fmtDate(addDays(S.weekStart, i));
  const logs = sessionLogsLoads(s, cur.weekIdx);
  const fmtShort = d => { const x = parseDate(d); return MONTHS[x.getMonth()] + ' ' + x.getDate(); };
  let h = '<button class="sh-back" id="btnBack">&#8249; ' + DOWS[i] + '</button>' +
    '<h2 class="sh-title">' + escapeHtml(s.title) + '</h2>' +
    '<p class="sh-sub">' + escapeHtml([s.subtitle, s.duration, 'Week ' + cur.weekIdx + ' of ' + cur.nWeeks].filter(Boolean).join(' \u00b7 ')) + '</p>';
  h += '<button class="donebtn' + (dn ? ' is-done' : '') + '" id="btnDone">' + (dn ? '\u2713 Done \u2014 tap to undo' : 'Mark done') + '</button>';
  (s.blocks || []).forEach((blk, bi) => {
    const items = (blk.items || []).map((it, ii) => { const r = resolveItem(it, cur.weekIdx); return r ? { r, ik: bi + ':' + ii } : null; }).filter(Boolean);
    if (!items.length) return;
    h += '<div class="ex-block">' + (blk.title ? '<h3>' + escapeHtml(blk.title) + '</h3>' : '');
    for (const x of items){
      const it = x.r, xdn = isExDone(day.slot, sid, x.ik);
      h += '<div class="ex' + (xdn ? ' exdone' : '') + '">' +
        '<button class="exchk" data-ik="' + x.ik + '" role="checkbox" aria-checked="' + (xdn ? 'true' : 'false') + '" aria-label="Mark ' + escapeHtml(it.name) + ' complete">' + (xdn ? '✓' : '') + '</button>' +
        '<div class="exbody"><div class="exh"><span class="exn">' + escapeHtml(it.name) + (it.effort ? '<span class="exe">' + escapeHtml(it.effort) + '</span>' : '') + '</span>' + (it.sets ? '<span class="exs">' + escapeHtml(it.sets) + '</span>' : '') + '</div>';
      if (it.thisWeek) h += '<p class="exw">' + escapeHtml(it.thisWeek) + '</p>';
      if (it.detail) h += '<p class="exd">' + escapeHtml(it.detail) + '</p>';
      if (it.video) h += '<a class="vid" href="' + escapeHtml(it.video) + '" target="_blank" rel="noopener">Watch how</a>';
      if (it.load){
        const key = loadKey(sid, it.name), prev = loadsBefore(S.state, key, ds)[0];
        h += '<div class="load"><input class="loadin" data-key="' + escapeHtml(key) + '" placeholder="Weight" aria-label="Weight used for ' + escapeHtml(it.name) + '" value="' + escapeHtml(loadOn(S.state, key, ds)) + '" autocomplete="off" autocapitalize="off" enterkeyhint="done">' +
          (prev ? '<span class="last"><span>Last <b>' + escapeHtml(prev.v) + '</b> \u00b7 ' + fmtShort(prev.d) + '</span><button type="button" class="sug" data-key="' + escapeHtml(key) + '" data-v="' + escapeHtml(prev.v) + '">Use ' + escapeHtml(prev.v) + ' again</button></span>'
                : '<span class="last"><small>Write the weight you used, like 35 lb</small></span>') + '</div>';
      }
      h += '</div></div>';
    }
    h += '</div>';
  });
  h += '<div class="field"><label for="fNote">Notes</label><textarea id="fNote" placeholder="' + 'How it felt\u2026' + '">' + escapeHtml(noteFor(day.slot, sid)) + '</textarea></div>' +
    '<div class="sh-actions"><button class="btn primary" id="btnNoteSave">' + (logs ? 'Save weights & note' : 'Save note') + '</button></div>';
  el.sheetBody.innerHTML = h;
  const collectLoads = () => {
    const o = {};
    el.sheetBody.querySelectorAll('.loadin').forEach(inp => { o[inp.dataset.key] = inp.value; });
    return o;
  };
  const quickSave = () => saveSessionLog(day.slot, sid, ds, s.title, $('fNote').value, collectLoads(), false);
  $('btnBack').addEventListener('click', () => openDay(i));
  $('btnDone').addEventListener('click', () => { saveSessionLog(day.slot, sid, ds, s.title, $('fNote').value, collectLoads(), true); openSession(i, sid); });
  el.sheetBody.querySelectorAll('.exchk').forEach(b => b.addEventListener('click', () => {
    const ex = b.closest('.ex'), on = !b.textContent;
    ex.classList.toggle('exdone', on); b.textContent = on ? '✓' : ''; b.setAttribute('aria-checked', on ? 'true' : 'false');
    toggleExDone(day.slot, sid, b.dataset.ik, b.getAttribute('aria-label').replace(/^Mark | complete$/g,''));
  }));
  $('btnNoteSave').addEventListener('click', () => { quickSave(); toast('Saved'); });
  /* Typed weights save when you leave the box; "use again" saves on the tap. */
  el.sheetBody.querySelectorAll('.loadin').forEach(inp => {
    inp.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); inp.blur(); } });
    inp.addEventListener('change', quickSave);
  });
  el.sheetBody.querySelectorAll('.sug').forEach(b => b.addEventListener('click', () => {
    const inp = el.sheetBody.querySelector('.loadin[data-key="' + CSS.escape(b.dataset.key) + '"]'); if (!inp) return;
    inp.value = b.dataset.v; b.classList.add('on'); b.innerHTML = '\u2713 ' + escapeHtml(b.dataset.v) + ' <small>saved</small>';
    quickSave();
  }));
  openOverlay(el.sheet);
}
function openBlock(){
  const cur = current();
  const b = cur ? cur.block : (S.program && S.program.blocks.length ? (nextBlockAfter(S.program, wsStr()) || S.program.blocks[S.program.blocks.length-1]) : null);
  S.open = { kind:'block' };
  if (!b){
    el.sheetBody.innerHTML = '<h2 class="sh-title">No blocks yet</h2><p class="sh-sub">Add the first block in settings \u2014 the chat produces the JSON for each cycle.</p>';
    openOverlay(el.sheet); return;
  }
  const sd = parseDate(b.start), ed = addDays(sd, blockWeeks(b) * 7 - 1);
  let h = '<h2 class="sh-title">' + escapeHtml(b.name) + '</h2>' +
    '<p class="sh-sub">' + escapeHtml(b.tag || '') + (b.tag ? ' \u00b7 ' : '') + MONTHS[sd.getMonth()] + ' ' + sd.getDate() + ' \u2013 ' + MONTHS[ed.getMonth()] + ' ' + ed.getDate() + '</p>';
  if (b.intro) h += '<p class="para">' + escapeHtml(b.intro) + '</p>';
  if (Array.isArray(b.weeks) && b.weeks.length){
    h += '<div class="h3">Week by week</div><div class="wk-table">';
    b.weeks.forEach((w, k) => {
      const wsd = addDays(startOfWeek(sd), k * 7);
      h += '<div class="wk' + (cur && cur.weekIdx === k + 1 ? ' cur' : '') + '"><div class="wkn">Week ' + (k + 1) + '<small>' + escapeHtml(w.label || '') + ' \u00b7 ' + MONTHS[wsd.getMonth()] + ' ' + wsd.getDate() + '</small></div><div class="wkf">' + escapeHtml(w.focus || '') + '</div></div>';
    });
    h += '</div>';
  }
  if (Array.isArray(b.rules) && b.rules.length){ h += '<div class="h3">The rules</div><ol class="rules">' + b.rules.map(r => '<li>' + escapeHtml(r) + '</li>').join('') + '</ol>'; }
  const wk = b.week.map(id => (b.dayTypes[id] || {}).label || id);
  h += '<div class="h3">Default week</div><ul class="plain">' + wk.map((l, k) => '<li><b style="color:var(--mut)">' + DOWS[k] + '</b> \u2014 ' + escapeHtml(l) + '</li>').join('') + '</ul>';
  if (Array.isArray(b.tests) && b.tests.length){ h += '<div class="h3">Baselines \u2014 Week 1, retest final week</div><ul class="plain">' + b.tests.map(r => '<li>' + escapeHtml(r) + '</li>').join('') + '</ul>'; }
  if (Array.isArray(b.recovery) && b.recovery.length){ h += '<div class="h3">Recovery & support</div><ul class="plain">' + b.recovery.map(r => '<li>' + escapeHtml(r) + '</li>').join('') + '</ul>'; }
  el.sheetBody.innerHTML = h;
  openOverlay(el.sheet);
}
function openSettings(){
  const c = S.repoCfg || {};
  el.fOwner.value = c.owner || ''; el.fRepo.value = c.repo || ''; el.fBranch.value = c.branch || 'main'; el.fDir.value = c.dir || '';
  el.fToken.value = S.token || ''; el.fImport.value = '';
  openOverlay(el.settings);
}

/* ── Drag to reorder ── */
let drag = null;
function rowsEls(){ return Array.from(el.spine.querySelectorAll('.dayrow')); }
el.spine.addEventListener('pointerdown', e => {
  const g = e.target.closest('.grip'); if (!g || g.disabled) return;
  const row = g.closest('.dayrow'); const idx = +row.dataset.idx;
  drag = { idx, target:idx, startY:e.clientY, row, id:e.pointerId };
  row.classList.add('dragging');
  try { g.setPointerCapture(e.pointerId); } catch(err){}
  e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.row.style.transform = 'translateY(' + (e.clientY - drag.startY) + 'px)';
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const r = under && under.closest ? under.closest('.dayrow') : null;
  const t = r ? +r.dataset.idx : drag.target;
  if (t !== drag.target){ drag.target = t; rowsEls().forEach(x => x.classList.toggle('drop', +x.dataset.idx === t && t !== drag.idx)); }
});
function endDrag(e){
  if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
  const { idx, target, row } = drag;
  row.style.transform = ''; row.classList.remove('dragging');
  rowsEls().forEach(x => x.classList.remove('drop'));
  drag = null;
  if (target !== idx) moveDay(idx, target);
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);

/* ── Wiring ── */
el.spine.addEventListener('click', e => { const c = e.target.closest('.card'); if (c && c.dataset.idx !== undefined && !c.classList.contains('empty')) openDay(+c.dataset.idx); });
el.btnPrev.addEventListener('click', () => { S.weekStart = addDays(S.weekStart, -7); render(); });
el.btnNext.addEventListener('click', () => { S.weekStart = addDays(S.weekStart, 7); render(); });
el.btnToday.addEventListener('click', () => { S.weekStart = startOfWeek(new Date()); render(); });
el.blockstrip.addEventListener('click', openBlock);
el.btnBlock.addEventListener('click', openBlock);
el.btnGear.addEventListener('click', openSettings);
el.statusSync.addEventListener('click', () => reload(false));
el.btnSetCancel.addEventListener('click', closeOverlays);
el.btnSetSave.addEventListener('click', async () => {
  const cfg = { owner: el.fOwner.value.trim(), repo: el.fRepo.value.trim(), branch: el.fBranch.value.trim() || 'main', dir: el.fDir.value.trim().replace(/^\/+|\/+$/g,'') };
  if (!cfg.owner || !cfg.repo){ toast('User and repository are required'); return; }
  S.token = el.fToken.value.trim();
  if (S.token) safeStore.set('tb.token', S.token); else safeStore.del('tb.token');
  const inferred = inferRepoFromUrl();
  if (inferred && inferred.owner === cfg.owner && inferred.repo === cfg.repo && inferred.branch === cfg.branch && inferred.dir === cfg.dir) safeStore.del('tb.repo');
  else safeStore.set('tb.repo', JSON.stringify(cfg));
  S.repoCfg = cfg; S.repoSrc = 'saved'; S.programSha = null; S.stateSha = null; S.local = false;
  closeOverlays();
  await reload(false);
  toast(S.loadError ? 'Saved settings \u2014 couldn\u2019t load yet' : 'Connected');
});
el.btnImport.addEventListener('click', () => { const t = el.fImport.value.trim(); if (!t){ toast('Paste a block first'); return; } importBlock(t); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.repoCfg && !S.local && Date.now() - S.lastFetchMs > 60000) reload(true); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeOverlays(); });

(async function init(){
  const r = resolveRepoCfg();
  S.repoCfg = r.cfg; S.repoSrc = r.src;
  const c = cacheGet();
  if (c && c.program){ S.program = normalizeProgram(c.program); S.state = normalizeState(c.state); S.fromCache = true; }
  else { S.program = normalizeProgram({}); S.state = normalizeState({}); }
  render();
  if (!S.repoCfg){
    setBanner('<b>Not connected to a repo.</b> When this page is served from GitHub Pages it finds the repo by itself; otherwise enter it in settings. <button>Open settings</button>');
    return;
  }
  await reload(true);
})();
