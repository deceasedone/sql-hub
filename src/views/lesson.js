// A lesson page: Concept → Walkthrough (query left, tables right) → Practice.

import { md, inline, codeBlock } from '../md.js';
import { icon } from '../icons.js';
import { renderCode, renderRail, renderStep, tableHTML, outcomeHTML, PHASES } from '../viz.js';
import { freshDb, runAll, sameResult } from '../data/db.js';
import { TABLES } from '../data/tables.js';
import { store } from '../store.js';
import { SHARED } from '../content/index.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LEVEL_HUE = { Beginner: 'green', Intermediate: 'amber', Advanced: 'red' };

const tag = (hue, text, ic) => `<span class="tag tag--${hue}">${ic ? icon(ic) : ''}${esc(text)}</span>`;

const tablesUsed = (lesson) => {
  const text = [lesson.walk.sql, ...lesson.problems.map((p) => `${p.q} ${p.answer ?? ''}`)].join(' ');
  return TABLES.filter((t) => new RegExp(`\\b${t.name}\\b`).test(text)).map((t) => t.name);
};

/* ------------------------------------------------------------ header */
function headHTML(lesson, track, list, tab) {
  const pos = list.indexOf(lesson);
  const n = lesson.problems.length;
  const tabs = [
    ['concept', 'Concept', 'book'],
    ['walk', 'Walkthrough', 'play'],
    ['practice', `Practice · ${n}`, 'code'],
  ];
  return `<header class="lesson-head">
    <div class="lesson-head__crumbs">
      <span>${esc(track.short)}</span><span aria-hidden="true">/</span>
      <span>${esc(lesson.mod.title)}</span><span aria-hidden="true">/</span>
      <span>Lesson ${pos + 1} of ${list.length}</span>
    </div>
    <div class="lesson-head__row">
      <h1 class="lesson-title">${esc(lesson.title)}</h1>
      <div class="badges">
        ${SHARED.includes(lesson.mod.id) ? tag('blue', 'Shared core · both tracks', 'share') : tag(track.hue, `${track.short} track only`, track.id === 'swe' ? 'code' : 'chart')}
        ${tag('amber', `${lesson.minutes} min`, 'clock')}
        ${tag(LEVEL_HUE[lesson.level] ?? 'green', lesson.level, 'signal')}
        ${tag('violet', `${lesson.walk.steps.length} steps`, 'list')}
      </div>
    </div>
    <p class="lesson-sub">${esc(lesson.summary)}</p>
    <nav class="tabs" role="tablist" aria-label="Lesson sections">
      ${tabs
        .map(
          ([id, label, ic]) =>
            `<a class="tabs__tab${tab === id ? ' is-active' : ''}" role="tab" aria-selected="${tab === id}" href="#/learn/${lesson.id}/${id}">${icon(ic)}<span>${label}</span></a>`,
        )
        .join('')}
    </nav>
  </header>`;
}

function footerHTML(lesson, list, nextTab) {
  const pos = list.indexOf(lesson);
  const prev = list[pos - 1];
  const next = list[pos + 1];
  const forward = nextTab
    ? `<a class="btn btn--primary" href="#/learn/${lesson.id}/${nextTab[0]}"><span>${nextTab[1]}</span>${icon('arrow-right')}</a>`
    : next
      ? `<a class="btn btn--primary" href="#/learn/${next.id}/concept"><span>Next: ${esc(next.title)}</span>${icon('arrow-right')}</a>`
      : `<a class="btn btn--primary" href="#/"><span>Track complete. Back home</span>${icon('arrow-right')}</a>`;
  return `<footer class="lesson-foot">
    ${prev ? `<a class="btn" href="#/learn/${prev.id}/concept">${icon('chevron-left')}<span>${esc(prev.title)}</span></a>` : '<span></span>'}
    ${forward}
  </footer>`;
}

