import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import { isPublicSharedRpcRequest } from '../src/shared/public-rpc-cache.ts';

// Exercise the prefetch and loader transport without booting Vite or Clerk.
const stubs = new Map([
  ['./_session.js', `export const isSessionTokenShape = value => value.startsWith('wms_');
    export const validateSessionToken = async value => value === 'wms_fixture';`],
  ['@/utils/safe-storage', 'export const safeStorageGet = () => null;'],
  ['@/bootstrap/shell-headlines', `export const paintShellHeadlines = () => false,
    setShellHeadlinesExpected = () => {}, shellHeadlinesFromDigest = () => [];`],
  ['@/services/runtime', 'export const isDesktopRuntime = () => false, toApiUrl = path => path;'],
  ['@/config/variant', "export const SITE_VARIANT = 'full';"],
  ['@/services/i18n', "export const getCurrentLanguage = () => 'en';"],
]);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (stubs.has(name)) return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(stubs.get(name)) };
    if (name === '@/shared/public-rpc-cache') return next('../src/shared/public-rpc-cache.ts', { ...context, parentURL: import.meta.url });
    if (name === './news-digest-request' || name === './timeout-signal') return next(name + '.ts', context);
    return next(name, context);
  },
});
const digest = await import('../src/services/news-digest-prefetch.ts');
const headlines = await import('../src/services/first-headlines-prefetch.ts');
const { validateApiKey } = await import('../api/_api-key.js');
hooks.deregister();
const originalFetch = globalThis.fetch;
const originalLocation = globalThis.location;
const path = digest.newsDigestUrl('full', 'en');
afterEach(() => {
  digest.cancelPrimedNewsDigest();
  globalThis.fetch = originalFetch;
  if (originalLocation === undefined) delete globalThis.location;
  else globalThis.location = originalLocation;
});

for (const session of ['wms_fixture', 'wms_expired', '']) {
  test('Preview digest with ' + (session || 'no session'), async () => {
    globalThis.location = new URL('https://fixture.preview.c39.airoapp.ai/');
    const calls = [];
    globalThis.fetch = async (input, init) => {
      const url = new URL(input, location);
      calls.push([url.href, init.credentials, isPublicSharedRpcRequest(url)]);
      // Simulate cookie transport, then run the real gateway credential check.
      const sent = session && url.origin === location.origin && init.credentials !== 'omit';
      const request = new Request(url, { headers: sent ? { cookie: 'wm-session=' + session } : {} });
      const auth = await validateApiKey(request);
      return new Response(null, { status: auth.valid ? 200 : 401 });
    };
    const signal = new AbortController().signal;
    digest.primeNewsDigest();
    const primed = await digest.adoptPrimedNewsDigest(path, signal);
    const fresh = await digest.fetchNewsDigest(path, signal);
    const expected = session === 'wms_fixture' ? 200 : 401;
    assert.deepEqual([primed.status, fresh.status], [expected, expected]);
    assert.deepEqual(calls, Array(2).fill([new URL(path, location).href, 'same-origin', false]));
  });
}

test('other origins and ordinary dashboard requests stay credentialless', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push([init.credentials, isPublicSharedRpcRequest(url)]);
    return new Response(null);
  };
  const signal = new AbortController().signal;
  globalThis.location = new URL('https://fixture.preview.c39.airoapp.ai/');
  await digest.fetchNewsDigest('https://other.test' + path, signal);
  globalThis.location = new URL('https://dashboard.test/');
  await digest.fetchNewsDigest(path, signal);
  assert.deepEqual(calls, [['omit', true], ['omit', true]]);
});

test('first panel uses the same protected path and keeps its category', async () => {
  globalThis.location = new URL('https://fixture.preview.c39.airoapp.ai/?lang=es');
  const previousDocument = globalThis.document;
  globalThis.document = {};
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push([new URL(url).search, init.credentials]);
    return new Response(null, { status: 401 });
  };
  try {
    headlines.primeFirstHeadlines();
    assert.deepEqual(calls, [['?variant=full&lang=es&category=politics', 'same-origin']]);
  } finally {
    headlines.resetFirstHeadlinesForTests();
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
