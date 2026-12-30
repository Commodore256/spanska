# Studiverse (hette förut Spanska – glosövning)

En PWA (installerbar webbapp) för att öva spanska glosor.

## Testa på din PC
1. Dubbelklicka på `starta.bat`. Ett fönster öppnas och appen visas i webbläsaren på `http://localhost:8080/`.
2. Vill du testa installationen: klicka på installera-ikonen i adressfältet i Chrome/Edge.
3. Stäng det svarta fönstret för att stoppa servern.

Att dubbelklicka direkt på `index.html` fungerar också för att öva, men då går appen inte att installera eller köra offline.

## Ladda upp en ny version
Dubbelklicka på `publicera.bat`. Den räknar upp versionsnumret i `version.js` (v1 → v2 …),
gör en commit och pushar till GitHub. Versionen syns uppe i appens titelrad.
Stäng och öppna appen på enheterna för att få den nya versionen.

## Funktioner
- **💎 Basic och Premium, 💰 kostnad** (`aicost.js` och `worker.js`): Inställningar → AI-modeller. **Basic**: ord, chatt och korta rättningar går till Gemma 4 (Cloudflare), Qwen 3.8 och GPT-OSS (Groq), sedan Claude Haiku. Nya ord och rättningar dubbelkollas av Gemma och Qwen, och Haiku avgör när de är oense. Haiku sorterar i Smart import och skriver prov, Sonnet läser bilder till Smart import och rättar provens långa svar. I Fota och översätt läser Haiku fotot, Sonnet översätter den avlästa texten och läser om de svåra raderna, och appen kontrollerar tal och namn (`snapReadLines`, `snapHard` och `snapLost` i snap.js). Testa AI → Jämför foton visar pris och skillnader på samma foto. **Premium** (nytt upplägg, se "Billigare Premium" längst ner): Haiku läser foton, sorterar importer, rättar korta svar och tar enkla chattfrågor. Sonnet tar resten. Räknaren visar vad varje funktion har kostat i de två nivåerna. Gratismodellerna kräver kopplingen `AI` och hemligheten `GROQ_API_KEY` i Cloudflare. Priserna står i `PRICE` i worker.js, dollarkursen i `AC_KR` i aicost.js. **Innan appen säljs måste nivån bestämmas av kontot i workern**, inte av valet i appen.
- **🧪 Testa AI-modellerna** (`aitest.js`): samma fråga till alla modeller, och domarens beslut.
- **🎨 Tema** (`skin.js`): Inställningar → Tema. Nio teman för alla knappar och menyer (Original, Original outline, Midnatt, Pastell, Havet, Solnedgång, Skogen, Neon, Svart & guld) och kantlinje av/på med tjocklek och färg. Varje färgglad knapp mäts när den visas och får temats färg för sin färgfamilj.
- **⏲ Timer** (`timer.js`): rund knapp på startsidan. Dra runt ratten, tryck i mitten för att starta/pausa, ljud av/på. Notis inne i appen när tiden är ute.
- **🚀 XP-boost**: mer än 1 h plugg en dag → 1,5× XP resten av dagen, 2 h → 2×, 4 h → 4×.
- **🧮 Matte** (konfigtypen Matte, logik i `math.js`, mattemotorn i `mathcore.js`): skapa en konfig med Typ 🧮 Matte
  (☰ → ＋ Skapa ny konfig). Lägg in ett kapitel (＋ Nytt kapitel): vad kapitlet går igenom och gärna 2–4
  exempeluppgifter per delkapitel – skriv eller fota/PDF. AI:n (`mathMap`) gör en karta med delkapitel och färdigheter
  på E-, C- och A-nivå, och den kartan *är* äventyret: svep åt vänster på startsidan. Där finns skattkistor,
  avsnittstest (75 % rätt) och ett kapiteltest med uppskattat betyg. ⏩ Hoppa hit låser upp ett delkapitel direkt.
  - **Uppgifterna** är mallar från AI:n (`mathTemplates`, ett anrop per delkapitel, i förväg för nästa delkapitel):
    appen slumpar nya tal varje gång och **räknar själv ut facit** – den kontrollerar varje mall innan den används
    (att lösningen stämmer i ekvationen, att svaret är lika med uttrycket, att AI:ns eget exempel stämmer) och slänger
    mallar som blir fel. Fel uppgift kommer tillbaka med nya tal, och efter en omgång med fel gör AI:n nya uppgifter
    som tränar just det (🔁 Träna mer). 🎯 Det svåra samlar uppgiftstyperna du ofta gör fel på.
  - **Skriva matte**: formelskrivaren ritar bråk, exponenter och rötter som i boken. Knappsats på mobilen (□/□, x□, √,
    f(x) = fler tecken, ABC = vanliga tangentbordet), verktygsrad på datorn och kortkommandon: `/` bråk, `^` exponent,
    `_` index, `sqrt` rot, `*` gånger, `pi` π, `<=` `>=` `!=` `+-`. → eller Tab hoppar ut ur bråket; skriver du `+`
    efter en exponent/nämnare hoppar du ut automatiskt (`x^2+1`, `1/2+1/3`).
  - **✍️ Rita**: skriv svaret med fingret eller pennan → ✨ Tolka → AI:n (`mathInk`) läser handskriften och fyller i
    formelskrivaren, så att du ser och kan rätta innan du kontrollerar.
  - 💡 Ledtrådar (ger lite mindre XP), 📖 Visa lösningen steg för steg, 🦉 Fråga Elliot (öppnar chatten med uppgiften –
    chatten skriver också matte), "Jag vet inte". Matte räknas i XP, streak, dagsmål och plugg-tid.
  - 🧪 **Exempelkapitlet** (Algebra och ekvationer) fungerar utan AI – bra för att prova.
- **Från bild eller PDF** (Mina kort, och 📷 i chatten): välj en PDF eller en bild (PNG/JPG) eller fota – allt fungerar som med foton.
  PDF:en skickas till AI:n som den är (max 18 MB, upp till 4 filer åt gången).
- **Startsidan har tre sidor** (`pager.js`): svep åt vänster för 🗺️ Äventyr och åt höger för 👕 garderoben/butiken.
  Prickarna längst ner visar var du är (tryck på dem, eller använd piltangenterna på datorn). Äventyr finns också i Öva-menyn.
- **Fråga Elliot om appen**: chatten vet hur appen fungerar ("hur byter jag bakgrund?"). Guiden står i `APP_GUIDE` i `chat.js` –
  uppdatera den när appen ändras.
- **⏱ Plugg-tid** (`studytime.js`): räknar tiden i själva övningarna (flashcards, flerval, skriv, Smart pluggande,
  Äventyr-lektioner, prov …) per dag och konfig – inte menyer. Rör du inget på 1 minut pausas klockan.
  Visas i panelen på startsidan (⏱ idag) och som diagram på startsidan och under Märken & statistik.
- **🃏 Gör ett kort** (chatten): gör ett flashcard av det du och Elliot pratade om. Du kan ändra texten innan du
  lägger till det, och står du i en kortlek hamnar det där också. Workern behöver läget `chatCard`.
- **Anteckningar**: dra i vänster- och överkanten för att ändra storlek, precis som AI-rutan (dubbelklicka för att återställa).
- **📝 Provläge** (startsidan och varje kortlek/underkortlek, logik i `exam.js`): AI:n skriver ett prov som ser ut som
  ett digitalt skolprov (Exam.net). Välj längd (kort ≈ 15 min, mellan ≈ 30 min, långt ≈ 55 min) och innehåll –
  språk: blandat / grammatik / ordförråd; ämnen: blandat / begrepp / resonemang & case. Provet har delar som på riktiga
  prov (t.ex. faktafrågor, resonemang, case, läsförståelse, skriva) och poäng per nivå, (E/C/A). Från startsidan bygger
  provet på Mina kort (bocka i för att ta med kort som bara finns i kortlekarna), från en kortlek på lekens kort med
  underlekar. Under provet är appen låst tills provet är inlämnat – även om appen laddas om fortsätter provet där du var.
  Flerval, para ihop, lucktexter, kortsvar och beräkningar rättas direkt; AI:n rättar skrivsvaren, sätter betyg A–F
  efter betygsgränserna, skriver en kommentar till varje fel och en analys med det du behöver öva mer på.
  Tryck på en kommentar för en tillfällig chatt om just den frågan (💾 sparar den som en vanlig chatt).
  "Öva på det du missade" öppnar korten som de felaktiga frågorna byggde på. Resultatlistan synkas; hela proven
  (med dina svar) sparas på enheten där du skrev dem. Workern behöver lägena `examGen` och `examGrade`.
- **🧠 Smart pluggande** (Öva-menyn, logik i `smart.js`): det mest effektiva sättet att lära sig korten, byggt på
  inlärningsforskning. Appen läser igenom korten och ritar en **kunskapskarta**: kort som andra kort bygger på
  (t.ex. "kostnad" i förklaringen av "täckningsbidrag", eller "gato" i "Tengo un gato") lärs in först, och de stora
  korten låses upp när grunderna sitter. Med AI kopplad hittar AI:n också samband som inte står ordagrant.
  Minnesmodellen är FSRS-5 (samma som Anki): varje kort repeteras när chansen att du minns det sjunkit till 90 %.
  Nya kort: läs → flerval → skriv själv (eller "✋ Jag kan den redan" = testa direkt). Fel kommer tillbaka tills de
  sitter. Rätt på ett stort kort räknas som repetition av grunderna, fel kollar grunderna direkt. Prov i kalendern
  gör att allt sitter på provdagen. Välj 5, 10 eller 20 minuter. Minnet sparas i `smart`, AI-sambanden i `smartGraph`.
- **🎯 Öva mer på det du ofta får fel** (⚙ Övning): kort med många fel kommer alltid med och en extra gång i
  omgången, och fel svar kommer tillbaka två gånger. Gäller alla övningar utom Äventyr.
- **📝 Notes med flikar**: ＋ lägger till en flik, dubbelklicka (eller ⋮ / håll inne) för att byta namn, välja ikon,
  duplicera, flytta eller ta bort. Dra flikarna för att ändra ordning. Stor panel på datorn visar flikarna som en lista
  till vänster, som i Google Docs. Varje konfig, kortlek och underkortlek har egna flikar.
- **💬 Flera chattar** (som i Gemini): ✎ startar en ny chatt, ☰ visar dina chattar (fäst, byt namn, ta bort, sök).
  AI:n ger varje chatt en rubrik. Chattarna hör till konfigen och synkas; den gamla chatten blir den första.
- **Äventyr, nytt**: livligare bakgrund, "＋ Lägg till i Mina kort" efter varje svar, och "🔁 Repetera" på varje
  kapitelnamn (alla begrepp som flashcards – det du inte kan på första försöket hamnar i Mina kort).
- **🤖 per kort i Mina kort**: be AI:n översätta/kontrollera kortet på nytt. Filtret "🤖 Inte av AI" visar kort som
  inte är AI-kontrollerade, med knappen "Låt AI:n ta alla".
- **👤 Egna konton** (`konto.js`, `sync.js`, `config.js` och `worker.js`): när `WORKER_URL` i `config.js` är ifylld kräver appen inloggning.
  Varje person har egna kort, XP, streak och märken. Ändringar från olika enheter slås ihop. ☁️ vid versionsnumret = synkat.
  Mer finns under "Konton, nivåer och tak" längst ner.
- **🗺️ Äventyr** (startsidan och Öva-menyn, logik i `adventure.js`): en stig med delar (Grundord, Spanska steg 3,
  dina kategorier, AI-plattformar), korta nivåer om 2–4 ord (de gamla 5-ordslektionerna delade i två – id `L1a`/`L1b`,
  en gammal klar `L1` räknas som båda klara), skattkistor och en kontrollpunkt 🏆 sist i varje del (dubbelt så många
  nivåer bort som förut). Nästa nivå låses upp först när
  alla övningar i lektionen är rätt – fel kommer tillbaka på slutet. Övningar: flerval, lyssna, skriv, ordbank,
  prata och para ihop. 🔊/🎤 uppe i lektionen stänger av ljud/prat – samma fråga kommer då utan att höra/prata.
  "⏩ Hoppa hit" på en låst del ger ett test med 3 hjärtan.
  - **Nästa nivå ▶** på klar-skärmen startar nästa öppna nivå direkt (`advDoneNav`); "Till stigen" går tillbaka.
  - **Sparad progress** (`advRun`, bara den här enheten, 7 dagar, högst 6 nivåer): efter 2 besvarade övningar sparas
    kön, förloppet, XP och hjärtan efter varje svar. Öppnar man nivån igen fortsätter man där man var (eller "Börja om").
  - **＋ Skapa ny plattform** sist på stigen (`advCreatePlatform`, workerläget `advGen`): AI gör 2 kapitel × 10 nya ord,
    ett svårighetssteg upp per plattform (`advNextStep`, A1→C1; Spanska börjar på A2). Sparas i `advExtra` (synkas).
    Man väljer nivå (`advLevels`: A1–C1 eller Grund/E/C/A, förval `advDefaultLevel`) och skriver ett eget område (`theme`);
    workern får `level` + `step` + `theme`. Bannern: "✨ AI · nivå · område".
    🗑 i bannern tar bort en AI-plattform (med Ångra).
- **Meningsövningar i Äventyr (språk, som i Duolingo):** typerna `sBank` (översätt till målspråket med ordbrickor),
  `sListenBank` (tryck på det du hör), `sBankSv` (översätt till svenska), `sGap` (välj ordet som saknas), `sGapType`
  (skriv ordet som saknas), `sWord` (betydelsen av ett markerat ord), `sMeaning` (vad betyder meningen), `sHear` (vad hör
  du), `sListenType` (skriv det du hör) och `sSpeak` (läs högt). Blandas med ordövningarna i `advPlan`; `effective()` gör
  om dem när ljud/mikrofon är av eller meningen saknas. Meningarna: workerläget `advSent` (2 per ord, `MODEL_WORD`),
  sparas i `advSent` (synkas), hämtas i förväg när stigen visas och när en lektion startar (`advSentFetch`). Para ihop
  finns i varje lektion (svenska vänster). Ordbrickor i annan ordning med samma ord: AI:n avgör (`aiGrade`).
  `pickVoice` väljer den mest naturliga rösten (`voiceScore`).
- **Ordbanken med fasta platser** (`wordBank` i `adventure.js`): varje bricka ligger i en `.adv-slot` med en osynlig
  kopia (`.adv-ghost`) som håller storleken – tar man brickan syns en mörkare plats och resten står still. Brickan glider
  (FLIP, `advFlip`) till svaret och tillbaka till sin plats. Den gamla ord-ordbanken (`bank`) använder samma brickor.
  Frågans uppläsning (`sayQ`) spåras med `speak(..., { onend })`: medan den pågår läses brickor/svar (`sayTile`) inte upp.
- **⚡ Rätta direkt och ⏩ Gå vidare automatiskt** (Inställningar → Övning, `app.autoCheck`, `app.autoNext`,
  `app.autoNextSec` – synkas): `autoCheckOn()` gör att flerval i Äventyr (`ex.mc`) och Matte rättas vid tryck.
  `autoNext(btn, { wrong, hold })` i `app.js` fyller Fortsätt/Nästa som en nedräkning (`.cd-run`, vid fel ×1,6),
  trycker på knappen när tiden är ute, stoppas av ett tryck i `hold` och väntar medan chatt/menyer/popupar är öppna.
  `revealNext()` används i Flerval, Skrivförhör, Lyssna, Uttal, Verb och Svårt läge; Smart och röstläget följer tiden.
  `autoNext(..., { extra })` lägger till lästid: `aiReadMs(fråga, g, facit)` ger extra tid när AI:n hittade något
  som saknades (1,2 s + 0,22 s/ord i frågan + 0,38 s/ord i det som saknades, + facit vid fel; högst 30 s).
- **AI-rättningens ruta** (`aiFbBox(g)` i `app.js`, `.aifb` i `style.css`): workerns läge `grade` svarar nu med
  `good` (det som var rätt, grönt) och `missing` (det som saknades/var fel, rött) utöver `feedback`. Bläckfisken, procent
  i en ring som fylls, punkterna glider in. Äldre worker (bara `feedback`) → meningen färgas efter `ok`.
  Används i Svårt läge och Smart pluggande; `aiNoteText(g)` ger texten till historiken.
- **"–" i flerval** (`mcMask`): bara ord som är samma som begreppet döljs (med böjningsändelser, `MC_SUFFIX`),
  flerordsbegrepp bara när hela frasen står i rad. Delar av sammansatta ord och liknande ord lämnas kvar.
  ⚡ och ⏩ finns också i lektionernas topprad (Äventyr och Matte).
