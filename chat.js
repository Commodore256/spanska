// =====================================================================
//  Chatta med maskoten – AI-hjälp med skolarbetet, alltid nere till höger
// =====================================================================
// Som i Gemini: varje ämne får en egen chatt. ☰ visar dina chattar (fäst, byt namn, ta bort, sök),
// ✎ startar en ny. Chattarna hör till konfigen och synkas med kontot via lsKey("chats").
// Vilken chatt som är öppen sparas bara på enheten (lsKey("chatCur")).
// Laddas efter app.js. Behöver aiConfig/aiHeaders/aiCfgPayload/fetchJson därifrån.

const CHAT_MAX = 80;      // så många meddelanden sparas per chatt
const CHATS_MAX = 60;     // så många chattar sparas per ämne (fästa chattar tas aldrig bort)
const CHAT_SUGGEST = [
  { icon: "📝", title: "Sammanfatta", text: "Sammanfatta den här texten i en kort punktlista:\n\n" },
  { icon: "💡", title: "Förklara ett begrepp", text: "Förklara begreppet " },
  { icon: "🪄", title: "Skriv enklare", text: "Skriv om det här med enklare ord:\n\n" },
  { icon: "🎯", title: "Förhör mig", text: "Förhör mig med 3 frågor om " },
  { icon: "❓", title: "Hjälp med appen", text: "Hur gör jag för att " }
];

