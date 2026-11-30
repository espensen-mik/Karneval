import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessResearch } from '../lib/research-access.ts';
import { createSession, guestLoginConfigured, sessionRole } from '../lib/research-session.ts';

test('guests can read the selected pages and APIs, but cannot mutate or open other functions', () => {
  const pages = ['/', '/citater', '/den-digitale-sjael', '/den-digitale-sjael/analyse', '/den-digitale-sjael/udvalgte-stemmer', '/sjaelemoede', '/sjaelemoede/karneval-er', '/sjaelemoede/min-oplevelse', '/sjaelemoede/sjaelen-af-karneval', '/sjaelen/soeg', '/sjaelen/ordnetvaerk', '/sjaelen/leg-med-ord', '/sjaelen/digitale-stemmer'];
  const apis = ['/api/citater', '/api/den-digitale-sjael', '/api/den-digitale-sjael/analyse', '/api/sjaelemoede', '/api/sjaelen', '/api/sjaelen/kuratering', '/api/sjaelen/stemmer', '/api/sjaelen/soeg', '/api/ordtal'];
  for (const path of [...pages, ...apis]) {
    assert.equal(canAccessResearch('guest', path), true, path);
    assert.equal(canAccessResearch('guest', path, 'HEAD'), true, path);
    assert.equal(canAccessResearch('guest', path + '/'), true, path);
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS']) assert.equal(canAccessResearch('guest', path, method), false, `${method} ${path}`);
  }
  for (const path of ['/statistik', '/kilder', '/wiki', '/sjaelen/ordsky', '/sjaelen/kuratering', '/api/kilder', '/api/kilder/upload', '/api/kilder/123/pdf', '/new-feature', '/api/new-feature', '/citater/ukendt']) {
    assert.equal(canAccessResearch('guest', path), false, path);
    assert.equal(canAccessResearch('admin', path, 'POST'), true, path);
  }
});

test('roles are signed, independently revocable and guest login must be explicitly configured', async () => {
  const names = ['RESEARCH_PASSWORD', 'RESEARCH_GUEST_PASSWORD', 'SUPABASE_SECRET_KEY'];
  const previous = Object.fromEntries(names.map(name => [name, process.env[name]]));
  Object.assign(process.env, { RESEARCH_PASSWORD: 'admin-isolated-password', RESEARCH_GUEST_PASSWORD: 'guest-isolated-password', SUPABASE_SECRET_KEY: 'sb_secret_isolated_roles_test' });
  try {
    const now = 1700000000000;
    assert.equal(guestLoginConfigured(), true);
    const admin = await createSession(now);
    const guest = await createSession(now, 'guest');
    assert.equal(await sessionRole(admin, now), 'admin');
    assert.equal(await sessionRole(guest, now), 'guest');
    const [payload, signature] = guest.split('.');
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify({ ...data, role: 'admin' })).toString('base64url');
    assert.equal(await sessionRole(`${forged}.${signature}`, now), null);
    process.env.RESEARCH_GUEST_PASSWORD = 'changed-guest-password';
    assert.equal(await sessionRole(guest, now), null);
    assert.equal(await sessionRole(admin, now), 'admin');
    process.env.RESEARCH_GUEST_PASSWORD = 'guest-isolated-password';
    process.env.RESEARCH_PASSWORD = 'changed-admin-password';
    assert.equal(await sessionRole(admin, now), null);
    assert.equal(await sessionRole(guest, now), 'guest');
    for (const password of ['', 'short', process.env.RESEARCH_PASSWORD]) {
      process.env.RESEARCH_GUEST_PASSWORD = password;
      assert.equal(guestLoginConfigured(), false);
      assert.equal(await sessionRole(guest, now), null);
      await assert.rejects(createSession(now, 'guest'));
    }
  } finally {
    for (const name of names) if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name];
  }
});
