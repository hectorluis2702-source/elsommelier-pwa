const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ORIGIN = 'https://preview.vercel.app';
const BASE = path.resolve(__dirname, '..');
const requestPath = x => typeof x === 'string' ? x : x.url;

function runtime() {
  const saved = new Map();
  let offline = false;
  const calls = [];
  const response = url => new Response('asset:' + url);
  const makeWorker = (file, scope) => {
    const handlers = {};
    const absolute = x => new URL(requestPath(x), ORIGIN + scope).href;
    const net = async req => {
      const url = absolute(req);
      calls.push(url);
      if (offline || url.includes('fonts.googleapis.com')) throw new TypeError('offline');
      return response(url);
    };
    const cacheFor = name => {
      if (!saved.has(name)) saved.set(name, new Map());
      const entries = saved.get(name);
      return {
        async match(req) { return entries.get(absolute(req)); },
        async put(req, res) { entries.set(absolute(req), res); },
        async add(req) { entries.set(absolute(req), await net(req)); },
        async addAll(reqs) {
          const fetched = await Promise.all(reqs.map(async req => [absolute(req), await net(req)]));
          for (const [key, res] of fetched) entries.set(key, res);
        }
      };
    };
    const caches = {
      async open(name) { return cacheFor(name); },
      async keys() { return [...saved.keys()]; },
      async delete(name) { return saved.delete(name); },
      async match(req) {
        for (const name of saved.keys()) {
          const hit = await cacheFor(name).match(req);
          if (hit) return hit;
        }
      },
    };
    class RequestMock { constructor(url, opts = {}) { this.url = absolute(url); this.method = opts.method || 'GET'; this.mode = opts.mode; } }
    const ctx = {
      URL, Response, Request: RequestMock, caches, fetch: net,
      self: {
        location: new URL(ORIGIN + scope),
        addEventListener: (type, fn) => handlers[type] = fn,
        skipWaiting: async () => {},
        clients: { claim: async () => {} },
      }
    };
    vm.runInNewContext(fs.readFileSync(path.join(BASE, file), 'utf8'), ctx, { filename: file });
    return {
      async event(type) {
        let task; handlers[type]({ waitUntil(promise) { task = promise; } });
        return task;
      },
      async fetch(resource, mode = 'navigate', method = 'GET') {
        let task;
        handlers.fetch({ request: new RequestMock(resource, { mode, method }), respondWith(promise) { task = promise; } });
        return task;
      },
    };
  };
  return { saved, calls, makeWorker, setOffline(value) { offline = value; } };
}

test('activation of either app alone preserves the other app and unrelated caches', async () => {
  for (const order of [['sw.js', '/'], ['atlas/sw.js', '/atlas/']]) {
    const rt = runtime();
    for (const name of ['elsommelier-rd-v2', 'atlas-sommelier-v4', 'other-app-v1']) rt.saved.set(name, new Map());
    await rt.makeWorker(...order).event('activate');
    assert.deepEqual([...rt.saved.keys()].sort(), ['atlas-sommelier-v4', 'elsommelier-rd-v2', 'other-app-v1']);
  }
});

test('activate both namespaces, remove only their own stale versions, preserve unrelated caches', async () => {
  const rt = runtime();
  for (const name of ['elsommelier-rd-v1', 'atlas-sommelier-v3', 'other-app-v1']) rt.saved.set(name, new Map());
  const home = rt.makeWorker('sw.js', '/');
  const atlas = rt.makeWorker('atlas/sw.js', '/atlas/');
  await home.event('install'); await home.event('activate');
  assert(rt.saved.has('atlas-sommelier-v3'), 'home must not delete Atlas cache');
  await atlas.event('install'); await atlas.event('activate');
  assert.deepEqual([...rt.saved.keys()].sort(), ['atlas-sommelier-v4', 'elsommelier-rd-v2', 'other-app-v1']);
  await home.event('activate');
  assert(rt.saved.has('atlas-sommelier-v4'), 'home must preserve new Atlas cache');
});

test('after home then Atlas setup, both shells and Atlas JavaScript work offline', async () => {
  const rt = runtime();
  const home = rt.makeWorker('sw.js', '/');
  const atlas = rt.makeWorker('atlas/sw.js', '/atlas/');
  await home.event('install'); await home.event('activate');
  await atlas.event('install'); await atlas.event('activate');
  rt.setOffline(true);
  assert.equal(await (await home.fetch('/')).text(), 'asset:' + ORIGIN + '/');
  assert.equal(await (await atlas.fetch('/atlas/')).text(), 'asset:' + ORIGIN + '/atlas/');
  assert.equal(await (await atlas.fetch('/atlas/app.js', 'same-origin')).text(), 'asset:' + ORIGIN + '/atlas/app.js');
  assert.equal((await atlas.fetch('/atlas/missing.js', 'same-origin')).type, 'error');
  assert.equal((await home.fetch('/missing.css', 'same-origin')).type, 'error');
  assert.equal((await atlas.fetch('https://elevation-tiles-prod.s3.amazonaws.com/xyz', 'cors')).type, 'error');
  assert.equal((await home.fetch('/api/sommelier')).status, 503);
  assert.equal(await home.fetch('/atlas/'), undefined, 'home defers Atlas navigation to its own scope');
});

test('cache lookup stays in each namespace, never accepts another app’s response', async () => {
  const rt = runtime();
  const home = rt.makeWorker('sw.js', '/');
  const atlas = rt.makeWorker('atlas/sw.js', '/atlas/');
  await home.event('install'); await atlas.event('install');
  rt.saved.get('elsommelier-rd-v2').set(ORIGIN + '/atlas/wrong.js', new Response('WRONG'));
  rt.saved.get('atlas-sommelier-v4').set(ORIGIN + '/wrong.css', new Response('WRONG'));
  rt.setOffline(true);
  assert.equal((await atlas.fetch('/atlas/wrong.js', 'same-origin')).type, 'error');
  assert.equal((await home.fetch('/wrong.css', 'same-origin')).type, 'error');
});

test('Atlas precache contains real files and no duplicate or external URLs', () => {
  const source = fs.readFileSync(path.join(BASE, 'atlas/sw.js'), 'utf8');
  const assets = [...source.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"(\.\/[^"]*)"/g)].map(m => m[1]);
  assert.equal(assets.length, new Set(assets).size);
  for (const asset of assets) assert(fs.existsSync(path.join(BASE, 'atlas', asset)), asset);
});