- **Tangentbordet på mobilen** (`kbWatch` sist i `app.js`): viewport-taggen har `interactive-widget=resizes-content`
  (Android/Chrome gör sidan kortare så att `.adv-footer` med Kontrollera ligger ovanför tangentbordet); annars sätts
  `--kb` från `visualViewport` (iPhone). `body.kb-open` döljer chatt-/anteckningsknapparna, och fältet + formulärets
  knapp + accentknapparna skrollas fram. Fälten har `enterkeyhint="done"`.
- **Svåra ord** (`hardNote`/`hardIs`/`hardRank` i `app.js`, sparas i `lsKey("hard")`, synkas): varje svar i alla
  övningar räknas i `practiceSession().answer`. Svårt = minst 3 fel och inte 4 rätt i rad. Äventyret blandar in 1–2 svåra
  ord från andra plattformar i lektioner och kontrollpunkter (`advHardExtras`, `hard: true`, "🔁 Svårt ord – övas
  extra"), och ett fel på ett svårt ord kommer tillbaka efter två övningar. "🔁 Dina svåraste ord" under Fler plattformar
  (`advCreateHardPlatform`, `kind: "hard"` i `advExtra`) pekar på originalkorten (`ref` = nyckeln), har en egen stig som
  alltid är öppen (`advOwnPath`, `n.ownCur`) och räknas inte i AI-kurvan. Smart pluggande: svåra ord kommer tillbaka
  tidigare, får fler försök, måste vara rätt två gånger innan de är inlärda (`ns.hardOk`), får en extra repetition
  (`ns.hardExtra`), går först bland repetitionerna och får `m.cap` (`smHardCap`) = repeteras senast efter ett dygn.
- **Flerval utan fusk** (`mcChoices` i `app.js`, används av Flerval, Smart pluggande och Äventyr): `mcSame` stoppar
  alternativ som betyder samma sak (artikel/böjning/ordning, förklaringar med ≥70 % samma viktiga ord, AI-grupper i
  `mcGroups`), `mcMask` döljer begreppet (och tydliga delar av sammansatta ord) med "–" i förklaringar, och felsvar med
  ungefär samma längd väljs först. `mcPrompt` döljer svaret i en fråga som visar en förklaring. Korten ändras inte.
- **🧹 Städa korten** (`clean.js`, workerläget `cleanCards`): flaggar kort lokalt (`clNeedsFix`, `clLoose`), skickar bara
  dem (40 per anrop, `MODEL_WORD`) med övriga kort som korta `ref`, skriver om förklaringar och sparar grupper i
  `mcGroups` (synkas). `c.cl` = hash av kortet när det är kollat. Ångra efteråt.
- **🎁 Kistbubblan** (`chest.js`): `.ch-fab` ligger ovanför dokumentbubblan (Brawl Box-stil: kista på gul skylt, röd
  boll = kistor att öppna, XP-mätare). Döljs i övningarna (`STUDY_VIEWS`), när chatt/dokument är öppna och när tangentbordet
  är uppe. Den ritar bara nytt när den syns (`chShown`): `render` kapslas in och fångar XP-chippet (`.fx-hud`) när man
  lämnar en övning (`chLeave`), och `chFabFly` låter en kopia av chippet tömmas medan XP-kulor (`.ch-orb`) flyger till
  mätaren (ljudet `xpOrb`, `chestGet` när en kista blir klar). Ny kista i en övning: `chPopNew` (popup i 1 s, ljud).
  Kistöppningen (`chRun`/`chOne`/`chSummary`) har inga knappar – ett tryck går vidare, och efter sammanfattningen öppnas
  nästa kista direkt.
- **Gratis uppgraderingar** (`perkFree`/`perkFreeAdd` i `perks.js`, `app.perkFree`, synkas): kistor kan ge en
  (`perk` i `CHEST_TYPES`: 7/20/50 %, `kind: "perk"` sist i `chRoll`). Med minst en visar alla uppgraderingar "Gratis"
  och ett köp drar en gratis i stället för mynt.
- **Byt upp 5 → 1** (`drawTrade`/`tradeGo` i `showMascot`, `mascot.js`): fem ägda prylar med samma raritet blir en
  slumpad pryl med raritet +1 som man inte har (`chDroppable`). Köpta prylars pris läggs i `wardrobe.gone`, så att
  `getCoins` inte ger tillbaka mynten.
- **✍️ Meningsbyggare** (`runSentence` i `app.js`, vyn `tpl-sentence`, workerläget `sentence` med `MODEL_SENTENCE`):
  eleven skriver en egen mening med ett ord; svaret `{ ok, usesWord, score, corrected, translation, errors, tip, praise }`
  visas med `sbDiff` (ord-för-ord-skillnad). Finns i Öva för språk när AI är inkopplad (`ai: true` i `MODES`).
- **🔊 Ljudeffekter** (`sfx.js`, laddas före app.js): egna syntetiserade ljud med Web Audio – inga ljudfiler.
  `sfx(namn, arg)` spelar ett ljud (`correct` med kombo, `wrong`, `shatter`, `milestone`, `xp`, `coin`, `star`, `complete`,
  `fail`, `levelup`, `achievement`, `mastered`, `goal`, `streak`, `heart`, `unlock`, `popup`, `buy`, `powerup`, `add`,
  `delete`, `select`, `flip`, `tap`, `tick`, `alarm`, `chest`). Instrument: FM-klocka, marimba, brus, ackord, efterklang och
  kompressor. Prioritet: ett större ljud dämpar mindre (inga krockar). Ljudmotorn startas vid första trycket (mobilen
  kräver det) och pausas efter 15 s utan ljud. `sfxRender` spelar in ett ljud offline (för test). Inställningar bara på
  enheten: `app.chestSound` (på/av), `app.sfxVol` (low/mid/high), `app.sfxTap` (knappklick). Omförsök (kort som kommer
  tillbaka efter fel) ger inget XP men spelar ljud och visar kombon (`practiceSession`).
- **Startsidan:** ordningen efter Öva är Mina kort → Kalender (`#homePlanSlot`, `renderHomePlan` i `plan.js`: knappen,
  uppgifter för idag; proven ligger i kalendervyn under månaden, `drawExams` i `showCalendar`) → Kortlekar → plugg-tidsgrafen. "Plugga inför" är borta från
  startsidan. Provläget ligger i Öva-menyn (`#pmExam`, `examOnPractice` i `exam.js`).
- **🧠 Smart pluggande sparar omgången** (`smartRun` i `smart.js`, samma regler som `advRun`): efter 2 svar sparas hela
  läget (köer, steg, statistik) efter varje steg, per kortlek. "Fortsätt där du var" / "Börja om med en ny omgång".
- **▶ Öva** öppnar en meny med sätt att öva: Flashcards, Flerval (felsvaren liknar det rätta), Skrivförhör, Memory,
  Lyssna och skriv, Uttal (mikrofon, Chrome) och Verbtränare (alla sex språken, se längst ner; ersatte Verbböjning, som bara fanns för spanska med 39 verb i fyra tider
  – finns i `verbs.js`). Nya sätt läggs till i listan `MODES` i `app.js`.
- **🔥 Streak** (dagar i rad) och **🎯 dagsmål** (tryck på ringen eller ändra under ⚙) på startsidan.
- **Combo**: 5 rätt i rad ger ×2 XP, 10 rätt i rad ×3 XP.
- **🏅 Märken & statistik**: 24 märken och XP-kursen (XP per dag som en aktiekurs, 7/30/90 dagar/allt).
- **📅 Smart repetition** (⚙, på som standard): korten kommer tillbaka efter 1, 3, 7, 14 och 30 dagar.
- **XP och nivåer** (överst på startsidan): +3 XP för rätt svar, +1 XP för fel (du övade ändå), +50 XP första
  gången ett kort blir fullt inlärt (5 rätt i rad). Nivå 2 vid 100 XP, 3 vid 300, 4 vid 600 … XP gäller alla konfigar.
  Räknarna **kort övade** och **fullt inlärda** gäller aktiv konfig.
- **☰ Konfigar** (bredvid hemknappen): varje konfig är ett språk (spanska, engelska, tyska, franska,
  italienska, portugisiska) eller ett ämne (t.ex. Företagsekonomi: begrepp ↔ förklaring) med egna kort,
  egen progress och egna inställningar. "＋ Skapa ny konfig" och ✏️ för att ändra eller ta bort.
  Spanska har kvar sina gamla data och de färdiga övningslekarna.
- **Flashcards**: vänd kortet, säg om du kunde eller inte. Ord du inte kan kommer tillbaka snart.
- **Skrivförhör**: se svenska, skriv spanska. Accentknappar (á é í ó ú ñ ¿ ¡). Fel accent räknas som "nästan".
- **Ordlista**: alla ord med uppläsning och stjärnor för hur bra du kan dem.
- **Kategorier** (📁 överst i Mina kort): huvudkategorier med underkategorier, t.ex. Kapitel 1 › Glosor.
  Nya och importerade kort hamnar i vald kategori, och övningarna använder bara korten i den. "Hantera kategorier"
  för att lägga till, byta namn och ta bort. Flytta ett kort med ✏️.
- **Spanska steg 3** (startsidan): sex färdiga lekar med egna ord på steg 3-teman – inte bokens ordlistor.
- **Mina kort**: två rutor (svenska | español). Skriv i en eller båda – tom ruta fylls i av AI:n.
  Stavfel markeras gult med "Menar du …?" och en Använd-knapp. Filter (🟡 att rätta, 🟢 kan, ⚪ aldrig övade,
  🔴 svåra, ⏳ ej kontrollerade), sortering och statistik per kort (övad / ✓ kunde / ✗ kunde inte).
  Övningarna använder korten som syns i listan, och frågar åt båda hållen.
- **Importera flashcards från text 📋** (i Mina kort): klistra in en text → AI:n plockar ut viktiga begrepp →
  svep höger (♥ / →) för att lägga till, vänster (✗ / ←) för att hoppa över, ↶ ångrar. Utan AI görs ett enklare urval.
- **AI**: se `..\ai-worker\AI-INSTALLATION.md`. Kopplas in under ⚙ på varje enhet.
- **Uttal**: 🔊 läser upp på spanska med webbläsarens röst.
- **Helskärm**: knappen ⛶ uppe till höger.
- **Uppgraderingar** (Butiken → ⬆ Uppgraderingar): köps för mynt och gäller för alltid, t.ex. Dubbla mynt,
  Dubbel XP, Kombo-sköld och Tur i kistor. Varje nivå ger lite mer och kostar lite mer.
- **Helskärm** i Notes och AI-chatten: knappen med fyra hörn. I helskärm finns bara Hem och Minimera.
- **Säkerhetskopia** (⚙ Inställningar → Konto): ladda ner all data som en fil, eller återställ från en sådan fil.
  Egna bakgrundsbilder följer med i en egen del (`images`); AI-inställningen och inloggningen följer inte med. Vid återställning laddas en kopia av det du har nu ner först.
- **Kalendern**: tryck på en dag för att lägga in ett prov, uppgifter utan kortlekar (bocka av när de är klara)
  och en anteckning för dagen. Uppgifter idag eller försenade syns på startsidan.
- **Mina kort**: ☑️ Markera alla (ta bort, öva, flytta till kategori eller kortlek) och 🗑 Papperskorg
  (borttagna kort – återställ eller töm).
- **AI i anteckningarna**: 🤖 Fråga AI i dokumentet. Ändringarna blir förslag som du godkänner med ✓ eller avvisar med ✗.
- **Kistor 🎁** (under bläckfisken på startsidan): all XP fyller kistmätaren, 100 XP per kista. Siffran över kistan
  visar hur många du har att öppna. Var 5:e är en Stor kista, var 20:e en Megakista. Prylarna har raritet:
  Common, Rare, Super Rare, Epic, Mythic och Legendary (med färg som i Fortnite). 19 prylar finns bara i kistor.
  Dubbletter blir mynt. Mynt, garderob och utmaningar finns när du sveper åt höger.
- **Kortlekar → Importera kort**: Från text, Från bild eller PDF, Skriv in kort (en ruta räcker – AI:n skriver den andra)
  eller Från Mina kort. Med de tre första hamnar korten bara i leken/underleken, inte i Mina kort.
- **Kombon följer med**: har du t.ex. 10 i rad när en övning blir klar börjar nästa övning på 10 i rad (och samma
  XP-bonus). Den nollställs först när du svarar fel. Sparas bara på enheten.
- **Laddningsskärm**: när appen startar visas bläckfisken tills startsidan och sidorna bredvid är färdigritade.
- **Mjukare på mobilen**: animationer som processorn måste rita om i varje bildruta (SVG-delar, glidande färger,
  skuggor) körs inte hela tiden på mobilen. Bläckfisken andas och hoppar som en helhet, och ögon, öron och svans rör sig
  i korta omgångar. Sidorna bredvid startsidan ritas när telefonen har tid över, och deras animationer står still.
- **🎙️ Röstläge** (⚙ Inställningar → Övning, gäller bara den enheten): i Skrivförhör läser appen upp frågan och
  lyssnar på svaret. Mikrofonen är av medan appen pratar och slås på direkt efteråt. Det du säger skrivs i rutan.
  Säg **"klar"** (eller "listo") när du är färdig och **"börja om"** (eller "otra vez") för att tömma svaret –
  knapparna ✓ Klar, ↺ Börja om, ⏸ Pausa och 🔊 Läs igen gör samma sak. Rättningen ger procent rätt och tål att
  taligenkänningen hör fel (ord som låter likadant, böjningar, siffror som ord, accenter). Från 70 % räknas det som
  rätt (ljust ljud), under 70 % fel (mörkt ljud). Långa svar rättas av AI:n. Appen läser upp procenten och vad du
  behöver förbättra, och 2 sekunder efter kommer nästa fråga. Med röstläget på är de andra lägena i Öva-menyn grå
  (Skrivförhör finns då även i ämnen). Röstläget pausas när en meny öppnas och stängs av när du lämnar Skrivförhöret.
  Kräver Chrome eller Edge (dator, Android, Chromebook); delvis iPhone. Appen sparar och skickar inget ljud – men
  själva taligenkänningen sköts av webbläsaren, som i Chrome och Edge skickar ljudet till Googles respektive
  Microsofts tjänst (om språket inte finns nedladdat på enheten, då görs det lokalt).

Progress sparas i webbläsaren på varje enhet (localStorage).

## Filer
| Fil | Vad den gör |
|---|---|
| `index.html` | Sidans struktur |
| `style.css` | Utseende |
| `app.js` | All logik |
| `words.js` | De inbyggda glosorna – lägg till fler lekar här |
| `smart.js` | Smart pluggande: minnesmodellen (FSRS), kunskapskartan och övningen |
| `notes.js` / `chat.js` | Notes med flikar och chattarna med AI:n |
| `sync.js` | Synken mellan enheter och säkerhetskopian |
| `konto.js` | 👤 Inloggning, skapa konto, återställning, kontosidan och adminsidan |
| `exam.js` | Provläget: provet, låsningen, rättningen och resultatet |
| `chest.js` | Kistorna: XP-mätaren, raritet, kistprylarna och öppningsanimationen |
| `cosmic.js` | 🌌 Kosmiska prylar (över Legendary, bara genom Byt upp 5 Legendary → 1), norrskenet för hela setet och avslöjandet |
| `cardgame.js` | 🃏 Kortspelet mot bläckfisken vid spelbordet |
| `league.js` | 🏆 Veckoligan mot påhittade bläckfiskar (divisioner, belöningar, skyltar) |
| `phone.js` | 📞 Telefonsamtal: kontakterna, samtalet och bedömningen (dialekt, röster och paus per språk) |
| `planner.js` | 🗓 Provplaneraren under provet i kalendern |
| `pron.js` | 🎤 Uttalsträning (ersätter den gamla Uttal-övningen i Öva) |
| `essay.js` | 📝 Skrivuppgift med AI-bedömning (språk och ämnen) |
| `mathtools.js` | 🧮 Kalkylatorn, 📈 koordinatsystemet (redigerbara funktioner, mattetangenter, exempelgrafer, obegränsad zoom) och 🟰 ekvationslösaren bredvid matteuppgifterna (påslagna per kapitel) |
| `mathsteps.js` | 📸 Steg för steg: fota/skriv ett mattetal och lös det med en ledtråd i taget |
| `pager.js` | Startsidans tre sidor (garderob ← hem → äventyr) och svepet |
| `teacher.js` | 🎓 Klassrummet: läraren (bläckfisken vid tavlan), planen, lektionerna, pratbubblan på startsidan och läraren under provet i kalendern |
| `larare/` | Klassrummets bild (`klassrum.jpg` + suddig kopia), bänken (`bord.jpg`) och reservtypsnittet för kritan (`tavla-reserv.woff`, Comic Relief, OFL) |
| `studytime.js` | Plugg-tiden: räknar tiden i övningarna och ritar diagrammet |
| `mathcore.js` | Mattemotorn: läser/ritar matte, räknar, rättar svar och kör uppgiftsmallarna (+ exempelkapitlet) |
| `math.js` | Matte-konfigen: kapitel, kartan, uppgiftsvyn, formelskrivaren, knappsatsen och ritplattan |
| `voice.js` | Röstläget: uppläsning, taligenkänning, kodorden och rättningen i procent |
| `fargtest.js` | 🧪 Färgglad Test: en kopia av Färgglad där sammanslagningar provas (allt bakom `tstOn()`) – ta bort filen när testet är klart |
| `okto.js` | Den tecknade Okto – reserv för enheter utan 3D (WebGL) |
| `okto3d.js` | Okto i 3D: form, ansikte, rörelser, ljus och en egen liten WebGL-ritare |
| `okto3d-prylar.js` | Alla kläder i 3D, en funktion per pryl-id (`O3_ITEMS`) |
| `okto3d-vy.js` | Visar 3D-figuren: levande i garderoben (dra för att snurra) och på startsidan, stillbilder i resten av appen |
| `manifest.json` | Gör den installerbar, helskärm, ikon |
| `sw.js` | Offline-stöd (cachen följer versionsnumret) |
| `version.js` | Versionsnumret – räknas upp av `publicera.bat` |
| `publicera.bat` / `publicera.ps1` | Räknar upp versionen och laddar upp till GitHub |
| `starta.bat` / `server.ps1` | Lokal testserver för Windows |

## Nästa steg
- Steg 2: lägg upp på GitHub Pages så den kan installeras på Chromebook och Android.

### Flyttbara bubblor, chattens "Nytt svar" och snitt i plugg-tiden
- **`fabdrag.js`**: håll in `.chat-fab`, `.notes-fab` eller `.ch-fab` i 0,38 s och dra. Vid släpp fäster bubblan vid
  närmaste kant (sidorna väger tyngst) och flyttas längs kanten om den krockar med en annan bubbla. Platsen sparas som
  `{e: "l"|"r"|"t"|"b", f: 0–1}` i `app.fabPos` (bara på enheten, `SYNC_DEVICE_ONLY`) och läggs med inline-stil
  (`!important`), så den går före de vanliga placeringsreglerna. Inställningar → Utseende → 📍 `#btnFabReset` återställer.
- **Chatten** (`chat.js`): `draw(true)` behåller skrollningen när AI:n har svarat; `.chat-newmsg` (röd knapp) visas om
  svaret inte syns helt och skrollar till början av svaret. Den försvinner när man har skrollat dit.
- **Plugg-tid** (`studytime.js`): rutan "snitt per dag" = all tid i perioden / antal dagar i perioden.

### Flervalsalternativ med samma form och meddelanden ovanför svep-raden
- **`mcChoices`** (`app.js`): `mcShape()` (fråga, utrop, hel mening, storlek, artikel). Ordning: 1) kort med samma form
  (`mcShapeFits`), 2) felsvar gjorda av facit med `mcVariants()` – byter frågeord (`MC_QW`), artikel (`MC_ART`),
  spansk verbform (`MC_VERB_END`, -ir/-er gissas från infinitiven i korten) eller ett ord ur korten (substantiv med
  samma genus efter en artikel, `MC_GENDER`), 3) närmaste kort oavsett form, 4) felstavningar. Inget av det kräver AI.
