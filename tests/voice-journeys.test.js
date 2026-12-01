import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { voiceLines } from '../public/interface.js';
import { dialogue } from '../public/dialogue.js';
import { guides, documents } from '../public/library.js';
import { odishaDistricts, findTehsil, lookupOdishaPin } from '../public/odisha-tehsils.js';
import { certificateMatch, greeting, loanValue, repayment, khajanaEstimate, identifyTopic } from '../public/assist.js';

// Exercise the same bridge callback as Android after recognition. Acoustic decoding is
// tested separately on Android. Each journey starts with a clean, disconnected app.
let instance = 0;
async function openApp(locale) {
  const elements = new Map();
  const listeners = new Map();
  const clips = [];
  let activeRun;
  let status = '';
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      innerHTML: '', textContent: '', setAttribute() {}, focus() {}, scrollIntoView() {},
      querySelector(sel) {
        if (sel === '.voice') return { set outerHTML(html) { status = html; } };
        return null;
      },
      addEventListener() {},
      append() {},
      content: { cloneNode: () => ({ querySelectorAll: () => [] }) },
    });
    return elements.get(id);
  }
  const bridge = {
    checkGuide() {}, stopReply() {}, stopVoice() {}, findNearby() {},
    askGuide(run) { globalThis.window.onSahayogiGuide(run, '{}'); },
    startVoice(run) { activeRun = run; },
    playReply(run, key, lang, gender) {
      assert.ok(existsSync(new URL(`../android/assets/voice/${lang}-${gender}-${key}.m4a`, import.meta.url)), `Audio for ${lang}/${gender}/${key}`);
      clips.push(voiceLines[lang][key]);
    },
  };
  globalThis.localStorage = { getItem: key => key === 'language' ? locale : null, setItem() {} };
  globalThis.document = {
    documentElement: {}, getElementById: element, createElement: () => element('wrapper'),
    addEventListener: (type, callback) => listeners.set(type, callback),
  };
  globalThis.window = { SahayogiAndroid: bridge, scrollTo() {} };
  await import(`../public/app.js?test=${++instance}`);
  return {
    async speak(words) {
      clips.length = 0;
      listeners.get('click')({ target: { closest: () => ({ dataset: { action: 'mic' } }) } });
      assert.ok(Number.isInteger(activeRun), 'Mic control started recognition');
      window.onSahayogiVoice(activeRun, 'active', '');
      window.onSahayogiVoice(activeRun, 'result', words);
      await new Promise(resolve => setImmediate(resolve));
      return { heard: clips.join(' '), screen: element('screen').innerHTML + status + element('voice-dock').innerHTML };
    },
    async click(action) {
      listeners.get('click')({ target: { closest: () => ({ dataset: { action } }) } });
      await new Promise(resolve => setImmediate(resolve));
      return element('screen').innerHTML;
    },
    html() { return element('screen').innerHTML; },
  };
}

test('an English social greeting gets a spoken conversational answer offline', async () => {
  const app = await openApp('en');
  const { heard } = await app.speak('How are you?');
  assert.match(heard, /well|ready|thank|glad|fine|here to help/i);
});

test('an Odia social greeting gets a spoken conversational answer offline', async () => {
  const app = await openApp('or');
  const { heard } = await app.speak('ଆପଣ କେମିତି ଅଛନ୍ତି?');
  assert.ok(heard && ![voiceLines.or.answerMissing, voiceLines.or.tryAgain].includes(heard));
});

test('ICICI EMI question acknowledges the lender and guides a multi-turn EMI estimate', async () => {
  const app = await openApp('en');
  const first = await app.speak('Could you tell me about the EMI for ICICI?');
  assert.match(first.heard, /ICICI|I\.?\s*C\.?\s*I\.?\s*C\.?\s*I/i);
  assert.match(first.heard, /loan|borrow|interest|monthly payment/i);
  const ratePrompt = await app.speak('Two lakh rupees');
  assert.match(ratePrompt.heard, /interest rate/i);
  const termPrompt = await app.speak('Ten percent');
  assert.match(termPrompt.heard, /months or years/i);
  const result = await app.speak('Two years');
  assert.equal(result.heard, voiceLines.en.calc);
  assert.match(result.screen, /9,228\.99/);
});

