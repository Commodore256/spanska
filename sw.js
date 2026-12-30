// Service worker: gör att appen fungerar offline.
// Versionen kommer från version.js och räknas upp av publicera.bat.
// När den ändras laddar enheterna ner den nya versionen.
importScripts("version.js");
const CACHE = "spanska-v" + APP_VERSION;
const FILES = [
  "./",
  "./index.html",
  "./version.js",
  "./config.js",
  "./style.css",
  "./labb.css",
  "./sfx.js",
  "./app.js",
  "./words.js",
  "./verbs.js",
  "./adventure.js",
  "./sync.js",
  "./konto.js",
  "./feedback.js",
  "./dela.js",
  "./forhor.js",
  "./venner.js",
  "./gratis.js",
  "./aigrans.js",
  "./okto.js",
  "./okto3d.js",
  "./okto3d-prylar.js",
  "./okto3d-vy.js",
  "./mascot.js",
  "./decks.js",
  "./bg.js",
  "./chat.js",
  "./pdftext.js",
  "./photo.js",
  "./plan.js",
  "./notes.js",
  "./smart.js",
  "./hjarnkarta.js",
  "./galaxy.js",
  "./exam.js",
  "./clean.js",
  "./studytime.js",
  "./pager.js",
  "./timer.js",
  "./chest.js",
  "./cosmic.js",
  "./skin.js",
  "./mathcore.js",
  "./math.js",
  "./fabdrag.js",
  "./daily.js",
  "./teacher.js",
  "./genrep.js",
  "./widgets.js",
  "./cardgame.js",
  "./league.js",
  "./phone.js",
  "./planner.js",
  "./pron.js",
  "./essay.js",
  "./mathtools.js",
  "./mathsteps.js",
  "./fargglad.js",
  "./fabsmart.js",
  "./casino.js",
  "./anim.js",
  "./top1000.js",
  "./kanda.js",
  "./ordbank.js",
  "./onboard.js",
  "./textbook.js",
  "./inbox.js",
  "./inbox-run.js",
  "./provkoll.js",
  "./reading.js",
  "./talk.js",
  "./verbtran.js",
  "./snap.js",
  "./aitest.js",
  "./aicost.js",
  "./fargtest.js",
  "./labb-ikoner.js",
  "./labb.js",
  "./installn.js",
  "./granser.js",
  "./top1000/es.txt",
  "./top1000/es-meningar.txt",
  "./top1000/en-meningar.txt",
  "./top1000/de-meningar.txt",
  "./top1000/fr-meningar.txt",
  "./top1000/it-meningar.txt",
  "./top1000/pt-meningar.txt",
  "./top1000/en.txt",
  "./top1000/de.txt",
  "./top1000/fr.txt",
  "./top1000/it.txt",
  "./top1000/pt.txt",
  "./top1000/sv-extra.txt",
  "./verb/es.json",
  "./verb/en.json",
  "./verb/de.json",
  "./verb/fr.json",
  "./verb/it.json",
  "./verb/pt.json",
  "./larare/klassrum.jpg",
  "./larare/klassrum-suddig.jpg",
  "./larare/bord.jpg",
  "./larare/tavla-reserv.woff",
  "./perks.js",
  "./fx.js",
  "./voice.js",
  "./manifest.json",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

// Installera: hämta ALLA filer på nytt direkt från servern (förbi webbläsarens cache).
// En fil som inte finns (404, t.ex. borttagen men kvar i listan) hoppas över – annars skulle den nya
// versionen aldrig kunna installeras. Går nätet ner mitt i försöker webbläsaren igen senare.
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(c => Promise.all(FILES.map(f =>
      fetch(new Request(f, { cache: "reload" })).then(r => {
        if (r.ok) return c.put(f, r);
        if (r.status !== 404) throw new Error(`HTTP ${r.status}: ${f}`);
      }))))
  );
  self.skipWaiting();
});

// Aktivera: ta bort gamla versioners cache.
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== SHARE_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Appens egna filer (listan ovan) tas direkt från cachen – då startar appen lika snabbt med dåligt
// nät som utan nät, i stället för att fråga servern om varje fil först. En ny version kommer med en
// ny service worker (version.js ändras av publicera.bat): den hämtar alla filer, tar över, och appen
// laddas om (app.js). Allt annat (t.ex. bakgrunder): nätverket först, och cachen om du är offline.
const PRE = new Set(FILES.map(f => new URL(f, self.location).pathname));
// Dela till appen: Android och Chromebook skickar det du delar hit (share_target i manifest.json).
// Det sparas i en egen cache och appen öppnas med ?share=1, som lägger det i Smart import-korgen.
const SHARE_CACHE = "spanska-share";
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method === "POST" && new URL(req.url).pathname.endsWith("/share-target")) {
    event.respondWith((async () => {
      try {
        const fd = await req.formData(), c = await caches.open(SHARE_CACHE);
        for (const k of await c.keys()) await c.delete(k);
        const files = [];
        let i = 0;
        for (const f of fd.getAll("files")) {
          if (!f || typeof f === "string" || !f.size || i >= 20) continue;
          const key = `./__share/f${i++}`;
          await c.put(key, new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream" } }));
          files.push({ key, name: f.name, type: f.type });
        }
        const meta = { title: fd.get("title") || "", text: fd.get("text") || "", url: fd.get("url") || "", files, at: Date.now() };
        await c.put("./__share/meta", new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } }));
      } catch (e) { /* appen öppnas ändå */ }
      return Response.redirect("./index.html?share=1", 303);
    })());
    return;
  }
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (/\.(mp4|webm)$/i.test(new URL(req.url).pathname)) return;   // videor hämtas i bitar av webbläsaren
  const url = new URL(req.url);
  event.respondWith((async () => {
    if (req.mode === "navigate" || PRE.has(url.pathname)) {
      const hit = await caches.match(req, { cacheName: CACHE, ignoreSearch: req.mode === "navigate" });
      if (hit) return hit;
    }
    // Nätverket först, och alltid kontrollera med servern att filen är färsk
    // (GitHub Pages låter annars webbläsaren använda gamla filer i 10 minuter). Offline: cachen.
    try {
      const resp = await fetch(req.url, { cache: "no-cache" });
      if (resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return resp;
    } catch (e) {
      const m = await caches.match(req, { ignoreSearch: true });
      if (m) return m;
      throw e;
    }
  })());
});