- **Toast/Ångra** ligger ovanför svep-raden när startsidans pager visas (`body.pager-on`).

### 🔥 Dagliga belöningar (`daily.js`)
- 🔥-rutan på startsidan (`.streak-chip`) öppnar menyn. `drReward(n)` för dag n i streaken: mynt `10 + 0,8·n` (max 80)
  och kist-XP `10 + n/2` (max 50, via `chAdd`); var 5:e dag en kista (`normal`, från dag 30 `big`) + 1,5× mynt; var 10:e
  dag `mega` + 2× mynt. Kistan öppnas med samma tryck-igenom-flöde som vanliga kistor (`drChestGift`, använder
  `chRoll/chApply/chOne/chSummary`) men räknas inte mot kistmätaren.
- Hämtad dag sparas i `app.daily = {d: "ÅÅÅÅ-MM-DD", n}` (synkas, så samma dag inte kan hämtas på två enheter).
  Kan hämtas när `todayCount() > 0` och `d` inte är idag. Röd prick `.dr-dot.on` på 🔥-rutan när den väntar;
  `awardPractice` är inlindad så att första svaret för dagen ger en toast.
- Kalendern: en sida (`.dr-page`) per omgång om 10 dagar i `.dr-pager` (scroll-snap; svep, ‹ ›, piltangenter eller dra
  med musen). Upp till 30 omgångar bakåt och 5 framåt, med datum (`drDateOf`). Hämtade dagar sparas i `app.daily.h`
  (datum → dag, de senaste 400); passerade dagar utan hämtning visas grå (`.missed`).

### Sällsynta saker i kistor (`chest.js`: `chHype`, `chBoom`, `chParticles`, `chZap`)
- Epic (3) / Mythic (4) / Legendary (5): laddning (1/2/3 pulser, `charge-N`, blixtar `chZap` från Mythic), smäll
  (`chSnd("boom")`, skärmskak `quake-N`, chockvågar `.ch-wave` 1/2/3, partiklar `.ch-pt`, konfetti för Legendary),
  skylt `.ch-banner` ("EPIC!" …), bakgrunden tar färgen (`rar-N`) och kortet får en snurrande ram (`glory-N`, `@property --ch-ang`).
  Vibration på mobilen (`chVibe`). Kistan skakar hårdare med `best-N`. Allt i CSS/SVG, inga emojis.
- Ljud i `sfx.js` (`chest`): `charge` (svep uppåt; Mythic + mullrande bas `sfxRumble`; Legendary + trumvirvel `sfxRoll`
  och ett stigande "skrik") och `boom` (djup smäll; Mythic + cymbalkrasch `sfxCrash` och mörk kör `sfxChoir`;
  Legendary: explosion, krasch, kör i dur, brassackord, segerfanfar ta-ta-ta-taaa med `sfxBrass` och glitter som klingar ut, ca 3 s).
- `.ch-card.settled` stoppar att kortets ut-animation startar om när skakningen tas bort.
- Glömda belöningar: `drMissed()` = dagar 1…(idag−1) i streaken utan post i `app.daily.h`. De visas blå (`.ready.back`,
  "HÄMTA") och kan hämtas när som helst med `drClaim(box, close, tile, n)`; `app.daily.d` ändras bara när dagens hämtas.

### 🎓 Klassrummet – AI-läraren (`teacher.js`)
- **Sidan**: `PG_ALL` i `pager.js` = garderob, hem, `teach`, äventyr. `pgSetPages()` tar bort `teach` i matte-konfigar,
  `pgIdx(id)` ger platsen och `pgStart` kan vara ett id ("teach", "adv"). `PG_FILL.teach` → `tchLobbyBuild`, `pgGo` → `tchOnShow`.
- **Sparat**: `keyFor(cfg, "teach")` (synkas) = `{ ctx: { "ex:<prov-id>" | "free": { plan, hist, areas, wish, grade } } }`.
  Betyget sparas också i provet (`app.exams[].grade`, väljs i provformuläret `.ex-grades`). Bara på enheten
  (`SYNC_DEVICE_ONLY`): `app.tchCur` (pågående lektion – kön, platsen, svaren), `app.tchNudge` (pratbubblan), `app.tchSel` (valt prov).
- **Workern** (`ai-worker/worker.js`): `teachPlan` (Sonnet, ≤ 4000 tokens: `{summary, focus, lessons: [{title, goal, topics,
  level, extra, cards}]}`), `teachLesson` (≤ 7000: `{title, intro, steps, outro}`; stegen är `teach`, `mc` och `write`),
  `teachMore` (≤ 2500: extra förklaring + övningar efter två fel i rad, högst 2 per lektion) och `teachAsk` (≤ 1200: ✋-frågor).
  Långa `write`-svar (och svar i ämnen) rättas med det vanliga `grade`-läget (`aiGrade`). Kortens index i svaren mappas tillbaka till kortens nycklar.
- **Fel svar**: 1:a felet → ledtråd + nytt försök, 2:a → svaret och en förklaring, och frågan läggs sist i lektionen igen.
- **Slut**: `hist` (procent, svåra områden), `areas` (rätt/fel per område), en "Repetition:"-lektion läggs in under 60 %
  (högst 2 per lektion), bonus-XP `10 + round(procent/10)·2`. Svaren ger XP/streak via `practiceSession().answer(…, xpOnly)`.
- **Bilden**: `tchScene` + `tchLayout`. Bilden läggs som "cover" med tavlan i mitten; `TCH_BOARD`/`TCH_FRAME` är tavlans
  pixlar i 1280×720-bilden. Bläckfisken står bredvid tavlan (dator) eller framför tavlans hörn (mobil) med fötterna bakom ditt
  block; kritans text går runt bläckfisken (`--owl-w/--owl-h`) och slutar ovanför pratbubblan. Låg och bred skärm (`tch-wide`:
  bredd ≥ 600, höjd < 480, t.ex. mobilen på tvären): pratbubblan och blocket i en spalt till vänster, tavlan till höger,
  och på startsidan flyttas prickarna för sidbyte in under tavlan (`body.tch-dots-side`, `--tch-dots-x`).
- **Kritan**: Patrick Hand från Google Fonts, `larare/tavla-reserv.woff` (Comic Relief) när man är offline. Raderna skrivs
  med en `clip-path`-animation och `sfx("chalk")`; tryck på tavlan skriver klart direkt. `sfx("bell")` när lektionen börjar.
- **Pratbubblan på startsidan**: `tchNudgeCheck()` 4,5 s efter att startsidan visats. `tchNudgeMsg()` räknar ut hur
  bråttom det är (dagar kvar, lektioner per dag, förra resultatet, svåra områden) och därmed hur ofta den får komma;
  "Inte nu"/✕ = vänta 3 timmar.
- **Kalendern**: `tchExamPanel(ex)` under ett kommande prov i dagvyn (betyg, sammanfattning, lektioner, svåraste områden,
  "Till klassrummet"). I lektionen: ✕ (spara och gå ut), 📄 anteckningar, ✋ räck upp handen.

### 🌌 Kosmisk raritet (`cosmic.js`)
- `RARITIES` har `cosmic` sist med `noChest: true` (visas inte i kistornas lista, kistornas vikter når den aldrig).
  Prylarna (`COSMIC_ITEMS`, `it.cosmic = true`): `cos-blackhole` (huvud), `cos-supernova` (ansikte), `cos-galaxy` (kropp,
  `back` = manteln bakom bläckfisken) och `cos-whale` (tillbehör). Ingen `price`/`chest`, så de finns varken i butiken eller i kistor.
- Byt upp (`mascot.js`): `tradePool("cosmic")` = `cosmicPool()` (de du inte har). Bytet frågar först (`confirmDialog`) och
  visar sedan `cosmicReveal(it)`: tystnad → stjärnor → de dras ihop → big bang (`sfx("chest", {kind: "cosmic-charge" / "cosmic-boom"})`)
  → kortet, "KOSMISK!" bokstav för bokstav och namnet. Tryck för att stänga.
- `cosmicAura(equip)` i `mascotSVG`: norrsken (maskat så att kanterna tonar ut) när alla fyra platser har kosmiska prylar.
- Legendary är nu fem: Diamantkrona, Drakögon (`face-dragon`), Drakvingar (`body-dragon`, `dragonWing()` i `chest.js`), Jetpack och Kristallkula.
- Animationerna är CSS-klasser `m-…` i style.css ("Kosmiska prylar"); allt stängs av med ✨ Animationer av.
- **Krafter** (gäller när bläckfisken har prylen på sig, `cosOn(id)`): Svarta hålet → `chAdd` ger XP × 100/90 (kista = 90 XP).
  Supernova-ögonen → `cosComboT()` = [4, 8] i stället för [5, 10] (app.js, fx.js, math.js) och 25 % stjärnsköld i `perkShield`.
  Galaxmanteln → +25 % i `earnCoins` (perks.js) och en extra dragning i megakistor (`chRoll`). Stjärnvalen → 10 % raritet bättre
  i `chRoll` och `cosWhaleGift()` (15–30 mynt, `app.cosGift` = dagens datum). Hela setet → `awardPractice` dubblar XP:n för
  dagens 10 första rätta svar (`app.cosSetXp = {d, n}`). Inventory visar krafterna (`.cos-powers`), butiken och bytet visar `it.perk`.

### XP efter hur mycket jobb frågan är (`xpRightFor` i app.js)
- `awardPractice(..., { xq })` där `xq = { kind: "mc"|"write", q, a, opts, pct, ms }`. Fel = alltid `XP_WRONG` (1).
- Flerval: 3 / 4 (frågan > 8 ord eller alternativen i snitt > 3 ord) / 5 (> 20 ord eller > 8 ord).
- Skriv: max = min(15, 4 + round(ord i facit / 5)); XP = max × AI:ns procent (`pct`, annars 100 %). Över 85 % och
  `ms ≤ 1500 × ord i facit` → +2 (efter kombon, popup "SNABBT SVAR!"). `aiOk(g)`: AI-svar med minst 50 % räknas som rätt.
- `practiceSession().mark()` startar tiden när frågan visas; `answer(item, ok, el, mode, retry, xpOnly, xq)`.
  Skickas från Flerval, Skrivförhör, Svårt läge, Smart pluggande och Klassrummet. Andra lägen (utan xq) ger 3 XP som förut.

### 🎓 Klassrummet: bänken och pappret (`teacher.js`)
- Lektionens scen har två "ytor" i `.tch-rig`: `.tch-bface` (tavlan, bläckfisken, pratbubblan och knapparna) och `.tch-dface`
  (bänken: `larare/bord.jpg`, papperet i `.tch-dscroll > .tch-stack > .tch-sheet` och `.tch-dtray` med bläckfiskens pratbubbla och knapparna).
  `tchLook(S, true|false)` tippar blicken ner/upp (CSS 3D: tavlan glider upp och lutar, bänken reser sig från grazing-vinkel till rakt ovanifrån).
- Frågor: `tchAsk` skriver frågan på tavlan, och efter en stund `tchToPaper` → `tchPaperAsk` (frågan med blyerts, ett ord i taget).
  Flerval = rutor (`.tch-po`, `tchTick`), skriv = `textarea.tch-pin` direkt på raderna (`tchSubmitWrite`). Rättningen (`tchResult`)
  skriver också på pappret: `tchMark` (röd bock/kryss i marginalen), `tchPen` (rödpenna/grön penna), `tchScoreMark` (AI-procent),
  `tchFreeze` (svaret blir blyerts, överstruket vid fel). Genomgångar/✋/slut tittar upp först (`tchStep`, `tchHand`, `tchFinish`).
- Pappret: `tchPaperLayout` räknar ut bredden (mobil: hela bredden, skrollbart; dator: får plats på höjden, knapparna bredvid
  – `.tch-dface.side`), radavståndet `--sp` och raderna (17 per papper som i fotot). Får nästa fråga inte plats: nytt papper (`tchNewSheet`).
- Typsnitt: Caveat (Google Fonts) för blyertsen, reserv "Tavla Reserv". Ljud: `sfx("pencil")`, `sfx("paper")`.
- Tangenter (`tchKey`): ↓ till pappret, ↑ till tavlan, 1–4/A–D kryssar i. Pappret sparas inte (`tchCurSave` hoppar över `pq`/`ta`).
- Pennan (`tchPenEl`, `tchPenMove`, `tchPenRest`, `tchPenLift`, `tchPenCaret`, `tchPenTick`): ligger bredvid pappret (`.tch-pen.rest`),
  lyfts när frågan är skriven (`e.penLive`), följer musen över pappret (`.tch-stack.penmode` döljer pekaren), markören när man skriver
  (en osynlig `.tch-mirror` mäter var den står) och ritar kryssen. Spetsen sitter i `--x/--y` och pennan lutar `--rot`.
  Texten skrivs fram från vänster till höger, en rad i taget (`tchPencil` mäter raderna). Grön bock = rätt, rött kryss = fel.
  Tryck längst ner i klassrummet (`.tch-bface`, nedre 45 %) när en fråga väntar → ner till pappret.