test('greeting ignores empty strings and handles natural variations', () => {
  assert.equal(greeting(''), false);
  assert.equal(greeting('   '), false);
  assert.equal(greeting('Hi Sahayogi, how are you doing today?'), true);
  assert.equal(greeting('Namaskar'), true);
  assert.equal(greeting('ନମସ୍କାର'), true);
  assert.equal(greeting('ନମସ୍କାର୍'), true);
  assert.equal(greeting('ନମସ୍କାର। କେମିତି ଅଛନ୍ତି?'), true);
  assert.equal(greeting('ନମସ୍କାର. ଆପଣ କେମିତି ଅଛନ୍ତି?'), true);
  assert.equal(greeting('ନମସ୍କାର କେମିତି ଅଛନ୍ତି ଆପଣ'), true);
  assert.equal(greeting('ନମସ୍କାର ଆପଣ କେମିତି ଅଛ'), true);
  assert.equal(greeting('ନମସ୍କାର ଭାଇ କେମିତି ଅଛନ୍ତି'), true);
  assert.equal(greeting('namaskar kemiti achanti'), true);
  assert.equal(greeting('ନମସ୍କାର, ମୋତେ ଘର ଋଣ ଦରକାର'), false);
  assert.equal(greeting('नमस्कार'), true);
  assert.equal(greeting('How does a home loan work?'), false);
});

test('spoken home loan, official form, income certificate and next step', async () => {
  const app = await openApp('en');
  assert.equal((await app.speak('How does a home loan work?')).heard, voiceLines.en.homeLoan);
  assert.match((await app.speak('Show the document')).screen, /SBI home-loan form/);
  assert.match((await app.speak('The bank asked me for an income certificate')).heard, /income certificate/i);
  assert.match((await app.speak("I don't have it")).screen, /edistrict\.odisha\.gov\.in/);
});

test('Odia guides cover finance and tehsil, play back and simplify offline', async () => {
  const app = await openApp('or');
  assert.equal((await app.speak('ଘର ଋଣ କେମିତି ହୁଏ')).heard, voiceLines.or.homeLoan);
  assert.equal((await app.speak('ସହଜରେ ବୁଝାନ୍ତୁ')).heard, voiceLines.or['simple-homeLoan']);
  assert.equal((await app.speak('ଷ୍ଟାମ୍ପ ପେପର')).heard, voiceLines.or.stamp);
  assert.equal((await app.speak('ପୁଣି କୁହନ୍ତୁ')).heard, voiceLines.or.stamp);
});

test('Hindi guides, greetings, and language switching work end-to-end', async () => {
  const app = await openApp('hi');
  assert.equal((await app.speak('नमस्ते सहयोगी, आप कैसे हैं?')).heard, voiceLines.hi.smallTalk);
  assert.equal((await app.speak('होम लोन कैसे काम करता है?')).heard, voiceLines.hi.homeLoan);
  assert.equal((await app.speak('आसान भाषा में समझाएँ')).heard, voiceLines.hi['simple-homeLoan']);
  assert.equal((await app.speak('स्टाम्प पेपर')).heard, voiceLines.hi.stamp);
  assert.equal(loanValue('दो लाख रुपये', 'loanQuestion'), 200000);
  assert.equal(loanValue('दस प्रतिशत', 'loanRate'), 10);
  assert.equal(loanValue('दो साल', 'loanMonths'), 24);
  for (const key of Object.keys(voiceLines.en)) {
    assert.ok(voiceLines.hi[key], `Missing Hindi voiceLine for ${key}`);
  }
});

