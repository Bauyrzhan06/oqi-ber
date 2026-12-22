/* Offline service worker for Оқи бер.
   The build (build/offline.ts) writes every file of the site and its content hash into FILES,
   so the whole game is saved on the first visit and works without internet.
   A changed file (say, a new recording under the same name) changes this list, the browser sees
   a new sw.js, and only the changed files are downloaded again. */
const FILES = /* PRECACHE */ []
const PREFIX = 'oqiber-offline-v2-'
const CACHE = PREFIX + hashOf(JSON.stringify(FILES))
const INDEX = './__files.json'
const PARALLEL = 8
/** The saved file is right whatever headers it was asked with; without this, `Vary: Origin` hides the game's own script. */
const ANY = { ignoreSearch: true, ignoreVary: true }

function hashOf(text) {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0
  return h.toString(36)
}

/** Files saved by earlier versions: path + hash -> response, so unchanged ones are not downloaded twice. */
async function savedBefore() {
  const found = new Map()
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === CACHE) continue
    const cache = await caches.open(name)
    const index = await cache.match(INDEX)
    if (!index) continue
    for (const [path, hash] of await index.json()) found.set(path + hash, () => cache.match(path, ANY))
  }
  return found
}

async function saveAll() {
  const cache = await caches.open(CACHE)
  const old = await savedBefore()
  const queue = [...FILES]
  async function worker() {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [path, hash] = next
      // Already here if an earlier try was cut off halfway.
      if (await cache.match(path, ANY)) continue
      const kept = await old.get(path + hash)?.()
      const res = kept ?? (await fetch(path, { cache: 'no-cache' }))
      if (!res.ok) throw new Error(`${res.status} ${path}`)
      await cache.put(path, res)
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  await cache.put(INDEX, new Response(JSON.stringify(FILES)))
}

self.addEventListener('install', (event) => {
  event.waitUntil(saveAll().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((n) => n.startsWith('oqiber-') && n !== CACHE).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  event.respondWith(answer(req))
})

async function answer(req) {
  const cache = await caches.open(CACHE)
  if (req.mode === 'navigate') {
    // The page itself: newest first, the saved copy without internet.
    try {
      return await fetch(req)
    } catch {
      return (await cache.match('./index.html', ANY)) ?? Response.error()
    }
  }
  return (await cache.match(req, ANY)) ?? fetch(req)
}