- Auto-fortsätt: `tchDoneCtl` sätter `S.contFor = e`; `tchLook(S, false)` startar `S.contT` → `tchNext()` 1,5 s efter att blicken
  är uppe (1,1 s animation). `tchNext` nollar `contFor`.
- Glosboken (`tchBookLoad/Save/Add/Remove`, `tchNoteFor`, `tchStar`, `tchBookOpen`, `tchBookClose`): `lsKey("tchBook")` = [{id, sv, es, at, cardId}].
  `.tch-gbook` under fodralet (placeras i `tchCasePlace`, `bk` = förskjutning och åt vilket håll fodralet rullar: `--rx/--ry/--spin`,
  `df.bookhov`). ☆ (`.tch-star`) i marginalen när en fråga är klar. `tchBookAdd` lägger också i Mina kort (`addToMyCards`, cardId);
  `tchBookRemove` lägger kortet i papperskorgen. Kortet: AI:ns `note` → kortet i materialet (`s.key`) → frågan/svaret.
- Mer hjälp (`tchHelpBtn`, `tchMoreHelp`, `tchLocalHelp`, `tchDiff`, `tchDiffShow`): efter ett fel. AI:n ger per fråga `why` (varför varje
  felaktigt alternativ är fel), `help` {say, board} och `note` (worker.js TEACH_STEP_FORMAT). Utan dem: mönster/första ord/ledtråd.
- Läxan (`tchHwSlip`, `tchHwPin`, `tchHwSteps`, `tchStartHw`, `tchHwFinish`): "app.tchHw" = [{id, cfg, title, items, at, due, done}].
  Läxlapp efter lektionen (frågor med `e.missed`), uppnålad i klassrummet, påminnelse i `tchNudgeMsg` (u: 3) när `due` har passerat.
  Läxförhöret = `tchStartLesson(ex, null, { hw })` med `cur.homework` (sparas inte i app.tchCur, ingen plan/hist).
- Menyn nere till vänster (`tchNavBuild`, `tchNav(S, fn, label, hint)`, `tchNavSync`, `tchNavToggle`, `tchNavGo`): `.tch-nav` i scenen,
  rund knapp som morphar till en meny (Räck upp handen, Tillbaka, Fortsätt). `S.navNext` = vad Fortsätt gör (null = grå); `.can-next` gör knappen
  grön med pil, `.hint` pulserar (genomgångar). Tangenter: →/Enter, ←, Esc. `.has-nav` ger plats åt den i `.tch-desk`/`.tch-dtray`.
- Tryck var som helst (`sc` click i `tchScene`): hoppar över knappar/inmatning/menyn/HUD/bänken; `S.writeDone` → skriv klart, annars
  `S.navNext`. Tavlans och nedre delens egna klick sätter `ev.tchHandled` så att ett klick inte gör två saker.
- Tillbaka (`tchBack`, `tchBackTarget`): `pos` sätts till förra intro/genomgången; `tchStep` hoppar över klara
  frågor (`tchIsQ(e) && e.done`) på vägen fram.
- Pennfodralet (`tchCaseSvg`, `tchCasePlace`, `tchCaseOpen`, `tchCasePick`, `tchCaseClose`): `.tch-case` på bänken (plats och vinkel
  räknas i `tchPaperLayout`), hover = blixtlåset + pennspetsar (`.cs-slider`, `.cs-gap`). Klick → `.tch-casev` med `.cv-case` som flyger
  (FLIP) från bänken till mitten, `df.casefocus` gör resten suddigt, flikarna `.cv-flap.r/.l` vecklas ut (rotateY). Pennorna finns i
  `TCH_PENS` (id, färg, `ink`), ritas av `tchPencilSvg(p)`; vald penna sparas i `app.tchPen` (`tchPenCur()`), färgen sätts som `--ink`
  (svaren) och `--tick` (kryssen). Vänster flik är pynt + blyertspennans plats.
- Efter rätt svar tittar man upp automatiskt (`tchUpDelay`: flerval 1,5 s, ett ord 2 s, längre 4 s; ämnen med mer än en mening: ingen).
- Tavlan: kritbiten `.tch-chalkpc` (`tchChalkMove`/`tchChalkRest`) följer texten; raden skrivs fram över bara texten (`--r0` i `tch-write`).

## Dagens repetition, widget-startsidan och Generalrepetition (2026-12-13)
- **🧠 Dagens repetition** (adventure.js, sist): `srsInfo(units)` räknar nivåerna (Ny/Lär mig/Kan/Mästrat via box och
  `stats.studied/mastered`), vad som ska repeteras idag (`stats.due` ≤ slutet av idag) och prognosen 7 dagar. Knappen är första
  läget i Öva-menyn (`MODES.unshift({ id: "srs", noDeck: true, … })`, beskrivningen räknas fram varje gång), `srsOpen(back)` =
  panelen, `srsStart(list, ahead, back)` → `runAdvLesson({ type: "review", id: "srs:<dag>", words, back })` (en övning per ord i
  `advPlan`; `node.back` gör att avbryt och KLAR går tillbaka till Öva). `advFinish` ger bonus och `srsLogAdd` (lsKey("srsLog"),
  streak), `srsDoneNav` = "FLER KORT" + "KLAR". Rätt efter fel i repetitionen → `stats.due` = imorgon. (Stilarna `.srs-fab`/
  `.srs-dock` från den gamla knappen i Äventyret används inte längre.)
- **📱 Widgets** (widgets.js, ny fil): mallen för startsidan väljs under Tema (`wgTplPicker` före knapparnas teman).
- **📚 De 1000 vanligaste orden** (top1000.js + top1000/<språk>.txt, nya filer): knapp och reglage under Ändra konfig för språk. Lägger orden i konfigens kort med `top` = ordets nummer (märks i Mina kort). Listorna: ord<TAB>svenska, en rad per ord, i ordning.
- **📄 PDF-text direkt i appen** (pdftext.js, ny fil): `pdfLocalText(dataUrl|Blob|ArrayBuffer)` läser objekt (även objektströmmar), packar upp FlateDecode med DecompressionStream, översätter tecken med ToUnicode-tabeller (CID/Identity-H och enkla typsnitt), kör innehållsflödet (Tf/Tm/Td/T*/Tj/TJ) och bygger rader: sammanhängande bitar per höjd, bitar som överlappar i sidled blir egna rader (sidfötter), stort mellanrum = tabb. `pdfTextOk` avgör om det är riktig text. Används av `photoOcr` (Från bild, kriterier i Provläge) och `ibFromScan` (Smart import) – AI-avläsning bara för bilder och inskannade PDF:er. PDF i Smart import kräver inte längre AI.
- **Smart import, del 2** (inbox.js, inbox-run.js, sw.js, manifest.json, worker.js): ✍️ Skriv själv = variant B (`IB_SHEET.skriv`, sessionslogg `IB_WRITE` med status pending/sent/done, förslag via `aiCheck` eller `freeTranslate`, borttag ur korgen via `wid` på paren). 🔗 Länk (`IB_SHEET.lank`, `ibLinkKind`, `ibFetchLink` → worker-läget `fetchurl`: webbsida → text, Google-dokument/kalkylark/presentation → export, Drive-fil, filer som base64 som läses med `ibReadFile`). Dela till appen: `share_target` (POST multipart) → sw.js sparar i cachen `spanska-share` → `ibTakeShare()` vid ?share=1. `ibReview` ("Vill du rätta korten?") före kortleksfrågan, som nu har chips för befintliga kortlekar (`ibAsk` fick `pre`).
- **🌌 Kunskapsgalaxen** (galaxy.js, ny fil; inkopplad i smart.js `drawMap`/`SM_VIEWS`/`smView()` = `app.smView`, mall: `#smViews`, `#smMapSub`): kunskapskartan i 3D som moln, galax eller hjärna, ritad med Canvas 2D (egen rotation/projektion, förritade glöd-sprites per färg, linjer i färggrupper, stoft som visar formen). `gxData(ctx)`: kort → kunskap 0–1 (`gxKnow`: FSRS-minnet × stabilitet, annars nivån), kategori (AI-cachen `lsKey("galaxy")` {cat:{key:[namn,texthash,(1=gissning)]}, links:[[a,b]]}, annars `gxLocalCat`: svensk ordlista `GX_LEX` med ändelser/sammansatta ord, verb, fraser, egna kategorier, kortlekar, för ämnen grupper av kort som bygger på varandra), trådar (AI, förkunskaper, annars inom kategorin). `gxAiSort` skickar korten i omgångar via chattläget (ingen worker-ändring) och kartan ordnar om sig efter varje omgång. Max 16 kategorier (resten → Övrigt). Loopen står still när kartan inte syns och med animationer av; sänker upplösningen på långsamma enheter.
- **🖥️ Presentationer i Smart import** (inbox.js): källan `pres` (och Fil) läser .pptx (`ibPptx`: bildordning från presentation.xml, rubrik/undertitel, punkter, tabeller som tabb-rader, talaranteckningar) och .odp (`ibOdp`, Google Presentationers nedladdning) lokalt; PDF går via pdftext. `ibPresText`: ren ordlista → bara raderna, annars text med rubriker och anteckningar och `data.prose` (AI-urval, inte rad = kort). Kortleken får presentationens titel. .ppt/.key ger tydligt fel.
- **Glosövningar i frågeformat** (app.js `parseQuizList`, körs först i `parseCardList`): "Vad heter X på spanska? (2 ord) Y" (och "på svenska" = omvänt), svar som fortsätter på nästa rad slås ihop, rubriker/sidfötter/instruktioner hoppas över, felvända frågor vänds tillbaka. Smart import: detaljlistan i laddningen visas alltid.
- **🎯 Provkoll** (provkoll.js): `pkOpen({kind:"deck",id}|{kind:"mine"})` – ark med ring (känt = box ≥ KNOWN_BOX), lista med orden som är kvar, `pkPractice` (övning bara på dem) och `pkMakeDeck` (ny kortlek "Kan inte än – …", länkade kopior). Knappar: `.pk-btn` i kortleken (wrappar `showKortlek`), `.pk-mini` i Mina kort, `.pk-exam` i Provläget, `FG_FN.provkoll`.
- **📋 Bedömningskriterier i Provläge** (exam.js + worker): `#exCrit` (max 8000 tecken, sparas i `prefs.critBy[scope]`), klistra in / fil (.txt/.docx via `ibDocx`) / foto eller PDF (`photoOcr`). Skickas som `criteria` till `examGen` och `examGrade` (`ex.criteria`), och workern lägger in dem i prompten. Kräver ny worker.js.
- **Genomgång på mobil (dec 2026)**: Memory-rutnätet med `minmax(0,1fr)`, större tryckyta på sidprickarna, riktningsknapparna radbryts under 400 px, ikonen i Visningstid syns under 380 px.
- **📥 Smart import (experimentell)** (inbox.js = korgen och källorna, inbox-run.js = körningen; vy `inbox`, mall `tpl-inbox`; `app.expInbox` (standard på) under Inställningar → 🧪 Experimentellt; ikonen `#ibHome` läggs sist i `section.home` i klassiskt och Färgglad-temat).
  - Källor (`IB_SRC`, en panel var i `IB_SHEET`): foto, pdf, text, fil (.docx/.xlsx via egen zip-läsare + DecompressionStream, CSV med gissad avgränsare och borttagen rubrikrad, Quizlet/Anki .txt), bok (`bkAsk` i satser), topp (`ibTopPick`), notes (`ibNoteTabs`), lekar (`BUILTIN_DECKS`), skriv (rader, tom ruta fylls i). Korgen `IB.items` sparas i IndexedDB per konfig (se 2026-12-20 nedan). Maxtak `IB_MAX` (20 bilder, 5 PDF, 150 000 tecken, ≈1000 kort) kontrolleras i `ibFits`.
  - Körningen `ibRun`: läser tre delar åt gången (foto/PDF: ocr med `count` + `missing`, text: `ibFromText` väljer lista/rader/löptext = förslag 1), dubbletter (`ibNorm` utan accenter och artiklar per språk – svenska sidan behåller å/ä/ö, `ibSame` för bok/boken = förslag 3), tyst kontroll + artiklar + verbtips i satser om 25 via chat-läget (`ibQualityBatch` → `set`/`warn`/`tip` = förslag 2 och 5), liknande kort på en enda skärm (`ibAskNear`, varje rad förvald som "Behåll båda"; samma ord med annan betydelse eller stavning) och sist var korten ska ligga (förslag 4, namnförslag `ibGuessName`). `ibApply` lägger i Mina kort och/eller kortlek (länkade kopior), `ibUndo` ångrar. Slutet visar täckning i procent (`expected`/`found` per del) och vad som missades. Tips på kort (`c.tip`) syns i Mina kort.
- **📷 Kontroll av fotoimport** (photo.js + worker): OCR-läget räknar alla ord/begrepp i ordlistorna och skickar `count` (sista raden `ANTAL_BEGREPP: N` tas bort ur texten). Om listan har färre par än så anropar appen workerns nya läge `missing` (bilden + raderna som finns) som svarar med raderna som saknas – de läggs till i texten. Rutan `.ph-check` visar "X av Y" med ring och bock, vad kontrollen hittade och per bild. `lsKey("photoCheck")` gör att "Lägg till alla" efteråt kontrollerar att alla Y finns bland korten (toast). Kräver ny worker.js i Cloudflare.
- **Mina kort → filtret 📚 Topp 1000** (`listFilter "top"`, `c.top`): visar bara orden från topp 1000-listan, sorterade efter plats när sorteringen är "Nyast först". Knappen visar antal och syns bara när sådana ord finns. Sök "#12" eller "topp 12" hittar ordet på plats 12.
- **Fler än 40 ord**: AI-urvalet ur text delar långa texter i bitar om ca 2500 tecken (`splitForExtract`/`aiExtractAll`, 3 parallellt, högst 40 per bit), och texten får vara 60 000 tecken. Från läroboken: upp till 100 glosor (50 begrepp) – frågar i satser om 40 (20) i rad och utesluter redan föreslagna ord. Ordlistor och fotolistor har ingen gräns.
- **📘 Från läroboken** (textbook.js, ny fil, vy `book`, mall `tpl-book`, knapp `#btnBook` i Mina kort + `FG_FN.book`): bok/kapitel/tema/antal → workerns chat-läge med JSON-prompt (`known`, `theme`, `note`, `words`). Rader med kryss och redigerbara fält, "Finns redan"-märkning, "Föreslå fler" (exkluderar redan föreslagna). Lägger i Mina kort (`filledBy: "book"`, `c.book`) och valfritt i en ny kortlek med länkade kopior. Böcker minns i `lsKey("books")`, formuläret i `lsKey("bookForm")`.
- **📋 Ordlistor (rättelse)**: fotoimporten tappade ungefär hälften av en ordlista eftersom OCR skriver "ord – översättning" men `parseCardList` bara klarade "=" och tabb – då gick texten till AI-urvalet (`extract`, väljer ut "viktigaste", hoppar över kända, max 40). Nu: fler avgränsare (– — - -> → : = tabb), punkt-/nummerlistor, rubriker (`LIST_HEAD`, `LIST_CHAP`), fortsättningsrader, riktning för hela listan (svenska först eller ämnesbegrepp = kortare sidan), tröskel 60 % och `.rest` (rader som ligger kvar i textrutan). Kryssrutan `#importAll` ("ta med alla ord") använder `aiListAll` (chat-läge, bitar om 30/14 rader, 3 parallellt). Antal ord som redan fanns visas.
- **✨ Kosmos och Rymden** (skin.js, bg.js): knapptemat `kosmos` (`cosmic: true` → `html[data-skin-cosmic="on"]`) ritar nebulosa + stilla stjärnor med gradienter, glöd vid hover och "warp"-blixt vid :active – ingen animation per knapp. skin.js mäter nu även Färgglad-radernas enfärgade bakgrund. Bakgrunden `space` i BG_PRESETS: två stjärnlager (::before/::after) som rör sig med transform, blinkar med opacity och ett stjärnfall (`.bg-shoot`); `body.bg-space` gör rubriker direkt på bakgrunden ljusa.
- **🎯 Välkomstguide och Rekommenderat för dig** (onboard.js, ny fil): visas en gång per konto (`app.obDone`, synkas). Steg: välkommen, namn (`app.userName`, även i säkerhetskopians filnamn), språk (skapar/byter konfig), fler ämnen, startord (topp 1000), fyra frågor (alternativ + egen text), stil på startsidan, analys och plan. Poäng per övning från svaren + nyckelord; egen text läses av AI:n via workerns vanliga chat-läge (ingen ändring i workern). Planen sparas i `app.obRecs` och märks i Öva (`obMark`, wrappar `showPracticeMenu`). Rundturen `obTour`/`obSpotlight`: frostat lager med SVG-mask-hål runt knappen. Gör om: Inställningar → Övning.
- **🎰 Kasinot** (casino.js, ny fil): Kortspel i Öva öppnar `showCasino(deck)` (lobby, vy `casino`) med Blackjack, Texas Hold'em (`pkEval`, `pkEquity`), Högre eller lägre och Kortspel mot bläckfisken (`showCardGame`). Spelen ritas i vyn `casino-game` (räknas som övning). Marker i `app.chips`, rekord i `app.hiloBest`. Glosor via `csQuiz` → `CS.sess.answer` (vanlig XP).
- **✨ Fler animationer** (anim.js, ny fil): rätt/fel-svar, flashcards, kombo-rök, mynt som flyger, nivåsiffran rullar, kistan, märkesmedaljen, streak-flip, knappar som glider in, glans på Öva, plugg-tidsdiagrammet och ▲ platser i ligan. Lindar in fx.js-funktioner (`fxOnAnswer`, `fxShatter`, `showXP`, `fxLevelUp`, `chSnd`, `showMascotPop`, `drawDayChart`, `lgReplay`).
- **🧭 Smarta platser** (fabsmart.js, ny fil): inställningen `app.fabSmart` (bara på enheten). På = chatten och anteckningarna placeras längs kanterna där `elementsFromPoint` visar minst knappar/text under dem; räknas om vid sidbyte, ändrat innehåll, skroll och storleksändring. Tar över `fdApplyAll` för de två bubblorna (kistan som förut) och stänger av dragningen av dem.
- **🌈 Färgglad startsida** (fargglad.js, ny fil): tredje mallen under Tema → Startsida (`app.homeTpl` = `farg`). Döljer den klassiska startsidan (allt utom bläckfisken) och ritar en egen med Öva, favoriter (`app.favs`) och fyra val som öppnar listor. Stjärnor läggs även på övningarna i Öva-menyn. `html[data-home="farg"]` ger lila topprad och ljuslila bakgrund.
  "app.homeTpl" = "classic" | "widgets", "app.homeWg" = { order, hidden }. `wgRender()` körs via klViewChange("home"), lägger
  `.wg-wrap` före `.stats-panel` (som göms med `.home.wg-on`). Korten byggs i `WG_BUILD` (rings, streak, exam, cont, hw, word,
  level, cards; returnerar vad ett tryck gör, eller null = visa inte). Redigera: `wgEditing`, `wgDrag` (pekare + FLIP, håll in
  550 ms för att börja). Rutnätet: container-query (2 kolumner, 4 när det är minst 600 px brett). skin.js hoppar över `.wg-wrap`.
