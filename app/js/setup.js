// First-run setup: one group of questions at a time, saved as you go.
import { h, icon, busy, toast } from './util.js';
import { post, state } from './api.js';
import { reachMap } from './map.js';
import { taskList } from './tasks.js';

export const STEPS = [
  ['study', 'Your studies'],
  ['wants', 'What you want'],
  ['places', 'Where'],
  ['rights', 'Right to work'],
  ['cv', 'Your CV'],
  ['ai', 'Connect an AI'],
  ['facts', 'Check your facts'],
];

const KINDS = ['Software engineering', 'Electronic and hardware engineering', 'Embedded systems', 'Electrical and power engineering',
  'Mechanical engineering', 'Civil and structural engineering', 'Data and analytics', 'Research', 'Product management',
  'Design and UX', 'Consulting', 'Finance and banking', 'Marketing'];
const SEASONS = ['Summer internship 2027', 'Placement year 2027 to 2028', 'Spring insight week 2027', 'Summer internship 2028'];

export function stepDone(id, d) {
  const p = d.profile || {};
  switch (id) {
    case 'study': return !!(p.study?.university && p.study?.degree && p.study?.graduation_year);
    case 'wants': return !!(p.wants?.season && p.wants?.kinds?.length);
    case 'places': return !!p.places?.home;
    case 'rights': return !!p.rights?.work_rights?.length;
    case 'cv': return d.has_cv && !!d.private?.name;
    case 'ai': return d.settings.mode === 'manual' || d.settings.has_key;
    case 'facts': return !!d.evidence?.confirmed;
    default: return false;
  }
}

export const setupComplete = (d) => STEPS.every(([id]) => stepDone(id, d));
export const firstOpenStep = (d) => (STEPS.find(([id]) => !stepDone(id, d)) || STEPS[STEPS.length - 1])[0];

function canOpen(id, d) {
  const i = STEPS.findIndex(([s]) => s === id);
  return STEPS.slice(0, i).every(([s]) => stepDone(s, d));
}

// --------------------------------------------------------------- small form parts
function field(id, label, input, hint, required) {
  input.id = id;
  if (hint) input.setAttribute('aria-describedby', `${id}-hint`);
  if (required) input.setAttribute('aria-required', 'true');
  return h('div', { class: 'field' },
    h('label', { for: id }, label, required ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null,
      hint ? h('span', { class: 'hint', id: `${id}-hint` }, hint) : null),
    input, h('p', { class: 'field-error', id: `${id}-err`, role: 'alert' }));
}

function setError(id, msg) {
  const el = document.getElementById(id), err = document.getElementById(`${id}-err`);
  if (el) el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (err) err.textContent = msg || '';
  if (msg && el) el.focus();
  return !msg;
}

function tagInput(id, label, values, hint, onChange, placeholder = 'For example Edinburgh') {
  const list = [...(values || [])];
  const chips = h('div', { class: 'chips', 'aria-live': 'polite' });
  const input = h('input', { type: 'text', id, placeholder, autocomplete: 'off', 'aria-describedby': hint ? `${id}-hint` : null });
  const draw = () => {
    chips.replaceChildren(...list.map((v, i) => h('span', { class: 'chip' }, v,
      h('button', { type: 'button', class: 'x', 'aria-label': `Remove ${v}`, onclick: () => { list.splice(i, 1); draw(); onChange?.(list); } }, icon('x')))));
  };
  const addVal = () => {
    const v = input.value.trim().replace(/\s+/g, ' ');
    if (v && !list.some((x) => x.toLowerCase() === v.toLowerCase())) { list.push(v); draw(); onChange?.(list); }
    input.value = '';
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addVal(); } });
  input.addEventListener('blur', addVal);
  draw();
  const wrap = h('div', { class: 'field' },
    h('label', { for: id }, label, hint ? h('span', { class: 'hint', id: `${id}-hint` }, hint) : null),
    h('div', { class: 'tag-input' }, input, h('button', { type: 'button', class: 'btn btn-secondary', onclick: addVal }, 'Add')), chips);
  wrap.values = () => { addVal(); return list; };
  return wrap;
}

