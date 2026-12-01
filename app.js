import { copy } from './copy.js';
import { labels, voiceLines } from './interface.js';
import { guides, documents, groups } from './library.js';
import { odishaDistricts, findTehsil, lookupOdishaPin } from './odisha-tehsils.js';
import { identifyTopic, normalize, repayment, spokenLoan, validTopic, certificateMatch, bankName, greeting, loanValue, locationQuery, lowRateQuery, helpQuery, khajanaEstimate } from './assist.js';

const elem = id => document.getElementById(id);
const screen = elem('screen');
const dock = elem('voice-dock');
const tabs = elem('tabs');
const android = window.SahayogiAndroid;
const icon = name => `<svg aria-hidden="true"><use href="#${name}"></use></svg>`;
const text = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const officialSite = 'https://edistrict.odisha.gov.in/getServiceDesc.html?serviceId=9180010&state=21';

function pref(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Browsing without storage still works. */ }
}

const supportedLanguages = new Set(['en', 'or', 'hi']);
let language = supportedLanguages.has(pref('language')) ? pref('language') : 'or';
let gender = pref('voice') === 'male' ? 'male' : 'female';
let muted = pref('muted') === '1';
let page = 'home';
let topic;
let documentKey;
let notice = '';
let recording = 'idle';
let audioRun = 0;
let voiceRun = 0;
let stopRecording;
let cloud = false;
let spokenKey;
let liveReply = '';
let liveAudio = '';
let latestQuestion = '';
let questionRun = 0;
let currentAudio;
let scanRun = 0;
let scanResult;
let simple = false;
let schedule = false;
let calcInputs;
let loanStage = '';
let loanDraft = [];
let fallbackReplyKey;
let videoOpen = false;
let videoPlaying = false;
let videoStep = 0;
let videoTimer;
let dictateMode = false;
let tourOpen = !pref('tourSeen');
let tourStep = 0;
let nearbyData = null;
let showLowRates = false;
let selectedDistrict = 'Khordha';
let selectedTehsil = null;
let mapFilter = null;
let mapZoom = 1;
let mapPanX = 0;
let mapPanY = 0;
let selectedPinIdx = 0;
let locationStatus = 'unknown'; // 'unknown' | 'checking' | 'inside' | 'outside' | 'gps_off' | 'denied'
let gpsCoords = null;
let manualPlace = null;
let placeError = '';
let khajanaState = { patta: '', plot: '', landType: 'residential', lastYear: 2023, area: 4 };
let khajanaResult = null;

const isOdishaCoord = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= 17.75 && lat <= 22.60 && lon >= 81.35 && lon <= 87.55;

const bankKeys = { ICICI: 'bankEmi-icici', SBI: 'bankEmi-sbi', HDFC: 'bankEmi-hdfc', 'Canara Bank': 'bankEmi-canara' };

const langNames = { or: 'ଓଡ଼ିଆ', hi: 'हिन्दी', en: 'English' };
const nextLang = () => ({ or: 'hi', hi: 'en', en: 'or' }[language]);
const localized = pair => pair[language === 'or' ? 1 : language === 'hi' ? 2 : 0] ?? pair[0];
const t = name => localized(labels[name]);
const c = () => copy[language];
const title = id => id === 'certificate' ? c().answerTitle : localized(guides[id].title);
const inLibrary = () => page === 'banking' || page === 'tehsil';
const focusedTab = () => inLibrary() || page === 'home' ? page : topic && guides[topic]?.tab || 'tehsil';
const btn = (action, label, glyph, css = 'secondary') =>
  `<button class="${css}" type="button" data-action="${action}">${glyph ? icon(glyph) : ''}${label}</button>`;
const link = (url, label) =>
  `<a class="secondary" href="${text(url)}" target="_blank" rel="noopener noreferrer">${icon('external')}${label}</a>`;

function form() {
  return `<form class="form-area" data-form="ask"><input name="question" aria-label="${t('search')}" autocomplete="off" maxlength="300" placeholder="${t('search')}…" required>
    <button class="dictate-btn" type="button" data-action="dictate" data-active="${dictateMode && recording !== 'idle'}" aria-label="${t('dictate')}" title="${t('dictate')}">${icon('mic')}</button>
    <button class="primary" type="submit">${c().ask}${icon('arrow')}</button></form>`;
}

const thiingsByTopic = {
  homeLoan: 'thiings-home',
  carLoan: 'thiings-car',
  bikeLoan: 'thiings-bike',
  farmLoan: 'thiings-farm',
  khajana: 'thiings-farm',
  personalLoan: 'thiings-finance',
  educationLoan: 'thiings-finance',
  businessLoan: 'thiings-finance',
  goldLoan: 'thiings-finance',
  emi: 'thiings-finance',
  funds: 'thiings-finance',
  accounts: 'thiings-bank',
  landRecord: 'thiings-map',
  conversion: 'thiings-map',
  boundary: 'thiings-map',
  certificate: 'thiings-cert',
  casteCert: 'thiings-cert',
  residence: 'thiings-cert',
};
const thiingsByGlyph = {
  bank: 'thiings-bank',
  home: 'thiings-home',
  car: 'thiings-car',
  farm: 'thiings-farm',
  calc: 'thiings-finance',
  chart: 'thiings-finance',
  land: 'thiings-map',
  paper: 'thiings-doc',
  stamp: 'thiings-doc',
  people: 'thiings-doc',
};
function thiingsImg(action, glyph) {
  const topicId = action?.startsWith('topic:') ? action.slice(6) : '';
  const name = thiingsByTopic[topicId] || thiingsByGlyph[glyph] || 'thiings-doc';
  return `<img src="videos/${name}.jpg" alt="">`;
}

function row(action, label, glyph) {
  return `<button class="guide-row" type="button" data-action="${action}"><span class="row-icon">${thiingsImg(action, glyph)}</span><span>${label}</span>${icon('arrow')}</button>`;
}

function mic(home) {
  const active = recording === 'active';
  const caption = t(active ? 'stop' : 'speak');
  const disabled = ['requesting', 'processing'].includes(recording) ? ' disabled' : '';
  const status = notice || (active ? t('listening') : recording === 'requesting' ? t('starting') : recording === 'processing' ? t('thinking') : '');
  const symbol = icon(active ? 'stop' : 'mic');
  const button = `<button class="${home ? 'mic' : 'dock-mic'}" type="button" data-action="mic" aria-label="${caption}"${disabled}>${symbol}${home ? '' : caption}</button>`;
  if (!home) return `<div class="shell dock-inner"><span class="dock-status" role="status">${text(status)}</span>${button}</div>`;
  return `<div class="voice"><div class="voice-art" data-recording="${active}"><span class="orbit outer"></span><span class="orbit inner"></span>${button}</div>
    <span class="voice-label">${caption}</span><span class="voice-status" role="status">${text(status || t('getHelp'))}</span></div>`;
}

function monkeySvg(pose = 'wave') {
  return `<div class="monkey-wrap" data-pose="${pose}" aria-hidden="true">
    <svg viewBox="0 0 110 120" fill="none" stroke="none">
      <path class="monkey-tail" d="M68 78 C92 78, 98 52, 86 46 C78 42, 74 52, 81 56" stroke="#006BFF" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="24" cy="38" r="14" fill="#006BFF"/>
      <circle cx="80" cy="38" r="14" fill="#006BFF"/>
      <circle cx="52" cy="36" r="26" fill="#006BFF"/>
      <path d="M49 11 C49 4, 54 3, 55 10 C59 5, 63 8, 59 13 Z" fill="#006BFF"/>
      <ellipse cx="52" cy="39" rx="19" ry="14" fill="#FFFFFF"/>
      <circle cx="38" cy="43" r="4.5" fill="#FFD6E0"/>
      <circle cx="66" cy="43" r="4.5" fill="#FFD6E0"/>
      <circle cx="43" cy="37" r="4.2" fill="#0F172A"/>
      <circle cx="61" cy="37" r="4.2" fill="#0F172A"/>
      <circle cx="52" cy="41" r="2.2" fill="#FF1E56"/>
      <path d="M52 43 v2.5 c0 2 4 2 5 0" stroke="#FF1E56" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <rect x="33" y="61" width="38" height="24" rx="9" fill="#FF1E56"/>
      <line x1="47" y1="67" x2="47" y2="75" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
      <line x1="57" y1="67" x2="57" y2="75" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
      <rect x="39" y="85" width="9" height="17" rx="4" fill="#006BFF"/>
      <rect x="56" y="85" width="9" height="17" rx="4" fill="#006BFF"/>
      <rect x="36" y="99" width="13" height="7" rx="3.5" fill="#FF1E56"/>
      <rect x="55" y="99" width="13" height="7" rx="3.5" fill="#FF1E56"/>
    </svg>
  </div>`;
}

const odishaBanks = [
  ['State Bank of India (SBI)', 'Public Sector', '7.25% – 9.15%'],
  ['Odisha Gramya Bank (OGB)', 'Regional Rural', '7.00% – 9.00%'],
  ['Utkal Grameen Bank (UGB)', 'Regional Rural', '7.00% – 9.00%'],
  ['Canara Bank', 'Public Sector', '7.40% – 10.00%'],
  ['Punjab National Bank (PNB)', 'Public Sector', '7.45% – 9.50%'],
  ['Bank of Baroda (BoB)', 'Public Sector', '7.45% – 9.40%'],
  ['Union Bank of India', 'Public Sector', '7.40% – 9.60%'],
  ['UCO Bank', 'Public Sector', '7.50% – 9.60%'],
  ['Indian Bank', 'Public Sector', '7.50% – 9.55%'],
  ['HDFC Bank', 'Private Sector', '7.45% – 9.40%'],
  ['ICICI Bank', 'Private Sector', '7.55% – 9.50%'],
  ['Axis Bank', 'Private Sector', '7.60% – 9.60%'],
];