- **📝 Generalrepetition** (genrep.js, ny fil): Provläget i klassrummet. `grSetup(pre)` (val på tavlan/bänken, eller direkt med
  `{ go: true }` från Provläget via wrappern på `showExamSetup`), `grGenerate` (examGen + `examNormalize`), `grBegin` (klockan
  `grClock` i HUD och på tavlan, sidor `grSheet` per del, svarsrutor `grInput` – svaren sparas som i Provläget), `grGoPage`,
  `grTray`, `grSubmit` (examAutoGrade + examGrade + `examFinish` → sparas i Provlägets historik), `grReview`/`grMarkPage`
  (rödpenna sida för sida), `grFinal` (betyget + `grNextText` = vad som krävs för nästa betyg). Pågående prov: "app.grCur"
  (bara enheten), `grResume`. Klassrummet: `grLobbyRow()` i lobbyn, `tchL.gr` i stället för `tchL.cur`, `.tch-dface.gr-on`
  gömmer pennfodralet och glosboken.

## Kortspel, Veckoligan och Telefonsamtal (2026-12-13)
- **🃏 Kortspel** (cardgame.js, ny fil, `MODES.push({ id: "cardgame", min: 4 })`): `showCardGame(deck)` ritar rummet
  (`.kg-room` lampa + ljuskägla, `.kg-table` filtbord, `.kg-decos` ljus/glas/tärningar/marker/fickur som SVG) och korten.
  Leken: `kgBuildDeck(items)` = 4 färger × (1–7 + ⇄ swap, ⦸ skip, ×2 dbl) + 2 jokrar, varje kort har ett av dina kort (`item`).
  Läget i `KG` (draw, disc, me, owl, color, side, turn, busy, pending). `kgLayout()` placerar alla kort med transform (handen i
  en solfjäder, bläckfiskens hand framför bläckfisken, högarna i mitten). `kgAsk` lyfter kortet och `kgQuiz` frågar (mcChoices, svaren
  räknas med `practiceSession().answer`). `kgPlay` (+ specialkorten), `kgNext` (dubbel fråga), `kgOwlTurn` (rätt i ~78 %),
  `kgEnd` (15 XP + 8 mynt vid vinst). Klassen `kg-on` på body döljer toppraden.
- **🏆 Veckoligan** (league.js, ny fil): "app.league" (synkas) = { week (måndagens datum), div (0–8), base, seed, seen, best,
  hist, pend, last }. `lgOwls(st)` skapar 15 bläckfiskar ur fröet (namn, `total` = base × `LG_MUL[div]` × spridning, spelstil →
  `lgPlan` = pass under veckan, `lgLook` = prylar ur `ITEMS` + färg som CSS-filter). `lgOwlXP` = bläckfiskens XP vid en viss
  tid, `lgMyXP` = din XP ur `getDays()`. `lgTable` sorterar (lika: du först). `lgState()` byter vecka: `lgFinish` (placering,
  upp/ner, `lgRewards` + `lgGive`: mynt `lgCoins` (×1,45 per division), kistor `LG_CHESTS[div][plats-1]` via `chAddBonus`,
  kosmisk pryl till ettan i Kosmisk) och
  sparar resultatet i `pend` som `lgShowResult()` visar. `lgTick()` jämför med `last` och köar skyltarna (`lgPop`, visas bara i
  lugna vyer `LG_CALM`, "någon gick om dig" högst var 8:e minut). Startsidan: `lgHome()` efter `.stats-panel`, widgeten
  `league` i `WG_ALL`/`WG_BUILD`, sidan `showLeague()` (`tpl-league`). `st.view` = hur listan såg ut senast du tittade →
  `lgReplay` (grön +XP, raderna byter plats). Kistor: `app.chests.bonus` = extra kistor med egen sort som öppnas först
  (`chAddBonus`, `chNextType` i chest.js).
- **📞 Telefonsamtal** (phone.js, ny fil, `MODES.push({ id: "phone", lang: true, ai: true, noDeck: true })`): `showPhone()` =
  kontaktlistan (`PH_CONTACTS` med uppdrag, delmål och röst, nivå och "mikrofonen startar själv" i "app.phonePrefs", fliken
  Senaste ur lsKey("phoneLog")), `phCustom` = eget samtal. `phCall(c)` öppnar `.ph-call` (helskärm, `ph-calling` på body), en
  egen AudioContext (upplåst i trycket) spelar den spanska signalen (425 Hz) och rösten. `phTurn` → servern `phoneTurn`
  (replik, svenska, rättelse, tips, delmål, done + mp3 i base64), `phReply`/`phSay` (rösten, annars `speak()`), `phListen`
  (taligenkänning med text medan man pratar), `phUser`, `phHangUp` → `phGrade` (servern `phoneGrade`: poäng, rättelser,
  fraser; XP). Servern: `systemPhoneTurn`/`systemPhoneGrade`, rösten `phoneTTS` = Workers AI `@cf/deepgram/aura-2-es`
  (rösterna carina, diana, nestor, alvaro – spanska från Spanien) via en Workers AI-koppling som heter `AI`. Utan den
  svarar `tts` 501 och phoneTurn `voice: false` → webbläsarens röst.



## Provplanerare, Uttalsträning, Skrivuppgift, Steg för steg, matteverktyg och dialekter i Telefonsamtal (2026-12-17)
- **🗓 Provplaneraren** (planner.js, ny fil): visas bara i kalendern, under ett kommande prov (`plan.js` → `drawDay` anropar
  `prpPanel(ex, onChange)` före lärarpanelen). `prpBuild(ex)` räknar fram planen varje gång utifrån `examCards`/`examProgress`:
  dagar från idag till provdagen, plugg-dagar efter veckodagarna (`ex.planner.wd`, mån först), faser (lära in ~60 %, repetera,
  övningsprov på ~55 % och näst sista plugg-dagen, dagen före, vila, provdag), kortsvar per dag (steg kvar × 1,3 fördelat med
  vikter) och nya kort per dag. Uppgifter: practice (bockas av själv när dagens svar i provets konfig – `getDays()[dag].c[cfg].n`
  – når målet), test (`examHist` i provets konfig har ett prov idag), lesson (`tchGet(...).hist` idag), review, warm.
  Bockar för hand i `ex.planner.done[dag]` (synkas med "app.exams"). ⚙ = veckodagar och minuter per dag (varning om det inte
  hinns: `min × PRP_PER_MIN` svar). ▶ startar `practiceExam`, Provläget (`showExamSetup`) eller klassrummet (`tchGoClass`).
- **🎤 Uttalsträning** (pron.js, ny fil): ersätter MODES-läget "speak" (samma id, så dagens utmaningar och märken räknas).
  `showPron(deck)` = välj Ord (kortleken, `buildSession`, svaren räknas med `sess.answer(..., "speak")`), Meningar
  (`advSentFor`/`advSentFetch` från Äventyret + kort som redan är meningar) eller Svåra ljud (`PR_DRILLS` per språk).
  `prScore`: orden paras ihop med det som hördes (`prAlign`, dynamisk programmering), likhet per ord (kvadreras om den inte är
  1), bästa av upp till 5 alternativ från taligenkänningen. Rätt = minst 80 och inget ord under 0,5. `prBadLetters` stryker
  under bokstäverna som blev fel och `prSoundsIn` hittar tipsen i `PR_SOUNDS` (regex per språk). `prPlay` = serverns röst
  (`tts`, cachas) eller `speak()`, långsamt = 0,7. 🦉 Varför? = serverläget `pronTip` (Haiku).
- **📝 Skrivuppgift** (essay.js, ny fil, `MODES` med `noMath: true` – nytt filter i `showPracticeMenu`): `showEssay` (nivå i
  "app.essayLevel", förslag från serverläget `essayTasks` sparas i lsKey("essayTasks"), egen uppgift, "Fortsätt skriva" ur
  lsKey("essayDraft") – bara på enheten), `esWrite` (ordräknare, minst 30 % av målet för att lämna in, accenter, fraser),
  `esGrade` → serverläget `essayGrade` (Sonnet: betyg F–A, poäng, fyra delar 1–5, bra/bättre, rättelser, rättad text, bättre
  version, nästa betyg) → `esResult` (rättade texten med `sbDiff`). Bedömda texter i lsKey("essays") (12 senaste, synkas). XP
  efter betyget (`addBonusXP`).
- **🧮 Matteverktyg** (mathtools.js, ny fil): `ch.tools = { calc, graph }` på kapitlet. Slås på i kapitelformuläret
  (`showMathChapter` lindas in: `mtlChapterTools`; nytt kapitel → lsKey("mathToolsDraft"), `mathAnalyze` lindas in så att
  verktygen följer med och finns kvar när kapitlet analyseras om). `mathPlay` lindas in: `mtlMount` lägger `mtlPanel` i
  uppgiftsvyn och knappar i `.adv-top`. Stor skärm (≥ 1080 px): panelen till höger (`body.mtl-on`, `main` flyttas åt vänster),
  mobil: rutan ovanför foten och knappsatsen göms (`mtl-sheet-open`). `mtlCalc` räknar med mattemotorn (`mAst` + `mEval`,
  DEG/RAD, ANS, historik i "app.calcHist", bråk med `mtlFrac`, "till svaret" → `mathLive.field.set`). `mtlGraph` = SVG med
  rutnät, axlar, funktioner (`mtlParseFn`, samplas per pixel), punkter, linjer (k och m) och sträckor (längd), flytta/zooma/nyp,
  ångra, helskärm (`mtlFull`); läget sparas per kapitel i lsKey("mathGraph") (bara på enheten). `mtlSheet` = verktygen som en ruta
  (används i Steg för steg). CSS: lektionsvyns `.mp`-regler gäller nu `section.mp` (förut fick parenteser i matten, som också
  har klassen `mp`, den stora utfyllnaden längst ner).
- **📸 Steg för steg** (mathsteps.js, ny fil): knapp på mattens startsida (`mathHomeFill` lindas in). `showMathSteps` (foto via
  `photoShrink` och/eller text) → serverläget `mathSteps` (Sonnet med bild: uppgiften, steg med rubrik/ledtråd/uträkning,
  svar, kontroll, vanligt misstag; `similar` = en liknande uppgift) → `msShow` (ett steg i taget, 💡 ledtråd, Visa steget,
  Visa hela lösningen, `msSame` jämför svaret: samma tal i valfri ordning, avrundat räcker med decimaler; 6 XP, 2 om lösningen
  visades), fråga om lösningen (`aiChat`). Historik i lsKey("mathSteps") (15 senaste, utan bilder).
- **📞 Telefonsamtal på alla språk**: `PH_CONTACTS` har namn per språk (`names`) och röst som f1/f2/m1/m2, `PH_LANDS` = land,
  dialekt och ringsignal (England: dubbelsignal). `phVoiceOff` är per språk. Enhetens röst väljs med `phBrowserVoice` (rätt land
  först, naturliga röster, kvinna/man efter namnet) och `phSpeakBrowser`; saknas röst på språket varnar appen. `speak()` byter
  röst om den inte pratar konfigens språk, och `voiceScore` ger rätt land 20 poäng (dialekten går före). Mikrofonen: `continuous`,
  pausen "app.phonePrefs".pause (Kort 1,2 s / Mellan 2,2 s / Lång 3,6 s), `phArmPause`, `phFinishUtt`, omstart om igenkänningen
  slutar själv innan pausen är slut (`PH.utt` samlar texten, `phJoin` tar bort dubbletter från mobilen).
  Servern: `TTS_LANGS` (es: carina/diana/nestor/alvaro från Spanien, en: pandora/draco från Storbritannien, de/fr/it:
  Deepgram Aura-2-röster), `ttsCloudflare` (Workers AI), `ttsDeepgram` (Deepgrams API med hemligheten `DEEPGRAM_API_KEY`),
  `ttsMissing` (Workers AI-modeller som inte finns provas en gång), `PHONE_PLACE` (landet och språkbruket i prompten).
  Nya serverlägen: `essayTasks`, `essayGrade`, `mathSteps`, `pronTip`; `tts` fungerar för alla språk med röst.

