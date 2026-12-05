import test from 'node:test';
import assert from 'node:assert/strict';
import { publicVoices } from '../lib/sjaelen-site/public-voices.ts';

test('public voices expose only text, first name, age and theme names', () => {
  const themes = [{ id: 't1', name: 'Fællesskab', count: 2 }, { id: 't2', name: 'Frihed', count: 1 }, { id: 't3', name: 'Tomt', count: 0 }];
  const entries = [
    { id: 'a', response_id: 'r1', question_id: 'memory', answer_index: 0, first_name: 'Julie', age: 32, text: '  Vi  dansede ', theme_ids: ['t1', 't2'] },
    { id: 'b', response_id: 'r2', question_id: 'carnival_is', answer_index: 1, first_name: 'Ole', age: 60, text: 'en fest for alle', theme_ids: ['t1'] },
    { id: 'b', response_id: 'r2', question_id: 'carnival_is', answer_index: 1, first_name: 'Ole', age: 60, text: 'dublet', theme_ids: [] },
    { id: 'c', first_name: 'Tom', age: 20, text: '   ', theme_ids: [] },
  ];
  const result = publicVoices(entries, themes);
  assert.deepEqual(result.voices, [
    { id: 'a', text: 'Vi dansede', name: 'Julie, 32 år', themes: ['Fællesskab', 'Frihed'] },
    { id: 'b', text: 'Aalborg Karneval er… en fest for alle', name: 'Ole, 60 år', themes: ['Fællesskab'] },
  ]);
  assert.deepEqual(result.themes, ['Fællesskab', 'Frihed']);
  assert.ok(!JSON.stringify(result).includes('r1'));
});

test('public voices tolerate missing data', () => {
  assert.deepEqual(publicVoices(null, undefined), { voices: [], themes: [] });
  assert.equal(publicVoices([{ id: 'x', text: 'Hej', first_name: '', age: null, theme_ids: ['ukendt'] }], []).voices[0].name, 'Deltager');
});