function nearbyAndRatesSection() {
  let html = '';
  if (nearbyData && (locationStatus === 'inside' || manualPlace)) {
    const isTehsil = nearbyData.type === 'tehsil';
    const items = nearbyData.places || [];
    html += `<section class="examples nearby-card"><h2>${t(isTehsil ? 'nearbyTehsilsTitle' : 'nearbyBanksTitle')}</h2>
      ${items.length ? `<div class="guide-list">${items.map(p => `<button type="button" class="example" data-action="${isTehsil ? 'tehsil' : 'topic:homeLoan'}"><span class="example-icon">${icon(isTehsil ? 'land' : 'bank')}</span><span>${text(p.name)} (${p.km} km)</span>${icon('arrow')}</button>`).join('')}</div>` : ''}
      ${isTehsil ? tehsilDirectorySection(true) : `<h2>${t('allBanksTitle')}</h2><div class="tehsil-chips">${odishaBanks.map(([name, kind, rate]) => `<button type="button" class="rate-chip" data-action="topic:homeLoan"><span class="rate-bank">${text(name)}</span><span class="rate-val">${text(rate)}</span><span class="rate-use">${text(kind)}</span></button>`).join('')}</div>`}
    </section>`;
  }
  if (showLowRates) {
    const best = [
      ['farmLoan', 'SBI (KCC)', '7.00% – 9.00%'],
      ['homeLoan', 'SBI Home Loan', '7.25% – 9.15%'],
      ['homeLoan', 'Canara Home Loan', '7.40% – 10.00%'],
      ['homeLoan', 'HDFC Home Loan', '7.45% – 9.40%'],
      ['goldLoan', 'SBI Gold Loan', '7.50% – 9.50%'],
      ['carLoan', 'SBI Car Loan', '8.70% – 9.85%'],
      ['personalLoan', 'Canara Personal', '9.70% – 15.15%'],
    ];
    html += `<section class="examples"><h2>${t('lowRatesTitle')}</h2><div class="guide-list">${best.map(([id, label, rate]) =>
      row(`topic:${id}`, `${label} · ${rate}`, 'calc')).join('')}</div></section>`;
  }
  return html;
}

function homeView() {
  const eb = language === 'or' ? 'ଓଡ଼ିଶା ଭଏସ୍ ସହାୟକ' : language === 'hi' ? 'ओडिशा वॉइस सहायक' : 'ODISHA VOICE COMPANION';
  return `<section class="hero"><div class="hero-copy">
      <div class="eyebrow"><span class="eb-dot"></span><span>${eb}</span></div>
      <div class="mascot-row">${monkeySvg('wave')}<h1 tabindex="-1">${t('welcome')}</h1></div>
      <p>${t('intro')}</p>
      <div class="hero-divider"><div class="listen-row">${btn('greet', t('greetingControl'), 'volume', 'greet')}${btn('tour:open', t('tourBtn'), 'sound', 'greet')}</div></div>
    </div>${mic(true)}</section>
    ${form()}
    ${nearbyAndRatesSection()}
    ${interactiveMapSection('all')}
    <section class="visual-grid" aria-label="${c().examples}">
      <button class="visual-card" type="button" data-action="banking"><img src="videos/thiings-bank.jpg" alt=""><span>${t('banking')}</span></button>
      <button class="visual-card" type="button" data-action="tehsil"><img src="videos/thiings-map.jpg" alt=""><span>${t('tehsil')}</span></button>
      <button class="visual-card" type="button" data-action="topic:certificate"><img src="videos/thiings-cert.jpg" alt=""><span>${c().answerTitle}</span></button>
    </section>
    <section class="examples"><h2>${c().examples}</h2><div class="guide-list">
      ${row('topic:homeLoan', t('homePrompt'), 'bank')}
      ${row('topic:conversion', guides.conversion.title[language === 'or' ? 1 : language === 'hi' ? 2 : 0], 'land')}
      ${row('topic:inheritance', t('landPrompt'), 'people')}
    </div></section>`;
}

function tourModal() {
  if (!tourOpen) return '';
  const slides = [
    ['mascot-buddy', t('tourStep1Title'), t('tourStep1Body')],
    ['icon-doc', t('tourStep2Title'), t('tourStep2Body')],
    ['icon-land', t('tourStep3Title'), t('tourStep3Body')],
    ['icon-bank', t('tourStep4Title'), t('tourStep4Body')],
  ];
  const [img, heading, body] = slides[tourStep % slides.length];
  const last = tourStep >= slides.length - 1;
  return `<div class="tour-overlay" role="dialog" aria-modal="true" aria-label="${t('tourTitle')}">
    <div class="tour-card">
      ${tourStep === 0 ? monkeySvg('point') : `<img src="videos/${img}.jpg" alt="">`}
      <h2>${text(heading)}</h2>
      <p>${text(body)}</p>
      <div class="tour-safe">${icon('shield')}<span>${text(t('tourSafeNote'))}</span></div>
      <div class="tour-dots">${slides.map((_, idx) => `<span data-on="${idx === tourStep}"></span>`).join('')}</div>
      <div class="tour-actions">
        ${btn('tour:close', t('tourSkip'), '')}
        ${btn(last ? 'tour:close' : 'tour:next', t(last ? 'tourDone' : 'tourNext'), 'arrow', 'primary')}
      </div>
    </div>
  </div>`;
}

function activeMapMode(defaultMode) {
  return mapFilter || defaultMode;
}

function clampMapState() {
  mapZoom = Math.min(3.2, Math.max(0.65, Math.round(mapZoom * 100) / 100));
  const vw = 360 / mapZoom;
  const vh = 290 / mapZoom;
  const maxPanX = Math.max(90, Math.abs(360 - vw) / 2 + 40);
  const maxPanY = Math.max(80, Math.abs(290 - vh) / 2 + 40);
  mapPanX = Math.min(maxPanX, Math.max(-maxPanX, mapPanX));
  mapPanY = Math.min(maxPanY, Math.max(-maxPanY, mapPanY));
  return { vw, vh, vx: 180 - vw / 2 + mapPanX, vy: 145 - vh / 2 + mapPanY };
}

function buildMapPins(mode) {
  const place = manualPlace || selectedTehsil;
  const district = place?.district || selectedDistrict;
  const tehsil = place?.tehsil || odishaDistricts[district]?.[0] || district;
  const liveBanks = !manualPlace && locationStatus === 'inside'
    ? (nearbyData?.places || []).filter(p => p.type !== 'tehsil' && p.type !== 'ri').slice(0, 3)
        .map((p, i) => ({ cat: 'bank', short: p.name.split(/\s+/)[0], name: p.name, km: p.km, role: 'Nearby Bank / ATM (Live GPS)', color: '#0041CA', action: 'topic:homeLoan', x: [88, 274, 76][i] || 110, y: [74, 86, 218][i] || 90 }))
    : [];
  const banks = liveBanks.length ? liveBanks : [
    { cat: 'bank', short: 'SBI', name: `SBI · ${tehsil} Branch`, km: 1.4, role: 'Public Sector Bank · Loans & Accounts', color: '#0041CA', action: 'topic:homeLoan', x: 88, y: 74 },
    { cat: 'bank', short: 'OGB', name: `Odisha Gramya Bank · ${tehsil}`, km: 2.1, role: 'Regional Rural Bank · KCC & Savings', color: '#0041CA', action: 'topic:farmLoan', x: 274, y: 86 },
    { cat: 'bank', short: 'Canara/PNB', name: `Canara / PNB · ${district}`, km: 3.4, role: 'Home, Car & Personal Loans', color: '#0041CA', action: 'topic:emi', x: 76, y: 218 },
  ];
  const altTehsil = odishaDistricts[district]?.[1] || tehsil;
  const tehsils = [
    { cat: 'tehsil', short: `${tehsil} Tehsil`, name: `${tehsil} Tahasildar Office`, km: 2.8, role: `${district} · RoR Patta, Conversion & Certificates`, color: '#034F46', action: 'topic:conversion', x: 244, y: 48 },
    { cat: 'tehsil', short: `${altTehsil} Tehsil`, name: `${altTehsil} Tahasil Office`, km: 6.2, role: `${district} Sub-Division Revenue Office`, color: '#034F46', action: 'topic:landRecord', x: 300, y: 184 },
  ];
  const ris = [
    { cat: 'ri', short: 'RI Office', name: `${tehsil} RI Office (Revenue Inspector)`, km: 1.9, role: 'Field Inquiry, Khajana & Panikar Collection', color: '#C26D00', action: 'topic:khajana', x: 124, y: 234 },
    { cat: 'ri', short: 'Collectorate', name: `${district} Collectorate & ADM Office`, km: 6.8, role: 'Collector Office · Appeals, Sec 22 OLR & NOC', color: '#C26D00', action: 'topic:objectedMutation', x: 266, y: 240 },
  ];
  const pool = [...banks, ...tehsils, ...ris];
  if (mode === 'bank') return { pool, visible: pool.filter(p => p.cat === 'bank') };
  if (mode === 'tehsil') return { pool, visible: pool.filter(p => p.cat === 'tehsil') };
  if (mode === 'ri') return { pool, visible: pool.filter(p => p.cat === 'ri') };
  if (mode === 'revenue') return { pool, visible: pool.filter(p => p.cat === 'tehsil' || p.cat === 'ri') };
  return { pool, visible: pool };
}