## Smart import del 3, Kunskapsgalaxen del 2 och snabbare start (2026-12-20)
- **🧺 Korgen sparas** (inbox.js): IndexedDB-databasen `spanska-korg`, butiken `korg`. `korg|<konfig>` = { items (utan bild/PDF-data), queued, write (Skrivet nu, `IB_WRITE.log`), n, uid }, och varje bild/PDF för sig i `blob|<konfig>|<id>` (skrivs en gång, tas bort när den inte ligger i korgen längre). `ibKorgLoad()` läser den aktiva konfigens korg (en gång, `IB.cfgId`), `ibKorgSave()` sparar 300 ms senare (i ordning via `IB_DB.chain`, direkt när appen göms). `ibRemove(pred)` tar bort och sparar. Hemknappen visar "🧺 N delar i korgen". Korgen ingår inte i säkerhetskopian eller synken.
- **🔁 Försök igen** (inbox-run.js): en del som inte gick att läsa får `reads[i].failed`, `why` och `retry = ibRetryable(e)` (nätet, timeout, 401/429/5xx/529, konstigt svar, utloggad, inte delat dokument – inte Quizlet, 404 eller "ingen text"). `ibLeftovers` låter de som kan gå bättre ligga kvar i korgen med `it.fail = { why, at }` (röd rad i korgen). `ibRetryBox` på slutskärmen: "🔁 Försök igen (N delar)", "⏳ Kör när jag är online" och "✨ Läs om med AI:n" för delar som lästes utan AI (`aiFailed`, bara nya ord läggs till – resten "fanns redan"). Procenten räknas bara på det som gick att läsa. Felskärmen och "Hittade inga ord" har också Försök igen.
- **⏳ Offline-kö** (inbox.js): utan nät (men med AI kopplad) går Foto, Länk och Läroboken att lägga i korgen ("📶 Väntar på nät"). `ibNeedsNet(it)` = bild, länk, bok och löptext. `ibGo()` (Gör kort av allt) offline: allt behöver nät → `ibQueue()` (`IB.queued`); annars frågar den om det som går ska bli kort direkt (`ibRun(only)`) och resten vänta. `ibOnlineAgain()` vid `online` (och 2,5 s efter start): i Smart import startar importen själv, annars visas `ibNetPill()` ("📶 Online igen – Fortsätt"). Kort som görs offline kontrolleras senare av den vanliga kön (`processQueue`).
- **🌍 Fel språk?** (inbox-run.js): efter läsningen jämförs målspråkssidan (ämnen: båda sidor) med topp 1000-listorna + småord (`IB_LANG_FN`) i `ibLangDicts()`. `ibLangGuess` räknar bara rader med ord som finns i ett annat språk men inte i konfigens (minst 5 rader, hälften, högst 15 % bara konfigens språk). `ibLangCheck` frågar: allt på fel språk → byt till den konfigen (`ibSwitchTo`: byter konfig mitt i importen, vänder paren vid behov), skapa en ny språk-konfig, fortsätt ändå eller avbryt; bara vissa delar → lägg dem i den andra konfigens korg (`ibKorgMove`), hoppa över dem eller ta med allt. Svenska begrepp i en språk-konfig → byt till ett ämne.
- **🌌 Kunskapsgalaxen del 2** (galaxy.js): i en region (kategori) finns "🔴 Öva de röda (N)" (kunskap under 0,45, Smart pluggande med bara dem) och "🗂️ Gör kortlek" (`gxDeckDialog`: bara de röda eller hela regionen, namn, befintlig kortlek fylls på, länkade kopior via `src`). En prick har "🧠 Visa regionen". Veckans förändring: `gxWeekSnap` sparar hur grön varje region är en gång per dag (lsKey("gxWeek"), per kortlek, 15 dagar), `gxWeekDelta` jämför med för en vecka sedan → rutan "📈 Senaste veckan" (▲/▼ per region, tryck = gå dit) och små ▲/▼ på kategorierna.
- **⚡ Snabbare start** (sw.js, pager.js, app.js, index.html, style.css, mascot.js): service workern tar appens egna filer (listan `FILES`) direkt ur cachen – ingen fråga till servern för varje fil (förut väntade appen på nätet: med dåligt nät tog starten flera sekunder). En ny version kommer som en ny service worker (version.js ändras av publicera.bat), som hämtar allt; en fil som ger 404 hoppas över. När den tagit över laddas appen om direkt om den just startat eller du är på startsidan, annars när du går till startsidan eller lägger undan appen (`window.swUpdatePending`, toast). Laddningsskärmen göms när allt har laddats (förut väntade den på att sidorna bredvid ritats). Uppmätt med 4× långsammare processor: från ca 3,0 s till 1,0 s utan nät-fördröjning, från 4,4 s till 1,1 s med 300 ms fördröjning per fil.
- **🪶 Lätta animationer på svaga datorer**: `html.lite` sätts i index.html på mobilen och när datorn har högst 4 kärnor eller 4 GB minne. Samma regler som för mobilen (`@media (pointer: coarse)`) gäller då även med `html.lite …` (bläckfisken andas som helhet och rör ögon/öron i korta omgångar, inga glidande bakgrunder, inget frostat glas). `calmHome` (app.js): på startsidan pausas animationerna efter 15 s utan att du rört något (`html.calm`) – huvudtråden gick från ca 21 % till 2 %.
- **Städning**: borttaget oanvänt – `mcTermToks`, `mcHits`, `mcLcs`, `pickDistractors`, `tkHidden` (app.js), `chSoundOn` (chest.js), `ibSrc` (inbox.js), `mGivenTex` (mathcore.js), `showNotes` (notes.js), `skTag` (skin.js) och CSS för gamla Smart import-vyer (`.ib-wr-*`, `.ib-near-row/-cmp/-lead/-arrow/-new/-ok`, `.ib-cmp*`, `.ib-seg*`, `.ib-det-btn`). Rättat: bekräftelserutor syntes inte i galaxens helskärm (`body.gx-fs-open .cdlg-bg`).
- **Galaxen tydligare** (galaxy.js): varje prick är ett ord. Formen (hjärnan, galaxens armar och kärna) ritas som svagt grått dis (`drawDust`), molnet har inga extra prickar, bakgrundsstjärnorna är färre och svagare, signalerna längs trådarna mindre. Orden är större (`gxNodeR`) och ord du inte övat än har en vit ring i stället för att vara bleka.
- **🧮 Smart import i matte** (inbox-run.js `ibRunMath`, math.js `mathSaveAnalyzed`): i en mattekonfig läses allt i korgen som text (`ibMathText`: foton/PDF läses av, länkar hämtas) och varje del blir ett delkapitel med exempeluppgifter. Frågan "Vilket kapitel?" (nytt namn eller ett du har – då läggs delarna till och kapitlet analyseras om), sedan gör AI:n kartan (`mathMap`) precis som "Nytt kapitel". Slutskärmen: ▶ Börja öva / 🗺️ Visa kartan. Läroboken och Skriv själv döljs i matte.
- **↩️ Samma som förra gången**: Smart import sparar sista valet (lsKey("ibLast") = { dest, deck }) och visar det överst i frågan "Var vill du ha korten?".
- **🔍 Visa vad som hände**: `ibLog` skriver en dagbok under varje import (konfig, enhet, varje del med tid och resultat, varje AI-anrop i `ibChatJson` med tid eller fel, sortering, mål, krascher). Knappen 🔍 på slut-, fel- och "hittade inga ord"-skärmen visar den med "📋 Kopiera".
- **Djup i galaxen** (galaxy.js `gxDepth`): rubrikerna och ordnamnen är större och tydligare ju närmare de är, mindre och nästan osynliga när de ligger bakom. En regions djup räknas från var dess ord ligger (inte var rubriken sitter), och skalan går från den närmaste till den längsta regionen i bilden just nu. Närmast får plats först.
- **Zooma in på en region och långsam snurr** (galaxy.js): trycker du på en region (rubriken eller i listan) flyger kartan dit, vänder regionen framåt (`camTarget`, kortaste vägen) och zoomar in; resten tonas ner och knappen "← Hela hjärnan/galaxen/molnet" (`.gx-back`) tar dig tillbaka. Kartan snurrar sakta när du inte rört den på 1,5 s (hjärnan lite snabbare), mjukt igång, och står still när en region eller ett ord är valt.
- **Punkter skymmer varandra** (galaxy.js `render`): korten ritas bakifrån och framåt (`drawOrder`, sorterat på avstånd varje bild) som täta prickar med en mörk kant, så att en nära punkt döljer det som ligger bakom. Långt bort blir mörkare (inte genomskinligt). Glöden är svag och blandas inte längre upp till vitt. Nedtonade punkter (annan region/ej valt) är fortfarande genomskinliga.
- **Nära = större, bortre sidan går inte att trycka på** (galaxy.js): `gxDepthRange`/`gxNear` räknar ut hur nära varje punkt är (0 = längst bort, 1 = närmast, inom det som syns eller inom inzoomad region). `gxNodeR` gör punkten 0,45×–1,6× stor efter det. I `tapAt` hoppas punkter i bortre ~40 % över, så man måste snurra dem närmare först.
- **Större svensk ordlista** (`top1000/sv-extra.txt`, inbox-run.js `ibLangDicts`): vanliga svenska ord + ord från gymnasieämnena. Laddas bara när Smart import kollar språket (och ligger i appens cache). Böjningar (-en, -et, -er, -arna …) läggs till för ord på minst 4 bokstäver, men aldrig om formen är ett ord i ett annat språk. Svenska ämnesord inklistrade i Spanska-konfigen upptäcks nu.
- **⚡ Dagens utmaning** (daily.js `dcMarkDone`/`dcMaybeOffer`/`dcDialog`): `showDone` och Smart pluggandets slutskärm markerar att en övning är klar (`lsKey("dcPend")`). När startsidan ritas väntar appen 1 s och frågar om du vill öva de 5 svåraste orden (`dcHardest`: övade, inte inlärda, lägst nivå/flest fel). "Nej" är låst den första sekunden. En gång per dag och konfig (`lsKey("dcAsked")`). Ja → flashcards med de orden.
- **🔴 Kortlek med de svåraste orden** (decks.js `klHardButton`/`klMakeHardDeck`): knapp i en kortlek, i Mina kort och under "av korten kan du" i Smart pluggande. Tar bara ord som är övade (`seen > 0`) och inte inlärda (`box < KNOWN_BOX`), svårast först, och skapar/fyller leken "<namn> – svåraste orden" (röd). Knappen visas inte i själva svår-leken.
- **Snabbare karta på svaga telefoner** (galaxy.js `gxLite`): i `html.lite` eller när ritningen är långsam: lägre upplösning från start (dprCap 1,25), glöd bara på de närmaste punkterna (även när det är många ord i vanligt läge), halva diset, kontur i stället för suddig skugga på rubriker, inget teckenavstånd, färre signaler. Ca 25 % fler bilder/s på 4× långsammare CPU.
- **Dra-riktningen i 3D-kartan** (galaxy.js `pointermove`): yaw och pitch ändras nu med minus dx/dy (och snurren efter ett svep likaså), så att den sida som är vänd mot dig följer fingret/musen – både åt sidan och uppåt/neråt.
- **Trycka på rätt punkt** (galaxy.js `tapAt`): varje bild sparar hur stor varje punkt ritades (`drawnR`). Ett tryck väljer 1) den främsta punkten exakt under fingret, 2) annars den främsta inom 5 px (2 px med mus), 3) annars en regionrubrik, 4) annars närmaste punkt inom fingerbredd (24 px), men inte på bortre sidan (utom inzoomat). Trycket räknas där fingret sattes ner, och kartan vrids inte förrän fingret rört sig 11 px (5 px med mus), så ett darrigt tryck blir ett tryck. Test: 24/25 och 25/25 rätt (t_tap2).
- **Smart import: stegraden** (inbox.js `ibStepsEl`/`ibStepsSet`, inbox-run.js `S.steps`): "Lägg i korgen → Gör kort (Gör uppgifter i matte) → Klart!" överst på sidan och i importfönstret. Steget du är på lyser med en snurrande ring och puls; ett klart steg blir grönt med en bock som poppar och gnistor; linjen fylls med ett ljus som åker fram, och linjen till nästa steg "laddar" (rörliga streck). Under stegen står t.ex. "3 saker", "Läser…/Sorterar…/Kollar…", "Korten är sparade". Gick det inte blir steget rött med ett kryss. `html.lite` och "minska rörelse" stänger av de rörliga delarna. OBS: klassen `.hint` finns redan globalt (position: absolute) – därför heter knapparnas glöd `.ib-hinting`.
- **Smart import: maskoten visar vägen** (`ibGuideEl`): tom korg → maskoten står ovanför knapparna och pekar ner ("Börja här nere!"), och knapparna lyser upp en i taget. Något i korgen → maskoten under korgen pekar ner på "Gör kort av allt".
- **Smart import: vardagligare ord**: "del/delar" → "sak/saker", "🧪 Experimentell" → "✨ Ny", "kom med" → "fick du med", "Alla begrepp i materialet kom med" → "Allt kom med – inget ord missades", "fanns redan" → "hade du redan", "Kontrollerar" → "Kollar", "konfig" → språk/ämne ("Vill du byta språk eller ämne?", "Skapa Engelska i appen"), "verbtips" → "tips om verb", "ifyllda" → "fick svaret ifyllt".
- **📖 Läsförståelse** (reading.js, lasning/{es,en,de,fr,it,pt}.json, `tpl-read`): Öva → Läsförståelse (bara språk, `MODES` med `noDeck`). 90 färdiga texter: 3 per nivå (A1, A2, B1, B2, C1) för varje språk, med 4 frågor (flerval + sant/falskt, på svenska), förklaring och ordlista (`w` = ordet som det står, `base`, `sv`). Filerna förladdas inte – de sparas i cachen första gången (network-first i sw.js). Tryck på ett ord → bubbla med översättning (`rdLookup`: textens ordlista → dina kort → topp 1000 → `aiCheck` → `freeTranslate`) och "＋ Lägg till kort". Frågorna rättas direkt (alternativen blandas, sant/falskt står kvar), resultatet i `lsKey("readDone")`, XP 2 per rätt + 5 om alla rätt, och "Lägg till N ord du tryckte på". "✨ Skriv en ny text på <nivå>" (valfritt ämne) → worker-läget `readGen`; gammal worker ("Inget ord") → samma fråga till `chat` (web: false) och JSON ur svaret. Egna texter i `lsKey("readGen")` (högst 40). Nivån i `lsKey("readLevel")` (förval = äventyrets nivå). Kontrollskript: /tmp/sp/check_read.py (alla glosor finns i texten, svaren pekar rätt).
- **🗣️ Prata med läraren (beta)** (talk.js): knappen finns i klassrummet bredvid Generalrepetition (`tkLobbyRow`, bara språk med AI). Klassrumsscenen utan HUD (`tchScene({})`) + egen ✕/rubrik. Startsidan: nivå (Lätt/Mellan/Svår) och ämne, sparas i "app.talkPrefs". Varje replik: worker-läget `tutorTurn` (lärarens replik, svenska, rättelse `fix` + `better`, `praise`, `hint`, högst ett nytt ord i `newWords`, rösten om servern har den). Tavlan: "Du: …", ✏️ rättelsen i rosa, lärarens replik, svenskan (Svår: "Visa på svenska") och nya ord som går att spara (☆). Mikrofon (taligenkänning, skickar efter 1,7 s tystnad) eller skriv. 💡 Tips fyller i ett förslag. 🏁 Avsluta: sammanfattning, rättelserna, nya ord och XP (3 per replik + beröm, högst 30). Gammal worker → `phoneTurn` med läraren som "personen". `klViewChange` stänger mikrofon och röst när man lämnar.
- **🔤 Grammatikplattformar i Äventyret** (adventure.js `ADV_GRAMMAR`, `advRuleShow`): i "Fler plattformar" väljer man (språk) 📚 Ord och fraser (som förut) eller 🔤 Grammatik: ett moment ur listan för språket (t.ex. Preteritum) eller ett eget, plus nivå. `advGen` får `grammar` → workern gör 3 kapitel (regel + vanligaste oregelbundna + blandat i meningar) med `rule` och `table` per kapitel. Plattformen får `kind: "grammar"` och räknas inte i den jämna svårighetskurvan (`advNextStep`). Bannern: "🔤 GRAMMATIK · nivå". Kapitelrubriken har "📘 Regeln", och första lektionen i ett kapitel visar regeln först ("Jag fattar – kör!"). Gammal worker: grammatiken skickas också som område, så det blir en ordplattform om momentet.
- **📷 Fota och översätt (beta)** (snap.js, `tpl-snap`): knapp under Smart import på startsidan (`snapHomeBtn`, anropas från `ibHomeIcon`; bara språk). Ta ett foto (`capture=environment`) eller välj en bild → `photoShrink` → worker-läget `ocr` → texten med ord som går att trycka på (samma `rdWords`/`rdTap` som Läsförståelse) → översättning och "＋ Lägg till kort". "🌐 Översätt allt" (högst 700 tecken, `aiCheck`/`freeTranslate`) och "📒 Spara orden du tryckt på". Inget sparas utom korten.
- **worker.js**: nya lägen `tutorTurn`, `readGen` och grammatik i `advGen` (fältet `grammar`). Appen har reserv för alla tre om workern inte är uppdaterad.

