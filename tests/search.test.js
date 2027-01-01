import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, PROGRAMS, WORKOUTS } from '../js/data.js';
import { fresh } from '../js/store.js';
import * as T from '../js/training.js';

const names = (words, list = MOVES, filters = {}) => T.search(fresh(), list, { ...T.NO_FILTERS, ...filters }, words).map((x) => x.name);

test('hyphens, spaces, plurals, capitals and word order make no difference', () => {
  for (const words of ['push-up', 'push up', 'Push ups', 'pushup', 'PUSHUPS ', 'pushu']) assert.ok(names(words).slice(0, 8).includes('Push-up'), words);
  for (const words of ['pull up', 'pullups']) assert.equal(names(words)[0], 'Pull-up', words);
  assert.deepEqual(names('curl biceps'), names('biceps curls'));
  assert.ok(names('lunges').every((n) => n.includes('lunge')) && names('lunges').length > 1);
  assert.ok(names('dead lifts').includes('Barbell deadlift') && names('childs pose').includes('Child’s pose'));
});
test('everyday words and small typos find the right moves', () => {
  for (const [words, move] of [['legs', 'Goblet squat'], ['butt', 'Hip thrust'], ['arms', 'Dumbbell curl'], ['core', 'Plank'], ['sit ups', 'Crunch'], ['rdl', 'Romanian deadlift'], ['no equipment', 'Push-up'], ['dumbell curl', 'Dumbbell curl'], ['tricpes', 'Chair dip'], ['burpees', 'Squat thrust']]) assert.ok(names(words).includes(move), words);
  assert.ok(!names('legs').includes('Dumbbell curl') && !names('abs').includes('Calf raise'));
  assert.deepEqual(names('zzzz'), []);
  assert.equal(names('  ').length, MOVES.length);
});
test('names come first, and filters still count', () => {
  assert.match(names('shoulder')[0], /shoulder/i);
  assert.ok(names('squat', MOVES, { gear: ['Band'] }).every((n) => n.startsWith('Band')));
});
test('every move, workout and program is found by its own name', () => {
  for (const list of [MOVES, WORKOUTS.filter((w) => !w.part), PROGRAMS]) list.forEach((x) => assert.ok(names(x.name, [x]).length, x.name));
});
