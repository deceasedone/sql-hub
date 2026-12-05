// Progress and preferences, kept in this browser only. Everything works
// without it; it just won't remember between visits.

const KEY = 'sqlhub:v1';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

const state = { track: null, done: [], solved: [], last: null, ...read() };

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: keep going in memory */
  }
}

export const store = {
  get track() {
    return state.track;
  },
  setTrack(id) {
    state.track = id;
    save();
  },
  isDone: (id) => state.done.includes(id),
  markDone(id) {
    if (!state.done.includes(id)) {
      state.done.push(id);
      save();
    }
  },
  isSolved: (key) => state.solved.includes(key),
  markSolved(key) {
    if (!state.solved.includes(key)) {
      state.solved.push(key);
      save();
    }
  },
  // walkthrough view: '3d' or 'tables'. 3D by default on wide screens, where its text is big enough to read.
  get view() {
    return state.view ?? (window.innerWidth >= 900 ? '3d' : 'tables');
  },
  setView(v) {
    state.view = v;
    save();
  },
  get last() {
    return state.last;
  },
  setLast(hash) {
    state.last = hash;
    save();
  },
  reset() {
    Object.assign(state, { done: [], solved: [], last: null });
    save();
  },
};
