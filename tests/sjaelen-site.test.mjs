import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaterial, buildMedia, carnivalText, curatedMaterial, mix, quotePersonName, sample, voiceText } from '../lib/sjaelen-site/material.ts';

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

test('"Karneval er…" quotes become carnival cards with first name and age', () => {
  const quotes = [
    { quote_text: 'Aalborg Karneval er… Aalborgs ånd!', person_name: 'Julie (18)', person_title: 'Deltager i spørgeskemaundersøgelse', category: 'Karneval er…' },
    { quote_text: 'Vi dansede hele natten', person_name: 'Mogens', person_title: 'Karnevalskonge 2001', category: 'Generel', photo_id: 'p1' },
  ];
  const { voices, carnival } = buildMaterial([], quotes, { p1: 'https://x.public.blob.vercel-storage.com/kongen.jpg' });
  assert.deepEqual(carnival.map(c => [c.text, c.name]), [['aalborgs ånd', 'Julie, 18 år']]);
  assert.deepEqual(voices.map(v => [v.text, v.photo]), [['Vi dansede hele natten', 'https://x.public.blob.vercel-storage.com/kongen.jpg']]);
  assert.equal(quotePersonName('Søren (59)'), 'Søren, 59 år');
  assert.equal(quotePersonName('Mogens'), 'Mogens');
});

test('media keeps only published, ready photos, videos and facts', () => {
  const media = buildMedia([
    { id: 'a', kind: 'photo', blob_url: 'https://x.public.blob.vercel-storage.com/a.jpg', caption: 'Paraden', status: 'ready', published: true },
    { id: 'b', kind: 'photo', blob_url: 'javascript:alert(1)', status: 'ready', published: true },
    { id: 'c', kind: 'video', mux_playback_id: 'abcDEF1234567890', caption: ' Optoget drejer om hjørnet ', credit: 'Mikael', status: 'ready', published: true },
    { id: 'd', kind: 'video', mux_playback_id: null, status: 'processing', published: true },
    { id: 'e', kind: 'photo', blob_url: 'https://x.public.blob.vercel-storage.com/e.jpg', status: 'ready', published: false },
  ], [{ id: 'f', fact_text: 'Det første karneval var i 1983', source: '' }, { id: 'g', fact_text: '  ' }]);
  assert.deepEqual(media.photos.map(p => p.id), ['a']);
  assert.deepEqual(media.videos.map(v => v.playbackId), ['abcDEF1234567890']);
  assert.deepEqual(media.videos.map(v => [v.caption, v.credit]), [['Optoget drejer om hjørnet', 'Mikael']]);
  const [videoCard] = mix({ voices: [], carnival: [], ...media }, 1, Math.random, 'video');
  assert.equal(videoCard.text, 'Optoget drejer om hjørnet');
  assert.deepEqual(media.facts.map(f => f.text), ['Det første karneval var i 1983']);
  assert.deepEqual(Object.keys(media.photoUrls), ['a']);
});

test('mix filters to one kind of card, and blends all kinds without repeats', () => {
  const voices = Array.from({ length: 40 }, (_, i) => ({ id: `v${i}`, text: `stemme ${i}`, name: 'A', topic: 'memory' }));
  const carnival = Array.from({ length: 10 }, (_, i) => ({ id: `k${i}`, text: `fest ${i}`, name: 'B', topic: 'difference' }));
  const photos = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, url: `https://x/${i}.jpg`, caption: '', alt: '', credit: '' }));
  const videos = Array.from({ length: 5 }, (_, i) => ({ id: `m${i}`, playbackId: `play${i}` }));
  const facts = Array.from({ length: 10 }, (_, i) => ({ id: `f${i}`, text: `fakta ${i}`, source: '' }));
  const material = { voices, carnival, photos, videos, facts };
  const all = mix(material, 12);
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map(i => i.id)).size, 12);
  for (const kind of ['photo', 'video', 'fact', 'voice', 'karneval']) assert.ok(all.some(i => i.kind === kind), kind);
  assert.ok(mix(material, 12, Math.random, 'billeder').every(i => i.kind === 'photo'));
  assert.ok(mix(material, 12, Math.random, 'video').every(i => i.kind === 'video'));
  assert.ok(mix(material, 12, Math.random, 'fakta').every(i => i.kind === 'fact'));
  assert.ok(mix(material, 12, Math.random, 'citater').every(i => i.kind === 'voice' || i.kind === 'karneval'));
  assert.equal(mix({ voices, carnival }, 12, Math.random, 'video').length, 0);
});