function interactiveMapSection(defaultMode = 'all') {
  const mode = activeMapMode(defaultMode);
  const canShowMap = locationStatus === 'inside' || Boolean(manualPlace);
  const tabList = defaultMode === 'bank'
    ? [['bank', t('filterBank')], ['all', t('filterAll')], ['tehsil', t('filterTehsil')], ['ri', t('filterRi')]]
    : defaultMode === 'revenue'
      ? [['revenue', `${t('filterTehsil')} + RI`], ['tehsil', t('filterTehsil')], ['ri', t('filterRi')], ['bank', t('filterBank')], ['all', t('filterAll')]]
      : [['all', t('filterAll')], ['bank', t('filterBank')], ['tehsil', t('filterTehsil')], ['ri', t('filterRi')]];

  const placeLabel = manualPlace ? (manualPlace.tehsil === manualPlace.district ? manualPlace.tehsil : `${manualPlace.tehsil}, ${manualPlace.district}`) : '';
  const placeFormHtml = `<form class="place-form" data-form="place">
    <input name="place" maxlength="80" autocomplete="postal-code" placeholder="${t('typeLocPlaceholder')}" value="${manualPlace ? text(`${manualPlace.pin ? `${manualPlace.pin} · ` : ''}${placeLabel}`) : ''}" required>
    <button type="submit" class="primary">${t('checkLocBtn')}</button>
    ${manualPlace ? `<button type="button" class="secondary" data-action="clearPlace">${t('clearLocBtn')}</button>` : ''}
  </form>${placeError ? `<p class="status is-error">${text(placeError)}</p>` : ''}`;

  const pinBadge = `<span class="pin-badge">${icon('pin')}${manualPlace?.pin ? `PIN ${text(manualPlace.pin)}` : 'PIN 751–770'}</span>`;

  if (!canShowMap) {
    const isOutside = locationStatus === 'outside';
    const heading = isOutside ? t('outsideOdishaTitle') : t('mapTitle');
    const body = isOutside ? t('outsideOdishaBody') : t('needLocationBody');
    return `<section class="map-box" aria-label="${t('mapTitle')}">
      <div class="map-head">
        <h2>${heading}</h2>
        ${pinBadge}
        <button type="button" class="helpline-pill" data-action="locate">${icon('pin')}${t('updateLoc')}</button>
      </div>
      <div class="map-tabs">${tabList.map(([id, label]) => `<button type="button" class="map-tab" aria-pressed="${mode === id}" data-action="mapTab:${id}">${label}</button>`).join('')}</div>
      <div class="outside-notice">
        <strong>${text(heading)}</strong>
        <span>${text(body)}</span>
      </div>
      ${placeFormHtml}
    </section>`;
  }

  const { pool, visible: pins } = buildMapPins(mode);
  const picked = pins[selectedPinIdx % Math.max(1, pins.length)] || pins[0];
  const centerLabel = manualPlace ? placeLabel : t('youHere');
  const placeArea = manualPlace || selectedTehsil || { district: selectedDistrict, tehsil: odishaDistricts[selectedDistrict]?.[0] || selectedDistrict };
  const { vw, vh, vx, vy } = clampMapState();
  const pinMapQuery = picked ? `${picked.name} ${placeArea.district} Odisha` : `${placeArea.tehsil} ${placeArea.district} Odisha`;
  const pinMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pinMapQuery)}`;
  const nearBank = pool.find(p => p.cat === 'bank');
  const nearTehsil = pool.find(p => p.cat === 'tehsil');
  const nearRi = pool.find(p => p.cat === 'ri');
  const gpsTag = gpsCoords ? `${gpsCoords.lat.toFixed(2)}°N, ${gpsCoords.lon.toFixed(2)}°E` : '';

  return `<section class="map-box" aria-label="${t('mapTitle')}">
    <div class="map-head">
      <h2>${t('mapTitle')}${manualPlace ? ` · ${text(manualPlace.tehsil)}` : ''}</h2>
      ${pinBadge}
      <button type="button" class="helpline-pill" data-action="locate">${icon('pin')}${t('updateLoc')}</button>
    </div>
    ${placeFormHtml}
    ${manualPlace && locationStatus === 'outside' ? `<p class="manual-banner">Showing Odisha map for <strong>${text(centerLabel)}</strong> (live GPS${gpsTag ? ` ${gpsTag}` : ''} is outside Odisha).</p>` : ''}
    <div class="compare-grid" aria-label="${t('compareYourLoc')}">
      <div class="compare-stat is-you"><small>${t('compareYourLoc')}</small><strong>${text(centerLabel)}${manualPlace?.pin ? ` · PIN ${text(manualPlace.pin)}` : ''}</strong><span>${gpsTag ? `GPS: ${gpsTag} · ` : ''}${t('tehsilAreaTitle')}</span></div>
      ${nearBank ? `<button type="button" class="compare-stat" data-action="mapTab:bank"><small>${t('compareBank')}</small><strong>${nearBank.km} km</strong><span>${text(nearBank.short)}</span></button>` : ''}
      ${nearTehsil ? `<button type="button" class="compare-stat" data-action="mapTab:tehsil"><small>${t('compareTehsil')}</small><strong>${nearTehsil.km} km</strong><span>${text(nearTehsil.short)}</span></button>` : ''}
      ${nearRi ? `<button type="button" class="compare-stat" data-action="mapTab:ri"><small>${t('compareRi')}</small><strong>${nearRi.km} km</strong><span>${text(nearRi.short)}</span></button>` : ''}
    </div>
    <div class="map-tabs">${tabList.map(([id, label]) => `<button type="button" class="map-tab" aria-pressed="${mode === id}" data-action="mapTab:${id}">${label}</button>`).join('')}</div>
    <div class="map-svg-wrap">
      <div class="map-zoom" aria-label="Map zoom">
        <button type="button" data-action="mapZoom:in" aria-label="Zoom in">+</button>
        <button type="button" data-action="mapZoom:out" aria-label="Zoom out">−</button>
        ${mapZoom !== 1 || mapPanX !== 0 || mapPanY !== 0 ? `<button type="button" data-action="mapZoom:reset" aria-label="Reset zoom">1x</button>` : ''}
      </div>
      <svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="${t('mapTitle')}">
        <defs><pattern id="mgrid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M 30 0 L 0 0 0 30" fill="none" stroke="#ECECE6" stroke-width="1"/></pattern></defs>
        <rect x="-180" y="-150" width="720" height="590" fill="#F7F7F4"/><rect x="-180" y="-150" width="720" height="590" fill="url(#mgrid)"/>
        <path d="M-20 250 L180 145 L390 42 M180 145 L320 260 M180 145 L70 30 M180 145 L180 285" stroke="#ffffff" stroke-width="11" stroke-linecap="round" fill="none"/>
        <circle cx="180" cy="145" r="46" stroke="#D4D4BE" stroke-dasharray="4 4" fill="none"/>
        <circle cx="180" cy="145" r="92" stroke="#D4D4BE" stroke-dasharray="4 4" fill="none"/>
        <circle cx="180" cy="145" r="134" stroke="#D4D4BE" stroke-dasharray="4 4" fill="none"/>
        <text x="180" y="96" text-anchor="middle" font-size="8" font-weight="600" fill="#6E6E64" stroke="none">2 km</text>
        <text x="180" y="50" text-anchor="middle" font-size="8" font-weight="600" fill="#6E6E64" stroke="none">4 km</text>
        <text x="180" y="10" text-anchor="middle" font-size="8" font-weight="600" fill="#6E6E64" stroke="none">6 km · N</text>
        ${pins.filter(p => p.cat === 'tehsil').map(p => `<circle cx="${p.x}" cy="${p.y}" r="42" fill="#034F46" opacity=".09" stroke="#034F46" stroke-width="1" stroke-dasharray="3 3"/>`).join('')}
        ${pins.map(p => `<line x1="180" y1="145" x2="${p.x}" y2="${p.y}" stroke="${p.color}" stroke-width="1.6" stroke-dasharray="4 3" opacity=".72"/>`).join('')}
        <g>
          <circle cx="180" cy="145" r="15" fill="#1A1A1A" opacity=".14"/>
          <circle cx="180" cy="145" r="8.5" fill="#1A1A1A" stroke="#ffffff" stroke-width="2.5"/>
          <text x="180" y="166" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1A1A1A" paint-order="stroke" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round">YOU · ${text(centerLabel)}</text>
        </g>
        ${pins.map((p, idx) => {
          const active = picked && p.name === picked.name;
          return `<g class="map-pin" data-action="pinPick:${idx}" tabindex="0" role="button" aria-label="${text(p.name)} (${p.km} km)">
            ${active ? `<circle cx="${p.x}" cy="${p.y}" r="16" fill="${p.color}" opacity=".22"/>` : ''}
            <circle cx="${p.x}" cy="${p.y}" r="${active ? 10 : 8}" fill="${p.color}" stroke="#ffffff" stroke-width="2.5"/>
            <text x="${p.x}" y="${p.y - 12}" text-anchor="middle" font-size="8.8" font-weight="700" fill="#1A1A1A" paint-order="stroke" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round">${text(p.short)} · ${p.km} km</text>
          </g>`;
        }).join('')}
      </svg>
    </div>
    <div class="map-pin-hint"><span>${t('pinchHint')}</span><span>${Math.round(mapZoom * 100)}%</span></div>
    <div class="map-legend">
      <span><i class="pin-dot pin-self"></i>${text(centerLabel)}</span>
      <span><i class="pin-dot pin-bank"></i>${t('filterBank')}</span>
      <span><i class="pin-dot pin-tehsil"></i>${t('filterTehsil')} (~15–25 km zone)</span>
      <span><i class="pin-dot pin-ri"></i>${t('filterRi')}</span>
    </div>
    ${picked ? `<div class="pin-detail">
      <strong>${text(picked.name)} · ${picked.km} km</strong>
      <p>${text(picked.role)}</p>
      <div class="visit-actions">
        <button type="button" class="helpline-pill" data-action="${picked.action}">${icon('paper')}${t('openGuide')}</button>
        <a class="helpline-pill" href="${pinMapUrl}" target="_blank" rel="noopener noreferrer">${icon('land')}${t('openMaps')}</a>
        <a class="helpline-pill" href="tel:18003456770">${icon('phone')}1800-345-6770</a>
      </div>
    </div>` : ''}
    <div class="tehsil-chips">${pins.map((p, idx) => `<button type="button" class="rate-chip" data-action="pinPick:${idx}"><span class="rate-bank">${text(p.name)}</span><span class="rate-val">${p.km} km · ${p.cat === 'bank' ? t('filterBank') : p.cat === 'ri' ? t('filterRi') : t('filterTehsil')}</span></button>`).join('')}</div>
  </section>`;
}

function khajanaBoxHtml() {
  return `<section class="khajana-card" id="khajana-box">
    <h2>${t('khajanaTitle')}</h2>
    <form data-form="khajana">
      <div class="khajana-grid">
        <label class="full-span">${t('pattaLabel')}<input name="patta" maxlength="64" value="${text(khajanaState.patta)}" placeholder="e.g. 142/85 or SABIK-1024/3567" required></label>
        <label class="full-span">${t('plotLabel')}<input name="plot" maxlength="64" value="${text(khajanaState.plot || '')}" placeholder="e.g. Plot 340 · Mouza Chandaka"></label>
        <label class="full-span">${t('landTypeLabel')}<select name="landType">
          <option value="residential" ${khajanaState.landType === 'residential' ? 'selected' : ''}>${t('landRes')}</option>
          <option value="agri" ${khajanaState.landType === 'agri' ? 'selected' : ''}>${t('landAgri')}</option>
        </select></label>
        <label>${t('lastYearLabel')}<input type="number" inputmode="numeric" name="lastYear" min="1980" max="2030" value="${khajanaState.lastYear}" required></label>
        <label>${t('areaLabel')}<input type="number" inputmode="decimal" name="area" min="0.5" max="5000" step="0.5" value="${khajanaState.area}" required></label>
      </div>
      <div class="visit-actions"><button type="submit" class="primary">${t('checkDuesBtn')}</button>${btn('topic:khajana', title('khajana'), 'land')}</div>
    </form>
    ${khajanaResult ? `<div class="khajana-result" data-warn="${Boolean(khajanaResult.arrearWarning || !khajanaResult.valid)}"><strong>${text(khajanaResult.summary)}</strong>${khajanaResult.valid ? `<p>${khajanaResult.arrearWarning ? '5+ years pending — ask your RI office about arrear interest before paying. ' : ''}Official check & receipt: ${text(selectedTehsil?.tehsil || selectedDistrict)} RI Office or odishalandrevenue.nic.in (e-Pauti) / bhulekh.ori.nic.in.</p>` : ''}</div>` : ''}
  </section>`;
}

function tehsilCardHtml() {
  if (!selectedTehsil) return '';
  const { district, tehsil } = selectedTehsil;
  const distCount = (odishaDistricts[district] || []).length;
  const mapOfficeUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${tehsil} Tahasil Office ${district} Odisha`)}`;
  return `<section class="contact-box"><h2>${t('tehsilOfficeOf')}: ${text(tehsil)}, ${text(district)}</h2>
    <p class="footnote">Odisha · Bhulekh RoR · Sec 8A Conversion · Mutation · Certificates · e-Pauti Khajana</p>
    <div class="coverage-pill">
      <strong>${t('tehsilAreaTitle')}</strong><br>
      Covers nearby Gram Panchayats, RI Circles &amp; Mouzas (revenue villages) under <strong>${text(tehsil)} Tahasil</strong> (1 of ${distCount} tehsils in ${text(district)} District). Verify your exact village/Mouza under this Tehsil at <em>bhulekh.ori.nic.in</em> → District → Tahasil → RI Circle → Mouza.
    </div>
    <div class="visit-actions">
      <button type="button" class="helpline-pill" data-action="topic:conversion">${icon('paper')}${title('conversion')}</button>
      <button type="button" class="helpline-pill" data-action="topic:landRecord">${icon('land')}${title('landRecord')}</button>
      <button type="button" class="helpline-pill" data-action="topic:mutation">${icon('stamp')}${title('mutation')}</button>
      <a class="helpline-pill" href="${mapOfficeUrl}" target="_blank" rel="noopener noreferrer">${icon('pin')}${t('openMaps')}</a>
      <a class="helpline-pill" href="tel:18003456770">${icon('phone')}1800-345-6770</a>
    </div>
    <p class="footnote"><strong>${t('banksInTehsil')}:</strong> SBI · Odisha Gramya Bank · Canara Bank · PNB · Bank of Baroda · HDFC · ICICI</p></section>`;
}

function tehsilDirectorySection(inline = false) {
  if (!inline && page !== 'tehsil') return '';
  const districts = Object.keys(odishaDistricts);
  const list = odishaDistricts[selectedDistrict] || [];
  return `<section class="catalog"><h2>${t('tehsilDirTitle')}</h2>
    <select class="district-select" aria-label="${t('tehsilDirTitle')}" data-action="district">
      ${districts.map(d => `<option value="${text(d)}" ${d === selectedDistrict ? 'selected' : ''}>${text(d)} (${odishaDistricts[d].length})</option>`).join('')}
    </select>
    ${khajanaBoxHtml()}
    ${tehsilCardHtml()}
    <div class="tehsil-chips">${list.map(name => `<button type="button" class="rate-chip" data-action="tehsilPick:${text(name)}"><span class="rate-bank">${text(name)}</span><span class="rate-use">${text(selectedDistrict)} →</span></button>`).join('')}</div>
  </section>`;
}

function libraryView() {
  return `<section class="library-head ${page}"><span class="library-icon"><img src="videos/${page === 'banking' ? 'thiings-bank' : 'thiings-map'}.jpg" alt=""></span>
    <div><h1 tabindex="-1">${t(page)}</h1><p>${t(`${page}Intro`)}</p></div></section>
    ${form()}${interactiveMapSection(page === 'banking' ? 'bank' : 'revenue')}${tehsilDirectorySection()}${groups[page].map(group => `<section class="catalog"><h2>${localized(group.title)}</h2><div class="guide-list">${group.ids.map(id =>
      row(`topic:${id}`, title(id), guides[id]?.icon || 'paper')).join('')}</div></section>`).join('')}`;
}

function showBack() {
  return btn('back', c().back, 'back', 'back');
}

function speechActions(allowSimple = true) {
  return `<div class="listen-row">${btn('replay', t('replay'), 'volume')}${allowSimple ? btn('simplify', t('simpler'), 'sound') : ''}</div>`;
}

const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(value);

function calculator(guide) {
  if (!guide.loan) return '';
  const inputs = calcInputs || guide.loan;
  const result = repayment(...inputs);
  return `<section class="loan" id="loan" tabindex="-1"><h2>${t('estimate')}</h2>
    <p>${t(guide.termOnly ? 'termOnly' : 'emiNote')}</p>
    <form class="loan-form" data-form="loan">
      <label>${t('loanAmount')}<input type="number" inputmode="decimal" min="1" max="1000000000" step="0.01" name="amount" value="${inputs[0]}" required></label>
      <label>${t('annualRate')}<input type="number" inputmode="decimal" min="0" max="100" step="0.01" name="rate" value="${inputs[1]}" required></label>
      <label>${t('months')}<input type="number" inputmode="numeric" min="1" max="600" step="1" name="months" value="${inputs[2]}" required></label>
      <button class="primary" type="submit">${t('calculate')}</button>
    </form>
    ${result ? `<dl class="loan-totals"><div><dt>${t('estimate')}</dt><dd>${money(result.emi)}</dd></div>
      <div><dt>${t('totalInterest')}</dt><dd>${money(result.interestTotal)}</dd></div>
      <div><dt>${t('totalPaid')}</dt><dd>${money(result.total)}</dd></div></dl>
      <details id="schedule" ${schedule ? 'open' : ''}><summary>${t('schedule')}</summary><div class="schedule-wrap" tabindex="0" role="region" aria-label="${t('schedule')}">
        <table><thead><tr>${['month','payment','principal','interest','balance'].map(k => `<th scope="col">${t(k)}</th>`).join('')}</tr></thead>
        <tbody>${result.rows.map(({ n, payment, principal, interest, balance }) => `<tr><th scope="row">${n}</th><td>${money(payment)}</td><td>${money(principal)}</td><td>${money(interest)}</td><td>${money(balance)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
  </section>`;
}

function docsSection(guide) {
  if (!guide.docs?.length) return '';
  return `<section class="guide-docs"><h2>${t('requiredDocs')}</h2><ul class="docs-list">${guide.docs.map(d => `<li>${localized(d)}</li>`).join('')}</ul></section>`;
}

function affidavitCard(guide) {
  if (!guide.affidavitSample) return '';
  return `<figure class="sample affidavit-sample"><div class="affidavit-seal">${t('affidavitSeal')}</div>
    <strong>${t('affidavitHeading')}</strong><p>${t('affidavitSample')}</p>
    <p class="sample-note">${t('affidavitSign')}</p></figure>`;
}

function ratesSection(guide) {
  if (!guide.rates?.length) return '';
  return `<section class="rates-box"><h2>${t('bankRates')}</h2><p class="footnote">${t('ratesNote')}</p>
    <div class="rates-grid">${guide.rates.map(r => `<button type="button" class="rate-chip" data-action="rate:${r.rate}">
      <span class="rate-bank">${text(r.bank)}</span><span class="rate-val">${text(r.range)}</span><span class="rate-use">${t('useRate')} →</span>
    </button>`).join('')}</div></section>`;
}

function guideScene(id, guide) {
  if (['conversion', 'boundary', 'litigation', 'rorCorrection'].includes(id)) return 'scene-conversion';
  return guide.tab === 'banking' ? 'scene-bank' : 'scene-tehsil';
}

function videoSection(id, guide) {
  if (!videoOpen) return `<div class="video-launch">${btn('video:open', t('watchVideo'), 'sound')}</div>`;
  const steps = [guide.summary, ...guide.steps];
  const current = steps[videoStep % steps.length];
  const pct = Math.round(((videoStep + 1) / steps.length) * 100);
  return `<section class="video-player" aria-label="${t('watchVideo')}">
    <div class="video-stage" data-playing="${videoPlaying}">
      <img src="videos/${guideScene(id, guide)}.jpg" alt="${text(title(id))}">
      <div class="video-caption"><span class="video-badge">${t('videoStep')} ${videoStep + 1}/${steps.length}</span>
        <p>${text(localized(current))}</p></div>
    </div>
    <div class="video-bar"><span style="width:${pct}%"></span></div>
    <div class="video-controls">
      ${btn(videoPlaying ? 'video:pause' : 'video:play', t(videoPlaying ? 'videoPause' : 'videoPlay'), 'volume', 'primary')}
      ${btn('video:next', t('videoNext'), 'arrow')}
      ${btn('video:close', t('videoClose'), '')}
    </div>
  </section>`;
}

function stopVideo() {
  clearInterval(videoTimer);
  videoTimer = undefined;
  videoPlaying = false;
}

function advanceVideo(guide) {
  const count = 1 + guide.steps.length;
  videoStep = (videoStep + 1) % count;
  render();
}

function toggleVideoPlay(play) {
  stopVideo();
  const guide = guides[topic];
  if (!guide) return;
  videoPlaying = play;
  if (play) {
    say(videoStep === 0 ? topic : `simple-${topic}`);
    videoTimer = setInterval(() => {
      if (!videoOpen || !videoPlaying) return stopVideo();
      advanceVideo(guide);
    }, 6500);
  }
  render();
}

const visitEta = {
  homeLoan: ['7–15 working days', '୭–୧୫ କାର୍ଯ୍ୟଦିବସ', '7–15 कार्यदिवस'],
  carLoan: ['2–5 working days', '୨–୫ କାର୍ଯ୍ୟଦିବସ', '2–5 कार्यदिवस'],
  bikeLoan: ['1–3 working days', '୧–୩ କାର୍ଯ୍ୟଦିବସ', '1–3 कार्यदिवस'],
  farmLoan: ['7–14 working days', '୭–୧୪ କାର୍ଯ୍ୟଦିବସ', '7–14 कार्यदिवस'],
  personalLoan: ['1–5 working days', '୧–୫ କାର୍ଯ୍ୟଦିବସ', '1–5 कार्यदिवस'],
  goldLoan: ['Same day (1–2 hours)', 'ସେହି ଦିନ (୧–୨ ଘଣ୍ଟା)', 'उसी दिन (1–2 घंटे)'],
  conversion: ['30–45 days (Sec 8A)', '୩୦–୪୫ ଦିନ (ଧାରା ୮କ)', '30–45 दिन (धारा 8A)'],
  mutation: ['15–30 days', '୧୫–୩୦ ଦିନ', '15–30 दिन'],
  casteCert: ['10–15 working days', '୧୦–୧୫ କାର୍ଯ୍ୟଦିବସ', '10–15 कार्यदिवस'],
  encumbrance: ['Instant – 3 days', 'ତୁରନ୍ତ – ୩ ଦିନ', 'तुरंत – 3 दिन'],
  khajana: ['Instant (online e-Pauti)', 'ତୁରନ୍ତ (ଅନଲାଇନ୍ ଇ-ପଉତି)', 'तुरंत (ऑनलाइन ई-पौती)'],
};

function contactCard(id, guide) {
  const isBank = guide.tab === 'banking';
  const office = isBank
    ? ['Nearest Bank Branch (Loan Desk)', 'ନିକଟତମ ବ୍ୟାଙ୍କ ଶାଖା (ଋଣ ଡେସ୍କ)', 'नज़दीकी बैंक शाखा (लोन डेस्क)']
    : ['Local Tehsil Office / RI Circle / Mo Seva Kendra', 'ସ୍ଥାନୀୟ ତହସିଲ / ଆର୍‌ଆଇ ଅଫିସ୍ / ମୋ ସେବା କେନ୍ଦ୍ର', 'स्थानीय तहसील / RI कार्यालय / जन सेवा केंद्र'];
  const eta = visitEta[id] || (isBank
    ? ['3–10 working days', '୩–୧୦ କାର୍ଯ୍ୟଦିବସ', '3–10 कार्यदिवस']
    : ['15–30 working days', '୧୫–୩୦ ଦିନ', '15–30 दिन']);
  const askQs = isBank
    ? [
        ['Is my document list complete before I visit?', 'ମୋର ସବୁ କାଗଜପତ୍ର ଠିକ୍ ଅଛି କି?', 'क्या मेरे सभी कागज़ात पूरे हैं?'],
        ['What is the exact processing fee & interest rate for me?', 'ମୋ ପାଇଁ ପ୍ରୋସେସିଂ ଫିସ୍ ଓ ସୁଧ ହାର କେତେ?', 'मेरे लिए प्रोसेसिंग फीस और ब्याज दर कितनी होगी?'],
      ]
    : [
        ['When is the RI / Tahasildar available for my application?', 'ଆର୍‌ଆଇ ବା ତହସିଲଦାର କେବେ ଅଫିସ୍‌ରେ ଥିବେ?', 'RI या तहसीलदार कार्यालय में कब मिलेंगे?'],
        ['Do I need any extra stamp paper or witness on that day?', 'ସେଦିନ ଆଉ କୌଣସି ଷ୍ଟାମ୍ପ ପେପର ବା ସାକ୍ଷୀ ଦରକାର କି?', 'क्या उस दिन कोई और स्टाम्प पेपर या गवाह चाहिए?'],
      ];
  const helplines = isBank
    ? [['SBI', '18001234'], ['Canara', '18001030'], ['HDFC', '18002026161'], ['ICICI', '18001080']]
    : [['Odisha Revenue / eDistrict', '18003456770']];
  const savedPhone = pref(`visit:${guide.tab}:phone`) || '';
  const savedWhen = pref(`visit:${guide.tab}:when`) || '';
  const digits = savedPhone.replace(/\D/g, '').slice(-10);
  const msg = encodeURIComponent(
    language === 'or'
      ? `ନମସ୍କାର, ମୁଁ ${title(id)} ପାଇଁ ${savedWhen || 'ଆସନ୍ତାକାଲି'} ଆସିବାକୁ ଚାହୁଁଛି। ଦୟାକରି ସମୟ ଓ ଆବଶ୍ୟକ କାଗଜ ଜଣାନ୍ତୁ।`
      : language === 'hi'
        ? `नमस्ते, मैं ${title(id)} के काम से ${savedWhen || 'कल'} आना चाहता हूँ। कृपया सही समय और ज़रूरी कागज़ बता दें।`
        : `Namaste, I am planning to visit for ${title(id)}${savedWhen ? ` on ${savedWhen}` : ''}. Could you confirm the best time and if my documents are complete?`
  );
  return `<section class="contact-box"><h2>${t('contactTitle')}</h2>
    <div class="contact-meta">
      <div><strong>${t('officeLabel')}</strong><span>${localized(office)}</span></div>
      <div><strong>${t('timeLabel')}</strong><span>${localized(eta)}</span></div>
    </div>
    <strong>${t('askFirstTitle')}</strong>
    <ul class="docs-list">${askQs.map(q => `<li>${localized(q)}</li>`).join('')}</ul>
    <p class="footnote"><strong>${t('helplineLabel')}:</strong></p>
    <div class="helpline-row">${helplines.map(([name, num]) => `<a class="helpline-pill" href="tel:${num}">${icon('phone')}${text(name)} (${num})</a>`).join('')}</div>
    <form class="visit-form" data-form="visit">
      <label>${t('officerPhone')}<input type="tel" name="phone" maxlength="15" placeholder="98XXXXXXXX" value="${text(savedPhone)}"></label>
      <label>${t('visitWhen')}<input type="text" name="when" maxlength="40" placeholder="Tomorrow 11 AM" value="${text(savedWhen)}"></label>
      <button class="secondary" type="submit">${t('saveVisit')}</button>
    </form>
    ${digits.length === 10 ? `<div class="visit-actions">
      <a class="helpline-pill" href="tel:+91${digits}">${icon('phone')}${t('callOfficer')}</a>
      <a class="helpline-pill" href="sms:+91${digits}?body=${msg}">${icon('arrow')}${t('smsOfficer')}</a>
      <a class="helpline-pill" href="https://wa.me/91${digits}?text=${msg}" target="_blank" rel="noopener noreferrer">${icon('external')}${t('waOfficer')}</a>
    </div>` : ''}
  </section>`;
}

function mascotHint(guide) {
  const msg = guide.document
    ? ['Tap below to watch the video or see the real document sample!', 'ତଳେ ଭିଡିଓ ଦେଖନ୍ତୁ କିମ୍ବା ଅସଲି କାଗଜର ନମୁନା ଦେଖନ୍ତୁ!', 'नीचे वीडियो देखें या असली दस्तावेज़ का नमूना देखें!']
    : ['Tap below to watch the step-by-step video!', 'ତଳେ ଭିଡିଓ ଦେଖି ସହଜରେ ବୁଝନ୍ତୁ!', 'नीचे स्टेप-बाय-स्टेप वीडियो देखें!'];
  return `<div class="mascot-tip">${monkeySvg('point')}<p>${localized(msg)}</p></div>`;
}

function guideView() {
  const guide = guides[topic];
  const main = liveReply || localized(guide.summary);
  return `${showBack()}<article class="guide-body"><h1 tabindex="-1">${title(topic)}</h1><p class="lead">${text(main)}</p>${speechActions()}
    ${mascotHint(guide)}
    ${videoSection(topic, guide)}
    ${form()}
    ${simple && !liveReply ? `<section class="plain"><h2>${t('plain')}</h2><p>${localized(guide.steps[0])}</p></section>` : ''}
    ${topic === 'khajana' ? khajanaBoxHtml() : ''}
    ${affidavitCard(guide)}
    ${docsSection(guide)}
    <section class="guide-steps"><h2>${t('steps')}</h2><ol class="steps">${guide.steps.map(step => `<li>${localized(step)}</li>`).join('')}</ol></section>
    <div class="guide-actions">
       ${guide.certificateLink ? row('topic:certificate', t('certLink'), 'paper') : ''}
       ${guide.document ? row(`document:${guide.document}`, t('showDocument'), 'paper') : ''}
    </div>
    ${ratesSection(guide)}
    ${calculator(guide)}
    ${contactCard(topic, guide)}
    ${interactiveMapSection(guide.tab === 'banking' ? 'bank' : 'revenue')}
    ${link(guide.source, t('openSource'))}
  </article>`;
}

function paperSample() {
  const wrapper = document.createElement('div');
  const fragment = elem('certificate').content.cloneNode(true);
  for (const part of fragment.querySelectorAll('[data-copy]')) part.textContent = c()[part.dataset.copy];
  wrapper.append(fragment);
  return wrapper.innerHTML;
}

function certificateView() {
  const branch = ['have','need','unsure'].includes(page);
  return `${showBack()}<article class="guide-body"><h1 tabindex="-1">${branch ? c()[`${page}Title`] : c().answerTitle}</h1>
    <p class="lead">${text(liveReply || (branch ? c()[`${page}Text`] : c().answer))}</p>${speechActions(!branch)}
    ${form()}
    ${simple && !liveReply ? `<div class="plain"><p>${c().sampleNote}</p></div>` : ''}
    ${page === 'need' ? `<ol class="steps">${c().steps.map(step => `<li>${step}</li>`).join('')}</ol>${link(officialSite, c().official)}` : ''}
    ${!branch || page === 'unsure' ? paperSample() : ''}
    ${!branch ? `<div class="guide-actions">${row('scan', t('compare'), 'photo')}</div><h2>${c().followup}</h2>
      <div class="guide-list">${['have','need','unsure'].map(id => row(id, c()[id], id === 'have' ? 'check' : 'paper')).join('')}</div>` : ''}
    ${interactiveMapSection('revenue')}
    <p class="footnote">${t('compareOnly')}</p></article>`;
}

function documentView() {
  const document = documents[documentKey];
  return `${showBack()}<article class="guide-body"><h1 tabindex="-1">${localized(document.title)}</h1>
    <p>${t('formDifferent')}</p>
    ${document.image ? `<figure class="document-preview"><img src="documents/${document.image}.jpg" alt="${text(localized(document.title))}">
      <figcaption>${t('realPreview')}</figcaption></figure>` : ''}
    ${interactiveMapSection(topic && guides[topic]?.tab === 'banking' ? 'bank' : 'all')}
    ${link(document.url, t('sourceDocument'))}</article>`;
}

function compareView() {
  return `${showBack()}<article class="guide-body"><h1 tabindex="-1">${t('compare')}</h1>
    <p>${t(android ? 'compareNote' : 'noScan')}</p>${android ? btn('photo', t('choosePhoto'), 'photo', 'primary') : ''}
    ${scanResult ? `<section class="plain" role="status"><p>${t(scanResult)}</p>${speechActions(false)}</section>` : ''}
    ${paperSample()}
    ${interactiveMapSection('revenue')}
    <p class="footnote">${t('compareOnly')}</p>
    <div class="guide-actions">${row('need', c().need, 'paper')}</div></article>`;
}

function settingsView() {
  return `${showBack()}<article class="guide-body"><h1 tabindex="-1">${t('settings')}</h1>
    <h2>${t('locale')}</h2><div class="setting-options">
      <button type="button" class="secondary" lang="or" aria-pressed="${language === 'or'}" data-action="lang:or">ଓଡ଼ିଆ</button>
      <button type="button" class="secondary" lang="hi" aria-pressed="${language === 'hi'}" data-action="lang:hi">हिन्दी</button>
      <button type="button" class="secondary" lang="en" aria-pressed="${language === 'en'}" data-action="lang:en">English</button></div>
    <h2>${t('settings')}</h2><div class="setting-options">${['female','male'].map(id =>
      `<button type="button" class="secondary" aria-pressed="${gender === id}" data-action="gender:${id}">${icon('volume')}${t(id)}</button>`).join('')}</div>
    <p>${t('voiceHelp')}</p><p>${t(cloud ? 'coachOn' : 'coachOff')}</p>
    ${interactiveMapSection('all')}</article>`;
}

function render(focus = false) {
  document.documentElement.lang = language;
  const upcoming = nextLang();
  elem('language').textContent = langNames[upcoming];
  elem('language').lang = upcoming;
  elem('settings').setAttribute('aria-label', t('settings'));
  const tourBtn = elem('tour-btn');
  tourBtn?.setAttribute('aria-label', t('tourBtn'));
  const controls = document.querySelector?.('.top-controls');
  if (tourBtn && controls && !controls.contains(tourBtn)) controls.append(tourBtn);
  const muteBtn = elem('mute-btn');
  if (muteBtn) {
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', t(muted ? 'unmuteVoice' : 'muteVoice'));
    muteBtn.setAttribute('title', t(muted ? 'unmuteVoice' : 'muteVoice'));
    muteBtn.innerHTML = icon(muted ? 'volume-off' : 'volume');
  }
  elem('privacy').textContent = c().privacy;
  const views = { home: homeView, guide: guideView, certificate: certificateView, have: certificateView, need: certificateView, unsure: certificateView,
    document: documentView, scan: compareView, settings: settingsView };
  screen.innerHTML = (inLibrary() ? libraryView() : views[page]()) + tourModal();
  dock.hidden = page === 'home';
  if (document.body) document.body.dataset.dock = String(page !== 'home');
  dock.innerHTML = page === 'home' ? '' : mic(false);
  tabs.innerHTML = ['home','banking','tehsil'].map((id, i) =>
    `<button type="button" data-action="${id}" ${focusedTab() === id && page !== 'settings' ? 'aria-current="page"' : ''}>${icon(['home','bank','land'][i])}<span>${t(id)}</span></button>`).join('');
  if (focus) {
    window.scrollTo(0, 0);
    screen.querySelector('h1')?.focus({ preventScroll: true });
  }
}

function updateVoice(next, value = '') {
  recording = next;
  notice = value;
  const spot = screen.querySelector('.voice');
  if (page === 'home' && spot) spot.outerHTML = mic(true);
  if (page !== 'home') dock.innerHTML = mic(false);
}

function stopSpeech() {
  audioRun++;
  currentAudio?.pause();
  currentAudio = undefined;
  window.speechSynthesis?.cancel();
  android?.stopReply();
}

function say(key) {
  stopSpeech();
  spokenKey = key;
  if (muted) return;
  if (android && voiceLines[language][key]) {
    android.playReply(audioRun, key, language, gender);
    return;
  }
  if (voiceLines[language]?.[key]) {
    const run = audioRun;
    const clip = new Audio(`voice/${language}-${gender}-${key}.m4a`);
    currentAudio = clip;
    clip.play().catch(() => {
      if (run === audioRun) speakBrowser(key);
    });
    return;
  }
  speakBrowser(key);
}
function speakBrowser(key) {
  const line = voiceLines[language][key];
  if (line && window.speechSynthesis && window.SpeechSynthesisUtterance) {
    const matcher = language === 'or' ? /^(or|od)-/i : language === 'hi' ? /^hi-/i : /^en-/i;
    const voice = window.speechSynthesis.getVoices().find(item => matcher.test(item.lang));
    if (language === 'or' && !voice) return;
    const utterance = new SpeechSynthesisUtterance(line);
    if (voice) utterance.voice = voice;
    else utterance.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utterance);
  }
}

function playLive(encoded) {
  stopSpeech();
  if (muted) return;
  if (android && encoded) android.playLiveReply(audioRun, encoded);
  else if (encoded) {
    currentAudio = new Audio(`data:audio/mpeg;base64,${encoded}`);
    void currentAudio.play().catch(() => {});
  }
}

function toggleMute() {
  muted = !muted;
  save('muted', muted ? '1' : '0');
  if (muted) stopSpeech();
  render();
}

function resetVoice() {
  if (recording !== 'idle') stopRecording?.(true);
  recording = 'idle';
  notice = '';
}

function show(next, { id, speak = true, keep = false } = {}) {
  questionRun++;
  resetVoice();
  stopSpeech();
  stopVideo();
  videoOpen = false;
  videoStep = 0;
  if (!keep) {
    spokenKey = undefined;
    liveReply = '';
    liveAudio = '';
    simple = false;
    schedule = false;
    calcInputs = undefined;
    loanStage = '';
    loanDraft = [];
    fallbackReplyKey = undefined;
  }
  if (next !== page) {
    mapFilter = null;
    selectedPinIdx = 0;
  }
  page = next;
  if (id || next === 'home' || inLibrary()) topic = id;
  render(true);
  if (speak && voiceLines[language][next]) say(next);
}

function selectTopic(id, speak = true) {
  if (!validTopic(id)) return;
  show(id === 'certificate' ? 'certificate' : 'guide', { id, speak: false });
  if (speak) say(id);
}

function currentKey() {
  if (page === 'guide') return simple ? `simple-${topic}` : topic;
  if (page === 'scan') return scanResult || 'compare';
  return page === 'home' || page === 'settings' ? 'greeting' : page;
}

function changeLanguage(id) {
  if (!supportedLanguages.has(id)) return;
  resetVoice();
  questionRun++;
  language = id;
  save('language', language);
  liveReply = '';
  liveAudio = '';
  render();
  say(currentKey());
}

function back() {
  if (recording !== 'idle') { questionRun++; resetVoice(); updateVoice('idle'); return; }
  if (page === 'document') {
    show('guide', { id: topic, speak: false, keep: true });
  } else if (['scan', 'have', 'need', 'unsure'].includes(page)) {
    show('certificate', { id: 'certificate', speak: false });
  } else if (page === 'guide' || page === 'certificate') {
    show(focusedTab(), { speak: false });
  } else if (page !== 'home') show('home', { speak: false });
  else android?.minimize();
}

async function askCloud(question, id, simplify = false, fallbackKey) {
  if (!cloud && !android) return false;
  const run = ++questionRun;
  fallbackReplyKey = fallbackKey;
  const query = { question, topic: id || '', language, gender, simplify };
  updateVoice('processing');
  if (android) {
    android.askGuide(run, JSON.stringify(query));
    return true;
  }
  try {
    const response = await fetch('/api/guide', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) });
    if (!response.ok) throw new Error('Guide unavailable');
    receiveGuide(run, await response.json());
  } catch {
    receiveGuide(run, {});
  }
  return true;
}

function receiveGuide(run, result) {
  if (run !== questionRun) return;
  updateVoice('idle');
  if (!result.reply) {
    cloud = false;
    const key = fallbackReplyKey || (topic ? currentKey() : 'answerMissing');
    fallbackReplyKey = undefined;
    say(key);
    if (!topic || key === 'smallTalk' || key === 'nearMe' || key === 'helpOverview') {
      updateVoice('idle', voiceLines[language][key] || t('answerMissing'));
    }
    return;
  }
  cloud = true;
  fallbackReplyKey = undefined;
  if (validTopic(result.topic) && result.topic !== topic) selectTopic(result.topic, false);
  liveReply = result.reply;
  liveAudio = result.audio || '';
  if (page === 'home' || inLibrary()) updateVoice('idle', liveReply);
  else render();
  if (result.audio) playLive(result.audio);
  else if (topic) say(currentKey());
  else if (spokenKey) say(spokenKey);
}

function simpler() {
  if (!topic) { say('greeting'); return; }
  const question = latestQuestion || title(topic);
  simple = true;
  liveReply = '';
  liveAudio = '';
  render();
  void askCloud(question, topic, true).then(queued => {
    if (!queued) say(page === 'guide' ? `simple-${topic}` : 'unsure');
  });
}

function replay() {
  if (liveAudio) playLive(liveAudio);
  else say(spokenKey || currentKey());
}

function openDocument() {
  if (page === 'certificate') { elem('screen').querySelector('.certificate')?.scrollIntoView({ block: 'start' }); say('certificate'); return; }
  const key = guides[topic]?.document;
  if (!key) return;
  documentKey = key;
  show('document', { keep: true, speak: false });
}

function openScan() {
  scanResult = null;
  show('scan', { id: 'certificate', speak: false });
  say('compare');
}

function calculate(inputs) {
  if (!repayment(...inputs)) {
    updateVoice('idle', t('invalid'));
    return;
  }
  calcInputs = inputs;
  schedule = true;
  render();
  elem('loan')?.focus();
  say('calc');
}

async function ask(input) {
  const q = normalize(input);
  if (!q) return;
  if (/\b(?:switch to|use|speak in) (?:odia|oriya)\b|ଓଡ଼ିଆରେ (?:କୁହ|କହ)|ओड़िया में (?:बोलो|बोलें)/.test(q)) return changeLanguage('or');
  if (/\b(?:switch to|use|speak in) hindi\b|हिन्दी में (?:बोलो|बोलें)|हिंदी में (?:बोलो|बोलें)|ହିନ୍ଦୀରେ (?:କୁହ|କହ)/.test(q)) return changeLanguage('hi');
  if (/\b(?:switch to|use|speak in) english\b|ଇଂରାଜୀରେ (?:କୁହ|କହ)|अंग्रेज़ी में (?:बोलो|बोलें)|अंग्रेजी में (?:बोलो|बोलें)/.test(q)) return changeLanguage('en');
  if (/\bfemale voice\b|ମହିଳା ସ୍ୱର|महिला की आवाज़/.test(q)) return useVoice('female');
  if (/\bmale voice\b|ପୁରୁଷ ସ୍ୱର|पुरुष की आवाज़/.test(q)) return useVoice('male');
  if (/^(?:please )?(?:go back|back)[.!]?$/i.test(q) || /^ପଛକୁ|^पीछे जा/.test(q)) return back();
  if (/^(?:(?:go|take me) to |open |show )?(?:home|ask tab)[.!]?$/.test(q)) return show('home', { speak: false });
  if (/^(?:open |show |go to )?(?:the )?(?:banking|bank)(?: tab)?[.!]?$|^ବ୍ୟାଙ୍କିଙ୍ଗ୍? (?:ଖୋଲ|ଦେଖ)|^बैंकिंग (?:खोल|दिखा)/.test(q)) return show('banking');
  if (/^(?:open |show |go to )?(?:the )?(?:tehsil|tahasil|tahsil|tahseel|tehsildar)(?: tab)?[.!]?$|^ତହସିଲ (?:ଖୋଲ|ଦେଖ)|^तहसील (?:खोल|दिखा)/.test(q)) return show('tehsil');
  if (/^(?:open )?(?:voice )?settings\b|ସ୍ୱର ସେଟିଂସ୍|आवाज़ सेटिंग्स/.test(q)) return show('settings', { speak: false });
  if (/^(?:explain )?(?:more )?simpl(?:er|y)$|^(?:use )?plain language$|^ସହଜରେ ବୁଝାନ୍ତୁ$|^ଆଉ ଟିକେ ସହଜ$|^आसान भाषा में समझाएँ$/.test(q)) return simpler();
  if (/^(?:play greeting|read (?:this|it)|repeat|listen again)$|^ପୁଣି (?:କୁହ|କହ|ଶୁଣ)(?:ନ୍ତୁ)?$|^फिर से (?:बोल|सुन)(?:िए|ें|ो)?$/.test(q)) return replay();
  if (/^(?:show|open)(?: me)? (?:the )?(?:loan )?(?:form|document|sample|checklist)|କାଗଜ ଦେଖାନ୍ତୁ|कागज़ दिखा/.test(q) && topic) return openDocument();
  if (topic === 'certificate' && /\b(?:scan|photo|check my paper)\b|ଫଟୋ ଦେଖ|फोटो जाँच|फोटो देख/.test(q)) {
    if (page === 'scan' && android) return android.pickPhoto(++scanRun);
    return openScan();
  }
  if (/^show (?:me )?(?:the )?(?:payment|repayment|emi)?\s*(?:schedule|breakdown)|କିସ୍ତିର ଭାଗ ଦେଖ|किस्त का विवरण|विवरण दिखा/.test(q) && guides[topic]?.loan) {
    schedule = true; render(); elem('schedule')?.scrollIntoView({ block: 'start' }); return say('calc');
  }
  const loan = spokenLoan(q);
  if (loan) {
    loanStage = '';
    loanDraft = [];
    const id = identifyTopic(q);
    if (!guides[topic]?.loan) selectTopic(guides[id]?.loan ? id : 'emi', false);
    return calculate(loan);
  }
  const id = identifyTopic(q);
  const bank = bankName(q);
  if (loanStage && !greeting(q) && !id && !bank) {
    const value = loanValue(q, loanStage);
    if (loanStage === 'loanQuestion' && value !== null) {
      loanDraft = [value];
      loanStage = 'loanRate';
      liveReply = voiceLines[language].loanRate;
      render();
      return say('loanRate');
    }
    if (loanStage === 'loanRate' && (value !== null || /don't know|not sure|no idea|ଜାଣିନି|ଜାଣି ନାହିଁ|ଜାଣିନାହିଁ|ଜଣା ନାହିଁ|नहीं पता|पता नहीं|मालूम नहीं|नहीं मालूम/.test(q))) {
      loanDraft = [loanDraft[0], value ?? (guides[topic]?.loan?.[1] ?? 10)];
      loanStage = 'loanMonths';
      liveReply = voiceLines[language].loanMonths;
      render();
      return say('loanMonths');
    }
    if (loanStage === 'loanMonths' && value !== null) {
      const inputs = [loanDraft[0], loanDraft[1], value];
      loanStage = '';
      loanDraft = [];
      return calculate(inputs);
    }
    updateVoice('idle', voiceLines[language].chooseTerm);
    return say('chooseTerm');
  }
  if (greeting(q)) {
    loanStage = '';
    loanDraft = [];
    updateVoice('idle', voiceLines[language].smallTalk);
    return say('smallTalk');
  }
  if (helpQuery(q)) {
    loanStage = '';
    loanDraft = [];
    if (await askCloud(input, '', false, 'helpOverview')) return;
    updateVoice('idle', voiceLines[language].helpOverview);
    return say('helpOverview');
  }
  if (lowRateQuery(q)) {
    loanStage = '';
    loanDraft = [];
    showLowRates = true;
    nearbyData = null;
    if (page !== 'home') show('home', { speak: false });
    else render();
    updateVoice('idle', voiceLines[language].lowRates);
    return say('lowRates');
  }
  const pinHit = lookupOdishaPin(input);
  if (pinHit && !pinHit.valid) {
    manualPlace = null;
    placeError = t('pinOutsideOdisha');
    updateVoice('idle', t('pinOutsideOdisha'));
    render();
    return;
  }
  const tehsilHit = pinHit?.valid ? { district: pinHit.district, tehsil: pinHit.tehsil, pin: pinHit.pin } : findTehsil(input);
  if (tehsilHit && (!id || Boolean(pinHit?.valid) || /tehsil|tahasil|office|where|near|pin|ତହସିଲ|ତହଶିଲ|କୋଉଠି|କେଉଁଠି|तहसील|कहाँ/.test(q))) {
    selectedDistrict = tehsilHit.district;
    selectedTehsil = tehsilHit;
    manualPlace = tehsilHit;
    placeError = '';
    show('tehsil', { speak: false });
    const pinTag = tehsilHit.pin ? ` · PIN ${tehsilHit.pin}` : '';
    const msg = language === 'or'
      ? `${tehsilHit.tehsil} ତହସିଲ (${tehsilHit.district} ଜିଲ୍ଲା${pinTag}) ର ସୂଚନା ଓ ନିକଟତମ ବ୍ୟାଙ୍କ ତଳେ ଦେଖନ୍ତୁ।`
      : language === 'hi'
        ? `${tehsilHit.tehsil} तहसील (${tehsilHit.district} ज़िला${pinTag}) की जानकारी और नज़दीकी बैंक नीचे देखें।`
        : `Showing ${tehsilHit.tehsil} Tehsil (${tehsilHit.district} District, Odisha${pinTag}) and nearby banks below.`;
    updateVoice('idle', msg);
    return say('tehsil');
  }
  if (locationQuery(q)) {
    loanStage = '';
    loanDraft = [];
    const kind = /tehsil|tahasil|ତହସିଲ|ତହଶିଲ|तहसील/.test(q) ? 'tehsil' : 'bank';
    showLowRates = false;
    if (locationStatus === 'outside' && !manualPlace) {
      nearbyData = null;
      if (page !== 'home') show('home', { speak: false });
      else render();
      updateVoice('idle', t('outsideOdishaBody'));
      return;
    }
    nearbyData = { type: kind, places: [] };
    if (page !== 'home') show('home', { speak: false });
    else render();
    detectLocation(kind, true);
    updateVoice('idle', voiceLines[language].nearMe);
    return say('nearMe');
  }
  if (bank) {
    const target = guides[id]?.loan ? id : 'emi';
    const bankKey = bankKeys[bank] || 'bankEmi';
    selectTopic(target, false);
    loanStage = 'loanQuestion';
    loanDraft = [];
    liveReply = voiceLines[language][bankKey];
    render();
    if (await askCloud(input, target, false, bankKey)) return;
    return say(bankKey);
  }
  if (id === 'emi' && /calculat|estimate|how much|work out|monthly payment|kitn[aei]|ହିସାବ|କେତେ\s*(?:କିସ୍ତି|ଟଙ୍କା|ପ[ଡ଼ିଡ]ବ)|କିସ୍ତି\s*କେତେ|हिसाब|कितन[ीा]\s*किस्त|किस्त\s*कितनी|कैलकुलेट/.test(q)) {
    selectTopic('emi', false);
    loanStage = 'loanQuestion';
    loanDraft = [];
    liveReply = voiceLines[language].loanQuestion;
    render();
    if (await askCloud(input, 'emi', false, 'loanQuestion')) return;
    return say('loanQuestion');
  }
  if (page === 'certificate' && topic === 'certificate' && !id) {
    if (/not sure|don't know|ନିଶ୍ଚିତ ନୁହେଁ|पक्का नहीं|नहीं पता/.test(q)) return show('unsure', { id: 'certificate' });
    if (/\b(?:no|new|apply)\b|don't have|ନାହିଁ|ନୂଆ|नहीं|नया/.test(q)) return show('need', { id: 'certificate' });
    if (/\b(?:yes|have)\b|ଅଛି|ହଁ|हाँ|मेरे पास/.test(q)) return show('have', { id: 'certificate' });
  }
  loanStage = '';
  loanDraft = [];
  latestQuestion = input;
  if (id) selectTopic(id, false);
  if (await askCloud(input, id || '')) return;
  if (id) say(id);
  else {
    updateVoice('idle', t(guides[topic]?.loan && /calculat/.test(q) ? 'loanVoiceHint' : 'answerMissing'));
    say('answerMissing');
  }
}

function useVoice(id) {
  questionRun++;
  resetVoice();
  gender = id;
  save('voice', id);
  render();
  say(page === 'settings' ? 'greeting' : currentKey());
}

function startMic(forDictation = false) {
  if (recording === 'active') { stopRecording?.(); return; }
  if (recording !== 'idle') return;
  stopSpeech();
  dictateMode = forDictation;
  const id = ++voiceRun;
  updateVoice('requesting', forDictation ? t('dictating') : '');
  if (android) {
    stopRecording = (cancel = false) => {
      if (cancel) voiceRun++;
      android.stopVoice(id, cancel);
    };
    android.startVoice(id, language);
    return;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { dictateMode = false; updateVoice('idle', t('tryAgain')); return; }
  const service = new Recognition();
  service.lang = language === 'or' ? 'or-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
  service.interimResults = true;
  stopRecording = (cancel = false) => {
    if (cancel) { voiceRun++; service.abort(); }
    else service.stop();
  };
  service.onresult = e => {
    const chunk = Array.from(e.results).map(r => r[0].transcript).join(' ').trim();
    const done = e.results[e.results.length - 1]?.isFinal;
    voiceEvent(id, done ? 'result' : 'partial', chunk);
  };
  service.onerror = e => voiceEvent(id, e.error === 'not-allowed' ? 'denied' : 'retry', '');
  service.onend = () => { if (id === voiceRun && recording === 'active') voiceEvent(id, 'retry', ''); };
  try { service.start(); updateVoice('active', forDictation ? t('dictating') : ''); }
  catch { dictateMode = false; updateVoice('idle', t('tryAgain')); }
}

function voiceEvent(id, event, value) {
  if (event === 'playbackError') {
    if (id === audioRun && !notice) updateVoice('idle', c().playback);
    return;
  }
  if (id !== voiceRun) return;
  if (event === 'active') updateVoice('active', dictateMode ? t('dictating') : '');
  else if (event === 'processing') updateVoice('processing');
  else if (event === 'partial') {
    if (dictateMode) {
      const box = screen.querySelector('input[name="question"]');
      if (box) box.value = value;
    }
  } else if (event === 'result') {
    const wasDictate = dictateMode;
    dictateMode = false;
    updateVoice('idle');
    if (wasDictate) {
      const box = screen.querySelector('input[name="question"]');
      if (box) { box.value = value; box.focus(); }
    } else {
      void ask(value);
    }
  } else {
    dictateMode = false;
    updateVoice('idle', event === 'denied' ? c().denied : t(event === 'unavailable' && language === 'or' ? 'offlineOdia' : 'tryAgain'));
    if (event !== 'denied') say(event === 'unavailable' && language === 'or' ? 'offlineOdia' : 'tryAgain');
  }
}

window.onSahayogiVoice = voiceEvent;
window.sahayogiBack = back;
window.onSahayogiCloud = connected => { cloud = connected; if (page === 'settings') render(); };
function detectLocation(kind = 'all', userInitiated = false) {
  locationStatus = locationStatus === 'unknown' ? 'checking' : locationStatus;
  if (android?.findNearby) {
    android.findNearby(userInitiated ? ++questionRun : 0, kind);
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      gpsCoords = { lat, lon };
      if (!isOdishaCoord(lat, lon)) {
        locationStatus = 'outside';
        nearbyData = null;
        render();
        return;
      }
      locationStatus = 'inside';
      if (!location.hostname.endsWith('github.io')) {
        fetch(`/api/nearby?lat=${lat}&lon=${lon}&type=${kind}`)
          .then(r => r.ok ? r.json() : { places: [] })
          .then(d => { nearbyData = { type: kind, places: d.places || [] }; render(); })
          .catch(() => render());
      } else render();
    }, () => {
      if (locationStatus === 'checking') locationStatus = 'denied';
      if (userInitiated) render();
    }, { timeout: 6000, maximumAge: 60000 });
  }
}

window.onSahayogiNearby = (run, raw) => {
  try {
    const data = JSON.parse(raw);
    if (data.status === 'no_permission') locationStatus = 'denied';
    else if (data.status === 'gps_off') locationStatus = 'gps_off';
    else if (data.status === 'outside_odisha' || data.inOdisha === false) {
      locationStatus = 'outside';
      gpsCoords = Number.isFinite(data.lat) ? { lat: data.lat, lon: data.lon } : gpsCoords;
      nearbyData = null;
      render();
      return;
    } else if (data.status === 'inside_odisha' || data.inOdisha === true) {
      locationStatus = 'inside';
      gpsCoords = Number.isFinite(data.lat) ? { lat: data.lat, lon: data.lon } : gpsCoords;
    }
    if (Array.isArray(data.places)) {
      if (!nearbyData) nearbyData = { type: 'all', places: data.places };
      else nearbyData = { ...nearbyData, places: data.places };
    }
    render();
  } catch { /* keep fallback */ }
};
window.onSahayogiGuide = (run, value) => { try { receiveGuide(run, JSON.parse(value)); } catch { receiveGuide(run, {}); } };
window.onSahayogiPhoto = (run, value, state) => {
  if (run !== scanRun || page !== 'scan') return;
  if (state === 'reading') { updateVoice('idle', t('reading')); return; }
  updateVoice('idle');
  if (state === 'cancel') return;
  scanResult = certificateMatch(value);
  render();
  say(scanResult);
};

let holdStartedAt = 0;
let suppressNextClick = false;

document.addEventListener('pointerdown', event => {
  const btnEl = event.target.closest('button[data-action]');
  if (!btnEl) return;
  const action = btnEl.dataset.action;
  if (action !== 'mic' && action !== 'dictate') return;
  if (recording !== 'idle') return;
  holdStartedAt = Date.now();
  startMic(action === 'dictate');
});

function releaseHold(event) {
  if (!holdStartedAt) return;
  const heldMs = Date.now() - holdStartedAt;
  holdStartedAt = 0;
  if (heldMs >= 350 && (recording === 'active' || recording === 'requesting')) {
    suppressNextClick = true;
    if (android) updateVoice('processing');
    stopRecording?.();
  }
}
document.addEventListener('pointerup', releaseHold);
document.addEventListener('pointercancel', releaseHold);

document.addEventListener('click', event => {
  const action = event.target.closest('button[data-action]')?.dataset.action;
  if (!action) return;
  if (suppressNextClick && (action === 'mic' || action === 'dictate')) {
    suppressNextClick = false;
    return;
  }
  const [name, value] = action.split(':');
  if (name === 'mic') startMic(false);
  else if (name === 'dictate') startMic(true);
  else if (name === 'topic') selectTopic(value);
  else if (name === 'document') openDocument();
  else if (name === 'back') back();
  else if (name === 'settings') show('settings', { speak: false });
  else if (name === 'language') changeLanguage(nextLang());
  else if (name === 'lang') changeLanguage(value);
  else if (name === 'gender') useVoice(value);
  else if (name === 'greet') say('greeting');
  else if (name === 'mute') toggleMute();
  else if (name === 'replay' && recording === 'idle') replay();
  else if (name === 'simplify' && recording === 'idle') simpler();
  else if (name === 'rate' && guides[topic]?.loan) {
    const base = calcInputs || guides[topic].loan;
    calculate([base[0], Number(value), base[2]]);
  }
  else if (name === 'video') {
    if (value === 'open') { videoOpen = true; videoStep = 0; toggleVideoPlay(true); }
    else if (value === 'play') toggleVideoPlay(true);
    else if (value === 'pause') toggleVideoPlay(false);
    else if (value === 'next' && guides[topic]) { advanceVideo(guides[topic]); }
    else if (value === 'close') { stopVideo(); videoOpen = false; render(); }
  }
  else if (name === 'tour') {
    if (value === 'open') { tourOpen = true; tourStep = 0; render(); }
    else if (value === 'next') { tourStep = Math.min(3, tourStep + 1); render(); }
    else if (value === 'close') { tourOpen = false; save('tourSeen', '1'); render(); }
  }
  else if (name === 'tehsilPick') {
    selectedTehsil = { district: selectedDistrict, tehsil: value };
    manualPlace = selectedTehsil;
    placeError = '';
    selectedPinIdx = 0;
    render();
  }
  else if (name === 'clearPlace') {
    manualPlace = null;
    placeError = '';
    selectedPinIdx = 0;
    render();
  }
  else if (name === 'mapTab') {
    mapFilter = value;
    selectedPinIdx = 0;
    render();
  }
  else if (name === 'mapZoom') {
    if (value === 'in') mapZoom = mapZoom < 1.5 ? 1.5 : Math.min(3.2, mapZoom + 0.5);
    else if (value === 'out') mapZoom = mapZoom > 1.5 ? 1.5 : mapZoom > 1 ? 1 : 0.7;
    else { mapZoom = 1; mapPanX = 0; mapPanY = 0; }
    render();
  }
  else if (name === 'pinPick') {
    selectedPinIdx = Number(value) || 0;
    render();
  }
  else if (name === 'locate') {
    const mode = activeMapMode(page === 'banking' ? 'bank' : page === 'tehsil' ? 'revenue' : 'all');
    if (!nearbyData) nearbyData = { type: mode, places: [] };
    manualPlace = null;
    placeError = '';
    detectLocation(mode === 'bank' ? 'bank' : 'all', true);
    render();
  }
  else if (name === 'scan') openScan();
  else if (name === 'photo') android?.pickPhoto(++scanRun);
  else if (['have','need','unsure'].includes(name)) show(name, { id: 'certificate' });
  else if (['home','banking','tehsil'].includes(name)) { mapFilter = null; selectedPinIdx = 0; show(name, { speak: name !== 'home' }); }
});

screen.addEventListener('change', event => {
  if (event.target.dataset.action === 'district') {
    selectedDistrict = event.target.value;
    selectedTehsil = null;
    selectedPinIdx = 0;
    render();
  }
});

screen.addEventListener('submit', event => {
  event.preventDefault();
  if (recording !== 'idle') return;
  const fields = new FormData(event.target);
  if (event.target.dataset.form === 'loan') calculate(['amount','rate','months'].map(key => Number(fields.get(key))));
  else if (event.target.dataset.form === 'khajana') {
    khajanaState = {
      patta: String(fields.get('patta') || '').trim(),
      plot: String(fields.get('plot') || '').trim(),
      landType: String(fields.get('landType') || 'residential'),
      lastYear: Number(fields.get('lastYear') || 2023),
      area: Number(fields.get('area') || 4),
    };
    khajanaResult = khajanaEstimate(khajanaState.patta, khajanaState.landType, khajanaState.lastYear, khajanaState.area, language, khajanaState.plot);
    updateVoice('idle', khajanaResult.summary);
    render();
  }
  else if (event.target.dataset.form === 'place') {
    const rawPlace = String(fields.get('place') || '').trim();
    const pinHit = lookupOdishaPin(rawPlace);
    if (pinHit && !pinHit.valid) {
      manualPlace = null;
      placeError = t('pinOutsideOdisha');
      render();
      return;
    }
    const hit = pinHit?.valid ? { district: pinHit.district, tehsil: pinHit.tehsil, pin: pinHit.pin } : findTehsil(rawPlace);
    if (hit) {
      manualPlace = hit;
      selectedDistrict = hit.district;
      selectedTehsil = hit;
      placeError = '';
      selectedPinIdx = 0;
      render();
    } else {
      placeError = t('placeNotFound');
      render();
    }
  }
  else if (event.target.dataset.form === 'visit' && guides[topic]) {
    const tab = guides[topic].tab;
    save(`visit:${tab}:phone`, String(fields.get('phone') || '').trim());
    save(`visit:${tab}:when`, String(fields.get('when') || '').trim());
    updateVoice('idle', t('visitSaved'));
    render();
  }
  else void ask(fields.get('question'));
});

let mapGesture = null;
screen.addEventListener('touchstart', event => {
  const wrap = event.target.closest?.('.map-svg-wrap');
  if (!wrap || event.target.closest?.('.map-zoom')) return;
  if (event.touches.length === 2) {
    const [a, b] = event.touches;
    mapGesture = { type: 'pinch', dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY), startZoom: mapZoom };
  } else if (event.touches.length === 1) {
    const t0 = event.touches[0];
    mapGesture = { type: 'pan', x: t0.clientX, y: t0.clientY, startPanX: mapPanX, startPanY: mapPanY, moved: false };
  }
}, { passive: true });

screen.addEventListener('touchmove', event => {
  if (!mapGesture) return;
  const svg = screen.querySelector('.map-svg-wrap svg');
  if (!svg) return;
  if (mapGesture.type === 'pinch' && event.touches.length === 2) {
    event.preventDefault();
    const [a, b] = event.touches;
    const nextDist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
    if (mapGesture.dist > 0) {
      mapZoom = mapGesture.startZoom * (nextDist / mapGesture.dist);
      const { vw, vh, vx, vy } = clampMapState();
      svg.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    }
  } else if (mapGesture.type === 'pan' && event.touches.length === 1) {
    const t0 = event.touches[0];
    const dx = t0.clientX - mapGesture.x;
    const dy = t0.clientY - mapGesture.y;
    if (!mapGesture.moved && Math.hypot(dx, dy) < 6) return;
    mapGesture.moved = true;
    event.preventDefault();
    const scale = (360 / mapZoom) / Math.max(240, svg.clientWidth || 320);
    mapPanX = mapGesture.startPanX - dx * scale;
    mapPanY = mapGesture.startPanY - dy * scale;
    const { vw, vh, vx, vy } = clampMapState();
    svg.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  }
}, { passive: false });

screen.addEventListener('touchend', () => {
  if (!mapGesture) return;
  const didPanOrPinch = mapGesture.type === 'pinch' || mapGesture.moved;
  mapGesture = null;
  if (didPanOrPinch) render();
});

screen.addEventListener('wheel', event => {
  const wrap = event.target.closest?.('.map-svg-wrap');
  if (!wrap) return;
  event.preventDefault();
  mapZoom *= event.deltaY < 0 ? 1.15 : 0.87;
  clampMapState();
  render();
}, { passive: false });

render();
if (android) {
  android.checkGuide();
  say('greeting');
  detectLocation('all', false);
} else {
  if (!location.hostname.endsWith('github.io')) if (!location.hostname.endsWith('github.io')) fetch('/api/config').then(response => response.ok ? response.json() : {}).then(config => { cloud = Boolean(config.speech); }).catch(() => {});
  detectLocation('all', false);
}
