import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaterial, carnivalText, curatedMaterial, mix, sample, voiceText } from '../lib/sjaelen-site/material.ts';

test('only consented answers become public, with first name and age only', () => {
  const responses = [
    { first_name: 'Julie Hansen', age: 32, publication_permission: true, postal_code: '9000', answers: { memory: ['Vi spiste sandwich med fremmede på en græsplæne'], traditions: ['Nej'], carnival_is: ['Aalborg Karneval er… en fest for alle!', 'En fest for alle', 'Kærlighed'] } },
    { first_name: 'Skjult', age: 40, publication_permission: false, answers: { memory: ['Det her må ikke vises offentligt nogensinde'] } },
  ];
  const quotes = [{ quote_text: '“For mig er Karnevalet indbegrebet af livsglæde”', person_name: 'Mogens', person_title: 'Karnevalskonge 2001' }];
  const { voices, carnival } = buildMaterial(responses, quotes);
  assert.deepEqual(voices.map(v => [v.text, v.name, v.topic]), [
    ['Vi spiste sandwich med fremmede på en græsplæne', 'Julie, 32 år', 'memory'],
    ['For mig er Karnevalet indbegrebet af livsglæde', 'Mogens · Karnevalskonge 2001', 'citat'],
  ]);
  assert.deepEqual(carnival.map(c => c.text), ['en fest for alle', 'kærlighed']);
  assert.ok(!JSON.stringify({ voices, carnival }).includes('9000'));
  assert.ok(!JSON.stringify({ voices, carnival }).includes('Skjult'));
});

test('texts with contact details or links are left out', () => {
  assert.equal(voiceText('Skriv til mig på julie@example.com hvis du vil med'), '');
  assert.equal(voiceText('Ring på 12 34 56 78 hvis du vil med til karneval'), '');
  assert.equal(voiceText('Se mere på https://example.com om karnevallet her'), '');
  assert.equal(carnivalText('www.karneval.dk'), '');
  assert.equal(carnivalText('DGI-stævne for voksne'), 'DGI-stævne for voksne');
});

test('sample returns distinct items without exceeding the pool', () => {
  const pool = [1, 2, 3, 4, 5];
  const picked = sample(pool, 10);
  assert.equal(picked.length, 5);
  assert.equal(new Set(picked).size, 5);
  assert.deepEqual(sample([], 3), []);
});

test('curated material uses only the selected voice text, first name and age', () => {
  const entries = [
    { id: 'x1', response_id: 'secret-response', question_id: 'memory', first_name: 'Sandra Nielsen', age: 27, text: 'Første gang jeg gik med i optoget græd jeg af glæde' },
    { id: 'x2', response_id: 'secret-response', question_id: 'carnival_is', first_name: 'Bo', age: 61, text: 'Livsglæde!' },
  ];
  const { voices, carnival } = curatedMaterial(entries, []);
  assert.deepEqual(voices.map(v => [v.text, v.name, v.topic]), [['Første gang jeg gik med i optoget græd jeg af glæde', 'Sandra, 27 år', 'memory']]);
  assert.deepEqual(carnival.map(c => c.text), ['livsglæde']);
  assert.ok(!JSON.stringify({ voices, carnival }).includes('secret-response'));
});

test('mix puts roughly every fourth card as "Karneval er…" and never repeats', () => {
  const voices = Array.from({ length: 40 }, (_, i) => ({ id: `v${i}`, text: `stemme ${i}`, name: 'A', topic: 'memory' }));
  const carnival = Array.from({ length: 10 }, (_, i) => ({ id: `k${i}`, text: `fest ${i}`, name: 'B', topic: 'difference' }));
  const items = mix({ voices, carnival }, 12);
  assert.equal(items.length, 12);
  assert.equal(items.filter(i => i.kind === 'karneval').length, 3);
  assert.equal(new Set(items.map(i => i.id)).size, 12);
  assert.equal(items[2].kind, 'karneval');
  assert.equal(mix({ voices, carnival: [] }, 6).every(i => i.kind === 'voice'), true);
});
