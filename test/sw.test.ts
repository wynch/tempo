// The service worker (web/sw.js), run against a stand-in for the browser's cache storage. The published site serves
// other apps beside Tempo, and they all share that storage: Tempo must keep to the caches that carry its name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

type Handler = (e: { request?: { method: string; url: string }; waitUntil(p: Promise<unknown>): void; respondWith(p: Promise<unknown>): void }) => void;

// Loads the worker as build "new" over the caches given (name → address → what is kept there), with no network.
const load = (before: Record<string, Record<string, string>>) => {
  const store = new Map(Object.entries(before).map(([name, files]) => [name, new Map(Object.entries(files))]));
  const handlers: Record<string, Handler> = {};
  const address = (k: string | { url: string }) => (typeof k === 'string' ? 'https://site.test/tempo/' + k : k.url);
  const caches = {      // no caches.match on purpose: that one searches every app's caches
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
    open: async (name: string) => {
      if (!store.has(name)) store.set(name, new Map());
      const files = store.get(name)!;
      return { addAll: async () => undefined, put: async () => undefined, match: async (k: string | { url: string }) => files.get(address(k)) };
    },
  };
  const self = { addEventListener: (type: string, fn: Handler) => { handlers[type] = fn; }, skipWaiting: async () => undefined, clients: { claim: async () => undefined } };
  const source = readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8').replaceAll('__VERSION__', 'new');
  runInNewContext(source, { self, caches, URL, location: { origin: 'https://site.test' }, fetch: async () => { throw new Error('offline'); } });
  const fire = async (type: string, url?: string) => {
    let result: Promise<unknown> | undefined;
    const take = (p: Promise<unknown>) => { result = p; };
    handlers[type]({ request: url ? { method: 'GET', url } : undefined, waitUntil: take, respondWith: take });
    return result;
  };
  return { names: () => [...store.keys()].sort(), fire };
};

test('a new build drops Tempo\'s old caches and no other app\'s', async () => {
  const sw = load({ 'tempo-old': {}, 'tempo-older': {}, 'earworm-1a2b': {}, 'science-trail-v1': {}, 'egypte-guide-img': {}, 'unnamed': {} });
  await sw.fire('install');
  await sw.fire('activate');
  assert.deepEqual(sw.names(), ['earworm-1a2b', 'egypte-guide-img', 'science-trail-v1', 'tempo-new', 'unnamed']);
});

test('with no network, the answer comes from Tempo\'s own cache', async () => {
  const app = 'https://site.test/tempo/app.js', shell = 'https://site.test/tempo/index.html';
  const sw = load({ 'tempo-new': { [app]: 'the app', [shell]: 'the shell' }, 'another-app': { [app]: 'not ours' } });
  assert.equal(await sw.fire('fetch', app), 'the app');
  assert.equal(await sw.fire('fetch', 'https://site.test/tempo/missing'), 'the shell');   // anything else falls back to the page
  assert.equal(await sw.fire('fetch', 'https://elsewhere.test/x'), undefined);           // other sites are left to the browser
});
