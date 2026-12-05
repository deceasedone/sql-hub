// Home: pick a track, see progress, and a live isometric demo.

import { TRACKS, trackLessons, moduleById, SHARED, LESSONS } from '../content/index.js';
import { store } from '../store.js';
import { icon } from '../icons.js';
import { renderRail } from '../viz.js';
import { createTableScene } from '../scene.js';
import { tableByName } from '../data/tables.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SAMPLE = `SELECT country, COUNT(*) AS customers
FROM customers
WHERE plan <> 'free'
GROUP BY country
HAVING COUNT(*) >= 1
ORDER BY customers DESC
LIMIT 5;`;

// The hero diagram: the first six customers, cycling through a query.
const c = tableByName.get('customers');
const heroTable = {
  name: 'customers',
  columns: ['id', 'name', 'country', 'plan'],
  rows: c.rows.slice(0, 6).map(([id, name, , country, plan]) => ({ id, name, country, plan })),
};
const HERO_STATES = [
  { chip: { text: 'customers', row: 'head', col: 'plan' } },
  { all: true, chip: { text: 'FROM customers', row: 'head', col: 'plan' } },
  { match: [1, 4], chip: { text: "WHERE plan = 'pro'", row: 1, col: 'plan' } },
  { match: [1, 4], cols: ['name', 'plan'], chip: { text: 'SELECT name, plan', row: 1, col: 'plan' } },
  { all: true, order: [1, 3, 4, 6, 2, 5], chip: { text: 'ORDER BY country', row: 1, col: 'country' } },
];

function progress(track) {
  const list = trackLessons(track);
  const done = list.filter((l) => store.isDone(l.id)).length;
  const next = list.find((l) => !store.isDone(l.id)) ?? list[0];
  return { list, done, next };
}

function trackCard(t) {
  const { list, done, next } = progress(t);
  const current = store.track === t.id;
  const pct = Math.round((done / list.length) * 100);
  return `<article class="card track track--${t.hue}${current ? ' is-current' : ''}">
    <header class="track__head">
      <span class="track__icon">${icon(t.id === 'swe' ? 'code' : 'chart')}</span>
      <div><h2 class="track__title">${esc(t.title)}</h2><p class="muted">${esc(t.who)}</p></div>
      ${current ? '<span class="tag tag--green tag--upper">Current</span>' : ''}
    </header>
    <p class="track__blurb">${esc(t.blurb)}</p>
    <div class="track__group">
      <span class="track__label">${icon('share')}Shared core · both tracks</span>
      <ol class="track__mods">
        ${t.modules.filter((id) => SHARED.includes(id)).map((id) => `<li class="is-shared">${esc(moduleById.get(id).title)}</li>`).join('')}
      </ol>
    </div>
    <div class="track__group">
      <span class="track__label track__label--own">${icon(t.id === 'swe' ? 'code' : 'chart')}Only in this track</span>
      <ol class="track__mods" style="counter-reset: mod ${SHARED.length}">
        ${t.modules.filter((id) => !SHARED.includes(id)).map((id) => `<li class="is-own">${esc(moduleById.get(id).title)}</li>`).join('')}
      </ol>
    </div>
    <div class="progress"><div class="progress__bar"><span style="width:${pct}%"></span></div><span class="progress__num">${done} / ${list.length} lessons</span></div>
    <button class="btn btn--primary" type="button" data-track="${t.id}">
      <span>${done ? `Continue: ${esc(next.title)}` : 'Start this track'}</span>${icon('arrow-right')}
    </button>
  </article>`;
}

export function renderHome(root) {
  const last = store.last;
  root.innerHTML = `<div class="home">
    <section class="hero card">
      <div class="hero__text">
        <span class="eyebrow">Personal SQL learning hub</span>
        <h1 class="hero__title">See every query run, one clause at a time.</h1>
        <p class="hero__sub">${LESSONS.length} lessons from the first SELECT to window functions, query plans and vector search. Each one has the idea, a step-by-step walkthrough on the same saved tables, then problems you run and check yourself.</p>
        <div class="hero__cta">
          ${last ? `<a class="btn btn--primary" href="${esc(last)}"><span>Pick up where you left off</span>${icon('arrow-right')}</a>` : ''}
          <a class="btn" href="#/tables">${icon('table')}<span>Browse the tables</span></a>
          <a class="btn" href="#/playground">${icon('code')}<span>Open the playground</span></a>
        </div>
      </div>
      <div class="hero__art"><svg id="hero-scene" role="img" aria-label="An isometric customers table, highlighting rows as a query runs"></svg></div>
    </section>

    <section class="tracks" aria-label="Tracks">${TRACKS.map(trackCard).join('')}</section>
    <p class="tracks__note muted">Analyst and Data Scientist share the same SQL path, so they are one track. Both tracks start with the same ${SHARED.length} <b>shared core</b> modules, then split. Progress on shared lessons counts for both.</p>

    <section class="how">
      <article class="card how__step"><span class="how__n">1</span><h3>Concept</h3><p>The idea in plain words, with the syntax and the traps.</p></article>
      <article class="card how__step"><span class="how__n">2</span><h3>Walkthrough</h3><p>Query on the left, tables on the right. Each step lights the line that runs and shows which rows survive.</p></article>
      <article class="card how__step"><span class="how__n">3</span><h3>Practice</h3><p>Write your own query, run it on real data, check it, or reveal the answer.</p></article>
    </section>

    <section class="card order-card">
      <div class="order-card__text">
        <span class="eyebrow">The one diagram to remember</span>
        <h2>SQL runs in a different order than you write it</h2>
        <p class="muted">Every walkthrough shows this strip and numbers each line of the query by when it runs. <a href="#/learn/order-of-execution/concept">Learn why it matters →</a></p>
      </div>
      ${renderRail(SAMPLE, 'WHERE')}
    </section>
  </div>`;

  root.querySelector('.tracks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-track]');
    if (!b) return;
    const track = TRACKS.find((t) => t.id === b.dataset.track);
    store.setTrack(track.id);
    location.hash = `#/learn/${progress(track).next.id}/concept`;
  });

  const scene = createTableScene(root.querySelector('#hero-scene'), heroTable, { padRight: 80 });
  let i = 0;
  scene.set(HERO_STATES[0], { animate: false });
  const timer = setInterval(() => {
    i = (i + 1) % HERO_STATES.length;
    scene.set(HERO_STATES[i]);
  }, 2600);
  document.fonts?.ready.then(() => scene.relayout());

  return { destroy: () => clearInterval(timer), relayout: () => scene.relayout() };
}
