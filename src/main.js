import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './theme.css';
import './palette-reef.css';
import './app.css';
import './hub.css';

import { TRACKS, trackById, trackLessons, lessonById, SHARED } from './content/index.js';
import { store } from './store.js';
import { icon, logo } from './icons.js';
import { engine } from './data/db.js';
import { renderHome } from './views/home.js';
import { renderLesson } from './views/lesson.js';
import { renderTables } from './views/tables.js';
import { renderPlayground } from './views/playground.js';

engine(); // start loading SQLite right away

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const currentTrack = () => trackById.get(store.track) ?? TRACKS[0];
const nextLesson = (track) => {
  const list = trackLessons(track);
  return list.find((l) => !store.isDone(l.id)) ?? list[0];
};

/* ---------------------------------------------------------------- frame */
$('#app').innerHTML = `
<div class="app">
  <header class="topbar">
    <button class="icon-btn topbar__menu" id="menu-btn" type="button" aria-label="Open the course list" aria-controls="sidebar" aria-expanded="false">${icon('menu')}</button>
    <a class="brand" href="#/" aria-label="SQL Hub home">${logo}<span class="brand__name">SQL<span class="brand__tag">Hub</span></span></a>
    <nav class="nav" aria-label="Sections">
      <a class="nav__item" data-nav="home" href="#/">${icon('home')}<span>Home</span></a>
      <a class="nav__item" data-nav="learn" href="#/learn">${icon('book')}<span>Learn</span></a>
      <a class="nav__item" data-nav="tables" href="#/tables">${icon('table')}<span>Tables</span></a>
      <a class="nav__item" data-nav="playground" href="#/playground">${icon('code')}<span>Playground</span></a>
    </nav>
    <div class="topbar__right">
      <div class="seg" role="radiogroup" aria-label="Theme style">
        <button type="button" role="radio" data-flavor="studio">Studio</button>
        <button type="button" role="radio" data-flavor="notebook">Notebook</button>
      </div>
      <button class="icon-btn palette-btn" id="palette-btn" type="button"><span class="palette-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>
      <button class="icon-btn" id="theme-btn" type="button"></button>
    </div>
  </header>

  <div class="shell">
    <aside class="sidebar" id="sidebar" aria-label="Course">
      <nav class="side-nav" aria-label="Sections">
        <a class="nav__item" data-nav="home" href="#/">${icon('home')}<span>Home</span></a>
        <a class="nav__item" data-nav="tables" href="#/tables">${icon('table')}<span>Tables</span></a>
        <a class="nav__item" data-nav="playground" href="#/playground">${icon('code')}<span>Playground</span></a>
      </nav>
      <div class="seg seg--wide track-switch" role="radiogroup" aria-label="Track">
        ${TRACKS.map((t) => `<button type="button" role="radio" data-track="${t.id}">${esc(t.short)}</button>`).join('')}
      </div>
      <label class="search search--side">${icon('search')}<input id="search" type="search" placeholder="Find a lesson…" aria-label="Find a lesson" autocomplete="off"><kbd>Ctrl K</kbd></label>
      <ul class="tree" id="tree"></ul>
      <div class="progress card">
        <span>Progress</span>
        <div class="progress__bar"><span id="progress-fill"></span></div>
        <span class="progress__num" id="progress-num"></span>
      </div>
    </aside>
    <main class="main" id="main"></main>
  </div>

  <div class="scrim" id="scrim"></div>
</div>`;

const main = $('#main');

/* ---------------------------------------------------------------- theme */
function syncThemeControls() {
  const dark = root.dataset.theme === 'dark';
  const btn = $('#theme-btn');
  btn.innerHTML = icon(dark ? 'sun' : 'moon');
  btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  for (const b of $$('.topbar .seg [data-flavor]')) b.setAttribute('aria-checked', String(b.dataset.flavor === root.dataset.flavor));
  const palette = root.dataset.palette === 'paper' ? 'Paper' : 'Reef';
  const other = palette === 'Reef' ? 'Paper' : 'Reef';
  $('#palette-btn').setAttribute('aria-label', `Colour palette: ${palette}. Switch to ${other}`);
  $('#palette-btn').title = `Palette: ${palette} (click for ${other})`;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
}