function chipGroup(legend, options, selected, multi, hint) {
  const sel = new Set(selected || []);
  const box = h('div', { class: 'chips', role: 'group', 'aria-label': legend });
  const draw = () => box.replaceChildren(...options.map((o) => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(sel.has(o)),
    onclick: () => { if (multi) sel.has(o) ? sel.delete(o) : sel.add(o); else { sel.clear(); sel.add(o); } draw(); },
  }, sel.has(o) ? icon('check') : null, o)));
  draw();
  const fs = h('fieldset', { class: 'field' }, h('legend', {}, legend, hint ? h('span', { class: 'hint' }, hint) : null), box);
  fs.values = () => [...sel];
  fs.add = (v) => { sel.add(v); if (!options.includes(v)) options.push(v); draw(); };
  return fs;
}

// --------------------------------------------------------------- the view
export function setupView(step) {
  const d = state.data;
  if (!canOpen(step, d)) step = firstOpenStep(d);
  const idx = STEPS.findIndex(([s]) => s === step);
  const stepper = h('ol', { class: 'stepper', 'aria-label': 'Setup steps' }, STEPS.map(([id, name], i) => {
    const done = stepDone(id, d), cur = id === step, open = canOpen(id, d);
    const inner = [h('span', { class: 'dot', 'aria-hidden': 'true' }, done && !cur ? icon('check') : String(i + 1)), h('span', { class: 'label-text' }, name)];
    const sr = h('span', { class: 'visually-hidden' }, done ? ' (done)' : cur ? ' (current step)' : '');
    return h('li', { class: (done ? 'is-done ' : '') + (cur ? 'is-current' : '') },
      open ? h('a', { href: `#/setup/${id}`, 'aria-current': cur ? 'step' : null }, ...inner, sr) : h('span', { 'aria-disabled': 'true' }, ...inner, sr));
  }));
  const card = h('section', { class: 'panel step-card', 'aria-labelledby': 'step-title' });
  const builders = { study, wants, places, rights, cv, ai, facts };
  builders[step](card, d, idx);
  return h('div', { class: 'setup' }, h('nav', { 'aria-label': 'Setup progress' }, stepper), card);
}

function head(card, title, text, idx) {
  card.append(h('header', {}, h('p', { class: 'small muted' }, `Step ${idx + 1} of ${STEPS.length}`),
    h('h1', { id: 'step-title', tabindex: '-1' }, title), text ? h('p', {}, text) : null));
}

function foot(card, idx, onNext, nextLabel = 'Save and continue') {
  const back = idx > 0 ? h('a', { class: 'btn btn-quiet', href: `#/setup/${STEPS[idx - 1][0]}` }, icon('arrowLeft'), 'Back') : h('span');
  const next = h('button', { class: 'btn btn-primary', type: 'submit' }, nextLabel, icon('arrowRight'));
  if (card.querySelector('.req')) {
    (card.closest('.step-card') || card).querySelector('header')?.append(h('p', { class: 'small muted req-note' }, h('span', { class: 'req', 'aria-hidden': 'true' }, '*'), ' marks the questions you need to answer.'));
  }
  card.append(h('div', { class: 'step-foot' }, back, next));
  return next;
}

function asForm(card, handler) {
  const form = h('form', { novalidate: true });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    busy(btn, true, 'Saving');
    try { await handler(); } catch (err) { toast(err.message); } finally { if (btn.isConnected) busy(btn, false); }
  });
  return form;
}

const go = (id) => { location.hash = `#/setup/${id}`; };