/* ------------------------------------------------------------ concept */
function conceptHTML(lesson) {
  const used = tablesUsed(lesson);
  return `<article class="card prose concept">${md(lesson.concept)}
    <div class="concept__tables"><span class="eyebrow">Tables in this lesson</span>
      ${used.map((t) => `<a class="chip-link" href="#/tables/${t}">${icon('table')}${t}</a>`).join('')}
    </div>
  </article>`;
}

/* ------------------------------------------------------------ walkthrough */
// The explanation for one step: swapped (with a short fade) as you step.
function stepInnerHTML(lesson, si) {
  const { walk } = lesson;
  const step = walk.steps[si];
  const n = walk.steps.length;
  const phase = PHASES.find((p) => p.id === step.clause);
  const prevHref = si > 0 ? `#/learn/${lesson.id}/walk/${si}` : null;
  const nextHref = si < n - 1 ? `#/learn/${lesson.id}/walk/${si + 2}` : `#/learn/${lesson.id}/practice`;
  return `<div class="walk__meta"><span class="eyebrow">Step ${si + 1} / ${n}</span>${phase && walk.rail !== false ? `<span class="tag tag--violet tag--upper">${esc(phase.label)}</span>` : ''}</div>
    <h2 class="walk__title">${inline(step.title)}</h2>
    <div class="prose">${md(step.text)}</div>
    <div class="walk__nav">
      ${prevHref ? `<a class="btn" href="${prevHref}">${icon('chevron-left')}Back</a>` : `<button class="btn" type="button" disabled>${icon('chevron-left')}Back</button>`}
      <a class="btn btn--primary" href="${nextHref}"><span>${si < n - 1 ? `Next: ${esc(walk.steps[si + 1].title.replace(/`/g, ''))}` : 'Practice problems'}</span>${icon('arrow-right')}</a>
    </div>
    <p class="hint"><kbd>←</kbd><kbd>→</kbd> step through</p>`;
}

// Phones: a step bar fixed to the bottom, so you can step while looking at the tables.
function mbarInnerHTML(lesson, si) {
  const n = lesson.walk.steps.length;
  const prev = si > 0 ? `#/learn/${lesson.id}/walk/${si}` : null;
  const next = si < n - 1 ? `#/learn/${lesson.id}/walk/${si + 2}` : `#/learn/${lesson.id}/practice`;
  const title = lesson.walk.steps[si].title.replace(/`/g, '');
  return `${prev ? `<a class="btn walk__mbtn" href="${prev}" aria-label="Previous step">${icon('chevron-left')}</a>` : `<button class="btn walk__mbtn" type="button" disabled aria-label="Previous step">${icon('chevron-left')}</button>`}
    <div class="walk__mtext"><span class="eyebrow">Step ${si + 1} / ${n}</span><span class="walk__mtitle">${esc(title)}</span></div>
    <a class="btn btn--primary walk__mbtn" href="${next}" aria-label="${si < n - 1 ? 'Next step' : 'Practice problems'}">${icon(si < n - 1 ? 'chevron-right' : 'code')}</a>`;
}

// Keep the current clause visible when the execution-order strip scrolls sideways (phones).
function centerRail(root, smooth = true) {
  const rail = root.querySelector('.rail');
  const active = rail?.querySelector('.rail__step.is-active');
  if (!rail || !active || rail.scrollWidth <= rail.clientWidth) return;
  rail.scrollTo({ left: active.offsetLeft - rail.clientWidth / 2 + active.offsetWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
}

function walkHTML(lesson, si) {
  const { walk } = lesson;
  const step = walk.steps[si];
  return `<div class="walk">
    <section class="walk__left card" aria-label="Query">
      <header class="card__head">${icon('code')}Query<span class="muted">${walk.badges === false || walk.rail === false ? '' : 'numbers = run order'}</span></header>
      ${renderCode(walk.sql, { active: step.lines ?? [], badges: walk.badges !== false && walk.rail !== false })}
      <div class="walk__step" aria-live="polite">${stepInnerHTML(lesson, si)}</div>
      <ol class="dots" aria-label="Steps">
        ${walk.steps.map((s, i) => `<li><a class="dots__dot${i === si ? ' is-active' : i < si ? ' is-done' : ''}" href="#/learn/${lesson.id}/walk/${i + 1}" aria-label="Step ${i + 1}: ${esc(s.title.replace(/`/g, ''))}">${i + 1}</a></li>`).join('')}
      </ol>
    </section>
    <section class="walk__right card" aria-label="Table visualization">
      <div class="walk__toolbar">
        <span class="eyebrow">${walk.rail === false ? 'What the database does' : 'Logical order of execution'}</span>
        <div class="walk__ctrl">
          <button class="icon-btn icon-btn--sm" type="button" data-act="replay" aria-label="Replay this step" title="Replay this step">${icon('replay')}</button>
          <button class="icon-btn icon-btn--sm" type="button" data-act="play" aria-label="Play through the steps" aria-pressed="false" title="Play through the steps">${icon('play')}</button>
        </div>
        <div class="seg seg--sm view-switch" role="radiogroup" aria-label="Visualization style">
          <button type="button" role="radio" data-view="3d" aria-checked="${store.view === '3d'}">${icon('cube')}3D</button>
          <button type="button" role="radio" data-view="tables" aria-checked="${store.view === 'tables'}">${icon('table')}Tables</button>
        </div>
      </div>
      ${walk.rail === false ? '' : renderRail(walk.sql, step.clause)}
      <div class="vz" id="vz"><p class="vz__loading">Loading tables…</p></div>
    </section>
  </div>
  <nav class="walk__mbar" aria-label="Step navigation">${mbarInnerHTML(lesson, si)}</nav>`;
}

/* ------------------------------------------------------------ practice */
const problemKey = (lesson, i) => `${lesson.id}#${i}`;

function practiceHTML(lesson) {
  return `<div class="practice">${lesson.problems
    .map((p, i) => {
      const solved = store.isSolved(problemKey(lesson, i));
      const runnable = Boolean(p.answer) || !p.answerMd;
      return `<article class="card problem" data-i="${i}">
        <header class="problem__head">
          <span class="eyebrow">Problem ${i + 1}</span>
          <span class="tag tag--green tag--upper problem__solved"${solved ? '' : ' hidden'}>${icon('check')}Solved</span>
        </header>
        <div class="prose">${md(p.q)}</div>
        ${runnable ? `<div class="editor">
          <textarea class="editor__input" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Your SQL for problem ${i + 1}" placeholder="Write your query here, then press Run &amp; check."></textarea>
        </div>` : ''}
        <div class="problem__actions">
          ${runnable ? `<button class="btn btn--primary btn--sm" type="button" data-act="run">${icon('play')}<span>Run &amp; check</span></button>` : ''}
          ${p.hint ? `<button class="btn btn--sm" type="button" data-act="hint">${icon('bulb')}<span>Hint</span></button>` : ''}
          <button class="btn btn--sm" type="button" data-act="reveal">${icon('eye')}<span>Reveal answer</span></button>
        </div>
        ${p.hint ? `<div class="md__note problem__hint" hidden>${inline(p.hint)}</div>` : ''}
        <div class="problem__out"></div>
        <div class="problem__answer" hidden></div>
      </article>`;
    })
    .join('')}</div>`;
}

async function execute(sql, check) {
  const db = await freshDb();
  try {
    const { sets, changes } = runAll(db, sql);
    const res = check ? runAll(db, check).sets.at(-1) : sets.at(-1);
    return { res, changes };
  } catch (e) {
    return { error: e.message };
  } finally {
    db.close();
  }
}

function bindPractice(root, lesson) {
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const card = btn.closest('.problem');
    const i = Number(card.dataset.i);
    const p = lesson.problems[i];

    if (btn.dataset.act === 'hint') {
      card.querySelector('.problem__hint').hidden = false;
      return;
    }

    if (btn.dataset.act === 'reveal') {
      const box = card.querySelector('.problem__answer');
      if (!box.hidden) return;
      box.hidden = false;
      let expected = '';
      if (p.answer) {
        const out = await execute(p.answer, p.check);
        expected = outcomeHTML(p.check ? 'Expected (table after the answer runs)' : 'Expected result', out);
      }
      box.innerHTML = `<span class="eyebrow">Answer</span>
        ${p.answer ? codeBlock(p.answer) : ''}
        ${p.answerMd ? `<div class="prose">${md(p.answerMd)}</div>` : ''}
        ${p.why ? `<div class="md__note">${inline(p.why)}</div>` : ''}
        ${expected ? `<div class="vz vz--static is-live"><div class="vz__panels">${expected}</div></div>` : ''}`;
      return;
    }

    if (btn.dataset.act === 'run') {
      const sql = card.querySelector('.editor__input').value.trim();
      const out = card.querySelector('.problem__out');
      if (!sql) {
        out.innerHTML = '<p class="verdict verdict--info">Write a query first.</p>';
        return;
      }
      const mine = await execute(sql, p.check);
      let verdict = '';
      if (!mine.error && p.answer) {
        const want = await execute(p.answer, p.check);
        const a = mine.res ?? { columns: [], rows: [] };
        const b = want.res ?? { columns: [], rows: [] };
        const ok = !want.error && sameResult(a, b, { ordered: Boolean(p.ordered) });
        const why =
          a.columns.length !== b.columns.length
            ? `your result has ${a.columns.length} column(s), the answer has ${b.columns.length}`
            : a.rows.length !== b.rows.length
              ? `you got ${a.rows.length} row(s), the answer has ${b.rows.length}`
              : p.ordered && sameResult(a, b)
                ? 'right rows, wrong order'
                : 'same size, but some values differ';
        verdict = ok
          ? `<p class="verdict verdict--ok">${icon('check')}Matches the expected result.</p>`
          : `<p class="verdict verdict--no">${icon('alert')}Not quite: ${why}.</p>`;
        if (ok) {
          store.markSolved(problemKey(lesson, i));
          card.querySelector('.problem__solved').hidden = false;
        }
      }
      out.innerHTML = `${verdict}<div class="vz vz--static is-live"><div class="vz__panels">${outcomeHTML(p.check ? 'Your table afterwards' : 'Your result', mine)}</div></div>`;
    }
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.matches('.editor__input')) {
      e.preventDefault();
      e.target.closest('.problem').querySelector('[data-act="run"]')?.click();
    }
    if (e.key === 'Tab' && e.target.matches('.editor__input') && !e.shiftKey) {
      e.preventDefault();
      e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end');
    }
  });
}

