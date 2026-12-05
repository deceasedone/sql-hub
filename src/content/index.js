// The curriculum: modules, and the tracks that string them together.
// Analyst and Data Scientist share one SQL path, so they are one track.

import basics from './basics.js';
import aggregation from './aggregation.js';
import joins from './joins.js';
import subqueries from './subqueries.js';
import windows from './windows.js';
import analytics from './analytics.js';
import cleaning from './cleaning.js';
import modeling from './modeling.js';
import writes from './writes.js';
import performance from './performance.js';
import ai from './ai.js';

export const MODULES = [basics, aggregation, joins, subqueries, windows, cleaning, analytics, modeling, writes, performance, ai];
export const moduleById = new Map(MODULES.map((m) => [m.id, m]));

export const TRACKS = [
  {
    id: 'analyst',
    title: 'Analyst & Data Scientist',
    short: 'Analyst / DS',
    who: 'Data analysts, BI developers, data scientists',
    blurb: 'Answer business questions: aggregate, join, rank and slice data into funnels, cohorts and distributions.',
    hue: 'violet',
    modules: ['basics', 'aggregation', 'joins', 'subqueries', 'windows', 'cleaning', 'analytics'],
  },
  {
    id: 'swe',
    title: 'SWE & AI Engineer',
    short: 'SWE / AI',
    who: 'Backend, full-stack and AI / ML engineers',
    blurb: 'Build on a database: model data, write safely, keep queries fast, and power retrieval for LLM apps.',
    hue: 'amber', // blue is reserved for "shared core"
    modules: ['basics', 'aggregation', 'joins', 'subqueries', 'windows', 'modeling', 'writes', 'performance', 'ai'],
  },
];
export const trackById = new Map(TRACKS.map((t) => [t.id, t]));

// Every lesson once, with its module attached.
export const LESSONS = MODULES.flatMap((mod) => mod.lessons.map((lesson, i) => ({ ...lesson, mod, index: i })));
export const lessonById = new Map(LESSONS.map((l) => [l.id, l]));

// The ordered lessons of one track.
export const trackLessons = (track) => track.modules.flatMap((id) => LESSONS.filter((l) => l.mod.id === id));

export const SHARED = TRACKS[0].modules.filter((id) => TRACKS[1].modules.includes(id));