test('try-and-break free-form queries work in English, Hindi, and Odia', async () => {
  for (const [lang, queries] of [
    ['en', [
      ['Where is the bank near me?', voiceLines.en.nearMe],
      ['Where is ICICI bank near me?', voiceLines.en.nearMe],
      ['Help me', voiceLines.en.helpOverview],
      ['I want a loan', voiceLines.en.emi],
      ['Tell me about a bike loan', voiceLines.en.bikeLoan],
      ['How does an affidavit look?', voiceLines.en.affidavit],
      ['Land has litigation and I want conversion', voiceLines.en.litigation],
      ['Get land from my brother', voiceLines.en.familyTransfer],
      ['Which bank has the lowest interest rate?', voiceLines.en.lowRates],
      ['If my land is agricultural, I want to convert this thing to residential. What is the procedure?', voiceLines.en.conversion],
      ['Wrong name in RoR patta', voiceLines.en.rorCorrection],
      ['Encumbrance certificate from IGR', voiceLines.en.encumbrance],
      ['Pay Khajana land tax online', voiceLines.en.khajana],
      ['Caste and EWS certificate', voiceLines.en.casteCert],
      ['Tribal land Section 22 OLR', voiceLines.en.tribalLand],
      ['Gochar and Vasundhara patta', voiceLines.en.govtLand],
      ['Lost my original sale deed', voiceLines.en.lostDeed],
      ['Pending objected mutation appeal', voiceLines.en.objectedMutation],
    ]],
    ['hi', [
      ['मेरे पास बैंक कहाँ है?', voiceLines.hi.nearMe],
      ['सबसे कम ब्याज किस बैंक में है?', voiceLines.hi.lowRates],
      ['मेरी मदद करें', voiceLines.hi.helpOverview],
      ['मुझे लोन चाहिए', voiceLines.hi.emi],
      ['बाइक लोन के बारे में बताइए', voiceLines.hi.bikeLoan],
      ['शपथपत्र कैसा दिखता है?', voiceLines.hi.affidavit],
      ['विवादित ज़मीन पर कोर्ट केस है', voiceLines.hi.litigation],
      ['भाई से ज़मीन कैसे लें?', voiceLines.hi.familyTransfer],
    ]],
    ['or', [
      ['ମୋ ପାଖରେ ବ୍ୟାଙ୍କ କେଉଁଠି ଅଛି?', voiceLines.or.nearMe],
      ['ବ୍ୟାଙ୍କ କୋଉଠି ଅଛି?', voiceLines.or.nearMe],
      ['କେଉଁ ବ୍ୟାଙ୍କରେ ସୁଧ କମ୍?', voiceLines.or.lowRates],
      ['ପାଖରେ ବ୍ୟାଙ୍କ ଅଛି କି?', voiceLines.or.nearMe],
      ['ପାଖରେ ତହସିଲ ଅଛି କି?', voiceLines.or.nearMe],
      ['ମୋତେ ସାହାଯ୍ୟ କରନ୍ତୁ', voiceLines.or.helpOverview],
      ['ମୋତେ ଋଣ ଦରକାର', voiceLines.or.emi],
      ['ମୋତେ ଲୋନ୍ ଦରକାର', voiceLines.or.emi],
      ['ଘର ରୁଣ ଦରକାର', voiceLines.or.homeLoan],
      ['ଚାସ ଋଣ ଦରକାର', voiceLines.or.farmLoan],
      ['ସୁନା ରୁଣ ଦରକାର', voiceLines.or.goldLoan],
      ['ମୋର ଚାଷ ଜମି ଅଛି ଘରବାଡ଼ି କରିବି', voiceLines.or.conversion],
      ['ଖତିଆନ ସଂଶୋଧନ କେମିତି କରିବି', voiceLines.or.rorCorrection],
      ['ବାଇକ୍ ଋଣ ବିଷୟରେ କୁହନ୍ତୁ', voiceLines.or.bikeLoan],
      ['ଶପଥପତ୍ର କେମିତି ଦିଶେ?', voiceLines.or.affidavit],
      ['ବିବାଦୀୟ ଜମି ଓ କୋର୍ଟ ମାମଲା', voiceLines.or.litigation],
      ['ଭାଇଠାରୁ ଜମି କେମିତି ନେବି?', voiceLines.or.familyTransfer],
    ]],
  ]) {
    const app = await openApp(lang);
    for (const [q, expected] of queries) {
      assert.equal((await app.speak(q)).heard, expected, `${lang}: ${q}`);
    }
  }
});

