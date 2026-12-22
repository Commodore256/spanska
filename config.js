// Adressen till din Cloudflare Worker (se ai-worker/AI-INSTALLATION.md).
// När den är ifylld kräver appen inloggning (konto.js). Konton, nivåer och tak sköts av workern.
// Lämna tom ("") så fungerar appen utan konto, med data bara på varje enhet.
// Adressen är inte hemlig – lösenord och nycklar ligger bara hos Cloudflare.
const WORKER_URL = "https://spanska-ai.magnushauge.workers.dev";