/* ------------------------------------------------------------ page */
// Move an open walkthrough to another step without redrawing the page, so
// the query highlight, the step text and the tables all animate.
function gotoStep(root, lesson, si) {
  const { walk } = lesson;
  const step = walk.steps[si];
  const active = step.lines ?? [];

  root.querySelectorAll('.code--query .code__line').forEach((line, i) => {
    const on = active.includes(i + 1);
    line.classList.toggle('is-active', on);
    line.classList.toggle('is-idle', !on && active.length > 0 && line.dataset.run === '1');
  });

  const box = root.querySelector('.walk__step');
  box.innerHTML = stepInnerHTML(lesson, si);
  box.classList.remove('is-entering');
  void box.offsetWidth; // restart the entrance animation
  box.classList.add('is-entering');

  root.querySelectorAll('.dots__dot').forEach((dot, i) => {
    dot.classList.toggle('is-active', i === si);
    dot.classList.toggle('is-done', i < si);
  });
  root.querySelectorAll('.rail__step').forEach((li) => li.classList.toggle('is-active', li.dataset.phase === step.clause));
  const bar = root.querySelector('.walk__mbar');
  if (bar) bar.innerHTML = mbarInnerHTML(lesson, si);
  centerRail(root);
}

export function renderLesson(root, { lesson, track, list, tab, step }) {
  const n = lesson.walk.steps.length;
  const si = Math.min(Math.max(step - 1, 0), n - 1);

  // Already showing this walkthrough? Just move to the new step.
  const open = root.__lessonView;
  if (tab === 'walk' && open && open.id === lesson.id && open.track === track.id && root.querySelector('.walk')) {
    open.goto(si);
    return open.api;
  }
  root.__lessonView = null;

  let body = '';
  let nextTab = null;
  if (tab === 'walk') {
    body = walkHTML(lesson, si);
  } else if (tab === 'practice') {
    body = practiceHTML(lesson);
    store.markDone(lesson.id);
  } else {
    body = conceptHTML(lesson);
    nextTab = ['walk/1', 'Start the walkthrough'];
  }
  if (tab === 'walk') nextTab = null;

  root.innerHTML = `<div class="lesson${tab === 'walk' ? ' lesson--walk' : ''}">
    ${headHTML(lesson, track, list, tab)}
    <div class="lesson__body">${body}</div>
    ${tab === 'walk' ? '' : footerHTML(lesson, list, nextTab)}
  </div>`;

  const cur = { si };
  const api = {
    // keyboard stepping for the walkthrough
    step(delta) {
      if (tab !== 'walk') return;
      const next = cur.si + delta;
      if (next >= 0 && next < n) location.hash = `#/learn/${lesson.id}/walk/${next + 1}`;
      else if (next >= n) location.hash = `#/learn/${lesson.id}/practice`;
    },
  };

  if (tab === 'walk') {
    const vz = root.querySelector('#vz');
    requestAnimationFrame(() => centerRail(root, false));
    const draw = () =>
      renderStep(vz, lesson.walk.steps[cur.si], { sql: lesson.walk.sql, mode: store.view === '3d' ? 'iso' : 'tables', prev: lesson.walk.steps[cur.si - 1] });
    draw();
    root.querySelector('.view-switch').addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]');
      if (!b || b.dataset.view === store.view) return;
      store.setView(b.dataset.view);
      for (const x of root.querySelectorAll('.view-switch [data-view]')) x.setAttribute('aria-checked', String(x.dataset.view === store.view));
      draw();
    });
    // Replay: show the step before, then animate into this one again.
    const replay = async () => {
      const prev = lesson.walk.steps[cur.si - 1];
      if (!prev) {
        vz.dataset.mode = ''; // force a fresh draw so everything animates in
        draw();
        return;
      }
      await renderStep(vz, prev, { sql: lesson.walk.sql, mode: store.view === '3d' ? 'iso' : 'tables', prev: lesson.walk.steps[cur.si - 2] });
      setTimeout(draw, 650);
    };

    // Play: step forward on its own, like a slideshow, until the last step.
    const auto = { timer: 0, expect: -1 };
    const playBtn = root.querySelector('[data-act="play"]');
    const stopPlay = () => {
      clearInterval(auto.timer);
      auto.timer = 0;
      auto.expect = -1;
      playBtn.innerHTML = icon('play');
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.setAttribute('aria-label', 'Play through the steps');
    };
    const tick = () => {
      if (root.__lessonView?.id !== lesson.id || !root.contains(playBtn)) return stopPlay();
      if (cur.si >= n - 1) return stopPlay();
      auto.expect = cur.si + 1;
      location.hash = `#/learn/${lesson.id}/walk/${cur.si + 2}`;
    };
    const startPlay = () => {
      playBtn.innerHTML = icon('pause');
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.setAttribute('aria-label', 'Pause');
      if (cur.si >= n - 1) {
        auto.expect = 0;
        location.hash = `#/learn/${lesson.id}/walk/1`;
      }
      auto.timer = setInterval(tick, 3600);
    };
    root.querySelector('.walk__ctrl').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (b?.dataset.act === 'replay') replay();
      if (b?.dataset.act === 'play') (auto.timer ? stopPlay() : startPlay());
    });

    root.__lessonView = {
      id: lesson.id,
      track: track.id,
      api,
      goto(next) {
        if (next === cur.si) return;
        if (auto.timer && next !== auto.expect) stopPlay(); // you took over: stop playing
        cur.si = next;
        gotoStep(root, lesson, next);
        draw();
      },
    };
  }
  if (tab === 'practice') bindPractice(root.querySelector('.practice'), lesson);

  return api;
}

export { tableHTML };
