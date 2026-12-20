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
  "./sfx.js",
  "./app.js",
  "./words.js",
  "./verbs.js",
  "./adventure.js",
  "./sync.js",
  "./owl.js",
  "./mascot.js",
  "./decks.js",
  "./bg.js",
  "./chat.js",
  "./pdftext.js",
  "./photo.js",
  "./plan.js",
  "./notes.js",
  "./smart.js",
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
  "./onboard.js",
  "./textbook.js",
  "./inbox.js",
  "./inbox-run.js",
  "./provkoll.js",
  "./top1000/es.txt",
  "./top1000/en.txt",
  "./top1000/de.txt",
  "./top1000/fr.txt",
  "./top1000/it.txt",
  "./top1000/pt.txt",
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
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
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

// Nätverket först, och alltid kontrollera med servern att filen är färsk
// (GitHub Pages låter annars webbläsaren använda gamla filer i 10 minuter).
// Är du offline används cachen.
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
  event.respondWith(
    fetch(req.url, { cache: "no-cache" })
      .then(resp => {
        if (resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return resp;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