// 1 ------------------------------------------------------------------
function study(card, d, idx) {
  const s = d.profile.study || {};
  const thisYear = new Date().getFullYear();
  head(card, 'Your studies', 'This decides which internships you can apply for. Nothing here leaves your computer except as part of the search.', idx);
  const form = asForm(card, async () => {
    const uni = form.querySelector('#uni').value.trim(), deg = form.querySelector('#degree').value.trim();
    if (!setError('uni', uni ? '' : 'Enter your university.')) return;
    if (!setError('degree', deg ? '' : 'Enter your degree and subject, for example BEng Electrical and Electronic Engineering.')) return;
    await post('/api/profile', { study: { university: uni, degree: deg, year: form.querySelector('#year').value,
      graduation_year: Number(form.querySelector('#grad').value), grade: form.querySelector('#grade').value.trim() } });
    go('wants');
  });
  form.append(
    field('uni', 'University', h('input', { type: 'text', value: s.university || '', autocomplete: 'organization' }), null, true),
    field('degree', 'Degree and subject', h('input', { type: 'text', value: s.degree || '', placeholder: 'For example BEng Electrical and Electronic Engineering' }), null, true),
    field('year', 'Year of study now', h('select', {}, ['1st year', '2nd year', '3rd year', '4th year', '5th year', 'Masters'].map((y) => h('option', { selected: s.year === y }, y))), null, true),
    field('grad', 'Year you graduate', h('select', {}, Array.from({ length: 6 }, (_, i) => thisYear + i).map((y) => h('option', { value: y, selected: Number(s.graduation_year || thisYear + 2) === y }, String(y)))), null, true),
    field('grade', 'Expected or current grade', h('input', { type: 'text', value: s.grade || '', placeholder: 'For example 2:1, or 68% average' }), 'Optional. Leave it blank if you would rather not say.'));
  card.append(form);
  foot(form, idx);
}

// 2 ------------------------------------------------------------------
function wants(card, d, idx) {
  const w = d.profile.wants || {};
  head(card, 'What you want', 'Pick the kinds of role to search for. Each kind is one search round, so three or four is a good start.', idx);
  const seasons = SEASONS.includes(w.season) || !w.season ? SEASONS : [...SEASONS, w.season];
  const season = chipGroup('What are you looking for?', [...seasons], [w.season || SEASONS[0]], false);
  const kindOpts = [...new Set([...suggestKinds(d.profile.study?.degree), ...KINDS, ...(w.kinds || [])])];
  const kinds = chipGroup('Kinds of role', kindOpts, w.kinds || [], true, 'Choose at least one. Suggestions at the start match your degree.');
  const other = h('input', { type: 'text', id: 'other-kind', placeholder: 'For example RF engineering, or robotics' });
  const addOther = () => { const v = other.value.trim(); if (v) { kinds.add(v); other.value = ''; } };
  other.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addOther(); } });
  const form = asForm(card, async () => {
    addOther();
    const k = kinds.values();
    if (!k.length) { toast('Choose at least one kind of role.'); kinds.querySelector('button')?.focus(); return; }
    await post('/api/profile', { wants: { season: season.values()[0], kinds: k, dates: form.querySelector('#dates').value.trim(),
      per_round: Number(form.querySelector('#per').value) } });
    go('places');
  });
  form.append(h('div', { class: 'stack-lg' }, season, kinds,
    h('div', { class: 'field' }, h('label', { for: 'other-kind' }, 'Add another kind of role'), h('div', { class: 'tag-input' }, other, h('button', { type: 'button', class: 'btn btn-secondary', onclick: addOther }, 'Add'))),
    field('dates', 'When are you free?', h('input', { type: 'text', value: w.dates || '', placeholder: 'For example June to September 2027' }), 'Optional. Helps rule out roles with the wrong dates.'),
    field('per', 'Roles to look for in each round', h('select', {}, [8, 12, 16].map((n) => h('option', { value: n, selected: (w.per_round || 12) === n }, String(n)))), 'More roles use more of the AI\u2019s free allowance.')));
  card.append(form);
  foot(form, idx);
}

function suggestKinds(degree = '') {
  const t = degree.toLowerCase(), out = [];
  if (/electr|electronic|eee/.test(t)) out.push('Electronic and hardware engineering', 'Embedded systems', 'Electrical and power engineering');
  if (/software|comput|computing|informatics|cs\b/.test(t)) out.push('Software engineering', 'Data and analytics');
  if (/mech/.test(t)) out.push('Mechanical engineering');
  if (/civil|struct/.test(t)) out.push('Civil and structural engineering');
  if (/math|stat|physics|econ/.test(t)) out.push('Data and analytics', 'Finance and banking', 'Research');
  if (/design|hci|interaction/.test(t)) out.push('Design and UX', 'Product management');
  return out;
}