// Elliot kan också svara på frågor om själva appen ("hur byter jag bakgrund?").
// Bara de rader som passar frågan skickas med (chatGuideFor), så att AI:n får rätt del och det kostar lite. En rad per ämne, viktigaste orden först.
const APP_GUIDE = `# Så funkar appen (svara utifrån det här när eleven frågar om appen)
Allmänt: appen heter Spanska men har flera ämnen (ett språk eller ett skolämne var, hette konfigar förut, t.ex. Spanska och Företagsekonomi) med egna kort, kortlekar, chattar och anteckningar. Toppraden: ← (ett steg tillbaka, syns när man inte är på startsidan), ⌂ (går alltid till startsidan), ☰ (menyn med ämnena), ⚙ (Inställningar) och ⛶ (helskärm). Fungerar på dator, Chromebook och mobil och synkas mellan enheterna när man är inloggad.
Startsidan: tre sidor bredvid varandra. Svep åt vänster (eller tryck på prickarna längst ner, eller piltangenterna på datorn) för Äventyr, svep åt höger för garderoben och butiken med bläckfisken. Mitt: bläckfisken, panelen med nivå/XP, kort övade, fullt inlärda, streak (dagar i rad), plugg-tid idag, Dagsmål (tryck på ringen för att ändra hur många kort per dag) och Märken & statistik (XP-kurvan, plugg-tid och märken). Sedan knapparna Öva, Kalender & prov, Provläge, Mina kort, Kortlekar, plugg-tid-diagrammet och färdiga övningslekar. Längst ner "Uppdatera appen".
Lägga till flashcards: Startsidan → Alla mina kort → Mina kort (i Klassisk och Widgets heter knappen Alla mina kort). Skriv i rutorna (svenska och målspråket, eller begrepp och förklaring) och tryck ＋ Lägg till. Fyller man bara i en ruta fyller AI:n i den andra. Stavfel markeras gult med "Menar du …?". Andra sätt: "Importera flashcards från text 📋" (klistra in en text, AI:n plockar ut begrepp, svep höger för att lägga till) – en färdig kortlista med "spanska = svenska" på varje rad (rader med # hoppas över) läggs in direkt utan AI och utan gräns: välj "Lägg till alla" eller "Välj själv" för att svepa), "Från bild eller PDF" i Mina kort (fota boken, eller välj en PDF eller bild – PNG/JPG – och gör kort, sammanfatta eller få svar), "✨ Föreslå kort" i Anteckningar, och knappen 🃏 "Gör ett kort" här i chatten (gör ett kort av det vi pratade om). I Mina kort finns sök 🔍, filter, kategorier 📁 (Hantera kategorier), ✏️ för att ändra ett kort och 🤖 Hitta dubletter. ☑️ Markera kort: tryck på korten man vill välja, eller på Markera alla i raden som kommer upp – sedan kan man ta bort dem, öva bara på dem, flytta dem till en kategori eller lägga dem i en kortlek. 🗑 Papperskorg: kort man tar bort hamnar där (man kan ångra direkt, återställa dem senare eller tömma papperskorgen).
Kortlekar: Startsidan → Alla mina kort (i Klassisk: Kortlekar, eller 🗂️ vid ämnet i ☰-menyn). Skapa lekar och underlekar med typ (grammatik, begrepp, frågor, blandat), färg och ikon. Varje lek har knapparna Öva, Provläge, Importera kort, Ny underlek och Ändra leken. Importera kort (fungerar för både lekar och underlekar) har fyra sätt: Från text (AI:n plockar ut begreppen, man sveper), Från bild eller PDF, Skriv in kort (fyller man bara i en ruta skriver AI:n den andra) och Från Mina kort (kopior av kort man redan har). Med de tre första hamnar korten bara i leken – inte i Mina kort. ✕ vid ett kort i leken tar bort det (med Ångra).
Minimalist (original) och Färgglad har samma startsida. Där finns uppifrån och ner: Framsteg-kortet, Öva, 🗂️ Alla mina kort (Mina kort överst = alla kort man lagt in, som i andra teman heter Alla mina kort; kortlekarna under; sökrutan letar i allt) och ✨ Smart import, Kalendern som en bred rad och Veckoligan längst ner. Kort som bara finns i en kortlek syns inte i Mina kort. Färgprickar på ett kort i Mina kort visar vilka kortlekar det också ligger i. ✕ på ett kort i en kortlek frågar om det ska bort bara ur leken eller överallt.
AI-rättning av långa skrivsvar (Svårt läge och Smart pluggande): resultatet visas i en egen ruta med bläckfisken och procenten i en ring. Allt AI:n säger är färgat: grönt "Det här kunde du" = det som var rätt i svaret, rött "Lägg till nästa gång" (eller "Det här saknades eller blev fel") = det som saknades eller var fel. Facit står under rutan.
Bubblorna (bläckfisken = AI-chatten, dokumentet = Anteckningar, kistan): håll in en bubbla en halv sekund och dra den dit du vill – när du släpper fäster den vid närmaste kant (som appar på en mobil) och stannar där. Platserna sparas på enheten. Återställ: ⚙ Inställningar → Utseende → 📍 Bubblornas platser → ↺ Återställ. 🧭 Smarta platser för AI och anteckningar (av från början, samma ställe): ⚙ Inställningar → Utseende. På = AI-chatten och anteckningarna letar själva upp en plats längs kanterna på varje skärm (mobil och dator) där de inte ligger över knappar, svarsrutor eller text, och flyttar sig när nästa fråga kommer, när du skrollar eller ändrar fönstret. Då går de inte att dra (kistan går fortfarande att dra).
Chatten: när AI:n har svarat stannar chatten där du var (den hoppar inte ner). Finns svaret längre ner visas en röd knapp "Nytt svar från …" – tryck på den för att gå till början av svaret.
Plugg-tid: tryck på plugg-tidsgrafen på startsidan för mer info: totalt, snitt per dag (all tid delat på alla dagar i perioden, även dagar utan plugg), per pluggdag och antal dagar med plugg, för 7 D, 30 D, 90 D eller Allt.
Kistor och sällsynta saker: ju sällsyntare en pryl är, desto mäktigare blir öppningen. Epic: kortet laddar, en chockvåg, partiklar och en lila "EPIC!"-skylt. Mythic: skärmen mörknar, röda blixtar runt kortet, skärmen skakar, två chockvågar och "MYTHIC!". Legendary: tre laddningar som pulserar, guldblixtar, hela skärmen blir guld, tre chockvågar, konfetti, en glittrande guldram runt kortet och "LEGENDARY!". Kistan skakar också hårdare om något Mythic eller Legendary finns inuti. Med Animationer av blir det lugnare.
Dagliga belöningar: tryck på 🔥-rutan (dagar i rad) på startsidan. Varje dag du har övat (streaken är klar för dagen) får du öppna dagens belöning en gång. Den blir långsamt bättre ju längre streaken är: vanliga dagar mynt och kist-XP (fyller kistmätaren), var 5:e dag en kista (från dag 30 en stor kista) och mer mynt, var 10:e dag en megakista (den största) och dubbla mynt. Menyn är en kalender: svep i sidled (eller tryck ‹ ›) för att se tidigare och kommande omgångar om 10 dagar med datum – hämtade dagar har en grön bock, tidigare dagar i streaken som du glömde hämta är blå med "HÄMTA" och kan alltid hämtas i efterhand (knappen hämtar den äldsta först), och "tryck för idag" hoppar tillbaka. En röd gåva-prick på 🔥-rutan visar att belöningen väntar. Missar du en dag börjar streaken (och belöningarna) om från dag 1.
Öva: Startsidan → Öva (eller Öva i en kortlek/Mina kort). Lägen: 🧠 Smart pluggande (lär in i bästa ordning, grunderna först, och repeterar precis när du håller på att glömma), Förhör mig (varje ord en gång, sedan bara de du missade), Flashcards (svep/tryck för att vända, 🟡 Gulmarkera svåra kort), Flerval, Skriv, Svårt läge, Memory, Lyssna, 🎤 Uttalsträning och 🔤 Verbtränare (språk), 📝 Skrivuppgift (språk och ämnen). Äventyr ligger inte i Öva: svep åt vänster på startsidan (sidan till höger) för lektioner nivå för nivå. Svep i sidled i en övning för att se tidigare kort. ✍️ Meningsbyggare (språk, kräver AI): appen visar ett ord ur kortleken (ibland med en valfri utmaning, t.ex. "Skriv en fråga") och man skriver en egen mening med ordet. AI:n rättar: den visar din mening med felen överstrukna i rött och den rättade meningen med ändringarna i grönt (🔊 läser upp den), vad meningen betyder, varje fel med en kort förklaring av regeln, ett tips för att göra meningen bättre och procent. Rätt = ordet används rätt och meningen är grammatiskt rätt (ett litet accentfel är okej). En fel mening kommer tillbaka en gång. Enter rättar (Shift+Enter = ny rad), "Hoppa över" går till nästa ord utan att det räknas.
Provläge: knappen Provläge på startsidan eller i en kortlek. Välj längd (kort/mellan/långt) och innehåll. AI:n skriver ett prov som ett riktigt skolprov; appen är låst tills provet är inlämnat. Sedan poäng, betyg A–F, kommentarer (tryck på en kommentar för att fråga varför) och "Öva på det du missade". Under Start finns "🎓 Skriv provet i klassrummet" = Generalrepetition.
Generalrepetition (🎓 Klassrummet → "📝 Generalrepetition"): samma prov som i Provläget fast i klassrummet. Välj längd (Kort 15 min, Mellan 30 min, Långt 55 min), innehåll och om klockan ska gå. Läraren skriver provet (ungefär en minut), sedan delas det ut på pappret på bänken – en sida per del (Del A, Del B …) med poängen (E/C/A) vid varje fråga. Man kryssar i rutor (flerval, sant/falskt, flera rätt), väljer i listor (para ihop), fyller i luckor (lucktext, med ordbank om det finns) och skriver direkt på raderna (kortsvar, översättning, beräkning, längre svar med ordräknare). Klockan går uppe i hörnet och på tavlan; läraren säger till när fem och en minut är kvar, och när tiden är slut samlas provet in. "← Förra" / "Nästa sida →" bläddrar, "📤 Lämna in" lämnar in. Inget facit förrän provet är inlämnat. Pennfodralet och glosboken ligger inte framme under provet. Lämnar man (✕) sparas provet och "📝 Fortsätt provet" finns i klassrummet (klockan går vidare). Sedan rättar läraren med rödpenna sida för sida: grön bock = rätt, orange = delvis, rött kryss = fel, poängen per fråga och per sida, rätt alternativ ringas in, rätt svar och lärarens kommentar skrivs i rött. På slutet: betyget i en ring på tavlan, poängen, vad som krävs för nästa betyg (t.ex. "Till B: 3 poäng till, varav 1 på A-nivå") och vad man ska öva mer på. Bonus-XP (A 30, B 25, C 20, D 15, E 10). "📋 Hela genomgången" visar provet som i Provläget, och provet finns i Provlägets lista över tidigare prov.
🔤 Verbtränare (Öva → Skriva, alla sex språken, kostar ingen AI): välj en eller flera tider (Nu, Dåtid, Framtid, Mer), vilka verb (Vanligaste, Regelbundna, Oregelbundna, Alla, Mina verb = verben i dina kort, Svåra för mig) och hur du vill öva: Skriv formen, Välj rätt, Fyll i tabellen eller Blandat, 10, 20 eller 30 frågor. Efter varje svar visas regeln och hela tabellen med den form som frågades markerad. En prick visar hur säker man är: grön = sitter, gul = på väg, röd = fel senast. När rundan är klar kan man välja Öva felen igen. 📖 Regler och tabeller: vad varje tid används till, ändelserna, signalord och undantag, plus sök på ett verb, en böjd form (tuvo hittar tener) eller det svenska ordet.
🎤 Uttalsträning (Öva, språk, kräver mikrofon och Chrome/Edge): välj Ord ur kortleken (räknas som svar på korten), Meningar (samma meningar som i Äventyret – AI:n hämtar fler om det behövs) eller Svåra ljud (färdiga ord och meningar med språkets knepigaste ljud). 🔊 Lyssna (riktig röst om servern har en, annars enhetens) och 🐢 Långsamt. Knapparna under ordet (t.ex. rr, j, ü, th) förklarar ljuden. Tryck på mikrofonen och säg det: poäng 0–100, orden blir gröna (rätt), orangea (nästan) eller röda (fel), bokstäverna som blev fel stryks under och tips om ljuden visas. 80 poäng utan något helt fel ord = rätt. Tre försök; 🐙 Varför? ger tips från AI:n.
📝 Skrivuppgift (Öva, språk och ämnen, inte matte, kräver AI): välj nivå (Lätt/Mellan/Svår), en av fyra föreslagna uppgifter (mejl, berättelse, åsikt, beskrivning – eller i ämnen förklara, jämföra, resonera och case; ↻ Nya förslag) eller skriv en egen. Skriv texten (ordräknare med mål, accentknappar, fraser att trycka in) – utkastet sparas och "Fortsätt skriva" tar en tillbaka. LÄMNA IN: betyg F–A och poäng, fyra delar 1–5 (språk: innehåll, ordförråd, grammatik och stavning, struktur; ämnen: innehåll, begrepp, resonemang, struktur), det som var bra, det som kan bli bättre, rättelser, din text rättad med ändringarna i grönt (språk), en förbättrad version på nästa nivå (🔊) och vad som krävs för nästa betyg. XP efter betyget. "Skriv om texten" och "Mina texter" (de senaste).
🧠 Dagens repetition: första knappen i Öva-menyn. Visar hur många kort som ska repeteras idag och ungefär hur lång tid det tar. Den öppnar en panel med "Dina ord" (Ny, Lär mig, Kan, Mästrat) och "Kommande 7 dagar". STARTA ger en lektion med de ord som ska repeteras (högst 20 åt gången, det som väntat längst först). Rätt → kortet kommer tillbaka om 1, 3, 7, 14 och sen 30 dagar; fel → det kommer tillbaka i lektionen tills det sitter och sedan imorgon. Klar-skärmen visar när nästa repetition är och streaken; "FLER KORT ▶" om det finns fler idag, "KLAR" går tillbaka till Öva. Finns inget att repetera kan man "REPETERA I FÖRVÄG".
🃏 Kortspel (Öva → Kortspel): ett kortspel mot bläckfisken vid ett spelbord i ett mörkt rum (lampa, levande ljus, vinglas, tärningar, spelmarker och fickur på bordet). Som Uno: varje spelkort har en färg (röd ♥, blå ♠, grön ♣, guld ♦), en siffra 1–7 och ett av dina ord. Man lägger ett kort med samma färg eller siffra som på högen – men först måste man svara rätt på kortets fråga (fyra alternativ, tangenterna 1–4 fungerar). Fel svar: kortet går tillbaka och man drar ett kort. Passar inget kort lyser draghögen – tryck på den för att dra. Specialkort: ⇄ Byt språk (frågorna vänds åt andra hållet), ⦸ Hoppa över (den andra står över), ×2 Dubbel fråga (den andra måste klara två frågor, annars drar den två kort) och ★ Joker (välj färg). Bläckfisken svarar också – och svarar ibland fel. Den som först blir av med sina kort vinner (15 XP och mynt). Svaren räknas som vanlig övning. Knappen uppe till höger visar åt vilket håll frågorna går.
👥 Vänner: Startsidan → Vänner och liga → fliken Vänner (kräver eget konto). Lägg till en vän med användarnamn eller länk, vännen måste godkänna. Topplistan visar hur länge man har pluggat i dag. Tryck på en vän för att se kortlekarna och hämta en egen kopia (utan framsteg). Under "Det här ser dina vänner" slår man på om vänner ser ens plugg-tid och väljer vilka kortlekar som syns; allt är dolt från början. Ta bort eller blockera: tryck på vännen.
🏆 Veckoligan: Startsidan → Vänner och liga → fliken Liga (eller widgeten Veckoliga). Varje vecka (måndag–söndag) tävlar man om XP mot 15 påhittade bläckfiskar med egna namn, utseenden (prylar och färger) och spelstilar (Jämn, Snabbstartare, Spurtare, Helgpluggare, Oförutsägbar). De samlar XP i olika takt under veckan, även när appen är stängd. Topp 3 går upp en division, de 3 sista åker ner: Brons → Silver → Guld → Smaragd → Safir → Rubin → Ametist → Diamant → Kosmisk. Bläckfiskarna anpassas efter hur mycket man brukar plugga och blir svårare högre upp. En division varar en vecka (måndag–söndag kväll); topp 3 går upp ett steg i taget. Belöningar när veckan är slut: mynt som växer exponentiellt med divisionen (1:a i Brons 50, Silver 75, Guld 105, Smaragd 150, Safir 220, Rubin 320, Ametist 465, Diamant 675, Kosmisk 975; 2:a ungefär 65 %, 3:a 45 %, plats 4–10 lite grann). Kistor får bara 1:an (i Diamant även 2:an, i Kosmisk topp 3), fler och finare högre upp: Brons 3 kistor, Silver 4, Guld 3 + 1 stor, Smaragd 2 + 2 stora, Safir 4 stora, Rubin 3 stora + 1 megakista, Ametist 2 stora + 2 mega, Diamant 1 stor + 3 mega (2:an 2 stora + 1 mega), Kosmisk 5 megakistor (2:an 3 mega, 3:an 1 mega + 2 stora) och en kosmisk pryl till 1:an. Ligakistorna öppnas först, när man trycker på kistan. När man öppnar ligan igen visas en animation: grön +XP på ens rad sedan sist, XP:n räknas upp och man ser vilka man har gått om. Ibland kommer en skylt: "Pelle gick precis om dig!" eller "Du gick om Doris!" (inte mitt i en övning). Tryck på en bläckfisk för att se dess spelstil. All XP räknas (alla ämnen).
📞 Telefonsamtal (Öva → Telefonsamtal, bara i språk – fungerar för alla språk i appen): ring upp någon och prata. Varje språk har sin egen dialekt: personerna bor i ett land och pratar som där – spanska från Spanien, tyska från Tyskland, franska från Frankrike, italienska från Italien, portugisiska från Portugal och brittisk engelska – med namn därifrån (t.ex. Marta/Anna/Camille på kaféet) och en ringsignal som i landet. Kontakter (spanska namn): Marta (kafé), Diego (kompis), Jorge (hotell), Señora García (värdfamilj), Lucía (klädbutik), Paco (taxi), Señora Ruiz (jobbintervju), Doctor Vidal (läkare) och "Eget samtal" (man skriver själv vem man ringer och vad man ska göra). Rösten: en riktig mänsklig röst från servern på spanska och engelska (och tyska, franska och italienska om servern har en Deepgram-nyckel) – annars enhetens röst på rätt språk och land. Har enheten ingen röst på språket står det under kontakterna, med tips om att installera språket under enhetens inställningar för text till tal. Paus innan det du säger skickas: Kort, Mellan (standard, ca 2 s) eller Lång – appen väntar så länge efter att du slutat prata, och säger du något mer under tiden lyssnar den vidare. En vit stapel i mikrofonknappen visar pausen; tryck på knappen för att skicka direkt. Välj nivå och om mikrofonen ska starta själv: Lätt = korta enkla meningar, långsammare röst och svenskan visas direkt; Mellan = vardagsspråk, tryck för svenska; Svår = som på riktigt med naturligt tempo, uttryck och små överraskningar (något är slut, en tid är upptagen) och ingen översättning. Nivån syns under namnet i samtalet. Det ringer och personen svarar. Uppdraget och delmålen syns under samtalet och bockas av. Tryck och prata (eller ⌨ Skriv), 💡 Tips föreslår vad man kan säga, 🔊 Igen läser repliken igen, "Visa på svenska" översätter. Säger man något fel kommer en liten gul rättelse. Röda knappen lägger på. Sedan bedöms samtalet: totalpoäng av 100, Flyt, Ordförråd, Grammatik och Uppdrag (1–5), vad som var bra, rättelser och fraser till nästa gång (🔊 lyssna, ＋ lägg i Mina kort). XP efter samtalet. Fliken Senaste visar tidigare samtal med poäng.
Tema: ⚙ Inställningar → Utseende → 🎨 Tema. Överst: Startsida – Minimalist (original) (det alla har från början: samma startsida som Färgglad, och hela appen – Öva, Alla mina kort, Smart import, kalendern, inställningarna och övningarna – har samma lugna stil med ritade ikoner i stället för emojis; på mobil ligger anteckningarna längst ner till vänster och chatten till höger), 🌈 Färgglad (lugna knappar i samma mörkgrå färg (vita i ljust läge) där färgen finns i ikonerna och rubrikerna, och ligan har färgen på den liga man är i; bläckfisken med kistan uppe till höger; 📈 Framsteg-kortet med nivå, dagsmål, dagar i rad och plugg-tid – tryck för Framsteg-sidan där nivåstigen öppnar XP-grafen, Dagsmål öppnar ett reglage för kort ELLER minuter per dag, Belöning, Plugg-tid med diagram och Märken; Öva; Alla mina kort och Smart import; Kalendern med provplaneringen; Veckoligan längst ner. Öva-menyn är i grupperna Kort, Skriva, Prata och lyssna och Läsa: Svårt läge är valet "Svårt" i Flashcards och Lyssna och skriv valet "Lyssna" i Skrivförhör, ⚙ på Flashcards, Flerval, Skrivförhör och Memory har deras inställningar (riktning, visningstid, röstläge). 🔴 Svåra ord ligger överst i Öva: snabbrunda, öva alla, gör en kortlek eller se listan. Provläge, Memory, Kasinot och Äventyr finns i Öva. I Mina kort ligger Markera kort, Hitta dubletter, Städa korten, Provkoll och Papperskorg under ⋯ bredvid sökrutan. Kategorier kan göras om till kortlekar i Alla mina kort (säkerhetskopia först, går att ångra). Varje kortlek är också en egen, alltid öppen del i Äventyr. Tema, prylar och byt ämne nås från ⚙, garderoben och ☰. Ämnen med matte har en egen startsida.), Klassisk (panelen med nivå, XP, räknare och dagsmål) eller 📱 Widgets (startsidan blir rundade widgetkort som hemskärmen på en mobil: Aktivitet – tre ringar som Apple Fitness: röd = svar idag mot dagsmålet, grön = XP idag, blå = minuter idag mot 20 min, tryck för att ändra dagsmålet; Streak med en låga som växer och prickar för veckans dagar; Nästa prov med nedräkning (rosa när det är högst 3 dagar kvar, tryck för kalendern); Fortsätt där du var (nästa nivå i Äventyret); Läxa (om det finns en); Dagens ord (ett nytt ord varje dag, tryck för att vända, 🔊 läser upp); Nivå (tryck för märken) och Mina kort. ✎ Redigera – eller håll in ett kort – så vickar korten: dra för att flytta, − för att gömma, "＋ …" för att visa igen, "↺ Standard". Klar avslutar.) Sedan knapparnas tema: I Minimalist gäller de inte. I de andra temana: Original, Original outline (mörkgrå knappar med färgad kant), Midnatt (mörkt och stilrent), Pastell, Havet, Solnedgång, Skogen, Neon eller Svart & guld. Där kan du också slå på Kantlinje runt knapparna och välja tjocklek och färg.
Timer: den runda blå knappen med en mätare runt på startsidan (bredvid Dagsmål). Dra runt ratten för att ställa in tiden (ett varv = 60 min), tryck i mitten för att starta/pausa, 🔔 slår på/av ljudet. När tiden är ute kommer en notis i appen.
XP per svar: fel ger alltid 1 XP. Flerval ger 3 XP, 4 om frågan eller alternativen är längre och 5 om de är mycket långa. Skrivfrågor: max-XP = 4 + 1 per ungefär 5 ord i facit (högst 15), t.ex. ett ord = 4, en mening på 15 ord = 7, ett svar på 35 ord = 11. När AI:n rättar ett långt svar får man lika stor del av max som man hade rätt (60 % rätt → 60 % av XP:n), och 50 % eller mer räknas som rätt (kombon fortsätter). Över 85 % rätt och svar inom 1,5 sekunder per ord i facit ger +2 XP ("SNABBT SVAR!"). Gäller Flerval, Skrivförhör, Svårt läge, Smart pluggande; övriga lägen (t.ex. Äventyret och Memory) ger 3 XP som förut. Kombo och boost gångrar sedan som vanligt.
Kombo: svarar man rätt flera gånger i rad växer en flamma uppe i övningen (orange → röd → lila → regnbåge). Kombon följer med till nästa övning (alla lägen, även matte) och fortsätter tills man svarar fel. 5 i rad ger 2× XP och 10 i rad 3× XP, och vid 5, 10 och 20 i rad kommer en stor text. Svarar man fel spricker kombon. XP:n man får flyger upp till XP-chippet. Klar-skärmen visar 1–3 stjärnor, XP, rätt, tid och bästa kombo, och om man är nära nästa kista, nivå eller dagsmålet. Ljud: appen har egna ljudeffekter (som i Duolingo): ett ljust pling för varje rätt svar – tonen går uppåt för varje rätt i rad och blir fylligare vid 5 och 10 i rad – ett mjukt "bonk" vid fel, glas som spricker när kombon går sönder, en fanfar vid 5/10/20 i rad, pling när XP:n landar, mynt som klingar, stjärnor som plingar och en fanfar på klar-skärmen (lugnare om det gick sämre), en stor fanfar vid ny nivå, klockspel för nya märken, "ta-da" när dagsmålet nås, en flamma när dagens streak tänds, ljud för kistor, butiken, hjärtan i Äventyr, upplåsta nivåer, vända kort, para ihop/memory, kort som läggs till eller tas bort, avbockade uppgifter och ett mjukt klick på knappar. Stora ljud dämpar små så att inget krockar. ⚙ Inställningar → Ljud → 🔊 Ljudeffekter (på/av), 🔉 Volym (Låg/Mellan/Hög), 👆 Klick på knappar, och "▶ Testa ljuden". Inställningarna gäller bara den enheten. Alla effekter (inte ljuden) stängs av med ✨ Animationer.
XP-boost: pluggar du mer än 1 timme en dag får du 1,5× XP resten av dagen, 2 timmar ger 2× och 4 timmar 4×. Skylten 🚀 i nivårutan visar hur långt det är kvar.
Plugg-tid-diagrammet på startsidan: tryck på det för all statistik.
Provplaneraren (bara i kalendern, under ett kommande prov – tryck på provet): en plan dag för dag fram till provet. En tidslinje (Lära in, Repetera, Övningsprov, Dagen före, Vila, Provdag) och varje dag: hur många kort man ska öva (och hur många av dem som är nya), övningsprov i Provläget, lätt repetition dagen före och uppvärmning på provdagen. Dagens uppgifter bockas av själva när man har gjort dem (eller för hand) och ▶ startar dem. ⚙-knappen: vilka veckodagar man pluggar (andra blir vilodagar) och hur många minuter per dag – är det för mycket att hinna varnar planen. Planen räknas om efter hur långt man har kommit, så missar man en dag fördelas resten på de dagar som är kvar.
📚 De 1000 vanligaste orden: ☰ Ämnen → ✏️ Ändra (ett språk) → Lägg till de vanligaste orden. Dra i reglaget (10–1000) – ord 1 till N läggs i Mina kort i det ämnet, de mest grundläggande först (spanska, engelska, tyska, franska, italienska och portugisiska). Ord som redan finns hoppas över (väljer man 350 och sedan 500 läggs bara 351–500 till). Korten märks "Topp 1000 · #N" i Mina kort.
Förhör mig (knapp i Öva och i varje kortlek, kostar ingen AI): varje ord kommer en gång och du skriver svaret själv. Du väljer vad du ska skriva (språket, svenska eller blandat) och hur många ord. Efteråt står det "Du kan 14 av 18", orden du missade visas, och knappen "Öva på de 4 du missade" övar bara på dem. Skrev du ett annat ord som också är rätt: tryck "Mitt svar var också rätt". Långa svar rättar AI:n, eller du själv mot facit om AI:n inte ingår.
När är provet? (överst i Smart pluggande): välj I morgon, Den här veckan eller Inget prov. I morgon = först ett förhör på högst 30 ord (de du inte kan först), sedan bara orden du missade. Den här veckan = repetitionerna läggs så att allt sitter till provet. Står provet i kalendern är rätt svar redan valt.
Hur räknas det att jag kan ett ord? Du kan ett ord när du svarade rätt på det senast. Svarar du fel räknas det inte förrän du svarat rätt igen. Samma siffra visas i kortleken, Provkoll, Förhör mig, provplanen och procenten i Smart pluggande, och alla övningar räknas. "Fullt inlärda" i en kortlek är ord du har haft rätt på många gånger.
🎯 Provkoll (knapp i varje kortlek, i Mina kort bredvid sorteringen, i Provläget och i Färgglad under ⋯ i Mina kort): visar "Du kan X av Y" med en ring, orden som är kvar (de med flest fel först) och ungefär hur lång tid de tar. Knappar: "Öva på de N du inte kan" och "Gör en kortlek av dem" (kortleken heter "Kan inte än – <namn>").
📋 Bedömningskriterier i Provläge: klistra in lärarens bedömningsmatris eller kunskapskrav (eller hämta från fil eller foto). AI:n skriver provet så att man får visa det kriterierna beskriver och rättar svaren mot dem. Sparas per kortlek/ämne.
🌌 Kunskapsgalaxen (Smart pluggande → knappen Kunskapskarta): väljaren vid rubriken byter mellan 🗺️ Karta (platt: grunderna längst ner) och tre 3D-vyer – ☁️ Moln, 🌌 Galax (spiralarmar runt ett svart hål) och 🧠 Hjärna (regioner). Varje prick är ett kort: röd = kan inte än, gul = på väg, grön = sitter. Korten samlas i kategorier (djur, mat, verb, siffror … eller delområden i ett ämne) – de 1000 vanligaste orden är redan sorterade och kopplade i appen utan AI, och för andra kort frågar hjärnan först om AI:n får sortera dem och visar hur mycket av veckans AI det tar (knappen 🤖 Sortera) – och ord som hör ihop knyts ihop med trådar. Dra för att snurra, nyp för att zooma, ⛶ för helskärm. Tryck på en kategori (svagast först i listan) för att flyga dit och se de svagaste orden, och på "🧠 Plugga … smart" för att öva just den kategorin. "Sortera om med AI" gör om indelningen.
📥 Smart import i matte: i matte gör Smart import ett kapitel med färdigheter och E-, C- och A-uppgifter av foton, PDF:er, länkar och text (nytt kapitel eller lägg till i ett du har). Frågan om var korten ska ligga har "↩️ Samma som förra gången". På slutskärmen finns "🔍 Visa vad som hände" – en logg du kan kopiera och skicka om något blev konstigt.
📥 Stora importer: tar en import mycket av veckans AI (t.ex. många inskannade sidor) frågar appen först och visar en stapel: grönt = använt nu, randigt = det importen tar. Skriver man exakt som facit rättas svaret direkt utan AI, och de 1000 vanligaste orden kontrolleras inte av AI:n (de är redan rätta).
📥 Smart import, ännu nyare: korgen sparas – det du lagt i den (även foton och PDF:er) finns kvar om appen stängs, och startsidans knapp visar "🧺 N delar i korgen". Delar som inte gick att läsa (t.ex. utan nät eller när AI:n var upptagen) ligger kvar i korgen med orsaken i rött, och slutskärmen har "🔁 Försök igen" (bara de delarna körs om) och "✨ Läs om med AI:n" för text som lästes utan AI. Offline: foton, länkar och läroboken kan läggas i korgen ändå ("📶 Väntar på nät"); trycker du Gör kort av allt väntar korgen (eller gör kort av det som går direkt) och startar av sig själv när du är online igen – står du någon annanstans visas en ruta "📶 Online igen – Fortsätt". Fel språk: ser materialet ut att vara på ett annat språk än ämnet (t.ex. en engelsk lista i Spanska) frågar appen om du vill byta ämne, skapa en ny, lägga de delarna i den andra ämnets korg eller fortsätta ändå.
🌌 Kunskapsgalaxen, nytt: tryck på en region (kategori) → "🔴 Öva de röda" övar bara orden du inte kan där, och "🗂️ Gör kortlek" gör en kortlek av de röda orden eller hela regionen. Tryck på en prick → "🧠 Visa regionen". Rutan "📈 Senaste veckan" visar vilka regioner som blivit grönare (▲) eller börjat glömmas (▼) – appen sparar hur grön varje region är en gång per dag.
🌌 Kartan i 3D: punkter nära dig är större och skymmer de som ligger bakom; punkter på andra sidan går inte att trycka på förrän du snurrat dem närmare. Tryck på en region så zoomar kartan in och vänder den mot dig – "← Hela hjärnan" tar dig tillbaka. Den snurrar sakta när du inte rör den. På svaga telefoner ritas den enklare så att den går snabbare.
⚡ Dagens utmaning: efter dagens första klara övning frågar appen, när du kommer tillbaka till startsidan, om du vill öva dina 5 svåraste ord (övade men inte inlärda) i en snabb runda. "Nej" går att trycka på efter en sekund. Frågan kommer en gång per dag.
🔴 Kortlek med de svåraste orden: i en kortlek, i Mina kort och i Smart pluggande finns knappen "Vill du göra en kortlek med de svåraste orden?" – den lägger orden du har haft fel på och behöver öva mer i en egen kortlek (”… – svåraste orden”). Trycker du igen läggs nya svåra ord till i samma lek.
🌍 Smart import känner igen svenska ämnesord (ekonomi, juridik, samhälle, historia, NO, matte …) som klistras in i ett språk och frågar om du vill byta ämne.
🧭 Smart import, tydligare: överst syns tre steg – Lägg i korgen → Gör kort → Klart! – och det steg du är på lyser. När korgen är tom visar maskoten var du ska börja, och när du lagt i något pekar den på "Gör kort av allt". Dela till appen finns redan: i den installerade appen på Android eller Chromebook kan du trycka Dela i t.ex. Galleriet eller Chrome och välja Spanska – det hamnar i korgen.
📖 Läsförståelse (Öva → Läsförståelse, språk): välj nivå A1–C1 – det finns tre färdiga texter per nivå i varje språk. Tryck på ett ord du inte kan → översättningen och "＋ Lägg till kort". Under texten finns frågor (flerval och sant/falskt) som rättas direkt, sedan XP och "Lägg till orden du tryckte på". "✨ Skriv en ny text" låter AI:n skriva en ny text på din nivå, om ett ämne du väljer.
🗣️ Prata med läraren (beta, i klassrummet, språk): välj nivå och ämne, sedan pratar bläckfisken med dig på språket. Svara med 🎤 eller skriv. Fel rättas på tavlan (det rätta i rosa och förklaringen på svenska), nya ord står på tavlan (tryck ☆ för att spara som kort). 💡 Tips ger ett förslag, 🔊 Igen läser upp repliken, 🏁 Avsluta ger en sammanfattning och XP.
🔤 Grammatik i Äventyret: under "Fler plattformar" väljer du 🔤 Grammatik, ett moment (t.ex. Preteritum, Ser och estar) eller skriver ett eget, och en nivå. AI:n gör en plattform med regeln, de vanligaste oregelbundna formerna och övningar i meningar. Före första lektionen i varje kapitel visas regeln, och "📘 Regeln" vid kapitlet visar den igen. Vanliga ordplattformar finns kvar som förut.
📷 Fota och översätt (beta; en ruta i Smart import; bara språk): ta ett foto eller välj en bild. Hela bilden visas och man drar de fyra vita kanterna (eller hörnen) så att bara det som ska läsas är inramat – det gråa utanför skickas inte till AI:n. Bilden zoomas in mot det inramade när man släpper en kant. Tryck på bilden för att se den i helskärm utan klippning (zooma med − ＋ eller två fingrar). Efter ✨ Läs av texten kommer två bilder: Originalet, där texten i bilden är riktig text som går att markera (på mobil: dra med fingret var som helst i bilden, bläddra med två fingrar; tryck utanför för att avmarkera) (en ruta med Översätt, 🔊, Kopiera och ＋ Kort kommer upp) och där varje ord går att trycka på för översättning och ＋ Lägg till kort, och På svenska, samma bild med texten utbytt mot svenska som också går att markera. ✂️ Ändra kanterna läser av en annan del, 📒 sparar orden man tryckt på. Lite sneda foton rätas upp automatiskt; skarpa foton rakt framifrån ger bäst resultat.
⚡ Appen startar snabbare: filerna tas direkt från enheten (inte från nätet varje gång). Kommer en ny version laddas appen om när du är på startsidan. På svaga datorer och mobiler rör sig animationerna lite mindre, och på startsidan stannar de när du inte rört något på en stund (de startar direkt när du trycker).
📥 Smart import, nytt: ✍️ Skriv själv = ett kort i taget – AI:n översätter (språk, ⇄ byter håll) eller skriver förklaringen (ämne) medan du skriver, Enter lägger till, och "Skrivet nu" visar allt du skrivit (inte skickat / i korgen / kort gjorda) så att du kan ändra eller ta bort det även efter att du skickat in. 🔗 Länk = klistra in upp till 5 länkar (webbsida, Google-dokument/-kalkylark/-presentation delade med "Alla som har länken", PDF på nätet) – workern hämtar dem; Quizlet stoppar sådant, exportera där i stället. Dela till appen: på Android och Chromebook (installerad app) kan du dela text, länkar, bilder och filer från andra appar till Spanska – de hamnar i korgen. När korten är gjorda frågar appen "Vill du rätta korten?" (ändra, ⇄ byt plats, ✕ ta bort) och sedan var de ska ligga – kortleken kan vara ny eller en du redan har (tryck på den).
📥 Smart import (experimentell, ikonen längst ner på startsidan; kan stängas av under ⚙ Inställningar → Övning → 🧪 Experimentellt): lägg allt material i en korg – Foto, PDF, Klistra in, Fil (Word .docx, Excel .xlsx, PowerPoint .pptx, CSV, Quizlet- och Anki-export), Presentation (PowerPoint .pptx, Google Presentationer nedladdade som .pptx/.odp eller PDF – flera och blandat; rubriker och talaranteckningar följer med som sammanhang; gamla .ppt och Keynote måste sparas om först), Läroboken, Topp 1000, Anteckningar, Färdiga lekar och Skriv själv – och tryck "Gör kort av allt". Appen väljer själv hur varje del läses (ordlista rad för rad eller AI-urval ur löptext), räknar begreppen på foton, kontrollerar korten tyst (stavning, saknade översättningar, misstänkta fel blir gula), slår ihop dubbletter, hoppar över det du redan har, lägger till artiklar på substantiv (inte på topp 1000) och tips om oregelbundna verb. Den frågar bara det den måste, en fråga i taget (t.ex. om ett ord finns med en annan betydelse), och sist var korten ska ligga: Mina kort, en egen kortlek eller båda. Till sist visas ungefär hur många procent av begreppen som kom med och vad som missades, med en Ångra-knapp. Maxtak: 20 bilder, 5 PDF:er, 150 000 tecken text och ungefär 1000 kort per omgång.
📘 Från läroboken (i Smart import → Läroboken, och i Klassisk under Mina kort): skriv bokens namn, kapitel och gärna vad kapitlet handlar om, välj antal ord (upp till 100 glosor eller 50 begrepp) – AI:n föreslår glosorna/begreppen. AI:n kan inte se boken: den säger om den känner igen boken, annars bygger listan på kapitlets tema. Man bockar av och kan rätta varje ord innan de läggs i Mina kort och (valfritt) i en ny kortlek för kapitlet. För exakt bokens glosor: fota glossidan.
📄 PDF:er med riktig text (t.ex. utskrifter från Glosor.eu, Word eller webbsidor) läses direkt i appen – exakt, snabbt och utan AI. Bara bilder och inskannade PDF:er läses av AI:n. Glosövningar i formatet "Vad heter X på spanska? Y" känns igen, även när svaret går över två rader. 📷 Från bild: AI:n räknar först hur många ord/begrepp bilden har, läser av dem och kontrollerar sedan att alla kom med – saknas något letar den upp just de orden. Rutan visar t.ex. "40 av 40". 📋 Ordlistor från foto eller inklistrad text: listor med "ord – översättning", "ord = översättning", "ord: förklaring", tabb, punkt- eller nummerlistor läses in rad för rad – alla ord kommer med. Rader som inte går att dela upp ligger kvar i textrutan. Ser texten ut som en ordlista utan avgränsare kan man kryssa i "Det här är en ordlista – ta med alla ord", så gör AI:n kort av varje rad i stället för att välja ut de viktigaste.
✨ Knapptemat Kosmos (⚙ Inställningar → Tema): varje knapp blir en nebulosa i sin egen färg med stjärnor, glöd när man håller över och en ljusblixt när man trycker. Passar ihop med bakgrunden Rymden (Inställningar → Bakgrund → Färdiga bakgrunder): stjärnor som glider, blinkar och ett stjärnfall ibland.
🎯 Välkomstguiden och Rekommenderat för dig: första gången ställs tre snabba frågor (språk, mörkt eller ljust, och vad man vill göra först: skriva in glosor eller prova färdiga ord). Efter första övningen kommer resten, och det går att hoppa över: namn, fler ämnen, hur man har pluggat, målet, vad som är svårast och hur mycket tid man har (man kan också skriva med egna ord). Sedan visas en personlig plan: Smart pluggande alltid, 2 övningar "Starkt rekommenderat för dig" och 3 "Även rekommenderat för dig". Märkena syns i Öva, och "Visa mig i Öva" gör en rundtur där allt utom knappen blir frostat. Gör om frågorna: ⚙ Inställningar → Övning → 🎯 Rekommenderat för dig.
🎰 Kasinot (Öva → Kortspel): en meny med neon och frostat glas. Spel: Blackjack (svara rätt på en glosa för att få dra ett vanligt kort – fel svar ger ett tiokort; Dubbla = glosa + ett kort; bläckfisken är dealer och 0–3 bläckfiskar kan spela bredvid), Texas Hold'em mot 1–3 bläckfiskar (du sitter vid bordet: dina två kort ligger med baksidan upp i handen – tryck ▼ Titta ner på dina kort, svep uppåt eller pil ner, och tryck på korten för att vända upp dem; ▲ Titta upp tar dig tillbaka till bordet; mörkar 5/10, fast höjning, max 3 höjningar per runda; en glosa varje runda – rätt svar visar din vinstchans och låter dig höja), Högre eller lägre (gissa nästa kort; rätt gissning ger 1 poäng, rätt glosa efteråt ger 2; rekordet sparas) och Kortspel mot bläckfisken. När man väljer spel väljer man vilka kort (leken man kom från, alla kort eller en kortlek) och motståndare. Marker: egna, bara i kasinot, 100 från början – slut på marker? Tryck Fyll på 100 marker gratis i kasinot. Glosorna ger XP som vanlig övning.
Kalender & prov: dagar som har varit har ett rött kryss och ämnets färg genomskinligt bakom, så att man ser vilken dag det är idag. Tryck på en dag i kalendern. Där kan man lägga in ett prov och vilka kortlekar man ska kunna (Smart pluggande planerar så att det sitter till provdagen), lägga till uppgifter som inte kräver kortlekar (t.ex. "Lämna in uppsatsen" – bocka av när de är klara) och skriva en anteckning för dagen. I Kalender-vyn ligger alla kommande prov i datumordning direkt under själva kalendern (ett prov försvinner dagen efter provdagen; tryck på ett prov för att visa dagen, ▶ för att plugga). Startsidan (uppifrån): ev. Äventyr, Öva, Mina kort, Kalender (med uppgifter för idag/försenade under knappen; proven syns inte på startsidan) – sedan Kortlekar och plugg-tidsgrafen. Provläget finns i Öva-menyn (öppnas det från en kortlek blir provet på den leken).
Klassrummet (🎓, en beta som bara ägaren ser: ⚙ Inställningar → Beta → Klassrummet; inte i matte, kräver AI): bläckfisken är lärare vid en tavla och tar initiativet. Den går igenom kalendern och tar provet som ligger närmast i ämnet (finns flera prov byter man med knapparna överst på pappret längst ner). Först frågar den vilket betyg du siktar på (E–A; kan också väljas i kalendern när man lägger in eller trycker på provet), sedan gör den en plan med lektioner som börjar från grunden och går uppåt i en takt man hänger med i – målet är att klara provet med marginal och kunna lite mer än det som krävs. Planen står på tavlan: ▶ nästa lektion, ✓ klara (med procent), ★ utmaning sist, och fokus eller de svåraste områdena. Utan prov kan man ändå få en plan för det man har i sina kortlekar. Rutan "Säg vad du behöver lära dig…" ger en lektion om just det. "↻ Gör om planen" gör en ny plan utifrån hur det har gått. I en lektion skriver läraren genomgångar och frågor på tavlan (överblicken). Vid en fråga tittar man ner på sin bänk (kameran tippar ner mot bordet) där frågan står på ett linjerat papper, skriven med blyerts: flerval kryssar man i rutan vid svaret, och skrivfrågor skriver man med tangentbordet direkt på pappret (med accentknappar i språk; Enter lämnar in). Läraren rättar på pappret med rödpenna: röd bock eller rött kryss i marginalen, rättad stavning, rätt svar och en kort förklaring, och vid långa AI-rättade svar grönt för det som var bra, rött för det som saknades och procenten inringad. Fler frågor hamnar under varandra på samma papper; när det är fullt läggs ett nytt papper fram. En blyertspenna ligger bredvid pappret medan frågan skrivs. Sedan lyfts den: på datorn är den muspekaren över pappret, och när man skriver eller kryssar glider spetsen dit och "skriver" (pennan pekar snett ner åt höger så att den inte täcker det som redan står). När frågan är klar läggs den ner igen. Under pennfodralet ligger glosboken (en röd anteckningsbok): hovra på den så rullar fodralet av, tryck så öppnas den. När en fråga är klar finns en ☆ i marginalen – tryck så öppnas glosboken, pennan skriver in begreppet och boken stängs igen. Allt i glosboken läggs också i Mina kort. Öppnar man boken själv kan man sudda bort ett begrepp med ✕ (ett suddgummi gnuggar bort raden från vänster till höger) – då tas det bort ur Mina kort igen (det hamnar i papperskorgen). Svarar man fel säger läraren vad som var fel (t.ex. "hablaste är du-formen"), skriver det i marginalen och vid nästan rätt skrivsvar stryks det som stämmer under med grönt och det som är fel med rött. Fastnar man: "🆘 Mer hjälp" – läraren går till tavlan och visar ett mönster, en minnesregel eller första steget, och på flerval stryker hon ett av de felaktiga alternativen. Sedan tittar man ner och försöker igen. I slutet av en lektion kommer en läxlapp med det man svarade fel på: "📌 Ta läxan" skriver in det i glosboken och ger ett läxförhör. Läxan sitter uppnålad i klassrummet ("Gör läxförhöret"), läraren påminner om den där och på startsidan (efter några timmar). Läxförhöret är en kort lektion med läxans begrepp – minst 80 % rätt direkt så är läxan klar (bonus-XP), annars ligger den kvar. Till vänster på bänken (på mobilen nere i hörnet, på tvären till höger) ligger ett pennfodral: hovra så dras blixtlåset upp en bit och färgpennor kikar fram. Tryck på det → man zoomar in på fodralet (resten blir suddigt), det öppnas och vecklas ut med blyertspennan, färgpennor (gul, orange, röd, rosa, lila, brun, blå, mörkblå, grön, svart) och pynt (linjal, kulspetspenna, suddgummi, vässare). Hovra på en penna så lyfts den mot en med vit kant; tryck så väljs den, fodralet stängs och den pennan ligger på bänken och skriver i sin färg (kryss och svar). Pennan man har på bänken har en tom plats i fodralet. Valet sparas. Esc eller tryck bredvid stänger utan att byta. Rätt och det man kan markeras med grönt, fel och det som saknades med rött. När läraren skriver på tavlan syns en kritbit som skriver texten. Efter ett rätt svar tittar man upp på tavlan av sig själv: efter 1,5 s på flerval, 2 s på ett ord och 4 s på längre svar – men i ämnen (inte språk) stannar man vid pappret när svaret är längre än en mening, tills man tittar upp själv. När frågan är klar och man tittar upp på tavlan (av sig själv eller genom att trycka på bordet) börjar läraren skriva nästa sak efter 1,5 sekunder – man behöver inte trycka "Fortsätt". Knapparna Fortsätt, ← Tillbaka och ✋ Räck upp handen ligger i menyn längst ner till vänster: en rund knapp (☰, eller grön med en pil när det finns något att fortsätta till) som växer upp till en meny i samma hörn. När läraren har skrivit något på tavlan kan man också trycka var som helst i klassrummet (inte på en knapp eller något annat som gör något) för att gå vidare – trycker man medan läraren skriver blir texten klar direkt först. På datorn: → eller Enter = Fortsätt, ← = Tillbaka, Esc stänger menyn. Tillbaka går till förra genomgången på tavlan; frågor man redan har svarat på hoppas sedan över när man går framåt igen. Tryck utanför pappret (på bordet) för att titta upp på tavlan igen, och tryck längst ner i klassrummet (eller på tavlan) för att titta ner. På datorn: ↑/↓ tittar upp/ner och 1–4 kryssar i ett svar. Genomgångar, förklaringar efter ✋ och slutet av lektionen visas på tavlan, så då tittar man upp automatiskt. Svarar man fel kommer först en ledtråd och ett nytt försök; blir det fel igen visas svaret med en förklaring och frågan kommer tillbaka i slutet av lektionen. Fel två gånger i rad → läraren förklarar på ett annat sätt med extra övningar. ✋ Räck upp handen (i menyn nere till vänster) = fråga läraren om lektionen, 📄 uppe till höger = anteckningar, ✕ = lämna (lektionen sparas, på den enheten, och "▶ Fortsätt lektionen" tar en tillbaka). Svaren ger XP som vanligt, och efter lektionen kommer resultatet, bonus-XP och nästa lektion – under 60 % lägger läraren in en repetition. Ibland dyker bläckfisken upp på startsidan i en pratbubbla och föreslår en lektion (Till klassrummet / Inte nu – oftare ju närmare provet är). I kalendern: tryck på ett kommande prov så syns läraren under det: betyget man siktar på, planen och lektionerna, de svåraste områdena (efter några lektioner) och "Till klassrummet".
Lucktexter i provläget: dra ett ord från ordbanken till en lucka, eller tryck på ordet så hamnar det i den markerade luckan. Man kan också skriva själv.
Skrivsvar: text inom parentes i kortets svar behöver man inte skriva – "(inte med i materialet) ett AB är aktiebolag" är rätt även om man bara skriver "ett AB är aktiebolag".
Äventyr: en stig med delar (plattformar): Grundord och Spanska steg 3 (i Spanska), en del per kategori i Mina kort, och sist delar som AI har skapat. Varje nivå är kort (2–4 ord, ungefär 4–6 övningar) och kontrollpunkten 🏆 ligger i slutet av varje del. Tryck på en nivå → Starta. När en nivå är klar finns knappen "Nästa nivå ▶" (eller "Nästa plattform ▶" / "Till kontrollpunkten ▶") som startar nästa nivå direkt, och "Till stigen". Progressen inne i en nivå sparas när man har gjort minst 2 övningar: går man ut fortsätter man där man var nästa gång (popupen på nivån visar "💾 Sparad" med "Fortsätt där du var" och "Börja om"). Det sparas bara på den enheten, i 7 dagar. Fler plattformar: längst ner på stigen finns "＋ Skapa ny plattform" (kräver AI) – AI:n gör en ny del med 2 kapitel och 20 nya ord som man inte redan har, ett steg svårare för varje ny plattform (språk: A1 → A2 → B1 → B2 → C1; i Spanska börjar AI-plattformarna på A2 eftersom Grundord och steg 3 finns). Man väljer nivå (språk: A1, A2, B1, B2, C1 – ämnen: Grund, E, C, A; förvalt är nästa steg i kurvan, märkt "nästa") och skriver själv ett område, t.ex. "verb", "oregelbundna verb i dåtid", "mat" eller "bolagsformer" (tomt = AI:n väljer). Bannern visar t.ex. "✨ AI · A2 · verb". När allt är klart erbjuder klar-skärmen "✨ Ny plattform ▶". 🗑 i bannern tar bort en AI-plattform (med Ångra). "⏩ Hoppa hit" på en låst del ger ett test med 3 hjärtan. Övningarna i Äventyr (som i Duolingo): flerval (vad betyder ordet, hur säger man det), lyssna och välj, skriv, para ihop (svenska till vänster, målspråket till höger – i varje lektion, fylls på med andra ord ur delen), prata in ordet, och i språk även övningar med hela meningar: "Översätt till spanska" och "Översätt till svenska" med ordbrickor (tryck på orden i rätt ordning, med några luriga extra ord), "Tryck på det du hör" (meningen läses upp, bygg den med ordbrickor, 🐢 = långsamt), "Välj ordet som saknas", "Skriv ordet som saknas", "Vad betyder det markerade ordet?", "Vad betyder meningen?", "Vad hör du?", "Skriv det du hör" och "Läs meningen högt". Lyssna-övningarna kommer bara när ljudet är på (🔊 uppe till höger i lektionen) och prata-övningarna bara när mikrofonen är på (🎤). Meningarna skrivs av AI:n (2 per ord, billigaste modellen, hämtas i förväg och sparas) – utan AI används kort som redan är meningar, annars blir det vanliga ordövningar. Lägger man ordbrickorna i en annan ordning som också är rätt (t.ex. "Jag äter idag" i stället för "Idag äter jag") avgör AI:n. Ordbrickorna har fasta platser: tar man ett ord ligger en mörkare plats kvar i samma storlek, så att de andra orden inte flyttar sig, och trycker man på ordet i svaret går det tillbaka till sin plats. Medan frågan läses upp läses ordbrickor och svar man trycker på inte upp (och frågan avbryts inte) – annars läses de upp som vanligt. Efter rättningen av ett flerval blir rätt svar grönt och ett fel rött. Svåra ord: ord och begrepp man har svarat fel på minst 3 gånger (i alla övningar) räknas som svåra tills man har svarat rätt 4 gånger i rad. I Äventyret blandas 1–2 svåra ord från andra plattformar in i varje lektion och kontrollpunkt (märkta "🔁 Svårt ord – övas extra"), och svarar man fel på ett svårt ord kommer det tillbaka redan efter ett par övningar. Längst ner under Fler plattformar finns "🔁 Dina svåraste ord" (ingen AI behövs): en knapp som gör en plattform av de (upp till 15) ord man har svarat fel på flest gånger i äventyret. Den plattformen är alltid öppen (låser inte och låses inte av resten), bannern visar "🔁 Svåra ord · alltid öppen", och det man klarar där räknas på orden på de vanliga plattformarna också. 🗑 tar bort den. Appen väljer den mest naturliga rösten som finns på enheten (bäst: Edge med "Natural"-röster, Google-röster i Chrome/Android, eller en "Förbättrad" röst på iPhone – den kan laddas ner under Inställningar → Hjälpmedel → Talat innehåll → Röster).
Planer (⚙ → Mitt konto → Se planerna): Gratis har alla övningar, egna kort, Äventyr och vänner men ingen AI och ingen import. Basic och Premium har AI. Nya konton kan få Basic gratis i 7 dagar och blir sedan Gratis; kort och framsteg finns kvar.
Smart pluggande och svåra ord (minst 3 fel): de märks "🔁 Svårt ord · X fel", kommer tillbaka tidigare efter ett fel och får fler försök, måste vara rätt två gånger (med några kort emellan, "🔁 Svårt ord – en gång till") innan de räknas som inlärda, får en extra repetition i omgången, kommer först bland repetitionerna och repeteras senast efter ett dygn tills de sitter. Smart pluggande sparar också omgången på samma sätt som Äventyr: efter 2 svar sparas den efter varje steg. Går man ut står det "💾 Fortsätt där du var" på Smart pluggande i Öva-menyn, och startknappen heter "Fortsätt där du var" (med "Börja om med en ny omgång" under). Bara på den enheten, i 7 dagar.
Flerval (även i Smart pluggande och Äventyr): appen visar aldrig två svarsalternativ som betyder samma sak (samma ord med/utan artikel, böjning eller annan ordning, förklaringar som säger samma sak, och kort som AI:n har grupperat), och ordet som frågas om döljs med "–" i förklaringarna – bara ord som är samma som begreppet (också böjt, t.ex. aktiebolag/aktiebolaget), inte delar av andra ord eller ord som bara liknar det, så att texten går att förstå (t.ex. "Aktiebolag är ett bolag …" visas som "Ett bolag …"). I själva frågan döljs bara exakt begreppet, om svaret står i den. Alla alternativ har samma form som rätt svar: är svaret en fråga (?/¿) är alla alternativ frågor, är det en hel mening är alla meningar, ett ord ger ord, och artikel (el/la, en/ett) ger artikel. Finns det för få sådana kort i ämnet gör appen egna felsvar av rätt svar genom att byta ett ord (ett annat frågeord, en annan verbform, ett annat substantiv med samma genus) – utan AI. Felsvar av ungefär samma längd väljs först. Bara det som visas ändras – korten är som de är.
🧹 Städa korten (Mina kort, bredvid Hitta dubletter – och "Städa korten med AI" i varje kortlek, kräver AI): appen letar själv upp kort vars förklaring innehåller sitt eget ord och kort som liknar varandra, och skickar bara dem till AI:n (billigaste modellen, 40 per anrop, övriga kort bara i kort form för jämförelse). AI:n skriver om förklaringarna utan ordet och grupperar kort som betyder samma sak, så att de aldrig blir svarsalternativ till varandra. Ett kollat kort skickas inte igen förrän det ändras. Efteråt visas vad som ändrades, med "↩ Ångra ändringarna". Nya förklaringar som AI:n skriver innehåller aldrig själva ordet.
Röstläge: ⚙ Inställningar → Övning → 🎙️ Röstläge (av/på, gäller bara den enheten; kräver Chrome eller Edge på dator, Android eller Chromebook och att mikrofonen är tillåten – fungerar bara delvis på iPhone). Med röstläget på går bara Skrivförhör att välja i Öva-menyn (även i ämnen) – de andra lägena är grå. Appen läser upp frågan, mikrofonen är av medan appen pratar och lyssnar sedan hela tiden; det man säger skrivs i svarsrutan. Säg "klar" (eller "listo") när du är färdig och "börja om" (eller "otra vez") för att tömma svaret – knapparna ✓ Klar, ↺ Börja om, ⏸ Pausa och 🔊 Läs igen gör samma sak, och man kan trycka på mikrofonen för att svara direkt utan att vänta på uppläsningen. Rättningen ger procent rätt och tål att taligenkänningen hör fel (ord som låter likadant, böjningar, siffror som ord, accenter); från 70 % räknas svaret som rätt (ljust ljud), under 70 % fel (mörkt ljud). Långa svar rättas av AI:n. Appen läser upp procenten och vad man behöver förbättra och går vidare till nästa fråga 2 sekunder efter (eller efter tiden i Gå vidare automatiskt, om den är på). Röstläget pausas när en meny öppnas och stängs av när man lämnar Skrivförhöret. Appen sparar och skickar inget ljud, bara texten (själva taligenkänningen sköts av webbläsaren).
Matte (ett ämne med typen 🧮 Matte – ☰ → ＋ Skapa nytt ämne → Typ: Matte): startsidan visar Fortsätt, Kartan, Det svåra och Mina kapitel. ＋ Nytt kapitel: skriv kapitlets namn, vad det går igenom (eller 📷 fota/PDF) och gärna 2–4 exempeluppgifter per delkapitel → 🧠 Analysera kapitlet. AI:n gör en karta (svep åt vänster på startsidan) med delkapitel, färdigheter på E-, C- och A-nivå, skattkistor, avsnittstest (75 % rätt för att klara) och ett kapiteltest med uppskattat betyg. ⏩ Hoppa hit låser upp ett delkapitel direkt. Uppgifterna får nya tal varje gång och appen räknar själv ut facit. Svara med knappsatsen (□/□ = bråk, x□ = exponent, √ = rot, f(x) = fler tecken, ABC = vanliga tangentbordet), med tangentbordet (/ = bråk, ^ = exponent, sqrt = rot, * = gånger, pi = π, <= = ≤, → eller Tab hoppar ut ur bråket) eller ✍️ Rita → ✨ Tolka (AI:n läser handskriften). 💡 Ledtråd, 📖 Visa lösningen, 🐙 Fråga bläckfisken, "Jag vet inte". Blir det fel kommer samma sorts uppgift tillbaka med nya tal, och efter omgången gör AI:n nya uppgifter som tränar på det som var svårt (🔁 Träna mer). ✏️ Ändra på kartan för att ändra eller ta bort kapitlet. 🧪 Exempelkapitlet går att prova utan AI.
Matteverktyg: när man lägger in eller ändrar ett kapitel kan man slå på 🧮 Kalkylator och 📈 Koordinatsystem under "Verktyg i uppgifterna" (appen föreslår dem om kapitlet verkar handla om t.ex. procent eller funktioner; i Ändra gäller ändringen direkt). De ligger sedan bredvid varje uppgift i kapitlet: till höger på en stor skärm (✕ stänger, knapparna uppe till höger öppnar igen) och bakom knapparna uppe till höger på mobilen (rutan öppnas ovanför och knappsatsen göms medan den är öppen). Kalkylatorn: ( ) %, sin/cos/tan och inverserna, ln, log, n!, eˣ, 10ˣ, |x|, x², xʸ, √, ∛, π, e, ANS (förra svaret), (−) negativt tal, EXP (·10^), a/b visar svaret som bråk, DEG/RAD (grader/radianer), historik (tryck för att använda ett svar), tangentbordet fungerar (Enter = lika med) och "till svaret" skriver in resultatet i uppgiften. Koordinatsystemet: Flytta (dra för att flytta, dra i en punkt), Punkt (tryck för att sätta ut – nära en graf hamnar den på grafen), Linje och Sträcka (tryck på två punkter; linjens ekvation med k och m, eller sträckans längd, visas under), Sudda, ångra och rensa. Skriv funktioner i "y =" (t.ex. 2x + 1, x^2 − 3, sin(x), abs(x), x = 3 för en lodrät linje), högst 8; raden under har mattetangenter (x, ^, √, π, sin, cos, ln, log, |x| …). Tidigare funktioner går att ändra direkt i listan (Enter ritar igen, Esc ångrar), tryck på färgpricken för att dölja. "Exempelgrafer" har färdiga roliga grafer (hjärta, smiley, sinusvåg, parabel …). Zooma obegränsat med +/−, scroll eller två fingrar, ⌂ = normal zoom med origo i mitten, rad/° för sin/cos/tan, ⤢ helskärm. Kopierad matte blir vanlig text. 🟰 Ekvationer (tredje verktyget, slås på som "Ekvationslösare"): skriv en ekvation i x (3x − 7 = 2x + 5, x^2 − 5x + 6 = 0, 2^x = 32, sin(x) = 0,5) eller två med x och y åtskilda med kommatecken (x + y = 5, x − y = 1) och tryck Lös – svaren visas exakt när det går (bråk, √), DEG/RAD för sin/cos, "Rita i koordinatsystemet" ritar båda leden och lösningarna. Tidigare ekvationer sparas – tryck för att ändra och lösa igen.
📸 Steg för steg (matte, knappen på mattens startsida, kräver AI): fota uppgiften (eller välj en bild) och/eller skriv den – skriv t.ex. "uppgift 2104 b" om bilden har flera. AI:n delar upp lösningen i steg. Varje steg: 💡 Ledtråd och "Visa steget" – ett steg i taget. Skriv ditt svar och tryck Kolla när du vill (XP när det är rätt; avrundat räcker om du skriver decimaler). "Visa hela lösningen" om man kör fast. Sedan svaret, en kontroll och ett vanligt misstag, 🎲 Ge mig en liknande uppgift och en ruta för att fråga om lösningen. Kalkylatorn, koordinatsystemet och ekvationslösaren finns alltid överst. De senaste uppgifterna sparas.
Anteckningar: den röda dokument-bubblan ovanför bläckfisken nere till höger. Egna anteckningar för varje ämne, kortlek och underlek, med flikar (＋ ny flik, dubbelklicka för att byta namn, ⋮ för ikon/duplicera/flytta/ta bort). ⤢ gör rutan stor; dra i vänster- eller överkanten för att ändra storlek (dubbelklicka på kanten = återställ). Markera text → "✨ Föreslå kort". 🤖 Fråga AI (längst ner i anteckningarna): en AI-ruta i dokumentet. Man kan fråga om det man skriver eller be den t.ex. "svara på begreppen jag skrivit", "förklara det markerade", "rätta stavfel", "sammanfatta" eller "gör frågor att plugga på". Allt AI:n ändrar blir förslag i texten (grönt = ny text, rött överstruket = text som tas bort) som man godkänner med ✓ eller avvisar med ✗, en i taget eller alla på en gång. Markerar man text först gäller frågan den delen.
Chatten (jag): bläckfiskbubblan nere till höger. ☰ = dina chattar (sök, fäst, byt namn, ta bort), ✎ = ny chatt, 📷 = läs av en bild eller PDF, snabbknappar som Sammanfatta och 🃏 Gör ett kort. Rutan går att dra större i kanterna.
Kistor 🎁: kistan är en bubbla nere till höger, ovanför dokumentbubblan (som Brawl Box i Brawl Stars): kistan på en gul skylt, en röd boll med hur många kistor man har att öppna och XP-mätaren längst ner (100 XP per kista). Bubblan syns överallt utom inne i övningarna. All XP du får fyller mätaren; när den är full får du en kista och mätaren börjar om, så man kan samla kistor och öppna dem när det passar. När man går ut ur en övning töms XP-chippet uppe till höger och XP:n flyger som små kulor till mätaren (med ljud), och siffran räknas upp när en kista blir klar. Får man en kista mitt i en övning kommer en liten popup "Ny kista!" med ett ljud, som är borta inom en sekund. Var 5:e kista är en Stor kista (4 prylar, minst en Super Rare) och var 20:e en Megakista (6 prylar, minst en Epic); vanliga kistor ger 2 prylar och mynt. Öppna (som i Brawl Stars, utan knappar): tryck på bubblan, tryck var som helst för att öppna kistan, sakerna kommer ut en i taget och vänds av sig själva (tryck för nästa), sist visas allt man fick – och nästa tryck öppnar nästa kista direkt, tills alla är öppnade (på datorn: mellanslag/Enter = tryck, Esc = hoppa till det man fick). Prylar tar man på sig i garderoben. Alla prylar har en raritet med egen färg: Common (grå), Rare (grön), Super Rare (blå), Epic (lila), Mythic (röd) och Legendary (guld). Vissa prylar finns bara i kistor (t.ex. Eldkrona, Laserögon, Änglavingar, Ljussvärd och de fem Legendary: Diamantkrona, Drakögon, Drakvingar, Jetpack och Kristallkula). Får man en pryl man redan har blir den till mynt. Över Legendary finns 🌌 Kosmisk (rymdfärger som skiftar): Svarta hålet (huvud), Supernova-ögonen (ansikte), Galaxmanteln (kropp) och Stjärnvalen (tillbehör) – väldigt animerade. De finns aldrig i kistor eller i butiken: man byter 5 Legendary mot 1 kosmisk (som man inte har) i Garderoben → Inventory → 🔄 Byt upp 5 → 1. De fem försvinner men kan fås igen i kistor. Bytet har en egen stor avslöjning (stjärnorna dras ihop, big bang, "KOSMISK!"). Kosmiska prylar ger krafter när bläckfisken har dem på sig: Svarta hålet = kistor kostar 90 XP i stället för 100; Supernova-ögonen = kombon ger 2× XP redan vid 4 i rad och 3× vid 8 i rad, och 25 % chans att kombon klarar ett fel ("STJÄRNSKÖLD!"); Galaxmanteln = +25 % mynt från allt och en extra pryl i varje megakista; Stjärnvalen = 10 % chans att en pryl i en kista blir en raritet bättre, och en gåva (15–30 mynt) första gången man kommer till startsidan varje dag. Har man alla fyra på sig samtidigt får bläckfisken ett norrsken runt sig och dubbel XP på dagens 10 första rätta svar. Krafterna som gäller just nu står i Inventory. I Butiken syns de under "🌌 Kosmiska" och kan provas. Tryck på kistan när den inte är full för att se hur det funkar.
Uppgraderingar: i Butiken finns fliken ⬆ Uppgraderingar som köps för mynt och gäller för alltid: Dubbla mynt (chans att få dubbla mynt), Myntmagnet (fler mynt), Dubbel XP (chans till dubbel XP på ett svar), Kombo-sköld (chans att behålla kombon vid fel), Snabbare kistor (kistmätaren fylls snabbare), Tur i kistor (chans att en pryl blir en raritet bättre) och Extra pryl (chans till en extra pryl i kistan). Varje nivå ger lite mer och nästa nivå kostar lite mer. Gratis uppgradering: ibland finns en i kistan (ungefär 7 % i vanliga kistor, 20 % i stora och 50 % i megakistor). Har man en står det "Gratis – X gratis perk-uppgraderingar kvar" på alla uppgraderingar, och man väljer själv vilken som höjs ett steg utan mynt; när de är använda syns priserna som vanligt igen. Byt upp: 🎒 Inventory → 🔄 Byt upp 5 → 1. Alla prylar visas; tryck på en så hamnar den i en av de fem rutorna, och sen visas bara dina andra prylar med samma raritet. Tryck på en ruta för att ta tillbaka prylen. När alla fem rutor är fyllda trycker man på Omvandla – då kommer en slumpad pryl med en raritet högre (som man inte har) upp i rutan till höger om likhetstecknet. Legendary kan inte bytas upp, prylar man har på sig tas av, och köpta prylar blir inte mynt igen.
Helskärm: knappen med fyra hörn uppe i Notes-rutan och i AI-chatten visar den i helskärm. Där finns bara 🏠 Hem (stänger och går till startsidan) och Minimera (tillbaka till vanlig storlek, eller Esc).
Garderob & butik: svep åt höger på startsidan (eller tryck "Garderob & butik" längst ner). Här syns även dina mynt och dagens utmaningar. Inventory (tryck för att ta på/av, en sak per plats: huvud, ansikte, kropp, tillbehör), Butik (tryck på en pryl för att prova, sedan Köp) och Utmaningar (tre nya varje dag som ger mynt). Mynt får man av att öva, utmaningar och märken. Tryck på namnet för att döpa om bläckfisken.
Konton: varje person har ett eget konto med användarnamn och lösenord (nya konton kräver en inbjudningskod). ⚙ → Mitt konto visar hur många foton, importer och prov som är kvar (olika många i Basic och Premium). Veckan är löpande: varje natt fylls en sjundedel på, aldrig till mer än en hel vecka, och är något slut står det vilken dag nästa kommer ( ord, chatt och övningar räknas inte), och där kan man byta lösenord, få en ny återställningskod, logga ut andra enheter, ladda ner allt eller ta bort kontot. "Se planerna" på samma sida jämför Basic och Premium (antal i veckan och pris). Glömt lösenord: "Glömt lösenordet?" på inloggningen och återställningskoden, eller en ny kod av den som bjöd in. När man loggar ut tas kontots data bort från enheten och kommer tillbaka vid nästa inloggning. Dela en kortlek: öppna leken → Dela kortleken → visa koden med fem siffror (gäller 1 eller 10 minuter). Den andra går till Alla mina kort → Hämta med kod. ⚙ → Hjälp → Feedback: skriv ett problem eller en idé till den som sköter appen och läs svaret där. Ägaren har också ⚙ → Hantera konton (bjuda in, byta nivå, stänga av, tak, pris per vecka och kostnad i dollar).
Inställningar (⚙ uppe till höger): Konto (Mitt konto, synka nu, logga ut) och 💾 Säkerhetskopia: "Ladda ner säkerhetskopia" sparar all data som en fil (även egna bakgrundsbilder; inte AI-kopplingen och inloggningen), "Återställ från fil" läser in en sådan fil (allt ersätts, även på kontot – en kopia av det man har laddas ner först). Utseende: Bakgrund (färger, toningar, egen bild och frostad effekt – det är här man byter bakgrund), Mörkt läge, Animationer. Övning: Röstläge, ⚡ Rätta direkt (tryck på ett svarsalternativ så rättas det på en gång, utan Kontrollera – gäller flerval i Äventyr och Matte; Flerval och Smart pluggande rättar alltid direkt), ⏩ Gå vidare automatiskt (nästa fråga kommer av sig själv efter rätt eller fel, som i röstläget; ⏱ Hur snabbt: 1, 1,5, 2, 3 eller 5 sekunder, vid fel visas svaret lite längre, och när AI:n har rättat ett långt svar och något saknades stannar frågan kvar extra länge – längre ju längre frågan är och ju mer som saknades, så att man hinner läsa; knappen Fortsätt/Nästa fylls som en nedräkning, tryck på den för att gå vidare direkt eller på rutan med svaret för att stanna kvar; gäller Äventyr, Matte, Flerval, Skrivförhör, Lyssna, Uttal, Verb, Svårt läge och Smart pluggande), Dagsmål, Smart repetition (kort kommer tillbaka efter 1, 3, 7, 14, 30 dagar), Öva mer på det du ofta får fel. ⚡ och ⏩ finns också uppe i lektionerna i Äventyr och Matte (bredvid 🔊 och 🎤) för att slå av och på direkt. Tangentbordet på mobilen: knappen Kontrollera (och Rätta) hamnar ovanför tangentbordet, och fältet skrollas fram, så man behöver inte fälla ner tangentbordet först – tangentbordets ✓/Klar-knapp rättar också. AI-koppling (worker-adress och appnyckel). Flashcards: vilket håll korten visas (Standard, Slump, Tvärtom). Memory: hur länge korten ligger uppvända. Övningsriktning för andra övningar. Nollställ progress. Kategorier.
Ämnen: ☰ uppe till vänster → välj ämne, ✏️ för att ändra (namn, ikon, färg, språk eller ämne), 🗂️ för kortlekarna, ＋ Skapa nytt ämne.
Plugg-tid: räknar tiden i alla övningslägen (även matte, Smart pluggande, Äventyr och provläget), när man chattar med AI:n och när man läser eller skriver i dokumenten – i rätt ämne. Menyer, listor och inställningar räknas inte, och klockan pausas om man inte rör något på en minut (i röstläget räknas det man säger).
Om eleven frågar något om appen som inte står här: säg ärligt att du inte är säker och föreslå var det troligen finns – hitta inte på knappar.`;
// Klassrummet är en beta: bara ägaren får veta om det
function chatGuide() {
  if (typeof ktAdmin === "function" && ktAdmin()) return APP_GUIDE;
  return APP_GUIDE.split("\n").filter(l => !/^(Klassrummet \(|Generalrepetition \(|🗣️ Prata med läraren)/.test(l)).join("\n");
}

// Välj ut de delar av guiden som frågan handlar om (hela guiden är för lång att skicka med).
// Rubriken i början av raden väger tyngst, och ovanliga ord väger mer än vanliga. Kostar ingen AI.
const CHAT_GUIDE_MAX = 6500, CHAT_LINE_MAX = 1700;
const CHAT_STOP = new Set("jag och att det den som hur kan man vad var när för med till från har inte ska skall vill gör göra min mitt mina din ditt dina en ett är på av om i du vi ni de dem sig så här där nu bara eller men också får går finns finnas varför vilken vilka vilket nån någon något några appen app fungerar funkar betyder hjälp hjälpa tack hej snälla sen sedan vara blir bli lite mer alla allt andra typ liksom väl ju kanske".split(" "));
const CHAT_SYN = [
  [/kompis|v[äa]nner|\bv[äa]n\b/, "vänner"], [/tävl|topplista|liga|hedda|pelle/, "veckoligan"], [/m[öo]rk|ljus[t ]|utseende|f[äa]rg|bakgrund/, "tema utseende inställningar"],
  [/l[öo]senord|logga|konto/, "konton"], [/pris|betala|kosta|premium|basic|gratis|prenum/, "planer konton"], [/glos|l[äa]gg(a|er) (in|till)|skriva in|nya ord/, "lägga till flashcards"],
  [/fota|foto|bild|kamera|skanna|pdf/, "fota smart import"], [/import|klistra|quizlet/, "smart import"], [/radera|slänga|ta bort|papperskorg|[åa]ngra/, "papperskorg ta bort"],
  [/prov|tenta|imorgon|i morgon/, "prov provläge förhör smart pluggande"], [/f[öo]rh[öo]r|testa mig/, "förhör"], [/kan jag|procent|%|kan du|sitter/, "provkoll förhör"],
  [/ljud|h[öo]gtalare/, "ljud inställningar"], [/st[äa]ng|sl[åa]r? (av|p[åa])|animation|st[äa]ll/, "inställningar"], [/byt.*(spr[åa]k|[äa]mne)|nytt (spr[åa]k|[äa]mne)/, "ämnen"], [/kist/, "kistor"], [/mynt|k[öo]pa/, "butik mynt"], [/streak|dagar i rad|dagsm[åa]l/, "dagliga belöningar"], [/namn.*uggl|uggl.*namn|maskot|kl[äa]der/, "garderob"],
  [/spara|flytta|ny telefon|byta dator/, "säkerhetskopia konton"], [/r[öo]st|mikrofon|uttal/, "röstläge uttalsträning"], [/verb|b[öo]j/, "verbtränare"]
];
function chatNorm(s) { return stripAccents(String(s || "").toLowerCase()); }
function chatWords(q, syn = false) {
  const t = String(q || "").toLowerCase(), extra = CHAT_SYN.filter(([rx]) => rx.test(t)).map(x => x[1]).join(" ");
  return [...new Set((syn ? extra : t + " " + extra).split(/[^a-zåäöéñü0-9]+/).filter(w => w.length > 2 && !CHAT_STOP.has(w)).map(w => { const n = chatNorm(w); return n.length > 5 ? n.slice(0, Math.max(5, n.length - 2)) : n; }))];
}
// Frågar eleven om själva appen? (workern har en egen, kortare lista och skickar bara med guiden när någon av dem säger ja)
const CHAT_APP_RX = /\b(app(en|ens)?|knapp\w*|installning\w*|meny\w*|startsida\w*|uggla\w*|blackfisk\w*|okto|kortlek\w*|underlek\w*|smart (plugg\w*|import)|provkoll\w*|provlage\w*|flashcard\w*|mina (kort|ord)|veckoliga\w*|liga(n)?|kist(a|an|or|orna)|garderob\w*|butik\w*|mynt|xp|streak\w*|widget\w*|losenord\w*|premium|basic|sakerhetskopi\w*|papperskorg\w*|kalendern|aventyret|kasino\w*|verbtranare\w*|svara ord|laxlapp\w*|vanlista\w*|animation\w*)\b/;
const CHAT_DO_RX = /\b(hur|var|kan|varfor|gar|vad)\b.*\b(lagg(a|er) (in|till)|byt(a|er)|andra(r)?|hitta(r)?|ta(r)? bort|radera\w*|sla(r)? (av|pa)|stang(a|er)|dela(r)?|importera\w*|fota(r)?|synka\w*|vann?|vanner|kompis\w*|glosor|forhor\w*|morkt|ljust|ljudet|konto\w*|star det \d+ ?(%|procent)|procent(en)?)(?!\w)/;
function chatIsApp(q) { const t = chatNorm(q).replace(/\b(jag|man|du|det har) /g, ""); return CHAT_APP_RX.test(t) || (t.length < 160 && CHAT_DO_RX.test(t)); }
// Långa rader kortas till början och de meningar som passar frågan
function chatCutLine(line, words) {
  if (line.length <= CHAT_LINE_MAX) return line;
  const parts = line.split(/(?<=[.!?)]) (?=[A-ZÅÄÖ"🎓📝✏])/), pts = parts.map((p, i) => ({ i, p, s: (i === 0 ? 99 : 0) + words.filter(w => chatNorm(p).includes(w)).length }));
  let len = 0; const keep = [];
  for (const x of pts.sort((a, b) => b.s - a.s || a.i - b.i)) { const p = x.p.slice(0, 600); if (len + p.length > CHAT_LINE_MAX) continue; keep.push({ ...x, p }); len += p.length + 1; }
  return keep.sort((a, b) => a.i - b.i).map(x => x.p).join(" ");
}
function chatGuideFor(messages) {
  const lines = chatGuide().split("\n"), asked = (messages || []).filter(m => m.role === "user").slice(-3).map(m => typeof m.content === "string" ? m.content : m.text || "").reverse();
  const last = asked[0] || "", now = chatWords(last.slice(0, 1200)), before = chatWords(asked.slice(1).join(" ").slice(0, 1200)).filter(w => !now.includes(w)), words = [...now, ...before], syn = chatWords(last.slice(0, 1200), true);
  const norm = lines.map(chatNorm), df = w => norm.filter(l => l.includes(w)).length;
  const wt = words.map(w => { const d = df(w); return d ? Math.log(1 + lines.length / d) * (now.includes(w) ? 1 : 0.35) * (syn.includes(w) ? 2 : 1) : 0; });
  const score = norm.map(l => { const head = l.slice(0, 70); return words.reduce((s, w, i) => s + (!wt[i] || !l.includes(w) ? 0 : wt[i] * (head.slice(0, 26).includes(w) ? 6 : head.includes(w) ? 3 : 1)), 0); });
  const must = [0, 1, 2, lines.length - 1], pick = new Set(must), out = new Map(must.map(i => [i, lines[i]]));
  let len = must.reduce((s, i) => s + lines[i].length, 0);
  let order = lines.map((_, i) => i).filter(i => score[i] > 0 && !pick.has(i)).sort((a, b) => score[b] - score[a]);
  if (!order.length) order = lines.map((_, i) => i).filter(i => /^(Lägga till|Kortlekar:|Öva:|Inställningar)/.test(lines[i]));
  const top = score[order[0]] || 0;
  for (const i of order) {
    if (pick.size >= must.length + 6 || (pick.size > must.length + 1 && score[i] < top * 0.22)) break;
    const l = chatCutLine(lines[i], words);
    if (len + l.length > CHAT_GUIDE_MAX) continue;
    pick.add(i); out.set(i, l); len += l.length + 1;
  }
  return { about: chatIsApp(last) || (last.length < 60 && asked.length > 1 && chatIsApp(asked[1] || "")), text: [...out].sort((a, b) => a[0] - b[0]).map(x => x[1]).join("\n") };
}

// När det redan finns ett samtal: snabbknappar som syftar på det senaste svaret och skickas direkt
const CHAT_FOLLOW = [
  { icon: "📝", title: "Sammanfatta", text: "Sammanfatta det där kort." },
  { icon: "🪄", title: "Enklare", text: "Skriv det enklare." },
  { icon: "💡", title: "Ge ett exempel", text: "Ge ett exempel." },
  { icon: "🎯", title: "Förhör mig", text: "Förhör mig på det här med 3 frågor." },
  { icon: "➕", title: "Förklara mer", text: "Förklara mer." }
];

function chatId() { return "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function chatNewId() { return "ch" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
// En rubrik direkt från första frågan, tills AI:n hunnit hitta på en bättre
function chatAutoTitle(msgs) {
  const first = (msgs || []).find(m => m.role === "user" && m.kind !== "ocr");
  if (!first) return (msgs || []).some(m => m.kind === "ocr") ? "📷 Text från bild" : "Ny chatt";
  let t = String(first.text).replace(/^(sammanfatta den här texten[^:]*:|skriv om det här med enklare ord:|förklara begreppet|förhör mig med \d+ frågor om|förhör mig om)\s*/i, "")
    .replace(/\s+/g, " ").trim();
  if (!t) t = String(first.text).replace(/\s+/g, " ").trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 42 ? t.slice(0, 41).replace(/\s+\S*$/, "") + "…" : t;
}
// Alla chattar i en konfig. Den gamla enda chatten (lsKey("chat")) blir den första.
function chatsLoad(cfgId = activeId) {
  const key = keyFor(cfgId, "chats");
  let list = load(key, null);
  if (!Array.isArray(list)) {
    list = [];
    const old = load(keyFor(cfgId, "chat"), []) || [];
    if (Array.isArray(old) && old.length) {
      // Samma id på alla enheter, så att chatten inte blir dubbel när enheterna synkar
      list.push({ id: "legacy", title: chatAutoTitle(old), auto: true, pinned: false, created: old[0].at || Date.now(), at: old[old.length - 1].at || Date.now(), msgs: old.slice(-CHAT_MAX) });
    }
    save(key, list);
  }
  return list.filter(c => c && c.id && Array.isArray(c.msgs));
}
function chatsSave(list, cfgId = activeId) {
  // Blir det för många tas de äldsta bort (aldrig fästa)
  if (list.length > CHATS_MAX) {
    const drop = list.filter(c => !c.pinned).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(0, list.length - CHATS_MAX).map(c => c.id);
    list = list.filter(c => !drop.includes(c.id));
  }
  save(keyFor(cfgId, "chats"), list);
}
// Ändrar en chatt utifrån det som är sparat just nu
function chatMutate(cfgId, id, fn) {
  const list = chatsLoad(cfgId), c = list.find(x => x.id === id);
  if (!c) return null;
  if (fn(c) === false) return c;
  c.msgs = c.msgs.slice(-CHAT_MAX);
  chatsSave(list, cfgId);
  return c;
}
// Vilken chatt som är öppen. Första gången på en enhet öppnas den senaste chatten.
function chatCurId(cfgId = activeId) {
  const v = load(keyFor(cfgId, "chatCur"), undefined);
  if (v === "new") return null;
  if (v === undefined || v === null) {
    const last = chatsLoad(cfgId).filter(c => c.msgs.length).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    return last ? last.id : null;
  }
  return v;
}
function chatSetCur(id, cfgId = activeId) { save(keyFor(cfgId, "chatCur"), id || "new"); }

// Bläckfiskens huvud (med hatt och glasögon om Okto har på sig sådana) – till knappen och chattens rubrik
function owlHead(mood = "idle", cls = "") {
  const d = el("span", "owl-head " + cls);
  d.dataset.mood = mood;
  d.classList.add("mascot");
  const svg = typeof mascotSVG === "function" ? mascotSVG(mood) : "";
  d.innerHTML = svg.replace('viewBox="0 -34 200 252"', typeof ovOn === "function" && ovOn() ? 'viewBox="28 2 144 144"' : 'viewBox="28 -16 144 144"');
  return d;
}

// Enkel och säker markdown: **fet**, *kursiv*, `kod`, punktlistor och numrerade listor
function chatMarkdown(text) {
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<i>$2</i>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
  const out = [];
  let list = null;
  for (const raw of String(text).split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line), ol = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (ul || ol) {
      const type = ul ? "ul" : "ol";
      if (!list || list.type !== type) { if (list) out.push(`</${list.type}>`); list = { type }; out.push(`<${type}>`); }
      out.push(`<li>${inline(ul ? ul[1] : ol[2])}</li>`);
      continue;
    }
    if (list) { out.push(`</${list.type}>`); list = null; }
    if (!line.trim()) { out.push('<div class="md-gap"></div>'); continue; }
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    out.push(h ? `<p><b>${inline(h[1])}</b></p>` : `<p>${inline(line)}</p>`);
  }
  if (list) out.push(`</${list.type}>`);
  return out.join("");
}

// Maskotens namn (du kan döpa om den under maskoten på startsidan)
function mName() { return typeof mascotName === "function" ? mascotName() : "Okto"; }
function mNameHtml() { return mName().replace(/[&<>"']/g, ch => "&#" + ch.charCodeAt(0) + ";"); }
async function aiChat(messages, c = cfg()) {
  const ai = aiConfig(), g = chatGuideFor(messages);
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "chat", messages, cfg: aiCfgPayload(c), name: mName(), guide: g.text, about: g.about })
  }, 60000);
}
// AI:n gör ett flashcard av det ni pratade om (🃏-knappen)
async function aiChatCard(messages, c = cfg()) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "chatCard", messages, cfg: aiCfgPayload(c) })
  }, 45000);
}
// AI:n hittar på en kort rubrik till chatten (som i Gemini)
async function aiChatTitle(text) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ mode: "title", text, cfg: aiCfgPayload() })
  }, 20000);
}
// "14:32", "Igår", "mån", "3 nov"
function chatWhen(ts) {
  const d = new Date(ts), now = new Date(), day = 86400000;
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  if (ts >= d0.getTime()) return d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  if (ts >= d0.getTime() - day) return "Igår";
  if (ts >= d0.getTime() - 6 * day) return ["sön", "mån", "tis", "ons", "tors", "fre", "lör"][d.getDay()];
  return d.getDate() + " " + ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][d.getMonth()];
}
function chatGroup(ts) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const t = d0.getTime(), day = 86400000;
  return ts >= t ? "Idag" : ts >= t - day ? "Igår" : ts >= t - 6 * day ? "Senaste veckan" : ts >= t - 30 * day ? "Senaste månaden" : "Äldre";
}

