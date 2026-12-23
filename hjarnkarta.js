"use strict";
// =====================================================================
//  🧠 Färdig karta över de 1000 vanligaste orden (alla sex språken)
//  Alla som lägger in orden får samma delar av hjärnan och samma trådar direkt, utan AI och utan att det drar av veckans gräns.
//  Kartan går på den svenska sidan av kortet, så den känner också igen ord som du har skrivit in själv.
//  "# Namn" = en del av hjärnan. | skiljer grupper av ord som hör ihop, / skiljer orden i gruppen. "# +" = extra trådar mellan grupperna.
//  Nya ord i top1000/*.txt läggs till här också (testet hk_t.py visar vilka som saknas).
// =====================================================================
const HK_TEXT = `
# Verb
arbeta/tjäna pengar|känna sig/må|sluta med|vara/ha/göra/bli/finnas/finnas till|vara, stå/stå/sitta/ligga/ställa/lägga/sätta/hänga|sätta sig/ställa sig upp/gå upp/gå ner/stiga på/stiga av|gå/springa/promenera/gå därifrån/åka iväg/åka/resa/köra bil/köra/svänga/korsa|cykla/rida/simma/dansa/hoppa|komma/komma fram/nå/komma tillbaka/komma hem|gå ut/gå in|kunna/vilja/måste/man måste/borde/ska/behöva/få/ha lust/ha lust att|säga/berätta/prata/tala/viska/ropa/skrika|fråga/svara/ställa en fråga/be om|se/titta/titta på/blicka/höra/lyssna/känna/lukta/smaka/röra|ge/ta/ta emot/ge i present/erbjuda/bjuda/bjuda in|veta/förstå/lära sig/studera/öva/upprepa|lära ut/undervisa/förklara/beskriva/visa|tänka/tro/fundera/undra/gissa/anta/föreställa sig|tycka/tycka om/älska/hata/avsky/föredra/njuta av|äta/dricka/äta frukost/äta lunch/äta middag/laga mat/prova|bo/leva/bo i/flytta/hyra/besöka/hälsa på|skriva/läsa/räkna/stava/översätta/skriva under|rita/måla/skapa/bygga/producera/göra, tillverka/utveckla|leta efter/leta/söka/hitta/upptäcka|köpa/sälja/betala/kosta/handla/spendera/spara/beställa/boka|öppna/stänga/stänga av|börja/sluta/fortsätta/stanna/stanna kvar/vara, hålla på/vara, pågå|vänta/hoppas/förvänta sig|hjälpa/stödja/skydda/försvara/rädda|bära/dra/knuffa/hålla/lyfta/släppa|sova/vakna/somna/gå och lägga sig/drömma/vila/slappna av|spela/leka/sjunga/fira|spela roll/bero/betyda/mena|ringa/ringa tillbaka/skicka/hämta/ta med/ta med sig|använda/försöka/våga/lyckas/klara/klara av/misslyckas|ändra/byta/förändra/ersätta/förbättra/laga/reparera/fixa|förlora/vinna/tjäna/förtjäna|verka/likna/se ut/låtsas/stämma/passa|hända/passera/ta (tid), vara|följa/lämna/lämna tillbaka/låta/tillåta/förbjuda/förhindra|komma ihåg/minnas/glömma/påminna/känna igen|heta/kalla/nämna|tvätta/städa/diska/duka/duscha/bada/klä på sig|ta bort/lägga till/lägga ner/packa|fånga/binda|bestämma/välja/planera/förbereda/organisera|kyssa/krama/le/skratta/gråta/skämta|intressera/störa/reta/tråka ut/oroa/oroa sig/uppmuntra|göra ont/ha ont/skada/ha sönder/döda/dö/födas/växa|saknas/sakna/bli över/räcka|dela/delta/gå med i/tillhöra/inkludera|servera/ta hand om/vara uppmärksam på/se till/passa på/vara ledsen|inse/märka/upptäcka fel|öka/minska/stiga/sjunka/falla|fylla/tömma|behålla/förvara/äga/tillhandahålla|brukar/brukade/vänja sig/just ha gjort/göra igen/ska (framtid)/börja (att)|hålla med/inte hålla med/diskutera/komma överens/föreslå/råda/rekommendera/lova|jämföra/mäta/kontrollera/lösa/fokusera|låna/låna ut|klaga/ångra/be om ursäkt/lita på/tro på/räkna med|acceptera/vägra/undvika/kräva/anmäla|ha rätt/göra fel|vara hungrig/vara törstig/frysa/vara varm/vara sömnig/vara rädd/ha bråttom|ha tråkigt/ha roligt/vara kul|gifta sig/fylla år/träffa|försvinna/röra sig/hålla på|förverkliga/behaga/hantera|ta, plocka upp/vara för/vara emot|plocka
# Småord
jag/du/han/hon/vi/ni/de/den/det/man; vi|min/din/hans/hans, hennes, deras/hennes/vår/deras/egen; just|den här/den där/den (som)/där borta|och/eller/men/dock/däremot/utan/ändå|för att/eftersom/därför/alltså/så att|var/här/där/någonstans/överallt|varför/vad/vem/när/hur/vilken/hur mycket|av/från/ur/till/tills/mot|i/på/hos/vid/med|för/genom/tvärs över|mycket/mer/många/flera/för mycket/så mycket/lite/lite grann/mindre/talrik|också/inte heller/till och med/också, likaså|några/allt/ingenting/något/någon/ingen/alla/båda/varje/övriga/vilken som helst|annan/samma/olika/likadan/andra (plural)|framför/bakom/bredvid/mellan/runt/runt omkring|ovanpå/under/över/ovanför/uppe/nere/upp/ner|inne/ute|nära/långt bort/långt|om/även om/fast/medan/enligt|så/som/att/då|kanske/förmodligen/säkert/verkligen/faktiskt/egentligen/visserligen/naturligtvis/självklart|bara/endast/nästan/ganska/ungefär/exakt/tillräckligt/nog|dessutom/till exempel/nämligen/särskilt/framför allt/utom|tillsammans/ensam|snabbt/långsamt|bra (adverb)/dåligt|i stället/i stället för/hellre/snarare/annars|lyckligtvis/tyvärr|samtidigt; med
# Fraser
hej/hej då/adjö/vi ses/vi ses snart/välkommen/hej, god dag|god morgon/god dag/god eftermiddag/god kväll/god natt|ja/nej/okej/överens|tack/snälla/varsågod/förlåt/jag är ledsen/ledsen, förlåt/ursäkta/varsågod (svar på tack)|hur är läget/hur mår du/hur mår ni/mycket bra|trevligt att träffas/jag heter/jag är … år|jag vet inte/jag förstår inte|hur mycket kostar det/vad kostar det|jag tycker om/jag vill/jag behöver|det finns/det är varmt/det är kallt/det regnar/det snöar|jag tror att/jag tycker att/jag tycker/enligt mig|hjälp! (nödrop)/grattis/smaklig måltid
# Siffror
noll/ett/två/tre/fyra/fem/sex/sju/åtta/nio/tio/elva/tolv/tretton/fjorton/femton/sexton/sjutton/arton/nitton/tjugo/trettio/fyrtio/femtio/sextio/sjuttio/åttio/nittio/hundra/tusen/miljon|första/andra/tredje/fjärde/sista|hälft/halv/kvart/mitten/mitt/hel|nummer/siffra/tal/mängd/rad|kilo/liter/meter/kilometer/grad|par (två)/bit/stycke/del
# Tid
nu/just nu/genast/snart/sedan/senare/plötsligt|idag/imorgon/igår|alltid/ofta/oftast/vanligtvis/ibland/då och då/aldrig/länge|redan/fortfarande/igen/till slut/äntligen|tidigt/tidig/sent/sen/sen, försenad|innan/före/efter/efteråt/först|sekund/minut/timme/halvtimme/dag/vecka/månad/år/årtionde/århundrade|morgon/tidig morgon/eftermiddag/kväll/natt/midnatt/middag (kl. 12)/mitt på dagen|måndag/tisdag/onsdag/torsdag/fredag/lördag/söndag/helg/nästa vecka|januari/februari/mars/april/maj/juni/juli/augusti/september/oktober/november/december|vår (årstid)/sommar/höst/vinter|tid/klocka/ögonblick/gång/datum/schema|början/slut/nästa/förra|framtid/nutid/förflutet/förflutet; förbi/förflutna/forntida/nuvarande
# Familj & vänner
familj/pappa/mamma/syskon/bror/syster|son/dotter/barn/bebis/fru; kvinna|morfar/mormor|farbror/faster/kusin|make/fru/par/bröllop/relation/kärlek|pojkvän/flickvän/dejt|vän/kompis/kamrat/vänskap/granne/gemenskap|man/kvinna/herr/fru, dam/dam|pojke/kille/flicka/tjej|person/folk/människa/namn|barndom/ungdom/ålder/vuxen/äldre/yngre/liv/död
# Kroppen
kropp/huvud/ansikte/hår|öga/öra/näsa/mun/tand/tunga/röst|arm/hand/ben/fot|rygg/mage/hjärta/hud|hälsa/sjuk/smärta/medicin|sömn/dröm/dröm, sömn|hunger/törst|sinne/lukt/smak/blick
# Mat & dryck
mat/frukost/lunch/middag|vatten/mjölk/juice|kaffe/te|vin/öl|bröd/smör/ost/smörgås/skinka|kött/kyckling/fisk/ägg|ris/potatis/soppa/sallad|frukt/äpple/apelsin/banan/citron/jordgubbe/vindruva/vindruvor|grönsak/grönsaker/tomat/lök/vitlök/morot/sallad (huvud)|socker/salt/peppar/olja/olivolja|glass/choklad/tårta/kaka/kex/efterrätt|tallrik/glas/kopp/flaska/kniv/gaffel/sked|meny/nota/dricks|söt/besk/stark (smak)/stark (smak); vass/kryddig/god/läcker/salt (smak)|färsk/mogen/hungrig
# Hemmet
hus/hem/lägenhet/våning/plan; våning/byggnad|rum/kök/badrum/sovrum/vardagsrum/trädgård|bord/stol/soffa/säng|dörr/fönster/vägg/golv/tak/filt; tak (inne)/trappa/hiss|lampa/spegel/garderob/skåp/hylla/bokhylla|kylskåp/ugn|låda/nyckel/sak/leksak|telefon/mobil/tv/radio
# Kläder & färger
kläder/skjorta/t-shirt/jacka/kappa/hatt|byxor/kjol/klänning/skor|väska/ryggsäck/påse/paraply|glasögon/armbandsur|färg/röd/orange/gul/grön/blå/rosa/apelsin; orange|svart/vit/grå/brun|bomull/siden/läder/hud; läder|guld/silver/järn/metall|trä/glas (material)/plast
# Skola & jobb
skola/gymnasium/högstadium/universitet/bibliotek|klass/klassrum/klasskamrat/tavla|lärare/elev/student|lektion/undervisning/kurs/prov/betyg/läxa/läxor/uppgift/övning|skolämne/ämne/matematik/matte/historia/vetenskap/naturvetenskap/konst|språk/spanska/engelska/svenska/tyska/franska/italienska/portugisiska/främmande språk|bok/anteckningsbok/skrivhäfte/penna/blyertspenna/kulspetspenna/papper|ord/mening/bokstav/skrift/läsning/sida|svar/lösning/fel/misstag/problem/regel|exempel/förklaring/information/kunskap/idé|arbete/jobb/yrke/karriär/lön/intervju/anställningsintervju|kontor/chef/möte/företag|läkare/sjuksköterska/polis/servitör/kock/förare|försäljare/kassör/advokat/ingenjör|projekt/plan/mål/resultat/framgång/misslyckande|erfarenhet/färdighet/ansträngning/möda/forskning/uppmärksamhet|minne/paus|argument/slutsats/slut; slutsats/åsikt/råd|fördel/nackdel/skillnad/brist|bra jobbat
# Staden & resor
stad/småstad/by/gata/hörn/torg/park|affär/marknad/restaurang/kafé/bar/hotell|sjukhus/apotek/kyrka/brandkår|museum/monument/bio/teater|bil/buss/tåg/flygplan/cykel/båt|station/järnvägsstation/flygplats/perrong/spår/säte/sittplats|resa (en)/semester/turist/utflykt/boende|biljett/pass/resväska/gräns|ankomst/avgång/försening/flyg|karta/stadskarta/adress/riktning/väg/landsväg/bro/trafik|höger/vänster/till höger/till vänster/rakt fram/rak|ingång/entré/utgång/kassa|norr/söder/öster/väster|plats/ställe/ort/område/närhet/omgivning|olycka/fara/nödsituation/nödfall/hjälp/säkerhet/risk/försiktighet
# Samhälle & pengar
pengar/euro/krona/mynt/kontanter/kreditkort/bankomat/bank|pris/skatt/faktura/kvitto|ekonomi/arbetsmarknad/affärer/kund/produkt/tjänst/kvalitet|land/värld/samhälle/regering/politik/utlandet|lag/rättighet/plikt/frihet/jämlikhet/skuld|fred/krig|kultur/tradition/sed/vana/religion|avtal/kontrakt/system|situation/tillstånd/fall/orsak/anledning/följd/effekt|förändring/utveckling/tillväxt/rörelse|möjlighet/chans/tillfälle/val|sanning/lögn|nyhet/nyheter/tidning/meddelande/post/mejl/brev|internet/dator|behov/användning/nytta/medel|form/sätt/grupp|beteende/omsorg|utländsk/utlänning/främmande/nationell/internationell/offentlig/privat/allmän/gemensam
# Natur & djur
hund/katt/häst/ko/gris|djur/fågel/fisk (levande)|träd/blomma/skog/blad/natur|hav/strand/kust/ö/sjö/flod|berg/landsbygd/landskap/sten|sol/måne/stjärna/himmel/moln|regn/snö/vind/storm/åska/åskväder|värme/kyla/hetta/temperatur/klimat/väder|jord/luft/eld/ljus/skugga|miljö/energi/sopor/skräp/återvinna/föroreningar
# Känslor & egenskaper
bra/bättre/bäst/dålig/sämre|stor/liten|ny/gammal/ung/modern|snygg/vacker/fin/söt, fin/ful|glad/lycklig/nöjd/ledsen/arg|känsla/glädje/lycka/tur/otur/sorg/ilska/hopp/rädsla/lust/längtan|trött/nervös/orolig/lugn/förvånad/överraskning|snäll/vänlig/trevlig/dålig, elak/otrevlig/betyda; elak|rolig/tråkig/intressant|smart/klok/intelligent/klar|stark/svag|lång/hög/kort/kort, låg/låg|lång, hög/lång (person)|tjock/smal/smal, trång/bred/djup|snabb/långsam/brådska|lätt/enkel/svår/hård|tung/lätt (vikt)/mjuk|varm/het/kall|rik/fattig/dyr/billig/värd|ren/smutsig|full/tom|öppen/stängd|våt/blöt/torr|ljus; lätt/ljus; tydlig/mörk|viktig/nödvändig/huvud-/användbar/praktisk/värdelös|rätt/falsk/fel, falsk/sann/verklig/äkta|möjlig/omöjlig/trolig|säker/farlig/viss|normal/vanlig/speciell/sällsynt/konstig/annorlunda|lika/liknande/jämn|fri/ledig/upptagen/tillgänglig|berömd/känd/populär/bekant/traditionell|bekväm/trångt|stolt/modig/blyg/ärlig/rättvis/försiktig/tålmodig/seriös/arbetsam/medveten|god, bra|tyst/tystnad/högljudd|tydlig/uppenbar/egen/betald/medel-/bestämd|personlighet/humor|slut (tom)
# Fritid
musik/sång/konsert/dans|film/bild/foto/utställning|sport/fotboll/lag; utrustning/match|spel/lek/skämt/kul|fest/födelsedag/present/lov|berättelse/samtal/händelse|ljud/oljud
# +
mat/äta|vatten/dricka|kök/laga mat|restaurang/meny|servitör/nota|kock/kök|läkare/sjukhus|sjuk/läkare|medicin/apotek|tand/mun|säng/sova|trött/sova|sovrum/säng|badrum/duscha|bok/läsa|penna/skriva|skola/lärare|lektion/lära sig|öga/se|öra/höra|näsa/lukt|hand/ta|fot/gå|bil/köra bil|cykel/cykla|tåg/resa|resväska/packa|biljett/boka|pengar/betala|affär/köpa|försäljare/sälja|pris/kosta|jobb/arbeta|lön/tjäna pengar|bibliotek/bok|fråga/svar|hjälp/hjälpa|brev/skicka|telefon/ringa|musik/lyssna|sång/sjunga|film/bio|match/vinna|fest/fira|födelsedag/fylla år|present/ge|vän/träffa|kärlek/älska|bröllop/gifta sig|barn/leka|sol/varm|snö/vinter|sommar/semester|strand/simma|kall/frysa|glad/skratta|ledsen/gråta|hungrig/äta|hunger/vara hungrig|törst/vara törstig|rädsla/vara rädd|lögn/sanning|dröm/drömma|kläder/klä på sig|kjol/skjorta|glas/dricka|fisk/hav|fågel/luft|blomma/vår (årstid)|höst/blad|natt/måne|dag/sol|morgon/frukost|kväll/middag|hus/bo|dörr/öppna|fönster/stänga|nyckel/dörr|klocka/tid|framtid/plan|idé/tänka|problem/lösa|regel/lag|nyheter/tv|dator/internet|konst/måla|fotboll/spela|risk/farlig|hej/jag heter|öl/bar|hav/båt|flygplan/flygplats|hyra/lägenhet|granne/hus|trädgård/blomma|smutsig/tvätta|städa/ren|rik/pengar|berömd/film|land/gräns|väder/regn
`;
// Namnen som AI:n och ordlistan i galaxy.js brukar använda → delarna i den färdiga kartan
const HK_SAME = { "Färger": "Kläder & färger", "Kläder": "Kläder & färger", "Djur": "Natur & djur", "Natur": "Natur & djur", "Natur & väder": "Natur & djur", "Väder": "Natur & djur",
  "Staden": "Staden & resor", "Resor": "Staden & resor", "Resor & trafik": "Staden & resor", "Pengar": "Samhälle & pengar", "Samhälle": "Samhälle & pengar",
  "Känslor": "Känslor & egenskaper", "Egenskaper": "Känslor & egenskaper", "Adjektiv": "Känslor & egenskaper", "Familj": "Familj & vänner", "Människor": "Familj & vänner",
  "Mat": "Mat & dryck", "Hälsa": "Kroppen", "Kropp": "Kroppen", "Kropp & hälsa": "Kroppen", "Hem": "Hemmet", "Skola": "Skola & jobb", "Jobb": "Skola & jobb", "Arbete": "Skola & jobb",
  "Siffror & tal": "Siffror", "Tid & datum": "Tid", "Pronomen": "Småord", "Prepositioner": "Småord", "Hälsningar": "Fraser", "Hälsningar & fraser": "Fraser", "Sport": "Fritid", "Musik": "Fritid" };