// 3 ------------------------------------------------------------------
function places(card, d, idx) {
  const p = d.profile.places || {};
  head(card, 'Where would you work?', 'The search starts at home and works outwards, so local roles come first. Your map fills in as you type.', idx);
  const live = { home: p.home || '', commute: [...(p.commute || [])], move: [...(p.move || [])], remote: !!p.remote };
  const mapBox = h('figure', { class: 'panel panel-pad', style: 'margin:0' });
  const drawMap = () => mapBox.replaceChildren(reachMap({ places: live, compact: true, title: 'Your places, drawn out from home' }),
    h('figcaption', { class: 'small muted', style: 'margin-top:var(--s2)' }, 'Your places, drawn out from home. Roles appear on this map once the search runs.'));
  const home = h('input', { type: 'text', value: live.home, placeholder: 'For example Glasgow', autocomplete: 'address-level2' });
  home.addEventListener('input', () => { live.home = home.value.trim(); drawMap(); });
  const commute = tagInput('commute', 'Places you could commute to from home', live.commute, 'Optional. These go in your Home and commutable ring.', (l) => { live.commute = l; drawMap(); });
  const move = tagInput('move', "Places you'd move to for the right role", live.move, 'Optional. These go in your Would move ring.', (l) => { live.move = l; drawMap(); });
  const cw = h('input', { type: 'checkbox', id: 'cw', checked: p.country_wide ?? true });
  const ab = h('input', { type: 'checkbox', id: 'ab', checked: !!p.abroad });
  const rm = h('input', { type: 'checkbox', id: 'rm', checked: !!p.remote });
  rm.addEventListener('change', () => { live.remote = rm.checked; drawMap(); });
  const form = asForm(card, async () => {
    if (!setError('home', home.value.trim() ? '' : 'Enter the town or city you live in, or will live in during the internship.')) return;
    await post('/api/profile', { places: { home: home.value.trim(), commute: commute.values(), move: move.values(),
      country_wide: cw.checked, abroad: ab.checked, remote: rm.checked } });
    go('rights');
  });
  form.append(h('div', { class: 'two-col' },
    h('div', {},
      field('home', 'Home: where you\u2019ll live during the internship', home, null, true),
      h('div', { style: 'margin-top:var(--s5)' }, commute), h('div', { style: 'margin-top:var(--s5)' }, move),
      h('fieldset', { class: 'field', style: 'margin-top:var(--s5)' }, h('legend', {}, 'Further away'),
        h('label', { class: 'check', for: 'cw' }, cw, h('span', {}, h('strong', {}, 'Anywhere in my country'), h('span', { class: 'hint' }, 'Your Rest of the country ring. Only standout roles with nothing like them nearer home.'))),
        h('label', { class: 'check', for: 'ab' }, ab, h('span', {}, h('strong', {}, 'Abroad'), h('span', { class: 'hint' }, 'Your Abroad ring. Schemes that take international students and help with visas and housing.'))),
        h('label', { class: 'check', for: 'rm' }, rm, h('span', {}, h('strong', {}, 'Fully remote'))))),
    mapBox));
  drawMap();
  card.append(form);
  foot(form, idx);
}

// 4 ------------------------------------------------------------------
function rights(card, d, idx) {
  const r = d.profile.rights || {};
  head(card, 'Right to work', 'Many internships only take students who can already work in that country. This stops the search wasting time on roles you can\u2019t take.', idx);
  const cit = tagInput('cit', 'Your citizenship', r.citizenship || [], 'Add each country if you have more than one.', null, 'For example United Kingdom');
  const wr = tagInput('wr', 'Countries where you can work without a visa', r.work_rights || r.citizenship || [], 'Include any country your visa or settled status covers. The first one is treated as your home country.', null, 'For example United Kingdom');
  const note = h('input', { type: 'text', value: r.note || '', placeholder: 'For example Student visa: up to 20 hours a week in term' });
  const form = asForm(card, async () => {
    const w = wr.values(), c = cit.values();
    if (!w.length) { setError('wr', 'Add at least one country you can work in.'); return; }
    await post('/api/profile', { rights: { citizenship: c, work_rights: w, note: note.value.trim() } });
    go('cv');
  });
  form.append(cit, h('div', { style: 'margin-top:var(--s5)' }, wr), h('p', { class: 'field-error', id: 'wr-err', role: 'alert' }),
    field('rnote', 'Anything else about your right to work', note, 'Optional.'));
  card.append(form);
  foot(form, idx);
}