## 🧪 Färgglad Test – sammanslagningar att prova (2026-12-21)
Ny startsida under Tema → Startsida: **Färgglad 🧪 Test** (`app.homeTpl` = `fargtest`, fargtest.js + `tpl-tst`). Den är en kopia av Färgglad: `homeTpl`/`fgOn`/`fgApplyRoot` skrivs om så att testet får `data-home="farg"` (samma utseende) och `data-home-test="1"`. Allt nytt ligger bakom `tstOn()` (`tstLive()` = testet och inte matte), så vanliga Färgglad, Klassisk och Widgets är oförändrade och går att jämföra. Favoriterna delas; testets egna (`FG_FN.tsmart/thard/tprogress`, `tst: true`) döljs i vanliga Färgglad (`fgFavs` med `tstFavHide`). Överst på startsidan: "🧪 Testversion · Vad är nytt?" (listan med nummer och "Visa ›", och "Byt till vanliga Färgglad"). När testet är bra: flytta in det i vanliga Färgglad och ta bort fargtest.js (+ CSS-blocket "🧪 Färgglad Test" i slutet av style.css, `tpl-tst` och raden i sw.js).
- **1 + 7 Smart import för allt**: Mina kort har "✨ Lägg in material" (`tstImportButton`, öppnar `showInbox(true)` och ⌂ leder tillbaka via `tstOpenInbox(back)`/`tstIbBack`); Foto, Läroboken och "Importera flashcards från text" göms (`.mycards.tst-on`). En kortleks import-sida har samma knapp i stället för "Från text" och "Från bild eller PDF" – Smart import föreslår då kortlekens namn på slutet (`ibGuessName` med `tstIbDeck`, raden "Till kortleken …"). `ibOn()` är alltid sann i testet (toggeln i Inställningar göms). Fota och översätt är en ruta i Smart import (`IB_SRC` id `snap`, `show: tstOn && isLanguage`) och knappen på startsidan göms. I Färgglads "Lägga till ord" ersätter "Lägg in material" "Från läroboken".
- **2 Kategorier → kortlekar**: kategorivalet i Mina kort, kategori-etiketten på korten, kategorin i redigeringen och "📁 Kategori…" i markeringsläget göms, och listan visar alltid alla kort (`listCat = "all"`, nya kort utan kategori). Under Kortlekar (`tstKortlekar`): "Dina kategorier kan bli kortlekar" → bladet visar vad som blir kortlek/underlek, laddar ner en säkerhetskopia först (`backupDownload("-fore-kortlekar")`, på som standard) och `tstConvert` skapar lekar med `fromCat` och kopior av korten **med nivå och statistik**. Kategorierna och Mina kort ändras inte. `lsKey("tstCatConv")` = { decks, cards } som skapats → "↩️ Ångra" (`tstUndoConvert`: tar bort kopiorna, och lekarna om de är tomma). Nya kort i en kategori senare → "N nya kort … Lägg in dem". Lekar från kategorier får 📁 i namnet. I markeringsläget utan kortlekar finns "🗂️ Ny kortlek". Äventyret grupperar fortfarande efter kategorierna (i bakgrunden).
- **3 + 4 Öva-menyn i grupper** (`showPracticeMenu` lindas, `tstGroupMenu`): Kort (Dagens repetition, Flashcards, Flerval, Memory, Kortspel), Skriva (Skrivförhör, Meningsbyggare, Verbböjning, Skrivuppgift), Prata och lyssna (Uttalsträning, Telefonsamtal), Läsa (Läsförståelse) och "Mer" för nya lägen utan grupp. Knapparna flyttas in i `.tst-pmg` (allt ligger kvar i `#pmGrid`, så röstläget och stjärnorna fungerar). Svårt läge och Lyssna och skriv göms i `.tst-hold` och blir val i korten: Flashcards "Vanligt | Svårt", Skrivförhör "Läs | Lyssna" (`tstVariantCard`, sparas i "app.tstVar"; kortet byter färg, ikon och text). Favoriter till Svårt läge och Lyssna fungerar fortfarande (de dolda knapparna klickas). 4: den gamla Uttal-övningen var redan ersatt av Uttalsträning; i testet säger märket "20 rätt i Uttalsträning".
- **6 🔴 Svåra ord** (`showTstHard`, vyn `tst-hard`): samma regel överallt i testet – övade men inte inlärda, svårast först (`klHardList`). Snabbrunda (5 svåraste), Öva alla (Öva-menyn), Gör en kortlek (`klMakeHardDeck`), Visa i Mina kort (filtret 🔴 Svåra, som i testet använder samma regel – `filteredCards` lindas), listan med nivå och fel, och kortlekar med svåra ord. Finns bara överst i Öva-menyn (alla kort). I Mina kort göms "Vill du göra en kortlek med de svåraste orden?".
- **8 ⋯ i Mina kort** (`tstMore`): knappen bredvid sökrutan öppnar Markera kort, Hitta dubletter, Städa korten, Provkoll och Papperskorg (antal på knappen). De gamla knapparna göms men finns kvar (menyn klickar dem).
- **9 📈 Framsteg** (`tstProgressCard`, panelen `tprogress`): kortet ersätter etiketterna Nivå/Dagsmål/Dagar i rad – ring med XP till nästa nivå, dagsmål, streak (lågan) och plugg-tid idag, röd prick när en daglig belöning väntar. Panelen: nivå, XP-stapel, kort övade/fullt inlärda/dagar i rad/bästa streak, och raderna Dagsmål, Dagliga belöningar, Plugg-tid, Märken och statistik, Veckoligan och Kistor. Märken och Plugg-tid är borta från "Andra funktioner" (`TST_FN_DROP`); kistan sitter kvar uppe till höger.
- **11 ⚙ på övningarna** (`tstGear`, `tstModeSettings`): kugghjulet på Flashcards (läge, riktning, riktning i Svårt läge), Flerval och Skrivförhör (riktning – samma `lsKey("dir")` som förut, Skrivförhör även läge och 🎙️ röstläge med mikrofonfrågan) och Memory (visningstid). I Inställningar göms Flashcards, Memory, Övningsriktning, röstläget och Smart import-toggeln, och en ruta förklarar var de finns nu.
- **Inga dubbla genvägar** (`TST_GROUP_HIDE`): startsidan har bara Framsteg, Öva, Lägga till ord, Kalender (direkt till kalendern – provplaneringen ligger där). "Andra funktioner" är också borta (prylar, byt ämne, tema, inställningar och uppdatera nås från garderoben, ☰ och ⚙). "Plugga till prov" (Provplanering, Provläge, Provkoll, Svåra ord) och "Spela och tävla" (Äventyr, Veckoligan, Memory, Kasinot, Kistor) är borta, eftersom allt redan finns i Öva, Kalendern, Mina kort (⋯) eller Framsteg. Smart import-knappen längst ner göms (den finns som "Lägg in material"). Favoriterna fungerar som förut.
- **🏆 Veckoligan under Öva** (`tstLigaBtn`, samma knapp som `lgHome`): egen knapp på testets startsida direkt under Öva (tills vidare). Raden i Framsteg är borta, och `fn:liga` tas bort ur favoriterna en gång (`tstLigaFavFix`, flaggan "app.tstLigaFav").
- **Inga stjärnor**: i testet göms alla ☆ (`html[data-home-test] .fg-star`) och raden Dina favoriter/tipset tas bort. `app.favs` ändras inte, så favoriterna syns i vanliga Färgglad.
- **Lägga till ord och Kalender som två rutor** (`tstTiles`, prototyp B med rivkalendern från D i designytan "Färgglad Test – knapp-prototyper"): två höga rutor bredvid varandra. Lägga till ord: en kortlek som solfjäder med ditt senaste korta ord, ett gult plus och antal kort/kortlekar → listan Lägga till ord. Kalender: vit med orange kant, en rivkalender med dagens månad, datum och veckodag, och "Prov om N dagar" (`fgNextExam`/`daysUntil`) eller "Inga prov inlagda" → kalendern.
- **Inget om läroboken i appen** (2026-12-21): nya Spanska-konfigar får ingen förifylld kategori längre. Den gamla tomma kategorin tas bort en gång (`app.noBookCat`) om inga kort ligger i den – egna importer rörs inte. I testet är raden Färdiga övningslekar borta ur Lägga till ord (lekarna finns kvar i Smart import och Äventyret).
- **Framsteg-sidan som bento-rutor** (`tstProgressPanel`, prototyp H med nivåstigen från F, ersätter raderna ovan): nivåstigen (`tstLevelPath`: fyra nivåer, din lyser, gul linje = XP på väg till nästa), streak, Dagsmål (ändra), Belöning (`dailyOpen`), Plugg-tid med sju dagar (`studyTimeDialog` direkt), Märken och antal kort. Rutor med kant nertill går att trycka på, platta rutor visar bara siffror.
- **Dagsmål i kort ELLER minuter** (app.js `goalUnit`/`getGoalMin`/`goalInfo`/`goalLabel`, sparas i "app.goalUnit" och "app.goalMin"): gäller hela appen (bläckfisken, äventyret, matte, widgets, Färgglad, Inställningar). `goalInfo()` ger { unit, goal, n, done, left, frac, text } – använd den i stället för `getGoal()`/`todayCount()`. Rutan med valet Kort/Tid och reglaget är `goalDialog` (fargtest.js – flytta den om filen tas bort). Tidsmålet firas av `studyGoalCheck` (studytime.js) mitt i övningen, kortmålet av svaret som förut. Högst en gång per dag (`goalHit`).
- **Märken utan grafer** (testet): `showAch` lindas och XP-kursen och plugg-tiden tas bort. XP-grafen öppnas från nivårutan (`tstXpDialog`), plugg-tiden från sin ruta.
- Märken i testet har "🏠 Tillbaka" överst (`.tst-achhead`, sitter fast vid skroll). När dagsmålsrutan stängs uppdateras bara målrutan och pratbubblan (`tstGoalClosed`), inte hela sidan.
- Framsteg-kortet på startsidan (prototyp L): `tstLevelPath(N, true)` = mini-stigen, med dagsmål, streak och tid som piller. Mörkgrå bakgrund (`--stig-bg`) här och på nivårutan inne i Framsteg.
- **📷 Fota och översätt 3** (snap.js, worker-läget `snapLines`): `snapPick` → `snapCrop` (fyra kanter + hörn, `SN.crop` i andelar) → `snapCut` (utsnittet ur originalbilden, upprätat av `snapSkew`, högst 2200 px) → `snapRead`. **Appen hittar raderna själv**: `snapMask` (bläck mot omgivningen, mörkt och ljust) → `snapLines` (bitar kedjas till rader, `snapCurve` = böjd grundlinje, `snapOrder` = läsordning) → `snapSheets` (uträtade, numrerade remsor). Workern får fotot + remsorna och svarar `{ blocks: [{ lines: [{ n, t }], sv }], skip, extra, cut }` (`parseSnapLines`) – aldrig koordinater. `snapRedo`/`snapMerge` frågar en gång till om missade rader. `snapLayout` lägger texten på raderna och märker osäkra stycken (`unsure`): de lämnas orörda på den svenska bilden och visas under "Övrig text". `snapErase` målar över bara bokstäverna med pappret bakom. `snapPicEl` = bild + textlager, `snapFull` = helskärm, markerad text: `.sn-sel`. Listor: `snapItems` delar punkter, `snapColumns` ger gemensam vänsterkant och skriver punkten/siffran för sig (`mark`, `mx`, `tx`). `snapTouch` = egen markering med fingret (`SNM`), två fingrar bläddrar. Beskärningen zoomar mot ramen (`fit` i `snapCrop`). Utan läget i workern (eller om inga rader hittas) används `ocr` + `snapShow`.

- **🗂️ Alla mina kort** (fargtest.js, bara testet): `tstAllPage` bygger om vyn `kl` (sök i allt, Mina ord överst, kortlekarna under). `tstMineView`/`tstMineMarks` = Mina ord (vyn `mycards`) med färgprickar (`.tst-dots`) och raden om kort som bara finns i lekar (`tstOnlyInDecks`). `drawKlCardList` frågar "bara ur leken / överallt". `el`/`toast`/`tstNames` byter texten Mina kort → Mina ord i testet. Lagringen är oförändrad (`cards` och `klcards`).

- Kalendern: anteckningen ligger i `#calNote` direkt under månaden (plan.js). Fota och översätt finns bara som ruta i Smart import (`beta: true` i `IB_SRC`), i alla teman – knappen på startsidan är borttagen.

## Färgglad är originaltemat (2026-12-22)
- Testversionen blev originalet. `homeTpl()` (fargtest.js) ger `farg` för alla som inte sparat `classic` eller `widgets` (även gamla `fargtest`). Gamla Färgglad går inte att välja; fargglad.js är kvar som grund.
- Uppdatera appen finns i Inställningar (`#btnSetUpdate`). Veckoligan ligger längst ner på startsidan.
- Äventyr: varje kortlek är en egen del sist på stigen (`u.deck`, `advDeckItems`), alltid öppen och utan att låsa andra delar. Lekar som gjorts av en kategori hoppas över så länge kategorin finns.
- Färdiga lekar visas inte i Smart import i Färgglad (delarna i Äventyr är kvar).

## Konton, nivåer och tak (2026-12-22)
**Sätta upp (en gång):** Cloudflare → Storage & databases → D1 SQL database → Create Database (till exempel `spanska`). Öppna sedan workern → Bindings → Add binding → D1 database, Variable name `DB`, välj databasen. Klistra in `ai-worker/worker.js` och tryck Deploy. Tabellerna skapas av sig själva.
Utan databasen, eller innan ägaren har skapat sitt konto, gäller den gamla delade inloggningen (`LOGIN_PASSWORD`).