// ---------- Knappen och rutan ----------
const chatUI = (() => {
  const fab = el("button", "chat-fab");
  fab.type = "button";
  fab.title = `Fråga ${mName()} – AI-hjälp med skolarbetet`;
  fab.setAttribute("aria-label", "Öppna chatten med " + mName());
  const bubble = el("span", "chat-fab-bubble");
  bubble.append(owlHead("idle", "fab-owl"));
  fab.append(el("span", "chat-fab-ring"), bubble, el("span", "chat-fab-dots", "•••"));

  const panel = el("div", "chat-panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Chatt med " + mName());
  panel.innerHTML = `
    <div class="chat-head">
      <span class="chat-head-blob b1"></span><span class="chat-head-blob b2"></span>
      <button class="chat-hbtn chat-listbtn" type="button" title="Dina chattar" aria-label="Visa dina chattar" aria-expanded="false">
        <svg viewBox="0 0 24 24"><path d="M4 6h16 M4 12h16 M4 18h10"/></svg><span class="chat-listn"></span></button>
      <span class="chat-avatar"></span>
      <div class="chat-head-text"><b>Fråga ${mNameHtml()}</b><small class="chat-sub"></small></div>
      <button class="chat-hbtn chat-new" type="button" title="Ny chatt" aria-label="Starta en ny chatt">
        <svg viewBox="0 0 24 24"><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6 M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/></svg></button>
      <button class="chat-hbtn pf-full" type="button" title="Helskärm" aria-label="Visa i helskärm">
        <svg viewBox="0 0 24 24"><path d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5"/></svg></button>
      <button class="chat-hbtn pf-home" type="button" title="Hem" aria-label="Gå till startsidan">
        <svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5 M5.5 9.5V20h5v-6h3v6h5V9.5"/></svg></button>
      <button class="chat-hbtn pf-min" type="button" title="Minimera" aria-label="Lämna helskärm">
        <svg viewBox="0 0 24 24"><path d="M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5"/></svg></button>
      <button class="chat-hbtn chat-close" type="button" title="Stäng" aria-label="Stäng chatten">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12 M18 6L6 18"/></svg></button>
    </div>
    <div class="chat-body">
      <div class="chat-msgs" aria-live="polite"></div>
      <button class="chat-newmsg hidden" type="button" aria-label="Visa det nya svaret">
        <span class="cnm-dot"></span><span class="cnm-tx">Nytt svar</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14 M6 13l6 6 6-6"/></svg></button>
      <div class="chat-chips"></div>
      <form class="chat-form" autocomplete="off">
        <button class="chat-cam" type="button" title="Läs av en bild eller PDF (foto av boken, anteckningar, ett dokument)" aria-label="Bild eller PDF">
          <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z M12 10.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z"/></svg></button>
        <input class="chat-file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf,.pdf" multiple hidden>
        <textarea class="chat-input" rows="1" placeholder="Skriv till ${mNameHtml()}…" aria-label="Meddelande"></textarea>
        <button class="chat-send" type="submit" title="Skicka" aria-label="Skicka">
          <svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5z M11.5 13.5L20 4"/></svg></button>
      </form>
      <div class="chat-drawer-bg"></div>
      <aside class="chat-drawer" aria-label="Dina chattar">
        <div class="cd-top">
          <button class="cd-new" type="button"><svg viewBox="0 0 24 24"><path d="M12 5v14 M5 12h14"/></svg><span>Ny chatt</span></button>
          <label class="cd-search"><svg viewBox="0 0 24 24"><path d="M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M15.5 15.5L20 20"/></svg>
            <input type="search" placeholder="Sök i dina chattar…" aria-label="Sök i chattar"></label>
        </div>
        <div class="cd-list"></div>
      </aside>
    </div>`;
  document.body.append(fab, panel);

  // Dra i kanterna för att ändra storlek, som ett fönster i Windows. Rutan sitter fast nere till höger,
  // så den växer åt vänster och uppåt. Storleken sparas på den här enheten.
  for (const dir of ["n", "w", "nw"]) {
    const h = el("span", "chat-resize r-" + dir);
    h.title = "Dra för att ändra storlek";
    panel.append(h);
    h.addEventListener("pointerdown", e => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      const r = panel.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
      panel.classList.add("resizing");
      const move = ev => {
        const maxW = innerWidth - 24, maxH = innerHeight - 110;
        if (dir.includes("w")) panel.style.width = Math.round(Math.min(maxW, Math.max(300, r.width + sx - ev.clientX))) + "px";
        if (dir.includes("n")) panel.style.height = Math.round(Math.min(maxH, Math.max(340, r.height + sy - ev.clientY))) + "px";
      };
      const up = () => {
        panel.classList.remove("resizing");
        h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
        save("app.chatSize", { w: panel.style.width, h: panel.style.height });
      };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    });
    h.addEventListener("dblclick", () => { panel.style.width = panel.style.height = ""; save("app.chatSize", null); });
  }
  const savedSize = load("app.chatSize", null);
  if (savedSize) { if (savedSize.w) panel.style.width = savedSize.w; if (savedSize.h) panel.style.height = savedSize.h; }
  addEventListener("resize", () => {
    const r = panel.getBoundingClientRect();
    if (panel.style.width && r.width > innerWidth - 24) panel.style.width = (innerWidth - 24) + "px";
    if (panel.style.height && r.height > innerHeight - 110) panel.style.height = (innerHeight - 110) + "px";
  });

  const msgsEl = panel.querySelector(".chat-msgs"), input = panel.querySelector(".chat-input");
  const form = panel.querySelector(".chat-form"), sendBtn = panel.querySelector(".chat-send");
  const chips = panel.querySelector(".chat-chips"), sub = panel.querySelector(".chat-sub"), avatar = panel.querySelector(".chat-avatar");
  const drawer = panel.querySelector(".chat-drawer"), drawerBg = panel.querySelector(".chat-drawer-bg"), listEl = panel.querySelector(".cd-list");
  const search = panel.querySelector(".cd-search input"), listBtn = panel.querySelector(".chat-listbtn");
  let open = false, busy = null, menu = null;   // busy = { cfg, id } medan AI:n skriver

  // Tangenttryck i chatten ska inte styra övningen bakom (t.ex. mellanslag som vänder ett flashcard)
  panel.addEventListener("keydown", e => e.stopPropagation());

  // ---------- Vilken chatt är öppen? ----------
  function cur() { const id = chatCurId(); return id ? chatsLoad().find(c => c.id === id) || null : null; }
  function curMsgs() { return cur()?.msgs || []; }
  function isBusyHere() { return !!busy && busy.cfg === activeId && busy.id === chatCurId(); }

  function setAvatar(mood) { avatar.replaceChildren(owlHead(mood, "head-owl")); }

  function bubbleEl(m) {
    const row = el("div", "chat-row " + (m.role === "user" ? "me" : "ai") + (m.error ? " err" : ""));
    if (m.role !== "user") row.append(owlHead(m.error ? "sad" : "happy", "msg-owl"));
    const b = el("div", "chat-bubble");
    if (m.kind === "ocr") {
      // Text från en bild: visas ihopfälld, tryck för att se allt
      b.classList.add("ocr");
      b.append(el("b", "chat-ocr-h", "📷 Text från bild"));
      const body = el("div", "chat-ocr-body", m.text.replace(/^📷 Text från bild(\/PDF)?:\s*/, ""));
      b.append(body);
      if (m.text.length > 260) {
        b.classList.add("folded");
        const more = el("button", "chat-ocr-more", "Visa hela texten");
        more.type = "button";
        more.onclick = () => { const f = b.classList.toggle("folded"); more.textContent = f ? "Visa hela texten" : "Visa mindre"; };
        b.append(more);
      }
    } else if (m.role === "user") {
      // Matte i dina egna meddelanden (t.ex. från "Fråga bläckfisken" i matten) visas som matte
      if (typeof isMath === "function" && isMath() && /\$[^$\n]+\$/.test(m.text)) b.innerHTML = chatMarkdown(m.text); else b.textContent = m.text;
    }
    else b.innerHTML = chatMarkdown(m.text);
    row.append(b);
    if (m.role !== "user" && !m.error) {
      const copy = el("button", "chat-copy", "Kopiera");
      copy.type = "button";
      copy.onclick = async () => {
        try { await copyRich(chatMarkdown(m.text), mdPlain(m.text)); copy.textContent = "✓ Kopierat"; setTimeout(() => copy.textContent = "Kopiera", 1500); }
        catch { toast("Kunde inte kopiera"); }
      };
      b.append(copy);
    }
    if (m.error) {
      const retry = el("button", "chat-retry", "↻ Försök igen");
      retry.type = "button";
      retry.onclick = () => { const id = chatCurId(); chatMutate(activeId, id, c => { c.msgs = c.msgs.filter(x => x.id !== m.id); }); draw(); ask(id); };
      b.append(retry);
    }
    return row;
  }
  function welcome() {
    const c = cfg(), w = el("div", "chat-welcome");
    w.append(owlHead("wave", "welcome-owl"));
    w.append(el("b", "", `Hej! Jag är ${mName()} 🐙`));
    w.append(el("p", "", `Fråga mig vad som helst om skolarbetet. Ett nytt ämne? Starta en ny chatt med ✎ – dina tidigare chattar i ${c.name} hittar du under ☰.`));
    const grid = el("div", "chat-suggest");
    CHAT_SUGGEST.forEach((s, i) => {
      const b = el("button", "chat-sug");
      b.type = "button"; b.style.setProperty("--i", i);
      b.append(el("span", "chat-sug-ic", s.icon), el("b", "", s.title));
      b.onclick = () => { input.value = s.text; autosize(); input.focus(); input.setSelectionRange(input.value.length, input.value.length); };
      grid.append(b);
    });
    w.append(grid);
    // Fortsätt där du var
    const recent = chatsLoad().filter(x => x.msgs.length).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
    if (recent.length) {
      const r = el("div", "chat-recent");
      r.append(el("small", "", "Fortsätt där du var:"));
      for (const x of recent) {
        const b = el("button", "chat-recent-btn"); b.type = "button";
        b.append(el("span", "", (x.pinned ? "📌 " : "💬 ") + x.title), el("small", "", chatWhen(x.at || x.created)));
        b.onclick = () => openChat(x.id);
        r.append(b);
      }
      w.append(r);
    }
    return w;
  }
  function drawChips(list) {
    chips.innerHTML = "";
    chips.classList.toggle("hidden", !list.length);
    // 🃏 Gör ett flashcard av det ni pratade om
    if (list.some(m => m.role === "assistant" && !m.error)) {
      const b = el("button", "chat-chip chat-cardchip"); b.type = "button";
      b.innerHTML = `<span class="ccc-ic" aria-hidden="true"><i></i><i></i></span><span>Gör ett kort</span>`;
      b.title = "Gör ett flashcard av det ni precis pratade om";
      b.disabled = !!cardBusy;
      b.onclick = makeChatCard;
      chips.append(b);
    }
    // Följdfrågor om det ni precis pratade om – skickas direkt
    for (const s of CHAT_FOLLOW) {
      const b = el("button", "chat-chip"); b.type = "button";
      b.textContent = `${s.icon} ${s.title}`;
      b.title = `Skicka: "${s.text}"`;
      b.onclick = () => { if (busy) return; input.value = s.text; form.requestSubmit(); };
      chips.append(b);
    }
  }
  // keep = stanna kvar där man är i chatten (t.ex. när AI:n har svarat klart) i stället för att hoppa längst ner
  function draw(keep = false) {
    const keepTop = keep ? msgsEl.scrollTop : null;
    const c = cfg(), chat = cur(), list = chat?.msgs || [];
    const hasIcon = chat && /^\p{Extended_Pictographic}/u.test(chat.title);
    sub.textContent = chat ? (chat.pinned ? "📌 " : hasIcon ? "" : "💬 ") + chat.title : `✨ Ny chatt · ${c.icon || ""} ${c.name}`;
    sub.title = chat ? chat.title : "";
    if (typeof klPaint === "function") klPaint(panel, cfgColor(c));
    msgsEl.innerHTML = "";
    if (!aiEnabled()) {
      const w = el("div", "chat-welcome");
      w.append(owlHead("sad", "welcome-owl"), el("b", "", ktFree() ? "Chatten ingår i Basic" : "AI:n är inte kopplad"), el("p", "", ktFree() ? "Då kan jag förklara ord, förhöra dig och hjälpa dig med läxan." : "Logga in, eller fyll i AI-koppling under ⚙ Inställningar, så kan du chatta med mig."));
      if (ktFree()) { const b = el("button", "btn good", "Se planerna"); b.type = "button"; b.onclick = () => { close(); grPlans(); }; w.append(b); }
      msgsEl.append(w);
    } else if (!list.length) msgsEl.append(welcome());
    else list.forEach(m => msgsEl.append(bubbleEl(m)));
    if (isBusyHere()) msgsEl.append(typingEl());
    const pc = cardEl();
    if (pc) msgsEl.append(pc);
    drawChips(list);
    const n = mName();
    input.placeholder = list.length ? `Skriv till ${n}… t.ex. ”sammanfatta”` : `Skriv till ${n}…`;
    panel.querySelector(".chat-head-text b").textContent = "Fråga " + n;
    panel.setAttribute("aria-label", "Chatt med " + n);
    fab.title = `Fråga ${n} – AI-hjälp med skolarbetet`;
    fab.setAttribute("aria-label", "Öppna chatten med " + n);
    const all = chatsLoad().filter(x => x.msgs.length);
    panel.querySelector(".chat-listn").textContent = all.length ? String(all.length) : "";
    panel.querySelector(".chat-listn").classList.toggle("dot", all.some(x => x.unread));
    panel.querySelector(".chat-new").disabled = !list.length && !chat;
    sendBtn.disabled = !!busy;
    if (chat?.unread) chatMutate(activeId, chat.id, x => { if (!x.unread) return false; x.unread = false; });
    if (keepTop != null) msgsEl.scrollTop = keepTop;
    else { scrollDown(); newMsgHide(); }
    if (drawer.classList.contains("open")) drawList();
  }
  function typingEl() {
    const row = el("div", "chat-row ai typing");
    row.append(owlHead("think", "msg-owl"));
    const b = el("div", "chat-bubble");
    b.append(el("i"), el("i"), el("i"));
    row.append(b);
    return row;
  }
  function scrollDown() { requestAnimationFrame(() => { msgsEl.scrollTop = msgsEl.scrollHeight; }); }
  // ---------- Nytt svar: ingen hoppning – en röd knapp visar att det finns ett nytt svar längre ner ----------
  const newBtn = panel.querySelector(".chat-newmsg");
  let newRow = null;
  function newMsgHide() { newRow = null; newBtn.classList.add("hidden"); }
  // Syns hela det nya svaret (eller är man längst ner)? Då behövs inte knappen
  function newMsgSeen() {
    if (!newRow || !newRow.isConnected) return true;
    const box = msgsEl.getBoundingClientRect(), r = newRow.getBoundingClientRect();
    return r.bottom <= box.bottom + 4 || msgsEl.scrollTop + msgsEl.clientHeight >= msgsEl.scrollHeight - 6;
  }
  function newMsgShow(row) {
    newRow = row;
    if (newMsgSeen()) return newMsgHide();
    newBtn.querySelector(".cnm-tx").textContent = "Nytt svar från " + mName();
    // Precis ovanför förslagsknapparna och skrivfältet
    const body = msgsEl.parentElement;
    newBtn.style.bottom = Math.max(12, body.getBoundingClientRect().bottom - msgsEl.getBoundingClientRect().bottom + 12) + "px";
    newBtn.classList.remove("hidden");
    playClass(newBtn, "cnm-pop");
  }
  msgsEl.addEventListener("scroll", () => { if (newRow && newMsgSeen()) newMsgHide(); }, { passive: true });
  newBtn.onclick = () => {
    const row = newRow;
    newMsgHide();
    if (!row || !row.isConnected) return scrollDown();
    // Till början av svaret, så att man kan läsa det uppifrån
    const top = row.getBoundingClientRect().top - msgsEl.getBoundingClientRect().top + msgsEl.scrollTop - 8;
    msgsEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };
  function autosize() { input.style.height = "auto"; input.style.height = Math.min(140, input.scrollHeight) + "px"; }

  // ---------- 🃏 Gör ett flashcard av samtalet ----------
  // pendingCard = { cfg, chat, front, back, tip, topic, added, err } – visas sist i chatten tills du lägger till eller stänger
  let cardBusy = null, pendingCard = null;
  async function makeChatCard() {
    const chat = cur();
    if (!chat || cardBusy) return;
    if (!aiEnabled()) { aiStop("AI:n är inte kopplad", "Chatten"); return; }
    const forCfg = activeId, msgs = chat.msgs.filter(m => !m.error).slice(-14).map(m => ({ role: m.role, text: m.text }));
    cardBusy = { cfg: forCfg, chat: chat.id };
    pendingCard = { cfg: forCfg, chat: chat.id, loading: true };
    setAvatar("think");
    draw();
    try {
      const r = await aiChatCard(msgs);
      pendingCard = { cfg: forCfg, chat: chat.id, front: r.front, back: r.back, tip: r.tip || "", topic: r.topic || "", tipOn: false,
        deck: typeof notesDeck !== "undefined" && notesDeck && typeof klDeck === "function" && klDeck(notesDeck) ? notesDeck : null, deckOn: true };
      setAvatar("happy");
    } catch (e) {
      pendingCard = { cfg: forCfg, chat: chat.id, err: String(e.message || e) };
      setAvatar("sad");
    }
    cardBusy = null;
    setTimeout(() => setAvatar("idle"), 2200);
    if (open && activeId === forCfg) { draw(); const c = msgsEl.querySelector(".chat-card"); if (c) playClass(c, "chat-pop"); }
  }
  function cardEl() {
    const p = pendingCard;
    if (!p || p.cfg !== activeId || p.chat !== chatCurId()) return null;
    const row = el("div", "chat-row ai chat-cardrow");
    row.append(owlHead(p.err ? "sad" : p.loading ? "think" : "happy", "msg-owl"));
    const box = el("div", "chat-card" + (p.added ? " added" : ""));
    row.append(box);
    const lang = isLanguage(), c = cfg();
    const head = el("div", "cc-head");
    head.append(el("b", "", p.added ? "✓ Kortet är tillagt" : "🃏 Nytt kort" + (p.topic ? ` · ${p.topic}` : "")));
    if (!p.loading) {
      const x = el("button", "cc-x", "✕"); x.type = "button"; x.title = "Stäng"; x.setAttribute("aria-label", "Stäng kortet");
      x.onclick = () => { pendingCard = null; draw(); };
      head.append(x);
    }
    box.append(head);
    if (p.loading) {
      const l = el("div", "cc-loading");
      l.append(el("span", "cc-spin"), el("span", "", "Gör ett kort av det vi pratade om…"));
      box.append(l);
      return row;
    }
    if (p.err) {
      box.append(el("p", "cc-err", "Det gick inte att göra kortet: " + p.err));
      const again = el("button", "cc-btn alt", "↻ Försök igen"); again.type = "button"; again.onclick = makeChatCard;
      box.append(again);
      return row;
    }
    // Framsida och baksida – går att ändra innan du lägger till
    const faces = el("div", "cc-faces");
    const face = (label, key, cls) => {
      const f = el("label", "cc-face " + cls);
      const ta = el("textarea", "cc-text"); ta.rows = 1; ta.value = p[key]; ta.disabled = !!p.added; ta.spellcheck = !lang || key === "front";
      const fit = () => { ta.style.height = "auto"; ta.style.height = Math.min(160, ta.scrollHeight) + "px"; };
      ta.oninput = () => { p[key] = ta.value; fit(); };
      ta.addEventListener("keydown", e => e.stopPropagation());
      requestAnimationFrame(fit);
      f.append(el("small", "", label), ta);
      return f;
    };
    faces.append(face(lang ? "Framsida · svenska" : `Framsida · ${c.front || "begrepp"}`, "front", "front"),
      face(lang ? `Baksida · ${c.langName || "spanska"}` : `Baksida · ${c.back || "förklaring"}`, "back", "back"));
    box.append(faces);
    if (p.tip) {
      const t = el("label", "cc-tip");
      const cb = el("input"); cb.type = "checkbox"; cb.checked = !!p.tipOn; cb.disabled = !!p.added;
      cb.onchange = () => { p.tipOn = cb.checked; };
      t.append(cb, el("span", "", `💡 ${p.tip}`));
      t.title = "Bocka i för att lägga minnesknepet på baksidan";
      box.append(t);
    }
    const same = cards.some(x => searchNorm(x.sv) === searchNorm(p.front.trim()));
    if (same && !p.added) box.append(el("p", "cc-warn", "⚠ Du har redan ett kort med samma framsida."));
    if (p.deck && !p.added) {
      const d = klDeck(p.deck), t = el("label", "cc-deck");
      const cb = el("input"); cb.type = "checkbox"; cb.checked = p.deckOn !== false;
      cb.onchange = () => { p.deckOn = cb.checked; };
      t.append(cb, el("span", "", `Lägg också i kortleken ${d.name}`));
      box.append(t);
    }
    const row2 = el("div", "cc-actions");
    if (p.added) {
      row2.append(el("span", "cc-done", p.addedText || "Finns nu i Mina kort"));
    } else {
      const add = el("button", "cc-btn add"); add.type = "button";
      add.innerHTML = `<span>＋</span> Lägg till i Mina kort`;
      add.onclick = () => addChatCard(add);
      const again = el("button", "cc-btn alt", "↻ Ett annat"); again.type = "button"; again.title = "Gör ett nytt förslag";
      again.onclick = makeChatCard;
      row2.append(add, again);
    }
    box.append(row2);
    return row;
  }
  function addChatCard(btn) {
    const p = pendingCard;
    if (!p || p.added) return;
    const front = p.front.trim(), back = (p.back.trim() + (p.tipOn && p.tip ? `\n💡 ${p.tip}` : "")).trim();
    if (!front || !back) { toast("Skriv något på båda sidorna först"); return; }
    if (p.cfg !== activeId) { toast("Byt tillbaka till ämnet där chatten finns först"); return; }
    const c = newCard(front, back);
    c.cat = typeof catForNew === "function" ? catForNew() : null;
    c.check = { status: "ok", byAi: true }; c.filledBy = "ai"; c.fromChat = true;
    cards.unshift(c); saveCards();
    let deckName = "";
    if (p.deck && p.deckOn !== false && typeof klAddFromImport === "function" && klDeck(p.deck)) {
      const keep = klImportTarget;
      klImportTarget = p.deck; klAddFromImport(c); klImportTarget = keep;
      deckName = klDeck(p.deck).name;
    }
    p.added = true;
    p.addedText = deckName ? `Finns nu i Mina kort och i ${deckName}` : "Finns nu i Mina kort";
    burst(btn, ["🃏", "✨", "💚", "⭐"], 14);
    toast(`🃏 Kortet ”${front.slice(0, 40)}” är tillagt`);
    draw();
    // Syns direkt om du står i Mina kort, på startsidan eller i kortleken
    if (["mycards", "home", "kl-deck", "kl"].includes(currentView) && typeof reopen === "function") { try { reopen(); } catch { /* inget */ } }
  }

  // ---------- Chattlistan (☰) ----------
  function drawList() {
    closeMenu();
    const q = searchNorm(search.value.trim());
    const all = chatsLoad().filter(x => x.msgs.length).sort((a, b) => (b.at || 0) - (a.at || 0));
    const hits = q ? all.filter(x => searchNorm(x.title).includes(q) || x.msgs.some(m => searchNorm(m.text || "").includes(q))) : all;
    listEl.innerHTML = "";
    if (!all.length) { listEl.append(el("p", "cd-empty", "Inga chattar än. Skriv en fråga så hamnar chatten här – ett nytt ämne blir en ny chatt.")); return; }
    if (!hits.length) { listEl.append(el("p", "cd-empty", `Inga chattar med ”${search.value.trim()}”.`)); return; }
    const groups = new Map();
    for (const x of hits) {
      const g = x.pinned ? "📌 Fästa" : chatGroup(x.at || x.created || 0);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(x);
    }
    const order = ["📌 Fästa", "Idag", "Igår", "Senaste veckan", "Senaste månaden", "Äldre"];
    const curId = chatCurId();
    let i = 0;
    for (const g of order) {
      if (!groups.has(g)) continue;
      listEl.append(el("small", "cd-group", g));
      for (const x of groups.get(g)) {
        const row = el("div", "cd-row" + (x.id === curId ? " on" : "") + (x.unread ? " unread" : ""));
        row.style.setProperty("--i", i++);
        row.dataset.id = x.id;
        const openB = el("button", "cd-open"); openB.type = "button";
        const last = [...x.msgs].reverse().find(m => !m.error);
        const prev = last ? (last.role === "user" ? "Du: " : "") + String(last.text).replace(/^📷 Text från bild(\/PDF)?:\s*/, "📷 ").replace(/[*`#]/g, "").replace(/\s+/g, " ").slice(0, 70) : "";
        const top = el("span", "cd-t");
        top.append(el("span", "cd-title", x.title), el("span", "cd-time", chatWhen(x.at || x.created || Date.now())));
        openB.append(top, el("span", "cd-p", prev));
        openB.onclick = () => openChat(x.id);
        openB.ondblclick = e => { e.preventDefault(); rename(x.id); };
        const more = el("button", "cd-more", "⋮"); more.type = "button";
        more.title = "Fäst, byt namn eller ta bort"; more.setAttribute("aria-label", `Alternativ för ${x.title}`);
        more.onclick = e => { e.stopPropagation(); openMenu(x, more); };
        row.append(openB, more);
        listEl.append(row);
      }
    }
  }
  function showList() {
    drawer.classList.add("open"); drawerBg.classList.add("open"); listBtn.setAttribute("aria-expanded", "true");
    search.value = "";
    drawList();
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => search.focus(), 200);
  }
  function hideList() { closeMenu(); drawer.classList.remove("open"); drawerBg.classList.remove("open"); listBtn.setAttribute("aria-expanded", "false"); }
  listBtn.onclick = () => drawer.classList.contains("open") ? hideList() : showList();
  drawerBg.onclick = hideList;
  search.oninput = drawList;
  search.onkeydown = e => { if (e.key === "Escape") { e.preventDefault(); if (search.value) { search.value = ""; drawList(); } else hideList(); } };

  function openChat(id) {
    chatSetCur(id);
    hideList();
    draw();
    playClass(msgsEl, "view-enter");
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => input.focus(), 150);
  }
  function newChat(opts = {}) {
    // En ny chatt sparas först när du skriver något i den (som i Gemini)
    chatSetCur(null);
    hideList();
    if (opts.text) {
      if (!aiEnabled()) { aiStop("AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙", "Chatten"); if (!open) show(); else draw(); return; }
      if (busy) { toast(`Vänta tills ${mName()} har svarat klart`); if (!open) show(); return; }
      const id = createChat(opts.title, [{ id: chatId(), role: "user", text: opts.text, at: Date.now(), ...(opts.kind ? { kind: opts.kind } : {}) }], opts.autoTitle);
      if (!open) show(); else draw();
      if (!opts.kind) ask(id);
      return id;
    }
    if (!open) show(); else { draw(); playClass(msgsEl, "view-enter"); }
    input.value = ""; autosize();
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => input.focus(), 150);
    return null;
  }
  function createChat(title, msgs, autoTitle = false) {
    const id = chatNewId(), list = chatsLoad();
    list.push({ id, title: title || chatAutoTitle(msgs), auto: !title || autoTitle, pinned: false, created: Date.now(), at: Date.now(), msgs });
    chatsSave(list);
    chatSetCur(id);
    return id;
  }
  // Byt namn direkt i listan
  function rename(id) {
    closeMenu();
    const row = listEl.querySelector(`.cd-row[data-id="${CSS.escape(id)}"]`);
    if (!row) return;
    const t = row.querySelector(".cd-title"), old = t.textContent;
    const inp = el("input", "cd-input"); inp.value = old; inp.maxLength = 60; inp.setAttribute("aria-label", "Chattens namn");
    t.replaceWith(inp);
    inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value.trim().slice(0, 60);
      if (ok && v && v !== old) chatMutate(activeId, id, c => { c.title = v; c.auto = false; });
      drawList(); draw();
    };
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); finish(true); } if (e.key === "Escape") { e.preventDefault(); finish(false); } };
    inp.onclick = e => e.stopPropagation();
    inp.onblur = () => finish(true);
  }
  async function remove(x) {
    closeMenu();
    const yes = await confirmDialog({ title: `Ta bort chatten ”${x.title}”?`, icon: "🗑️", danger: true, ok: "Ta bort", cancel: "Behåll",
      text: "Alla meddelanden i chatten försvinner. Dina andra chattar påverkas inte. Det går inte att ångra." });
    if (!yes) return;
    chatsSave(chatsLoad().filter(c => c.id !== x.id));
    if (chatCurId() === x.id) chatSetCur(null);
    draw(); drawList();
    toast("🗑️ Chatten är borttagen");
  }
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(x, anchor) {
    closeMenu();
    menu = el("div", "nt-menu cd-menu");
    menu.setAttribute("role", "menu");
    const item = (icon, text, fn, cls = "") => {
      const b = el("button", cls); b.type = "button"; b.setAttribute("role", "menuitem");
      b.append(el("span", "nt-mi-ic", icon), el("span", "", text));
      b.onclick = e => { e.stopPropagation(); fn(); };
      menu.append(b);
    };
    item(x.pinned ? "📍" : "📌", x.pinned ? "Lossa" : "Fäst överst", () => { closeMenu(); chatMutate(activeId, x.id, c => { c.pinned = !c.pinned; }); drawList(); draw(); });
    item("✏️", "Byt namn", () => rename(x.id));
    item("🗑", "Ta bort", () => remove(x), "danger");
    drawer.append(menu);
    const dr = drawer.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    menu.style.top = Math.max(8, Math.min(dr.height - menu.offsetHeight - 8, ar.bottom - dr.top + 4)) + "px";
    menu.style.right = "10px";
    menu.querySelector("button")?.focus();
    menu.onkeydown = e => { if (e.key === "Escape") { e.preventDefault(); closeMenu(); } };
  }
  document.addEventListener("pointerdown", e => { if (menu && !menu.contains(e.target)) closeMenu(); }, true);

  // ---------- Fråga AI:n ----------
  async function ask(id = chatCurId()) {
    const forCfg = activeId, chat = chatsLoad(forCfg).find(c => c.id === id);
    if (!chat || !chat.msgs.length || busy) return;
    busy = { cfg: forCfg, id };
    sendBtn.disabled = true;
    setAvatar("think");
    fab.classList.add("thinking");
    draw();
    let reply;
    try {
      const r = await aiChat(chat.msgs.filter(m => !m.error).slice(-20).map(m => ({ role: m.role, content: m.text })));
      reply = { id: chatId(), role: "assistant", text: r.text + (r.cut ? "\n\n*(Svaret blev långt och klipptes av – skriv “fortsätt” så skriver jag mer.)*" : ""), at: Date.now() };
    } catch (e) {
      reply = { id: chatId(), role: "assistant", error: true, text: `Hoppsan, jag kunde inte svara just nu: ${e.message || e}`, at: Date.now() };
    }
    // Svaret sparas i chatten frågan ställdes i, även om du hunnit byta chatt eller konfig
    const viewing = open && activeId === forCfg && chatCurId() === id;
    const saved = chatMutate(forCfg, id, c => { c.msgs.push(reply); c.at = Date.now(); if (!viewing) c.unread = true; });
    busy = null; sendBtn.disabled = false;
    fab.classList.remove("thinking");
    setAvatar(reply.error ? "sad" : "happy");
    setTimeout(() => setAvatar("idle"), 2500);
    if (!open) fab.classList.add("unread");
    if (open && activeId === forCfg) {
      // Stanna kvar på samma höjd i chatten – en röd knapp visar att det finns ett nytt svar
      draw(true);
      if (chatCurId() === id) {
        const rows = msgsEl.querySelectorAll(".chat-row.ai"), last = rows[rows.length - 1];
        if (last) { playClass(last, "chat-pop"); newMsgShow(last); }
      }
    }
    // Första svaret: AI:n ger chatten en rubrik
    if (saved && !reply.error && saved.auto && saved.msgs.filter(m => m.role === "assistant" && !m.error).length === 1) nameChat(forCfg, id);
  }
  async function nameChat(forCfg, id) {
    const chat = chatsLoad(forCfg).find(c => c.id === id);
    if (!chat || !aiEnabled()) return;
    const q = chat.msgs.filter(m => m.role === "user").map(m => m.text).join("\n").slice(0, 900);
    const a = (chat.msgs.find(m => m.role === "assistant" && !m.error)?.text || "").slice(0, 500);
    try {
      const r = await aiChatTitle(`Elev: ${q}\n\nAI: ${a}`);
      const title = String(r.title || "").trim().slice(0, 48);
      if (!title) return;
      chatMutate(forCfg, id, c => { if (!c.auto) return false; c.title = title; c.auto = "ai"; });
      if (open && activeId === forCfg) {
        const row = newRow, idx = row ? [...msgsEl.children].indexOf(row) : -1;
        draw(true);
        if (idx >= 0 && msgsEl.children[idx]) newMsgShow(msgsEl.children[idx]);
        if (drawer.classList.contains("open")) drawList();
      }
    } catch { /* rubriken från första frågan får duga */ }
  }
  // Lägger till ett meddelande i den öppna chatten – eller i en ny om ingen är öppen
  function addMsg(msg) {
    const id = chatCurId(), chat = cur();
    if (chat) { chatMutate(activeId, id, c => { c.msgs.push(msg); c.at = Date.now(); }); return id; }
    return createChat(null, [msg]);
  }

  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    if (busy) { toast(`Vänta tills ${mName()} har svarat klart`); return; }
    if (!aiEnabled()) { aiStop("AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙", "Chatten"); return; }
    const id = addMsg({ id: chatId(), role: "user", text, at: Date.now() });
    input.value = ""; autosize();
    ask(id);
    const rows = msgsEl.querySelectorAll(".chat-row.me");
    if (rows.length) playClass(rows[rows.length - 1], "chat-pop");
  };
  input.addEventListener("input", autosize);
  // 📷 Läs av en bild direkt i chatten: texten läggs in i samtalet, sen skriver du vad du vill (t.ex. "sammanfatta")
  const cam = panel.querySelector(".chat-cam"), file = panel.querySelector(".chat-file");
  cam.onclick = () => { if (!aiEnabled()) { aiStop("AI:n är inte kopplad", "Chatten"); return; } file.click(); };
  file.onchange = async () => {
    const files = [...file.files].slice(0, 4); file.value = "";
    if (!files.length || busy || typeof photoOcr !== "function") return;
    const forCfg = activeId;
    busy = { cfg: forCfg, id: chatCurId() }; cam.disabled = sendBtn.disabled = true; setAvatar("think"); fab.classList.add("thinking");
    draw();
    const row = msgsEl.querySelector(".chat-row.typing .chat-bubble");
    if (row) row.after(el("small", "chat-ocr-wait", `Läser av ${files.length === 1 ? (/pdf$/i.test(files[0].type) || /\.pdf$/i.test(files[0].name) ? "PDF:en" : "bilden") : files.length + " filer"}…`));
    try {
      const text = await photoOcr(files);
      if (activeId === forCfg) addContext(text);
      input.focus();
    } catch (e) { toast("⚠ " + (e.message || e)); }
    busy = null; cam.disabled = sendBtn.disabled = false; fab.classList.remove("thinking"); setAvatar("happy");
    draw();
    input.placeholder = "Vad ska jag göra med texten? T.ex. ”sammanfatta”";
  };
  // Lägger in text (t.ex. från en bild) i samtalet utan att fråga något än
  function addContext(text) { addMsg({ id: chatId(), role: "user", kind: "ocr", text: "📷 Text från bild/PDF:\n\n" + text, at: Date.now() }); }
  // Skickar ett meddelande som om du skrivit det (i den öppna chatten)
  function sendText(text) {
    if (!aiEnabled()) { aiStop("AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙", "Chatten"); return; }
    if (busy) { toast(`Vänta tills ${mName()} har svarat klart`); if (!open) show(); return; }
    const id = addMsg({ id: chatId(), role: "user", text, at: Date.now() });
    if (!open) show(); else draw();
    ask(id);
  }
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
    if (e.key === "Escape") close();
  });

  function show() {
    open = true;
    fab.classList.remove("unread");
    document.body.classList.add("chat-open");
    panel.classList.add("open");
    fab.classList.add("active");
    setAvatar("wave");
    setTimeout(() => setAvatar(busy ? "think" : "idle"), 1800);
    draw();
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => input.focus(), 250);
  }
  function close() {
    open = false;
    hideList();
    panel.classList.remove("open", "fullscreen");
    document.body.classList.remove("chat-full");
    fab.classList.remove("active");
    document.body.classList.remove("chat-open");
  }
  fab.onclick = () => open ? close() : show();
  panel.querySelector(".chat-close").onclick = close;
  // Helskärm: chatten över hela skärmen, med bara Hem och Minimera
  const setFull = on => { panel.classList.toggle("fullscreen", on); document.body.classList.toggle("chat-full", on); if (on) hideList(); };
  panel.querySelector(".pf-full").onclick = () => setFull(true);
  panel.querySelector(".pf-min").onclick = () => setFull(false);
  panel.querySelector(".pf-home").onclick = () => { setFull(false); close(); if (typeof showHome === "function") showHome(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape" && panel.classList.contains("fullscreen")) { e.preventDefault(); e.stopPropagation(); setFull(false); } }, true);
  panel.querySelector(".chat-new").onclick = () => { newChat(); playClass(panel.querySelector(".chat-new"), "pop"); };
  panel.querySelector(".cd-new").onclick = () => newChat();
  // Maskoten blinkar ibland med ögonen på knappen
  setInterval(() => {
    if (open || busy || document.hidden) return;
    const b = fab.querySelector(".chat-fab-bubble");
    b.replaceChildren(owlHead(Math.random() < 0.5 ? "happy" : "idle", "fab-owl"));
    playClass(fab, "chat-wiggle");
  }, 18000);

  let shownFor = activeId;
  return {
    show, close, draw, send: sendText,
    // Ett nytt ämne: ny chatt (med rubrik), och skicka text direkt om den finns
    newChat,
    // Sparar en färdig konversation (t.ex. från provets "varför blev det fel?") som en vanlig chatt och öppnar den
    importChat({ title, msgs }) {
      if (!msgs?.length) return null;
      const id = createChat(title, msgs);
      hideList();
      if (!open) show(); else draw();
      toast("💬 Sparad bland dina chattar");
      return id;
    },
    // Text från en bild i en ny chatt, som du sedan frågar om
    context(text) {
      newChat({ title: "📷 Text från bild", text: "📷 Text från bild/PDF:\n\n" + text, kind: "ocr", autoTitle: true });
      draw(); input.placeholder = "Vad ska jag göra med texten? T.ex. ”sammanfatta”"; input.focus();
    },
    // Byter du konfig visas den konfigens chattar
    onView() {
      if (shownFor !== activeId) { shownFor = activeId; hideList(); if (open) draw(); }
      fab.querySelector(".chat-fab-bubble").replaceChildren(owlHead("idle", "fab-owl"));
    }
  };
})();

// Anropas när vyn byts (se render i app.js) – via mascotViewChange-kedjan nedan
(function hookChatView() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) { if (prev) prev(name); chatUI.onView(name); };
})();

// ---------- Kopiera utan konstiga färger ----------
// Markdown → vanlig text (utan ** och #)
function mdPlain(t) {
  return String(t || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1$2").replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,4}\s+/gm, "").replace(/^\s*[*•]\s+/gm, "- ").replace(/\$([^$\n]+)\$/g, (m, x) => typeof mlPlain === "function" ? mlPlain(mlParse(x)) : x);
}
// Ren HTML: bara fetstil/kursiv/listor/stycken – ingen färg, bakgrund eller typsnitt
function cleanCopyHtml(node) {
  const box = document.createElement("div");
  box.append(node);
  box.querySelectorAll(".ml").forEach(m => m.replaceWith(document.createTextNode(m.textContent)));
  box.querySelectorAll("button, svg, .chat-copy, .md-gap, script, style").forEach(x => x.remove());
  const KEEP = new Set(["B", "STRONG", "I", "EM", "U", "P", "BR", "UL", "OL", "LI", "H2", "H3", "DIV"]);
  const walk = n => {
    for (const ch of [...n.children]) {
      walk(ch);
      if (!KEEP.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); continue; }
      for (const at of [...ch.attributes]) ch.removeAttribute(at.name);
    }
  };
  walk(box);
  return box.innerHTML;
}
async function copyRich(html, text) {
  const tpl = document.createElement("template"); tpl.innerHTML = html;
  const clean = cleanCopyHtml(tpl.content);
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([clean], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
  } catch { await navigator.clipboard.writeText(text); }
}
// Markera och kopiera (Ctrl+C) var som helst i appen: ingen färg eller bakgrund följer med
document.addEventListener("copy", e => {
  if (e.target.closest?.("input, textarea") || !e.clipboardData) return;
  const sel = getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return;
  const frag = document.createElement("div");
  for (let i = 0; i < sel.rangeCount; i++) frag.append(sel.getRangeAt(i).cloneContents());
  const text = sel.toString();
  e.clipboardData.setData("text/plain", text);
  e.clipboardData.setData("text/html", cleanCopyHtml(frag));
  e.preventDefault();
});