function applyTheme(next) {
  const run = () => {
    Object.assign(root.dataset, next);
    try {
      localStorage.setItem('sqllab:theme', root.dataset.theme);
      localStorage.setItem('sqllab:flavor', root.dataset.flavor);
      localStorage.setItem('sqlhub:palette', root.dataset.palette);
    } catch { /* storage blocked */ }
    syncThemeControls();
    view?.relayout?.();
  };
  if (document.startViewTransition && !reduceMotion.matches) document.startViewTransition(run);
  else run();
}

$('#theme-btn').addEventListener('click', () => applyTheme({ theme: root.dataset.theme === 'dark' ? 'light' : 'dark' }));
$('#palette-btn').addEventListener('click', () => applyTheme({ palette: root.dataset.palette === 'paper' ? 'reef' : 'paper' }));
$('.topbar .seg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-flavor]');
  if (b && b.dataset.flavor !== root.dataset.flavor) applyTheme({ flavor: b.dataset.flavor });
});
syncThemeControls();

/* ---------------------------------------------------------------- sidebar */
function renderSidebar(activeId) {
  const track = currentTrack();
  for (const b of $$('.track-switch [data-track]')) b.setAttribute('aria-checked', String(b.dataset.track === track.id));
  const activeLesson = lessonById.get(activeId);
  $('#tree').innerHTML = track.modules
    .map((modId, mi) => {
      const lessons = trackLessons(track).filter((l) => l.mod.id === modId);
      const mod = lessons[0].mod;
      const done = lessons.filter((l) => store.isDone(l.id)).length;
      const open = activeLesson ? activeLesson.mod.id === modId : mi === 0;
      const shared = SHARED.includes(modId);
      const label =
        mi === 0
          ? `<li class="tree__label">${icon('share')}<span>Shared core</span><span class="tree__hint">both tracks</span></li>`
          : !shared && SHARED.includes(track.modules[mi - 1])
            ? `<li class="tree__label tree__label--own" style="--own-fg: var(--tag-${track.hue}-fg)">${icon(track.id === 'swe' ? 'code' : 'chart')}<span>${esc(track.short)} only</span><span class="tree__hint">this track</span></li>`
            : '';
      return `${label}<li class="mod${open ? ' is-open' : ''}${shared ? ' is-shared' : ' is-own'}" style="--mod: var(--folder-${(mi % 7) + 1})">
        <button class="mod__btn" type="button" aria-expanded="${open}">
          ${icon('chevron-right', 'mod__chev')}${icon('folder', 'mod__icon')}
          <span class="mod__title">${pad(mi + 1)}. ${esc(mod.title)}</span>
          <span class="mod__count">${done}/${lessons.length}</span>
        </button>
        <ul class="mod__lessons">
          ${lessons
            .map((l) => {
              const cls = `${l.id === activeId ? ' is-active' : ''}${store.isDone(l.id) ? ' is-done' : ''}`;
              return `<li><a class="lesson-link${cls}" href="#/learn/${l.id}/concept"${l.id === activeId ? ' aria-current="page"' : ''}>${icon(store.isDone(l.id) ? 'check' : 'file')}<span>${esc(l.title)}</span></a></li>`;
            })
            .join('')}
        </ul>
      </li>`;
    })
    .join('');
  const list = trackLessons(track);
  const total = list.filter((l) => store.isDone(l.id)).length;
  $('#progress-fill').style.width = `${(total / list.length) * 100}%`;
  $('#progress-num').textContent = `${total} / ${list.length}`;
  filterTree();
}

$('#tree').addEventListener('click', (e) => {
  const btn = e.target.closest('.mod__btn');
  if (!btn) return;
  const mod = btn.parentElement;
  mod.classList.toggle('is-open');
  btn.setAttribute('aria-expanded', String(mod.classList.contains('is-open')));
});