// 5 ------------------------------------------------------------------
function cv(card, d, idx) {
  head(card, 'Your CV', 'Your CV is read on this computer. Your name and contact details are taken out before any AI sees it, and only put back into the CVs this app makes for you.', idx);
  const pv = d.private || {};
  const body = h('div', { class: 'stack' });
  const fileIn = h('input', { type: 'file', id: 'cvfile', accept: 'application/pdf,.pdf,.txt', class: 'visually-hidden' });
  const drop = h('label', { class: 'drop', for: 'cvfile' }, icon('cv'), h('span', {}, h('strong', {}, 'Choose your CV'), ' or drop it here'), h('span', { class: 'small muted' }, 'A PDF works best. Word files: save as PDF first.'));
  const pasteToggle = h('details', {}, h('summary', { class: 'btn btn-quiet' }, 'Paste the text of your CV instead'),
    h('div', { class: 'field', style: 'margin-top: var(--s3)' }, h('label', { for: 'cvpaste' }, 'Your CV text'), h('textarea', { id: 'cvpaste', rows: 10 }),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => takeText(document.getElementById('cvpaste').value) }, 'Use this text'))));
  const status = h('p', { role: 'status', class: 'small muted' });
  const review = h('div', {});
  const read = async (file) => {
    status.textContent = `Reading ${file.name}\u2026`;
    try {
      let text;
      if (/\.txt$/i.test(file.name)) text = await file.text();
      else {
        const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
        const pages = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const c = await (await pdf.getPage(i)).getTextContent();
          let line = [], lastY = null, lastEnd = null, out = [];
          for (const it of c.items) {
            if (!it.str) continue;
            const x = it.transform[4], y = Math.round(it.transform[5]);
            if (lastY !== null && Math.abs(y - lastY) > 2) { out.push(line.join('')); line = []; lastEnd = null; }
            // a visible gap between two pieces on one line (a date pushed right, a new column) is a space
            if (lastEnd !== null && x - lastEnd > 1.5 && !/\s$/.test(line[line.length - 1] || '')) line.push(' ');
            line.push(it.str);
            lastY = y; lastEnd = x + (it.width || 0);
          }
          out.push(line.join(''));
          pages.push(out.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'));
        }
        text = pages.join('\n');
      }
      if (text.replace(/\s/g, '').length < 200) throw new Error("We couldn't find much text in that file. If it's a scan or an image, paste the text instead.");
      await takeText(text);
      status.textContent = `Read ${file.name}.`;
    } catch (e) { status.textContent = ''; toast(e.message); }
  };
  fileIn.addEventListener('change', () => fileIn.files[0] && read(fileIn.files[0]));
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-over'); e.dataTransfer.files[0] && read(e.dataTransfer.files[0]); });

  async function takeText(text) {
    if (!text || text.trim().length < 200) { toast('That CV text looks too short. Paste the whole CV.'); return; }
    const { guess } = await post('/api/cv-text', { text });
    showReview({ name: pv.name || guess.name, email: pv.email || guess.email, phone: pv.phone || guess.phone, links: pv.links?.length ? pv.links : guess.links, city: pv.city || d.profile.places?.home || '' });
  }

  function showReview(g) {
    const nameIn = h('input', { type: 'text', value: g.name || '', autocomplete: 'name' });
    const emailIn = h('input', { type: 'email', value: g.email || '', autocomplete: 'email' });
    const phoneIn = h('input', { type: 'tel', value: g.phone || '', autocomplete: 'tel' });
    const cityIn = h('input', { type: 'text', value: g.city || '' });
    const linksIn = tagInput('links', 'Links for your CV header', g.links || [], 'For example your LinkedIn or GitHub.', null, 'linkedin.com/in/your-name');
    const extra = tagInput('extra', 'Anything else to keep private', [], 'Optional: your street, a referee\u2019s name. It\u2019s replaced with [removed].', null, 'Type it as it appears on your CV');
    const preview = h('div', { class: 'redaction', tabindex: 0, 'aria-label': 'What the AI will see' });
    const draw = async () => {
      const r = await post('/api/redact', { name: nameIn.value, extra: extra.values() });
      const parts = r.text.split(/(\[(?:name|email|phone|link|postcode|removed)\])/g);
      preview.replaceChildren(...parts.map((p) => /^\[(name|email|phone|link|postcode|removed)\]$/.test(p) ? h('mark', {}, p) : p));
    };
    nameIn.addEventListener('change', draw);
    review.replaceChildren(h('div', { class: 'stack-lg' },
      h('div', { class: 'note note-good' }, icon('lock'), h('p', {}, 'These details stay on this computer. They go on the CVs this app makes, and nowhere else.')),
      h('p', { class: 'small muted' }, h('span', { class: 'req', 'aria-hidden': 'true' }, '*'), ' marks the questions you need to answer.'),
      h('div', {}, field('pname', 'Your name as it goes on your CVs', nameIn, null, true),
        h('div', { style: 'margin-top:var(--s5)' }, field('pemail', 'Email for your CVs', emailIn)),
        h('div', { style: 'margin-top:var(--s5)' }, field('pphone', 'Phone for your CVs', phoneIn, 'Optional.')),
        h('div', { style: 'margin-top:var(--s5)' }, field('pcity', 'Town or city for your CVs', cityIn, 'Optional.')),
        h('div', { style: 'margin-top:var(--s5)' }, linksIn), h('div', { style: 'margin-top:var(--s5)' }, extra),
        h('div', { class: 'actions', style: 'margin-top:var(--s3)' }, h('button', { type: 'button', class: 'btn btn-secondary', onclick: draw }, 'Update the preview'))),
      h('div', { class: 'stack' }, h('h2', { class: 'label', style: 'font-size:var(--t-body)' }, 'What the AI will see'),
        h('p', { class: 'small muted' }, 'Highlighted words were taken out. If you can still see your name, email or phone, add it above.'), preview)));
    draw();
    review.save = async () => {
      if (!setError('pname', nameIn.value.trim() ? '' : 'Enter your name, so it can go on your CVs.')) return false;
      await post('/api/private', { name: nameIn.value.trim(), email: emailIn.value.trim(), phone: phoneIn.value.trim(), city: cityIn.value.trim(), links: linksIn.values() });
      await post('/api/redact', { name: nameIn.value.trim(), extra: extra.values(), save: true });
      return true;
    };
  }

  const form = asForm(card, async () => {
    if (!review.save) {
      if (d.has_cv && pv.name) { go('ai'); return; }
      toast('Add your CV first.'); fileIn.focus(); return;
    }
    if (await review.save()) go('ai');
  });
  body.append(drop, fileIn, pasteToggle, status);
  if (d.has_cv && pv.name) body.append(h('div', { class: 'note note-good' }, icon('check'), h('p', {}, `Your CV is saved, with ${pv.name}\u2019s details kept private. Choose a new file to replace it.`)));
  form.append(body, h('div', { style: 'margin-top: var(--s6)' }, review));
  card.append(form);
  foot(form, idx);
}

