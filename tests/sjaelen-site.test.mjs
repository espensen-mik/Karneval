import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaterial, carnivalText, sample, voiceText } from '../lib/sjaelen-site/material.ts';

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