- **Ägaren**: den som är inloggad på det delade kontot får frågan "Dags för ett eget konto" (`ktOffer`, även ⚙ → Skapa eget konto). `claim` i workern kopierar KV-nyckeln `state` till `kopia:<tid>`, lägger datan i D1 och gör kontot till ägare. Sedan slutar den gamla inloggningen att gälla (KV-nyckeln `konton` skyddar om databasen skulle kopplas bort).
- **Nya konton** kräver en inbjudningskod (⚙ → Hantera konton). Länken `…/#kod=ABCD-2345` fyller i koden. Koden bestämmer nivån, Basic eller Premium.
- **Lösenord**: appen räknar om lösenordet till en nyckel (PBKDF2, 600 000 varv, användarnamnet som salt). Workern sparar bara ett saltat SHA-256 av nyckeln. Enheternas inloggning sparas som SHA-256. Fel lösenord: 10 per kvart från samma nät, 40 per kvart mot ett konto. Återställningskoden fungerar även då.
- **Återställningskod** (16 tecken) visas en gång när kontot skapas och byts när lösenordet byts. Ägaren kan ge någon en ny kod. Tappar ägaren både lösenord och kod: lägg in hemligheten `ADMIN_RESET` (minst 12 tecken) i Cloudflare, använd den som återställningskod för ägarkontot och ta sedan bort hemligheten.
- **Nivån** sitter på kontot och sätts av workern (`gate`). Appens `cfg.tier` gäller bara för ägaren, som kan prova båda.
- **Tak per vecka** (nya på måndag, svensk tid): Basic 20 foton, 10 importer, 3 prov. Premium 100, 40, 15. Ägaren har inga veckotak. Ändras i ⚙ → AI och kostnad → Gränser och pris (`granser.js`). Appen skickar ett id per foto, import och prov (`aiJob`), så att alla AI-anrop för samma foto räknas som ett. Går det första anropet fel räknas det inte.
- **Kostnadstak per vecka** i dollar, ändras på samma sida: ett för varje Basic-konto ($0.50), ett för varje Premium-konto ($5) och ett för hela appen ($13, ett gammalt dagstak i kronor görs om till sju dagar). Priset per vecka är bara till för uträkningen där. Styckpriserna i uträkningen är uppskattningar (`UNIT`) tills minst fem foton, importer eller prov har gjorts på nivån. Vanliga konton ser procent (`ktMeter`), ägaren ser dollar. En vanlig kostnad reserveras innan varje fråga (`HOLD`) och rättas efteråt (`settle`), och ett konto får bara ha några tunga frågor igång samtidigt (tabellen `busy`, högst tre PDF:er). Taket räknas alltså i efterhand: en enda stor PDF kan kosta flera kronor, så veckan kan sluta en bit över taket. Månadsgränsen i Claude Console är det yttersta stoppet. När taket är nått vilar Claude till måndag, men gratismodellerna fortsätter svara på ord, chatt och korta rättningar.
- **När en gräns är nådd** visas en popup i alla lägen (`aigrans.js`, körs från `fetchJson` när servern svarar med koden `limit`): uppgradera till Premium eller vänta. Uppgradering visas bara för Basic och inte när hela appens tak är nått. Högst en gång per tio minuter i samma läge, aldrig medan ett prov skrivs.
- **Datan** ligger i D1 (`heads` + `parts`, delad i bitar) med versionsnummer, så att två enheter aldrig skriver över varandra. En kopia per dygn finns kvar och kan laddas ner på kontosidan. D1 har också Time Travel (7 dagar bakåt).
- **På enheten**: `sync.token`, `sync.me`, `sync.owner` (vems data som ligger här), `sync.base` + `sync.ver` (det senast synkade och vilken version). Loggar någon annan in byts allt ut (`ktAdopt`), och finns det osparade ändringar från den förra personen frågar appen först. Vid utloggning töms enheten (`ktWipe`), men tema och ljud är kvar. `sync.fresh` = ny enhet där den första hämtningen inte gick än (då vinner kontot över appens startvärden).
- **Två fönster**: byter ett fönster konto slutar det andra spara och laddas om (`ktOtherOwner`). Med samma konto läser det andra fönstret in ändringarna (`tabRefresh`).
- **Fel databas**: är databasen tom fast ägaren har flyttat svarar workern 503 i stället för att öppna den gamla inloggningen. Ska du börja om från början tar du bort nyckeln `konton` ur KV.
- **🔗 Dela kortlekar** (`dela.js`, tabellen `shares`): en kortlek och dess underlekar delas med fem siffror som gäller 1 eller 10 minuter. Bara korten följer med, inte framstegen. Mottagaren får en egen kopia. Ett konto har en kod i taget och får gissa fel 10 gånger per kvart. Ingen AI används.
- **💬 Feedback** (`feedback.js`, tabellen `feedback`, ⚙ → Feedback): alla konton kan skriva ett problem eller en idé och ser bara sina egna. Ägaren ser allas, kan svara, bocka av, ta bort och kopiera alla öppna till Claude. Appversion, enhet, senaste sida och senaste felet följer med och visas för den som skriver. Olästa syns som en siffra på ⚙ (`fb` i svaret på `pull`). Högst 20 meddelanden per dygn och konto.
- **Gå tillbaka**: `ai-worker/worker-fore-konton.js` är workern från före kontona. Den använder datan som fanns när ägarkontot skapades, så det som har hänt sedan dess finns bara i D1.
- **🧠 Färdig hjärnkarta** (hjarnkarta.js, ny fil): de 1000 vanligaste orden i alla sex språken har en färdig del av hjärnan och färdiga trådar (`HK_TEXT`, går på den svenska sidan: `hkFind`, `hkCat`, `hkLinks`), så de kostar ingen AI. `gxData` tar kartan före AI-cachen och `HK_SAME` ger samma namn på samma del. För andra kort frågar appen alltid först (`hkAsk`: vad som görs och ungefär hur många procent av veckan). Frågan kommer av sig själv vid minst 10 osorterade kort och efter ett nej först när 20 till har kommit (lsKey("gxNo")). Sambandssökningen i Smart pluggande startar bara när man trycker. Workern: `brain: true` → Haiku på alla nivåer, `graph` → Haiku i Basic, båda bokförs som "hjarna". Ändras ordlistorna måste HK_TEXT få de nya orden.
- **📗 Ordbanken** (ordbank.js + ordbank/es.txt, nya filer): cirka 4 700 spanska ord utöver de 1000 vanligaste (ordet, ordklass, svenska). `ordbFill` ger den andra sidan av ett ord och `ordbMatch` ser om ett kort stämmer. Används av `aiCheck`, `freeTranslate`, `rdLookup` och `ibQuality` innan AI:n frågas. Orden går inte att lägga till i Mina kort därifrån. Är något oklart svarar banken inte, och då frågas AI:n. Fler språk: lägg till filen och språket i `ORDB_LANGS`.
- **📗 Kända ord** (kanda.js, ny fil): `kwKnown`/`kwMatch` ser om ett kort stämmer med de 1000 vanligaste orden (artikel och bestämd form för spanska), och då hoppar `aiCheck` och `ibQuality` över AI:n. Ord från Topp 1000 kontrolleras aldrig. `kwSentences` ger färdiga exempelmeningar till Äventyr och Uttalsträning (top1000/es-meningar.txt, `ord>mening med *ordet*>svenska`), och luriga alternativ plockas ur de andra meningarna. Byts ordlistan es.txt måste meningsfilen få samma ord. `sameAsFacit`: exakt som facit rättas i appen (aiGrade, voAiGrade, examAutoGrade).
- **📥 Stora importer frågar först** (inbox-run.js `ibAskCost`, `ibCost`, `IB_BIG`): från 5 % av veckan, 8 inskannade sidor eller när den inte får plats. Stapeln visar använt (grönt) och importen (randigt).
- **Avläsning i Basic** (worker `ocrHaiku`): Haiku läser foton och inskannade PDF:er och märker osäkra ord med [?]. Sonnet rättar bara de raderna, eller läser allt om svaret är avklippt, saknar ord eller är för osäkert.
- **🔄 Löpande vecka** (worker, tabellen `quota`, schema 4): ett kontos tak (dollar, foton, importer, prov) är ett saldo som fylls på med en sjundedel varje natt svensk tid, högst till en hel vecka. `quotaAdd` räknar fram raden och drar av i samma transaktion, `quotaLeft`/`usdNights` säger när nästa kommer (`me.more`). Sänks ett tak eller en nivå behålls samma andel (`quotaScale`). Statistiken och taket för hela appen (`weekUsd`) går per kalendervecka. **Priset ska aldrig påverkas av saldot:** man betalar samma pris varje vecka.
- **🌙 Mörkt är originalet** (index.html, onboard.js `obLook`): enhetens ljusa/mörka läge används inte längre (det fick appen att byta utseende vid omladdning). Startguiden frågar mörkt eller ljust i steg 2, och en enhet som redan är förbi guiden får frågan en gång (`obLookAsk`). Guiden frågar inte längre om startsidans stil: alla börjar med Färgglad.
- **Var valet sparas** (`setTheme` i app.js, läses i index.html): `app.look` = tiden * 2, plus 1 för mörkt. Den synkas med kontot, och det senaste valet vinner. `app.theme` och kakan `spanska_theme` finns bara på enheten. En kaka utan tid är från en äldre version och gäller bara om inget annat finns.
- **Konfig heter Ämne** i allt som syns. I koden heter det fortfarande config/cfg.

### Färgglad har nytt utseende (Y8)
Startsidans knappar har alla samma färg (mörkgrå i mörkt läge, vita i ljust). Färgen finns i ikonerna och rubrikerna: Nivå gul, Öva grön, Alla mina kort blå, Smart import regnbåge, Kalender röd ikon. Ligan får färgen på den liga man är i (`LG_DIVS` i `league.js`). Ikonerna ritas av `Y8_IC` i `fargtest.js`, färgerna står sist i `style.css` under "Färgglad (Y8)".

### 🧪 Beta (`konto.js`: `BETAS`, `showBeta`)
⚙ → Beta syns bara på ägarens konto (`ktAdmin()`). Klassrummet ligger där (`showClassroom` i `teacher.js`) och är borta från svepet, startsidans pratbubbla, kalendern, provplaneraren, Provläget och widgets. `TCH_BETA = false` i `teacher.js` tar tillbaka allt. Chattens hjälptext nämner klassrummet bara för ägaren (`chatGuide`).

### 📗 Exempelmeningar för alla sex språken (`top1000/<språk>-meningar.txt`, `kanda.js`)
1 000 meningar per språk (en per ord i topplistan) med svensk översättning: `ordet>meningen med *ordet som övas*>översättningen`. Används i Äventyret och Uttalsträning utan AI. `kwFits` ser till att fel alternativ passar det som står före luckan (l'/le, a/an), `kwForm` väljer alternativ med samma ändelse, `kwKeepCase` behåller stor bokstav på tyska substantiv och `KW_AMB2` är ord med flera betydelser som bara får sin egen mening. Stjärnorna måste stå runt ett enda ord.

## 🔤 Verbtränare (2026-12-23)
`verbtran.js` + `verb/<språk>.json` (es, en, de, fr, it, pt). Ersätter Verbböjning och har samma id i MODES (`verbs`), så favoriter, märket Böjningskung och startguiden fungerar som förut. `MODES[].show(cfg)` avgör om en övning visas i Öva.
- **Data**: 120–140 verb per språk, 8–12 tider, färdiga former (ingen AI). Byggs av `verktyg/verb/bygg.js` (ligger bredvid app-mappen, inte i appen): en motor per språk (`es.js`, `en.js` …) + undantag + `sv.js` (svenska former). Kör `node bygg.js ../../app/verb`. Lägg till ett verb i listan `V` i språkets fil, längst fram = vanligast (de 40 första är gruppen Vanligaste).
- **Format**: `v[].f[tid]` = former per person med `;` emellan, `/` = också rätt, `{o|a}` = han/hon-form (andato/a). `v[].n` = koder till regeltexterna i `n`. `t[]` = tiderna med användning, hur de bildas, ändelser, signalord och undantag.
- **Sparas** i `lsKey("vt")`: `b["hablar|pres"] = "01-3--"` (en siffra per person, 0–5) och `o` = senaste valen. Det som övats i gamla Verbböjning (`stats.vbox`) följer med första gången.
- `vtPick` väljer det du kan sämst och sprider på tider och verb, `vtWrong` gör felsvar (regelbunden form, fel person, fel tid, fel hjälpverb), `vtCheck` rättar (person före formen, engelska kortformer och alla godkända varianter räknas; bara accent fel = "Nästan").

## 🧪 Temat Labb (2026-12-23)
Ett extra tema att prova: hela appen i samma stil som Färgglads startsida (Y8). De andra temana är kvar som de var. Välj under ⚙ → Tema → Startsida → Labb. Sparas som `app.homeTpl = "labb"`.
- **`labb.js`**: sätter `data-labb` på `<html>` (i `fgApplyRoot`). `homeTpl()` svarar fortfarande `"farg"`, så all kod som gäller Färgglad gäller även Labb. Knapptemana (`skin.js`) är av, men mätningen av knapparnas färg är på: `data-sk="1"` + `data-skb` (0–7) blir ikonens och rubrikens färg (`--lc`) i `labb.css`.
- **Emojis → ikoner**: `lbWalk` + en MutationObserver lägger `<span class="lb-i"><svg>…</svg><span class="lb-t">emoji</span></span>` runt emojis som finns i `LB_EMO` (`labb-ikoner.js`). `textContent` är oförändrad. Text som användaren eller AI:n skrivit hoppas över (`LB_SKIP`). Nya ikoner läggs i `LB_IC` (24×24, två toner).
- **`labb.css`**: allt ligger under `html[data-labb]`. Lägger du till en ny ruta med egen färg i appen: ge den `background: var(--card)` där, annars sticker den ut. Knappar i en ruta har `--lb-btn`, flytande saker `--y-float`, fält `--field`.
- **Inställningarna** blir block (`lbGroups` ger raderna `lb-row lb-first lb-last`). Titeln i toppraden krymper om den inte får plats (`lbFit`).
- **Mobil**: anteckningarna till vänster och chatten till höger längst ner, `#view` har mindre tomrum. **Liggande mobil** (`max-height: 480px`): matten visar frågan till vänster och knappsatsen till höger, samtalet har allt i en rad, chatten och anteckningarna använder hela höjden.
- **Ska temat bort?** Ta bort `labb.js`, `labb.css`, `labb-ikoner.js`, raderna i `index.html` och `sw.js`, och raden `["labb", …]` i `wgTplPicker` (`fargtest.js`). Den som har valt Labb får Färgglad.
- Rättat för alla temana samtidigt: chattknappen låg över Kontrollera i Färgglad, Kontrollera låg till vänster på breda skärmar, sidorna Steg för steg, Ändra ämne och Äventyr gick att dra i sidled på smala mobiler, och Fortsätt i startguiden hamnade utanför skärmen på liggande mobil.

## 💎 Billigare Premium och import som inte tappar ord (2026-12-28)
- **Premium**: testnivån `premiumny` blev Premium och är borttagen (ett gammalt sparat val räknas som `premium`). Haiku: avläsning av foton, sorteringen i Smart import, korta rättningar (Sonnet om svaret inte duger) och enkla chattfrågor (`chatSimple` i worker.js). Sonnet: Meningsbyggaren, resten av chatten, prov, uppsatser, matte, kontrollen av språkglosor (`check: true`) och jämförelsen av fotot med det som lästes av.
- **Smart import tappar inget** (`aiListAll` i app.js): raderna är numrerade, och appen kollar vilka som blev kort. De som saknas frågas en gång till med `check: true`. Det som ändå saknas blir kort som det står (`listRowCard`). Efter ett foto letar AI:n alltid efter ord som saknas (`phMissing`, `extra: true`), även när antalet stämmer. Rubriker (`listIsHead` och AI:ns `skip`) visas på slutskärmen med en +-knapp (`ibHeadsBox`). Kontrollen får inte byta ett ord mot ett helt annat (`ibOther`). För lång text säger till (`ibCut`).
- **Kort instruktion** (`systemSort`): importens frågor skickar inte längre med hela chattens instruktion.
- **Chatten**: de 8 senaste meddelandena skickas hela och upp till 12 äldre som korta utdrag (`chatOlder`). Ingen extra AI-fråga behövs.
- **Klassrummet** är fortfarande en beta för ägaren. Nu säger även servern nej till andra konton (`teachPlan`, `teachLesson`, `teachMore`, `teachAsk` i `gate`). Ta bort den raden när klassrummet släpps, och sätt `TCH_BETA` till false.

## 🐛 Glitchar rättade efter genomgången (2026-12-28)
- **Streak**: `studyFlush` skapade dagen utan `n` och `xp`, så dagens första svar blev null. Nu skapas de, och svarsräkningen och `addBonusXP` tål gamla null-värden.
- **Skrivuppgift**: ett utkast per uppgift (`esDrafts`, `esDraftSave`, högst 11). De äldre ligger i `more` i samma `essayDraft`.
- **Listor**: varje rad har en röst om vilken sida som är svenska (`parseCardList`).
- **Matte på mobil**: tangenterna har text även under 380 px, och liggande läge har knappsatsen till höger i alla teman (`labb.css`, `html:not([data-x])`).
- **Smart import**: alla sorters kortlekar går att välja, och slutskärmen säger aldrig 100 % när något inte gick att läsa.
- **Övrigt**: Öva-sidan går inte att rulla till tomrum (`.lb-i` är `position: relative`), högtalaren i Flerval göms tills man svarat när frågan är på svenska, Memory godkänner samma ord på två kort, `kg-optn` i stället för `kg-on` på svarssiffrorna, nytt skolämne får inte språkets namn och flagga, Hem stänger Framsteg, ← från Öva går tillbaka dit man kom ifrån.
- **Mina kort** (i Färgglad och Minimalist hette listan förut Mina ord): sökningen rensas när man lämnar sidan (`showHome`, `tstAllPage`) men är kvar när man övar och går tillbaka. ☑️ Markera kort börjar med inget markerat.
- **Korta omgångar**: är färre kort än en omgång att repetera fyller `buildSession` på med de kort man kan sämst, efter de som ska repeteras.
- **Provkortet i kalendern** visar planerarens siffra (`examToday` → `prpBuild`), så att det står samma antal överallt.
- **Korta förklaringar i skolämnen**: säger appen fel får AI:n avgöra (`aiShort`, `aiShortGrade`) i Förhör mig, Svårt läge, Skriv, Smart pluggande och röstläget. Hinner den inte på 12 sekunder gäller appens rättning. Gäller inte språk, grammatik, rena siffror eller när man skriver begreppet.

## ⚙ Inställningarna i grupper (2026-12-29)
`installn.js` lägger raderna från `tpl-settings` i grupper: en startsida (`stOpen("")`) och undersidorna Övning, Utseende, Ljud, Konto och data, Hjälp. Raderna kopplas ihop där de alltid har gjorts. Det som inte hör till sidan får klassen `st-off`.
- **Ny inställning:** lägg raden i mallen och skriv in den i rätt grupp i `stDraw`, annars syns den inte.
- **Bara för admin** (`ktAdmin()`): Hantera konton, Läs feedback, AI och kostnad (med planväljaren) och Beta. Alla andra, även det delade kontot, ser bara sin plan som text.

### 🐙 Studiverse och Okto (appens namn, maskoten och kläderna)
- Appen heter **Studiverse** (titel, manifest, laddningsskärm, inloggning, inbjudningar). Interna nycklar (`spanska_theme`, cachen `spanska-v…`,
  `app: "Spanska"` i kopior) är kvar, så att sparade data och gamla kopior fungerar.
- Maskoten är bläckfisken **Okto** (`okto.js`, ögon/mun/humör i `mascot.js`). Den som hade standardnamnet Lía får Okto, egna namn är kvar.
- Reserven utan 3D ritas om med `python verktyg/oktogen.py app/okto.js`, ikonerna och laddningsskärmen (från 3D-figuren) med `python verktyg/oktoikon.py`. Den gamla ugglan ligger i `verktyg/owl-uggla.js`.
- **Ny pryl:** lägg in den i `ITEMS`/`CHEST_ITEMS` med `svg` (bilden i butiken och reserven) **och** en funktion med samma id i `okto3d-prylar.js`, annars syns den inte på Okto.
- Prylarna har samma id, pris, raritet och upplåsning som med ugglan. Ansiktsprylar ritas för ögon i (78,81)/(122,81) och skalas med `FACE_AT`;
  `covers: true` = Oktos egna ögon ritas inte. Handprylar ritas med greppet i (148,186) och flyttas med `HAND_AT`. Tröjor använder formen `SHIRT`,
  och `sleeve`/`cuff` färgar ärmarna på de två lyfta armarna. Utan tillbehör håller Okto en penna och ett pluggkort.