// 6 ------------------------------------------------------------------
function ai(card, d, idx) {
  head(card, 'Connect an AI', 'An AI does the web searching and the writing. This app checks everything it sends back before you see it.', idx);
  const s = d.settings;
  const modeAuto = h('input', { type: 'radio', name: 'mode', value: 'auto', checked: s.mode !== 'manual' });
  const modeMan = h('input', { type: 'radio', name: 'mode', value: 'manual', checked: s.mode === 'manual' });
  const autoBox = h('div', { class: 'stack' }), manBox = h('div', { class: 'stack' });
  const key = h('input', { type: 'password', id: 'key', autocomplete: 'off', spellcheck: 'false', placeholder: s.has_key ? `Saved key ending ${s.key_hint}` : 'Paste your key here' });
  const show = h('button', { type: 'button', class: 'btn btn-quiet', 'aria-pressed': 'false', onclick: () => { const on = key.type === 'password'; key.type = on ? 'text' : 'password'; show.setAttribute('aria-pressed', String(on)); show.textContent = on ? 'Hide key' : 'Show key'; } }, 'Show key');
  const result = h('div', { role: 'status' });
  if (s.has_key) result.append(h('div', { class: 'note note-good' }, icon('check'), h('p', {}, `Connected. Using ${s.model || 'Gemini'}${s.search_ok === false ? ', without web search' : ', with web search'}.`)));
  const test = h('button', { type: 'button', class: 'btn btn-secondary' }, 'Test the key');
  test.addEventListener('click', async () => {
    result.replaceChildren();
    if (!key.value.trim()) { setError('key', 'Paste your key first.'); return; }
    setError('key', '');
    busy(test, true, 'Testing with Google');
    try {
      const r = await post('/api/test-key', { key: key.value.trim() });
      key.value = '';
      result.replaceChildren(h('div', { class: 'note note-good' }, icon('check'), h('p', {}, `It works. Using ${r.model}. ${r.note || 'Web search is on.'}`)));
    } catch (e) { result.replaceChildren(h('div', { class: 'note note-bad' }, icon('alert'), h('p', {}, e.message))); }
    busy(test, false);
  });
  autoBox.append(
    h('ol', { class: 'guide' },
      h('li', {}, h('div', { class: 'stack' }, h('p', {}, h('a', { href: 'https://aistudio.google.com/app/apikey', target: '_blank', rel: 'noopener noreferrer' }, 'Open Google AI Studio\u2019s key page', h('span', { class: 'visually-hidden' }, ' (opens in a new tab)')), ' and sign in with any Google account. A Gmail account is fine.'))),
      h('li', {}, h('div', { class: 'stack' }, h('p', {}, 'If Google asks, accept the terms. Then press ', h('strong', {}, 'Create API key'), '. If it asks for a project, pick the one it offers or let it make one.'),
        h('div', { class: 'mock-ui', 'aria-hidden': 'true' }, 'Google AI Studio \u203a API keys', h('span', { class: 'fake-btn' }, 'Create API key')))),
      h('li', {}, h('p', {}, 'Copy the key it shows you. It is one long line, usually starting with ', h('strong', {}, 'AIza'), ' or ', h('strong', {}, 'AQ.'), '. It costs nothing: don\u2019t add a payment card.')),
      h('li', {}, h('div', { class: 'stack' }, field('key', 'Paste your key here', key, 'Saved only in the my-data folder on this computer. It goes to nobody but Google.'),
        h('div', { class: 'actions' }, test, show), result))),
    h('details', {}, h('summary', { class: 'btn btn-quiet' }, 'What Google sees, and the free allowance'),
      h('div', { class: 'stack small', style: 'margin-top:var(--s3)' },
        h('p', {}, 'Google receives the prompts this app sends: your study details, places and right to work, your CV with your name and contact details taken out, and the roles it found. Google says it may use what free accounts send to improve its products. If you would rather it didn\u2019t, choose copy and paste and use an AI whose settings you control.'),
        h('p', {}, 'The free allowance is small and resets every day. If it runs out, the app pauses and carries on by itself the next time it\u2019s open, so a full run can take a day or two.'))));
  manBox.append(h('p', {}, 'You copy each prompt into any AI chat (Gemini, ChatGPT, Microsoft Copilot) and paste its reply back. There are about six to ten prompts for a full run. The app tells you what to paste at each step.'));
  const showMode = () => { autoBox.hidden = !modeAuto.checked; manBox.hidden = !modeMan.checked; };
  modeAuto.addEventListener('change', showMode); modeMan.addEventListener('change', showMode);
  const form = asForm(card, async () => {
    if (modeAuto.checked) {
      if (!state.data.settings.has_key) { setError('key', 'Test a key first, or choose copy and paste.'); return; }
      await post('/api/settings', { mode: 'auto' });
    } else await post('/api/settings', { mode: 'manual' });
    go('facts');
  });
  form.append(h('fieldset', {}, h('legend', { class: 'visually-hidden' }, 'How the AI steps run'),
    h('div', { class: 'choice' },
      h('label', {}, modeAuto, h('span', {}, h('strong', {}, 'Automatic, with a free Gemini key'), h('span', { class: 'muted small' }, 'Recommended. A few minutes to set up, then the app runs every step for you.'))),
      h('label', {}, modeMan, h('span', {}, h('strong', {}, 'Copy and paste'), h('span', { class: 'muted small' }, 'No key. Works with any AI chat you already use.'))))),
  h('div', { style: 'margin-top:var(--s6)' }, autoBox, manBox));
  showMode();
  card.append(form);
  foot(form, idx);
}

