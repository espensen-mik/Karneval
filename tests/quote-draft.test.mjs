import test from 'node:test';
import assert from 'node:assert/strict';
import { surveyQuoteDraft, readQuoteDraft, surveyAnswerKey, parseSurveyAnswerKey } from '../lib/quote-draft.ts';

test('survey quote handoff includes attribution and only prefixes sentence completions once', () => {
  const draft = surveyQuoteDraft('  fællesskab  ', 'Anna', 32, true);
  assert.deepEqual(draft, {
    quote_text: 'Aalborg Karneval er… fællesskab',
    person_name: 'Anna (32)',
    person_title: 'Deltager i spørgeskemaundersøgelse',
    quote_source: 'Sjælen af Karneval 2026',
    category: 'Karneval er…',
  });
  assert.equal(surveyQuoteDraft('Min bedste oplevelse', 'Anna', 32, false).category, 'Generel');
  assert.equal(surveyQuoteDraft('Aalborg Karneval er en fest', 'Anna', 32, true).quote_text, 'Aalborg Karneval er en fest');
  assert.equal(surveyQuoteDraft('Min bedste oplevelse', 'Anna', 32, false).quote_text, 'Min bedste oplevelse');
  assert.deepEqual(readQuoteDraft(JSON.stringify(draft)), draft);
  assert.equal(readQuoteDraft('{'), null);
  assert.equal(readQuoteDraft('{"quote_text":3}'), null);
});


test('survey origin identifies each answer independently and survives edited text', () => {
  const response = '29f3012d-808a-4bce-8664-bd96b3cb1559';
  const key = surveyAnswerKey(response, 'carnival_is', 2);
  assert.deepEqual(parseSurveyAnswerKey(key), { response, question: 'carnival_is', index: 2 });
  assert.notEqual(key, surveyAnswerKey(response, 'carnival_is', 1));
  const draft = { ...surveyQuoteDraft('rettet tekst', 'Anna', 32, false), survey_answer_key: key };
  assert.equal(readQuoteDraft(JSON.stringify(draft)).survey_answer_key, key);
  for (const value of ['bad', response + ':email:0', response + ':memory:-1', response + ':memory:100']) assert.equal(parseSurveyAnswerKey(value), null);
  assert.equal(readQuoteDraft(JSON.stringify({ ...draft, survey_answer_key: 42 })), null);
});

test('facts and photo texts are validated and trimmed', async () => {
  const { parseFact, parsePhotoText, muxVideoState, isUuid } = await import('../lib/media.ts');
  assert.deepEqual(parseFact({ fact_text: '  Det første karneval var i 1983. ', source: '' }), { ok: true, value: { fact_text: 'Det første karneval var i 1983.', source: null } });
  assert.equal(parseFact({ fact_text: ' ' }).ok, false);
  assert.equal(parseFact({ fact_text: 'x'.repeat(601) }).ok, false);
  assert.deepEqual(parsePhotoText({ caption: 'Kongen 1998', credit: '' }), { ok: true, value: { caption: 'Kongen 1998', alt_text: null, credit: null } });
  assert.equal(parsePhotoText({ caption: 'x'.repeat(301) }).ok, false);
  assert.deepEqual(muxVideoState({ status: 'ready', playback_ids: [{ id: 'abc', policy: 'public' }] }), { status: 'ready', playbackId: 'abc' });
  assert.deepEqual(muxVideoState({ status: 'preparing' }), { status: 'processing', playbackId: null });
  assert.deepEqual(muxVideoState({ status: 'errored' }), { status: 'error', playbackId: null });
  assert.equal(isUuid('7f9c2a4e-1b2c-4d5e-8f90-123456789abc'), true);
  assert.equal(isUuid('1; drop table'), false);
});