$('.track-switch').addEventListener('click', (e) => {
  const b = e.target.closest('[data-track]');
  if (!b || b.dataset.track === store.track) return;
  store.setTrack(b.dataset.track);
  const track = currentTrack();
  const onLesson = lessonById.get(location.hash.split('/')[2]);
  if (onLesson && !trackLessons(track).includes(onLesson)) location.hash = `#/learn/${nextLesson(track).id}/concept`;
  else route();
});

function filterTree() {
  const q = $('#search').value.trim().toLowerCase();
  $('#tree').classList.toggle('is-filtering', Boolean(q));
  for (const mod of $$('.mod')) {
    const modHit = $('.mod__title', mod).textContent.toLowerCase().includes(q);
    let any = false;
    for (const a of $$('.lesson-link', mod)) {
      const hit = !q || modHit || a.textContent.toLowerCase().includes(q);
      a.parentElement.hidden = !hit;
      any ||= hit;
    }
    mod.hidden = !any;
  }
}
$('#search').addEventListener('input', filterTree);
$('#search').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const first = $$('.lesson-link').find((a) => !a.parentElement.hidden && !a.closest('.mod').hidden);
  if (first) location.hash = first.getAttribute('href');
});

/* ---------------------------------------------------------------- drawer */
function openDrawer(open) {
  $('#sidebar').classList.toggle('is-open', open);
  $('#scrim').classList.toggle('is-shown', open);
  $('#menu-btn').setAttribute('aria-expanded', String(open));
}
$('#menu-btn').addEventListener('click', () => openDrawer(!$('#sidebar').classList.contains('is-open')));
$('#scrim').addEventListener('click', () => openDrawer(false));

/* ---------------------------------------------------------------- routing */
let view = null;
let lastPage = '';

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [page, a, b, c] = parts;
  let activeId = null;
  let pageKey = page || 'home';
  view?.destroy?.();
  view = null;

  if (page === 'learn') {
    let track = currentTrack();
    let lesson = lessonById.get(a);
    if (!lesson) {
      lesson = nextLesson(track);
      history.replaceState(null, '', `#/learn/${lesson.id}/concept`);
    }
    if (!trackLessons(track).includes(lesson)) {
      track = TRACKS.find((t) => trackLessons(t).includes(lesson));
      store.setTrack(track.id);
    }
    const tab = ['concept', 'walk', 'practice'].includes(b) ? b : 'concept';
    view = renderLesson(main, { lesson, track, list: trackLessons(track), tab, step: Number(c) || 1 });
    activeId = lesson.id;
    pageKey = `learn/${lesson.id}/${tab}`;
    document.title = `${lesson.title} · SQL Hub`;
    store.setLast(location.hash);
  } else if (page === 'tables') {
    renderTables(main, { focus: a });
    document.title = 'Saved tables · SQL Hub';
  } else if (page === 'playground') {
    renderPlayground(main, { initial: a ? decodeURIComponent(parts.slice(1).join('/')) : undefined });
    document.title = 'Playground · SQL Hub';
  } else {
    view = renderHome(main);
    document.title = 'SQL Hub · Learn SQL, step by step';
  }

  for (const n of $$('[data-nav]')) {
    const on = n.dataset.nav === (page || 'home');
    n.classList.toggle('is-active', on);
    if (on) n.setAttribute('aria-current', 'page');
    else n.removeAttribute('aria-current');
  }
  renderSidebar(activeId);
  openDrawer(false);
  // keep the scroll position while stepping through one walkthrough
  if (pageKey !== lastPage && !(page === 'tables' && a)) window.scrollTo(0, 0);
  lastPage = pageKey;
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openDrawer(true);
    $('#search').focus();
    return;
  }
  if (e.key === 'Escape') {
    openDrawer(false);
    if (e.target.matches('input, textarea')) e.target.blur();
    return;
  }
  if (e.target.closest?.('input, textarea, select, [contenteditable]') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') view?.step?.(1);
  else if (e.key === 'ArrowLeft') view?.step?.(-1);
});

window.addEventListener('hashchange', route);
route();