// 7 ------------------------------------------------------------------
function facts(card, d, idx) {
  head(card, 'Check your facts', 'The AI pulls the facts out of your CV and asks a few questions to fill gaps. Every line on your tailored CVs must come from these facts, so nothing gets made up.', idx);
  const ev = d.evidence || { items: [] };
  const evTasks = d.tasks.filter((t) => t.kind === 'evidence');
  const latest = evTasks[evTasks.length - 1];
  const body = h('div', { class: 'stack-lg' });
  if (!ev.items.length) {
    if (!latest || latest.status === 'skipped') {
      const start = h('button', { type: 'button', class: 'btn btn-primary' }, 'Read my CV');
      start.addEventListener('click', async () => { busy(start, true, 'Starting'); try { await post('/api/start/evidence'); } catch (e) { toast(e.message); busy(start, false); } });
      body.append(h('div', { class: 'empty' }, h('h2', {}, 'Ready when you are'), h('p', {}, 'This takes about a minute in automatic mode.'), start));
    } else body.append(h('div', { class: 'panel' }, taskList([latest])));
    card.append(body);
    card.append(h('div', { class: 'step-foot' }, h('a', { class: 'btn btn-quiet', href: `#/setup/${STEPS[idx - 1][0]}` }, icon('arrowLeft'), 'Back'), h('span')));
    return;
  }
  const answers = {};
  const qs = (ev.questions || []).map((q) => {
    const ta = h('textarea', { rows: 2, value: q.answer || '' });
    ta.value = q.answer || '';
    answers[q.id] = ta;
    return field(`q-${q.id}`, q.question, ta, q.example ? `For example: ${q.example}` : null);
  });
  const plain = (q) => q.replace(/^[\u2013\u2014\u2022*-]\s*/, '');
  const items = h('ul', { class: 'evidence-list' }, ev.items.filter((i) => i.source !== 'your answer').map((i) => h('li', {},
    h('q', {}, plain(i.quote)),
    h('button', { type: 'button', class: 'btn btn-quiet small', 'aria-label': `Remove: ${plain(i.quote).slice(0, 60)}`, onclick: async () => { await post('/api/evidence/remove', { id: i.id }); toast('Removed. It won\u2019t be used on your CVs.'); } }, 'Remove'))));
  const form = asForm(card, async () => {
    const out = {};
    for (const [k, ta] of Object.entries(answers)) out[k] = ta.value;
    await post('/api/answers', out);
    location.hash = '#/find';
  });
  body.append(
    qs.length ? h('section', { class: 'stack' }, h('h2', {}, 'A few questions'), h('p', { class: 'muted' }, 'Answer the ones you can, in your own words. Your answers become facts too. Skip any you\u2019d rather not.'), ...qs) : null,
    h('section', { class: 'stack' }, h('h2', {}, `Facts from your CV (${ev.items.filter((i) => i.source !== 'your answer').length})`),
      h('p', { class: 'muted' }, 'Each one is copied word for word from your CV. Remove anything that\u2019s wrong or that you never want on a CV.'),
      ev.dropped ? h('p', { class: 'small muted' }, `${ev.dropped} more line${ev.dropped === 1 ? ' was' : 's were'} left out because ${ev.dropped === 1 ? 'it' : 'they'} didn\u2019t match your CV word for word.`) : null, items));
  form.append(body);
  card.append(form);
  foot(form, idx, null, 'Save and find roles');
}