let HK = null;
const hkNorm = s => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const hkBare = s => s.replace(/[?!¿¡.…]+$/, "").trim();
function hkMap() {
  if (HK) return HK;
  HK = { cat: new Map(), groups: [], names: [] };
  let cur = "";
  for (const line of HK_TEXT.split("\n")) {
    if (line.startsWith("# ")) { cur = line.slice(2).trim(); if (cur !== "+") HK.names.push(cur); continue; }
    if (!line.trim()) continue;
    for (const g of line.split("|")) {
      const words = g.split("/").map(hkNorm).filter(Boolean);
      if (cur !== "+") words.forEach(w => { if (!HK.cat.has(w)) HK.cat.set(w, cur); });
      if (words.length > 1) HK.groups.push(words);
    }
  }
  return HK;
}
// Vilket ord i kartan är det här? "att äta" → äta, "bra, god" → bra, "bank; bänk" → bank. null = okänt
function hkFind(sv) {
  const { cat } = hkMap(), s = hkNorm(sv);
  for (const k of [s, hkBare(s), hkBare(s.split(/[;,(]/)[0]).replace(/^(att|en|ett) (?=\S)/, "")]) if (k && cat.has(k)) return k;
  return null;
}
const hkCat = key => hkMap().cat.get(key) || null;
// Trådarna mellan orden som finns: [[plats, plats]]. Saknas ett ord i gruppen knyts grannarna ihop i stället.
function hkLinks(keys) {                       // keys: [ordet i kartan eller null] per kort
  const at = new Map(), out = [];
  keys.forEach((k, i) => { if (!k) return; if (at.has(k)) out.push([at.get(k), i]); else at.set(k, i); });
  for (const g of hkMap().groups) { const have = g.filter(w => at.has(w)); for (let i = 1; i < have.length; i++) out.push([at.get(have[i - 1]), at.get(have[i])]); }
  return out;
}

// ---------- Fråga innan hjärnan använder AI ----------
// Ungefär vad det kostar, i miljondels dollar (lite i överkant)
const HK_COST = { sort: 16, linkHaiku: 14, linkSonnet: 220, oldHaiku: 8, oldSonnet: 24 };   // old = namnet på ett kort som redan är genomletat
async function hkShare(micro) {                // "ungefär 2 % av veckans AI" (ägaren ser dollar)
  let ai = null; try { ai = (typeof ktUsage === "function" && await ktUsage())?.ai; } catch { ai = null; }
  if (ai && ai.pct !== undefined && ai.cap) {
    const p = 100 * micro / ai.cap, t = p < 1 ? "mindre än 1 %" : `ungefär ${Math.ceil(p)} %`;
    return { text: `Det tar ${t} av veckans AI. Du har ${100 - ai.pct} % kvar.`, big: p >= 10 || p > 100 - ai.pct };
  }
  return { text: `Det kostar ungefär ${acMoney(micro)}.`, big: false };
}
async function hkAsk({ title, what, micro, icon = "🧠" }) {
  const s = await hkShare(micro);
  return confirmDialog({ title, text: `${what}\n\n${s.text}${s.big ? " Det är mycket. Vänta gärna om du behöver AI:n till annat i veckan." : ""}`, ok: "Ja, gör det", cancel: "Inte nu", icon });
}