test('calculator and certificate checks distinguish a usable next step', () => {
  assert.equal(repayment(12000, 0, 12).emi, 1000);
  assert.equal(repayment(100000, 12, 12).emi.toFixed(2), '8884.88');
  assert.equal(repayment(12000, 0, 0), null);
  for (const heading of ['INCOME CERTIFICATE', 'ଆୟ ପ୍ରମାଣପତ୍ର']) assert.equal(certificateMatch(heading), 'match');
  for (const heading of ['Application for Income Certificate', 'RESIDENCE CERTIFICATE']) assert.equal(certificateMatch(heading), 'other');
  assert.equal(certificateMatch(''), 'unknown');
});

test('every guide has a source, local preview when offered, and both voices in both languages', () => {
  for (const [id, guide] of Object.entries(guides)) {
    assert.match(guide.source, /^https:\/\//);
    if (guide.document) assert.ok(documents[guide.document]);
    for (const lang of ['en', 'or', 'hi']) for (const voice of ['female', 'male']) for (const key of [id, `simple-${id}`]) {
      assert.ok(existsSync(new URL(`../android/assets/voice/${lang}-${voice}-${key}.m4a`, import.meta.url)), key);
    }
  }
  for (const key of Object.keys(dialogue)) {
    for (const lang of ['en', 'or', 'hi']) for (const voice of ['female', 'male']) {
      assert.ok(existsSync(new URL(`../android/assets/voice/${lang}-${voice}-${key}.m4a`, import.meta.url)), `${lang}-${voice}-${key}`);
    }
  }
  for (const doc of Object.values(documents)) if (doc.image) {
    assert.ok(existsSync(new URL(`../public/documents/${doc.image}.jpg`, import.meta.url)));
  }
});

test('Odisha 30-district & 300+ tehsil directory matches English, Odia, and Hindi queries', () => {
  assert.equal(Object.keys(odishaDistricts).length, 30);
  const total = Object.values(odishaDistricts).reduce((sum, list) => sum + list.length, 0);
  assert.ok(total >= 300, `Expected 300+ tehsils, got ${total}`);
  assert.deepEqual(findTehsil('Cuttack tehsil'), { district: 'Cuttack', tehsil: 'Cuttack Sadar' });
  assert.deepEqual(findTehsil('ଖୋର୍ଦ୍ଧା ତହସିଲ'), { district: 'Khordha', tehsil: 'Khordha' });
  assert.deepEqual(findTehsil('Puri Sadar'), { district: 'Puri', tehsil: 'Puri Sadar' });
});

test('in-app bank list and tehsil list voice/text queries match locationQuery', async () => {
  const app = await openApp('en');
  for (const query of ['show bank list', 'all tehsil list', 'ବ୍ୟାଙ୍କ ତାଲିକା', 'ତହସିଲ ତାଲିକା', 'बैंक लिस्ट']) {
    assert.equal((await app.speak(query)).heard, voiceLines.en.nearMe, `Failed for: ${query}`);
  }
});

test('interactive 3-pin map hides Odisha pins when outside Odisha and shows them after selecting an Odisha place or GPS inside Odisha', async () => {
  const app = await openApp('en');
  assert.match(app.html(), /class="map-box"/);
  assert.match(app.html(), /data-form="place"/);
  assert.doesNotMatch(app.html(), /pinPick:0/);

  window.onSahayogiNearby(0, JSON.stringify({ status: 'outside_odisha', lat: 28.45, lon: 77.02, inOdisha: false, places: [] }));
  assert.match(app.html(), /Outside Odisha/);
  assert.doesNotMatch(app.html(), /pinPick:0/);

  const tehsilHtml = await app.click('tehsil');
  assert.match(tehsilHtml, /data-form="khajana"/);
  assert.match(tehsilHtml, /name="patta"/);
  assert.match(tehsilHtml, /Residential \(Khajana\)/);
  assert.match(tehsilHtml, /Agricultural \(Panikar\)/);

  await app.click('tehsilPick:Khordha');
  assert.match(app.html(), /pinPick:0/);
  assert.match(app.html(), /coverage-pill/);
  assert.match(app.html(), /mapZoom:in/);
  assert.match(app.html(), /google\.com\/maps/);

  await app.click('mapZoom:in');
  assert.match(app.html(), /viewBox="60\.0 48\.3 240\.0 193\.3"/);
  assert.match(app.html(), /class="compare-grid"/);
  assert.match(app.html(), /Nearest Bank/);
  await app.click('mapZoom:reset');
  await app.click('mapZoom:out');
  assert.match(app.html(), /viewBox="-77\.1 -62\.1 514\.3 414\.3"/);

  const bankHtml = await app.click('banking');
  assert.match(bankHtml, /class="map-tab" aria-pressed="true" data-action="mapTab:bank"/);
  assert.match(bankHtml, /pinPick:0/);
});

test('Odisha jargons for Khajana & Panikar and long Patta edge cases work cleanly', () => {
  for (const slang of ['panikar kete baki', 'pani kar remaining', 'khazani pauti', 'ପାଣିକର କେତେ ବର୍ଷ ବାକି ଅଛି', 'ଘରବାଡ଼ି ଖଜଣା କେତେ', 'जलकर लगान बकाया', 'e-pauti nistar cess']) {
    assert.equal(identifyTopic(slang), 'khajana', `Expected khajana for: ${slang}`);
  }
  const longPatta = 'SABIK-1425/3678-HAL-9087/CHAKA-12';
  const agri = khajanaEstimate(longPatta, 'agri', 2021, 3, 'en', 'Plot 840 · Mouza Chandaka');
  assert.equal(agri.valid, true);
  assert.equal(agri.pendingYears, 5);
  assert.equal(agri.arrearWarning, true);
  assert.match(agri.summary, /SABIK-1425\/3678-HAL-9087\/CHAKA-12/);
  assert.match(agri.summary, /Panikar/);
  const cleared = khajanaEstimate('142/85', 'residential', 2026, 2, 'or');
  assert.equal(cleared.pendingYears, 0);
  assert.equal(cleared.totalDue, 0);
  const emptyPatta = khajanaEstimate('   ', 'residential', 2022, 2, 'en');
  assert.equal(emptyPatta.valid, false);
});

test('Odisha PIN code lookup resolves valid Odisha PINs and rejects non-Odisha PINs across views', async () => {
  assert.deepEqual(lookupOdishaPin('751001'), { valid: true, pin: '751001', district: 'Khordha', tehsil: 'Bhubaneswar' });
  assert.deepEqual(lookupOdishaPin('753001'), { valid: true, pin: '753001', district: 'Cuttack', tehsil: 'Cuttack Sadar' });
  assert.deepEqual(lookupOdishaPin('769001'), { valid: true, pin: '769001', district: 'Sundargarh', tehsil: 'Panposh (Rourkela)' });
  assert.deepEqual(lookupOdishaPin('122001'), { valid: false, pin: '122001', outsideOdisha: true });
  assert.deepEqual(findTehsil('751001'), { district: 'Khordha', tehsil: 'Bhubaneswar', pin: '751001' });

  const app = await openApp('en');
  await app.speak('753001');
  assert.match(app.html(), /Cuttack Sadar/);
  assert.match(app.html(), /PIN 753001/);
  assert.match(app.html(), /pinPick:0/);

  await app.speak('122001');
  assert.match(app.html(), /Outside Odisha|751001/);
  assert.doesNotMatch(app.html(), /pinPick:0/);

  for (const action of ['home', 'banking', 'tehsil', 'topic:homeLoan', 'topic:certificate', 'scan', 'settings']) {
    const viewHtml = await app.click(action);
    assert.match(viewHtml, /class="map-box"/, `Missing map-box on view: ${action}`);
    assert.match(viewHtml, /data-form="place"/, `Missing PIN/place form on view: ${action}`);
  }
  for (const iconName of ['thiings-bank', 'thiings-finance', 'thiings-home', 'thiings-car', 'thiings-bike', 'thiings-farm', 'thiings-map', 'thiings-doc', 'thiings-cert']) {
    assert.ok(existsSync(new URL(`../public/videos/${iconName}.jpg`, import.meta.url)), `Missing Thiings icon: ${iconName}`);
  }
});
