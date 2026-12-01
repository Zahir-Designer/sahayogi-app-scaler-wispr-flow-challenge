import { guides } from './library.js';

const patterns = [
  ['certificate', /income (?:proof|certificate)|aay praman|certificate (?:from|for|the) (?:the )?bank|ଆୟ\s*ପ୍ରମାଣ|ଆୟର ପ୍ରମାଣ|ଆୟ\s*ପ୍ରମାନ|ଆୟର\s*ପ୍ରମାନ|ରୋଜଗାର\s*ପ୍ରମାଣ|ଇନ୍?କମ୍\s*ସାର୍ଟିଫିକେଟ୍?|आय\s*(?:का\s*)?प्रमाण|आमदनी\s*प्रमाण|इनकम\s*सर्टिफिकेट/i],
  ['tribalLand', /tribal|adivasi.*(?:land|zameen|jamin)?|olr\s*(?:22|23)|section\s*(?:22|23)|dhara\s*(?:22|23)|scheduled tribe|scheduled caste|(?:st|sc)\s*(?:land|zameen|jamin|[ज़ज]मीन)|ଆଦିବାସୀ|ଆଦିବାସି|ଏସ୍‌?(?:ଟି|ସି).*ଜମି|ଅନୁସୂଚିତ\s*(?:ଜନ)?ଜାତି.*ଜମି|ଧାରା\s*(?:୨୨|୨୩|22|23)|आदिवासी|अनुसूचित\s*(?:जन)?जाति.*[ज़ज]मीन|धारा\s*(?:22|23)/i],
  ['govtLand', /gochar|pasture|forest land|(?:jangal|forest).*(?:zameen|jamin)|sarkar\s*khas|sarkari\s*(?:zameen|jamin)|vasundhara|jaga mission|encroach|fra\s*2006|ଗୋଚର|ଜଙ୍ଗଲ ଜମି|ଜଂଗଲ\s*ଜମି|ବସୁନ୍ଧରା|ଜାଗା ମିଶନ|ସରକାରୀ ଜମି|ଜବର\s*ଦଖଲ|ଜବରଦଖଲ|ଭୂମିହୀନ|ଅନାବାଦୀ|ସର୍ବସାଧାରଣ|ଉଚ୍ଛେଦ|गोचर|जंगल [ज़ज]मीन|सरकारी [ज़ज]मीन|वसुंधरा|जागा मिशन|अतिक्रमण|अनाबादी|भूमिहीन|कब्[ज़ज]ा/i],
  ['lostDeed', /lost.*(?:deed|kabala|patta|ror|document)|misplaced.*(?:deed|patta)|(?:patta|kabala|deed|registry|kagaz)\s*kho|(?:ଦଲିଲ|ପଟ୍ଟା|ଖତିଆନ|କବାଲା|ଜମି\s*କାଗଜ).*ହଜି|ହଜି\s*(?:ଗଲେ|ଯାଇଛି|ଗଲା)|खो (?:गया|गई|जाने)|गुम हो (?:गया|गई)|काग[ज़ज]\s*खो|बैनामा खो|पट्टा खो/i],
  ['objectedMutation', /objected mutation|pending mutation|mutation.*(?:appeal|reject|stuck|objection|pending|ruka|atka)|(?:ମ୍ୟୁଟେସନ୍?|ନାମାନ୍ତର).*(?:ଅଟକି|ଆପତ୍ତି|ଅପିଲ୍|ଖାରଜ|ବାତିଲ|ରଦ୍ଦ|ହେଉନି|ହେଉନାହିଁ|ବିଳମ୍ବ)|(?:दाखिल[\s-]*खारिज|म्यूटेशन).*(?:रुका|आपत्ति|अपील|खारिज|अटका|पेंडिंग)/i],
  ['rorCorrection', /wrong name|wrong area|rakaba|rakba|missing plot|correct.*(?:ror|khata|patta)|(?:ror|khata|khatauni|patta|naam|name|rakba).*(?:error|galat|wrong|sudhar|correct)|sabik|(?:ଖତିଆନ|ଖତୀୟାନ|ପଟ୍ଟା|ଜମି).*ସଂଶୋଧନ|ଭୁଲ.*(?:ଖତିଆନ|ପଟ୍ଟା|ନାମ|ନାଁ|ରକବା)|(?:ଖତିଆନ|ପଟ୍ଟା).*ଭୁଲ|(?:ନାଁ|ବନାନ).*ଭୁଲ|ରକବା|ନାମ.*ସଂଶୋଧନ|ସାବିକ୍|गलत.*(?:खतियान|खतौनी|पट्टा|नाम|रकबा)|(?:खतियान|खतौनी|पट्टा).*(?:गलत|सुधार)|रकबा|नाम.*सुधार/i],
  ['encumbrance', /encumbrance|\bec\b|ec\s*(?:kaise|chahiye|nikale)|certified copy|igr\s*odisha|ଇ\.?\s*ସି\.?|ଏନ୍‌କମ୍ବ୍ରାନ୍ସ|ଏନକମ୍ବ୍ରାନ୍ସ|ଆଇଜିଆର୍|(?:ଦଲିଲ|କବାଲା).*ନକଲ|ପ୍ରମାଣିତ ନକଲ|ବନ୍ଧକ.*(?:ଅଛି|ଜାଣି|ଯାଞ୍ଚ)|भार[\s-]*मुक्त|प्रमाणित कॉपी|(?:दलील|बैनामा|रजिस्ट्री).*नकल|[ज़ज]मीन.*गिरवी|ईसी/i],
  ['khajana', /khajan[ai]|khazan[ai]|khajaana|pauti|e-?pauti|panikar|pani\s*kar|paanikar|jalakar|jal\s*kar|water\s*(?:tax|cess)|land\s*tax|land\s*revenue|nistar|\bcess\b|zameen.*tax|jamin.*tax|lagan|malguzari|(?:patta|khata|gharabari|sarada).*(?:baki|bakeya|due|tax|pay|barsha|year)|ଖଜଣା|ଖଜାଣି|ଖଜନା|ଖଜାନା|ପାଣିକର|ପାନିକର|ପାଣି\s*କର|ଜଳକର|ଜଳ\s*କର|ପଉତି|ପଉତୀ|ଇ-?ପଉତି|ଭୂ-ରାଜସ୍ୱ|ଜମି\s*(?:ଟ୍ୟାକ୍ସ|ଟିକସ|ଖଜଣା)|ମାଲଗୁଜାରୀ|ଘରବାଡ଼ି.*(?:ଟିକସ|ବାକି|ଟଙ୍କା)|ଚାଷ.*(?:ପାଣିକର|ବାକି|ବର୍ଷ)|बकाया.*(?:खजाना|लगान|पानीकर)|खजाना|खज़ाना|पानीकर|जलकर|सिंचाई कर|लगान|पौती|ई-?पौती|[ज़ज]मीन.*टैक्स|भू-राजस्व|मालगुजारी/i],
  ['casteCert', /caste\s*(?:cert|sartificate|certificate)?|j[a]?ati\s*praman|sebc|obc certificate|ews|solvency|ଜାତି\s*ପ୍ରମାଣ|ଜାତି\s*ପ୍ରମାନ|କାଷ୍ଟ\s*ସାର୍ଟିଫିକେଟ୍?|ଏସ୍‌ଇବିସି|ଏସଇବିସି|ଓବିସି|ଇଡବ୍ଲୁଏସ୍|ଇଡବ୍ଲୁଏସ|ସଲ୍‌ଭେନ୍ସି|ସଲଭେନ୍ସି|जाति.*(?:प्रमाण|सर्टिफिकेट)|ओबीसी|एसईबीसी|ईडब्ल्यूएस|सॉल्वेंसी/i],
  ['litigation', /litigation|court case|disputed land|stay order|land dispute|(?:zameen|jamin|land).*(?:case|vivad|jhagda|stay)|କୋର୍ଟ ମାମଲା|ବିବାଦୀୟ ଜମି|ଷ୍ଟେ ଅର୍ଡର|ଜମି.*(?:କେସ୍|କେସ|ବିବାଦ|ଝଗ[ଡ଼ଡ]ା)|(?:କେସ୍|କେସ)\s*ଅଛି|ଷ୍ଟେ\s*(?:ଲାଗିଛି|ଅଛି)|ମୋକଦ୍ଦମା|मुकदमा|कोर्ट केस|विवादित [ज़ज]मीन|स्टे ऑर्डर|[ज़ज]मीन.*(?:केस|झगड़ा|विवाद)|केस\s*(?:चल|है)|स्टे\s*(?:लगा|है)/i],
  ['familyTransfer', /(?:from|by) (?:my )?brother|nobody'?s home|absent owner|gift deed|relinquishment|release deed|power of attorney|(?:bhai|brother).*(?:zameen|jamin|hissa|share|bahar|naam)|ଭାଇ.*(?:ଜମି|ଭାଗ|ଅଂଶ|ନାଁ|ନାମ|ଘରେ ନାହାନ୍ତି|ବାହାରେ)|ଦାନ ଦଲିଲ|ହକ୍‌?ତ୍ୟାଗ|ପାୱାର\s*ଅଫ୍?\s*ଆଟର୍ଣ୍ଣି|भाई.*(?:[ज़ज]मीन|हिस्सा|नाम|बाहर|घर पे नहीं)|घर पर नहीं|घर पे नहीं|दानपत्र|गिफ्ट डीड|हकत्याग|पावर ऑफ अटॉर्नी/i],
  ['inheritance', /inherit|legal\s*heir|uttaradhikar|v?waris|passed away|(?:father|mother|parent).*(?:died|no longer|death|no more)|succession|ଉତ୍ତରାଧିକାର|ଲିଗାଲ\s*ହେୟାର|ବଂଶାବଳୀ|ବାପା.*(?:ମୃତ୍ୟୁ|ନାହାନ୍ତି|ଚାଲିଗଲେ|ମରିଗଲେ|ପରେ)|ମାଆ.*(?:ମୃତ୍ୟୁ|ନାହାନ୍ତି|ଚାଲିଗଲେ)|ମୃତ୍ୟୁ|विरासत|उत्तराधिकार|कानूनी वारिस|वंशावली|पिताजी?.*(?:मृत्यु|निधन|गु[ज़ज]र|नहीं रहे|चल बसे)|माँ.*(?:मृत्यु|निधन|नहीं रहीं)/i],
  ['conversion', /land use|conversion|section\s*8\s*a|\b8\s*a\b|\bkisam\b|agricultur\w*.*(?:residen|house|home|homestead)|(?:convert|change|turn).*(?:land|zameen|jamin).*(?:residen|house|home|homestead)|convert.*agricultur|(?:kheti|krishi).*(?:zameen|jamin|bhumi).*(?:ghar|gharbari|residential|awasiya|convert)|(?:ଚାଷ|ଚାସ)\s*ଜମି.*(?:ଘର|ବଦଳ)|(?:ଜମି|ପଟ୍ଟା).*ଘରବା[ଡ଼ଡ][ିୀ]|ଘରବା[ଡ଼ଡ][ିୀ]|ବାସଜମି|ଜମି.*କିସମ|ଧାରା\s*୮\s*କ|୮କ|कृषि.*(?:भूमि|[ज़ज]मीन).*(?:आवासीय|घर)|खेती.*[ज़ज]मीन.*(?:घर|आवासीय|बदल)|भूमि.*परिवर्तन|घरबाड़ी|किस्म\s*बदल|धारा\s*8\s*a/i],
  ['affidavit', /affidavit|afidavit|how.*stamp.*look|stamp.*look|ଶପଥପତ୍ର|ସପଥପତ୍ର|ଆଫିଡେଭିଟ|ଏଫିଡେଭିଟ|ଷ୍ଟାମ୍ପ.*କେମିତି|शपथ\s*पत्र|एफिडेविट|हल[फ़फ]नामा|स्टाम्प.*कैसा/i],
  ['stamp', /stamp|sale deed|gift deed|bainama|ଷ୍ଟାମ୍ପ|ଇ-?ଷ୍ଟାମ୍ପ|ରେଜିଷ୍ଟ୍ରି|ଦଲିଲ\s*ରେଜିଷ୍ଟ୍ରି|ରେଜିଷ୍ଟ୍ରେସନ|ଦଲିଲ\s*ଖର୍ଚ୍ଚ|କବାଲା|स्टाम्प|ई-?स्टाम्प|रजिस्ट्री|बैनामा/i],
  ['mutation', /mutation|dakhil\s*kharij|update.*(?:record|land)|change.*name|ମ୍ୟୁଟେସନ୍?|ଜମି.*(?:ନାମ ବଦଳ|ନାଁ\s*ବଦଳ)|ନାମ\s*ଚ[ଢ଼ଢ]ା|ନାଁ\s*ଚ[ଢ଼ଢ]ା|ନାମାନ୍ତର|दाखिल[\s-]*खारिज|म्यूटेशन|[ज़ज]मीन.*(?:नाम बदल|नाम\s*(?:चढ़ा|करवा|ट्रांसफर))/i],
  ['boundary', /demarcation|partition|measure|boundary|divide land|(?:zameen|jamin).*(?:naap|batwara|bantwara|seema)|ଜମି.*(?:ମାପ|ବଣ୍ଟା)|ସୀମା|ଅମିନ|ଚୌହଦି|ଭାଗ\s*ବଣ୍ଟା|ମେ[ଡ଼ଡ]|[ज़ज]मीन.*(?:नाप|बँटवारा|बंटवारा)|सीमांकन|अमीन|चौहद्दी|मेड़/i],
  ['landRecord', /land record|bhulekh|khata\b|khatauni|khasra|patta|\bror\b|plot number|record of rights|ଜମି ରେକର୍ଡ|ଭୂଲେଖ|ଭୁଲେଖ|ଖତିଆନ|ଖତୀୟାନ|ପଟ୍ଟା|ଖାତା ନମ୍ବର|ପ୍ଲଟ\s*ନମ୍ବର|ଆର୍?ଓଆର୍?|[ज़ज]मीन.*रिकॉर्ड|भूलेख|खतियान|खतौनी|खसरा|पट्टा|खाता नंबर/i],
  ['residence', /residen\w* certificate|domicile|niwas\s*(?:praman|certificate)|ବାସସ୍ଥାନ\s*(?:ପ୍ରମାଣ|ପ୍ରମାନ)|ରେସିଡେନ୍ସ\s*ସାର୍ଟିଫିକେଟ୍?|ଡୋମିସାଇଲ|निवास\s*(?:प्रमाण|सर्टिफिकेट)|रेजिडेंस\s*सर्टिफिकेट/i],
  ['homeLoan', /home loan|house loan|housing loan|loan.*buy.*house|ଘର.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|होम लोन|घर.*लोन|मकान.*लोन/i],
  ['bikeLoan', /bike loan|two[- ]?wheeler|scooter loan|motorcycle loan|ବାଇକ୍.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|ଦୁଇଚକିଆ|बाइक लोन|स्कूटर लोन|टू[- ]?व्हीलर/i],
  ['carLoan', /car loan|vehicle loan|auto loan|gadi.*loan|ଗା[ଡ଼ିଡ].*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|कार लोन|गाड़ी.*लोन/i],
  ['farmLoan', /(?:farm\w*|agricultur\w*|kheti|krishi).*(?:loan|credit)|kisan.*(?:card|loan)|crop loan|\bkcc\b|(?:ଚାଷ|ଚାସ).*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|ଫସଲ.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|କିଷାନ.*(?:କାର୍ଡ|ଋଣ|ରୁଣ|ଲୋନ୍?)|किसान.*(?:क्रेडिट|लोन)|कृषि लोन|फसल लोन/i],
  ['businessLoan', /business loan|shop loan|(?:loan.*shop)|msme|working capital|mudra|ଦୋକାନ.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|ବ୍ୟବସାୟ.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|दुकान.*लोन|व्यापार.*लोन|बिज़नेस लोन/i],
  ['educationLoan', /education loan|student loan|study loan|padhai.*loan|ଶିକ୍ଷା.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|ପଢ଼ା.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|ପାଠପ[ଢ଼ଢ]ା.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|शिक्षा लोन|पढ़ाई.*लोन/i],
  ['personalLoan', /personal loan|ବ୍ୟକ୍ତିଗତ.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|पर्सनल लोन|निजी लोन/i],
  ['goldLoan', /gold loan|loan.*gold|sona.*loan|ସୁନା.*(?:ଋଣ|ରୁଣ|ଲୋନ୍?)|ଗୋଲ୍ଡ\s*ଲୋନ୍?|गोल्ड लोन|सोना.*लोन/i],
  ['funds', /mutual fund|sip\b|index fund|equity fund|debt fund|hybrid fund|elss|ମ୍ୟୁଚୁଆଲ୍?\s*ଫଣ୍ଡ|ନିବେଶ|ଏସ୍‌?ଆଇ\.?ପି|ଏସଆଇପି|म्यूचुअल फंड|निवेश|एसआईपी|सिप/i],
  ['accounts', /credit card|bank account|saving\w* account|current account|khata\s*khol|ବ୍ୟାଙ୍କ ଖାତା|କ୍ରେଡିଟ୍ କାର୍ଡ|(?:ସେଭିଂସ୍?|କରେଣ୍ଟ|ବ୍ୟାଙ୍କ)\s*ଆକାଉଣ୍ଟ|ଖାତା\s*ଖୋଲ|बैंक खाता|क्रेडिट कार्ड|बचत खाता|(?:बैंक|सेविंग्स?|करंट)\s*अकाउंट|खाता\s*खोल/i],
  ['emi', /\be[.\s-]*m[.\s-]*i\b|ଇ\s*ଏମ୍?\s*ଆଇ|ଇଏମଆଇ|monthly (?:loan )?payment|repayment schedule|କିସ୍ତ[ିୀ]|ई\s*एम\s*आई|ईएमआई|किस्त/i],
  ['emi', /\bloan\b|borrow money|karz|udhar|ଋଣ|ରୁଣ|ଲୋନ୍?|ଧାର|ସୁଧ|लोन|उधार|कर्ज़|कर्ज|ब्याज/i],
];

export function normalize(text) {
  return text.normalize('NFC').toLowerCase().replace(/[\u200b-\u200d]/g, '').replace(/[’‘]/g, "'").trim();
}

export function identifyTopic(text) {
  const question = normalize(text);
  return patterns.find(([, pattern]) => pattern.test(question))?.[0];
}

const units = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const scales = { thousand: 1000, lakh: 100000, lakhs: 100000, lac: 100000, lacs: 100000, million: 1000000, crore: 10000000, crores: 10000000 };
const odiaDigits = '୦୧୨୩୪୫୬୭୮୯';
const hindiDigits = '०१२३४५६७८९';

function readNumber(value) {
  const terms = value.toLowerCase()
    .replace(/[୦-୯]/g, digit => odiaDigits.indexOf(digit))
    .replace(/[०-९]/g, digit => hindiDigits.indexOf(digit))
    .replace(/,/g, '').replace(/-/g, ' ').trim().split(/\s+/);
  let part = 0;
  let total = 0;
  let seen = false;
  for (const term of terms) {
    if (term === 'and') continue;
    if (term === 'hundred') part = (part || 1) * 100;
    else if (Object.hasOwn(scales, term)) { total += (part || 1) * scales[term]; part = 0; }
    else if (Object.hasOwn(units, term)) part += units[term];
    else if (/^\d+(\.\d+)?$/.test(term)) part += Number(term);
    else return null;
    seen = true;
  }
  return seen ? total + part : null;
}

const banks = [
  ['ICICI', /\bi[ .-]*c[ .-]*i[ .-]*c[ .-]*i\b|\bi\s*see\s*i\s*see(?:\s*i)?\b|ଆଇ\s*ସି\s*ଆଇ\s*ସି\s*ଆଇ|आई\s*सी\s*आई\s*सी\s*आई/],
  ['SBI', /\bs[ .-]*b[ .-]*i\b|state bank|ଏସ୍?\s*ବି\s*ଆଇ|एस\s*बी\s*आई|स्टेट बैंक/],
  ['HDFC', /\bh[ .-]*d[ .-]*f[ .-]*c\b|ଏଚ୍?\s*ଡି\s*ଏଫ୍?\s*ସି|एच\s*डी\s*एफ\s*सी/],
  ['Canara Bank', /canara|କାନାରା|केनरा/],
];

export function bankName(text) {
  return banks.find(([, pattern]) => pattern.test(normalize(text)))?.[0];
}

export function greeting(text) {
  const q = normalize(text).replace(/[,.!?।]+$/g, '').trim();
  if (!q) return false;
  const sep = '[ ,.!?।]+';
  const addr = '(?:sahayogi|ସହଯୋଗୀ|सहयोगी|ଆଜ୍ଞା|ଭାଇ|ଦିଦି|ସାର|जी|भाई|दीदी)';
  const hello = '(?:hi|hello|hey|namaste|namaska+r[a]?|pranam|johar|good (?:morning|afternoon|evening)|ନମସ୍କାର|ନମସ୍କାର୍|ପ୍ରଣାମ|ଜୁହାର|नमस्ते|नमस्कार|हैलो|हेलो)';
  const how = '(?:how (?:are|r) (?:you|u)(?: doing)?(?: today)?|how\'s it going|who are you|what can you do|thank you|thanks|ଆପଣ\\s*କେମିତି\\s*ଅଛ(?:ନ୍ତି|ନ୍ତ)?|କେମିତି\\s*ଅଛ(?:ନ୍ତି|ନ୍ତ)?(?:\\s*ଆପଣ)?|ଭଲ\\s*ଅଛ(?:ନ୍ତି|ନ୍ତ)?(?:\\s*କି)?|kemiti\\s*ach(?:a|anti)|bhala\\s*ach(?:a|anti)|ଧନ୍ୟବାଦ|आप कैसे (?:हैं|हो)|कैसे (?:हैं|हो)|क्या हाल है|आप कौन हैं|धन्यवाद|शुक्रिया)';
  const part = `(?:${hello}|${how})`;
  const optAddr = `(?:${sep}${addr})?`;
  const pattern = new RegExp(`^(?:${addr}${sep})?${part}${optAddr}(?:${sep}${part}${optAddr})*$`);
  return pattern.test(q);
}

export function locationQuery(text) {
  const q = normalize(text);
  return /(?:where (?:is|can i find)|nearest|closest|near me|location of|address of|find (?:a |the )?(?:bank|branch|atm|tehsil|csc)|(?:show|give|all|list of)\s+(?:all\s+)?(?:the\s+)?(?:bank|banks|tehsil|tehsils|tahasil|tahasils)|(?:bank|banks|tehsil|tehsils|tahasil|tahasils)\s+list)\b.*\b(?:bank|banks|branch|atm|tehsil|tehsils|tahasil|tahasils|office|csc|service cent(?:er|re)|icici|sbi|hdfc|canara|list)\b|\b(?:bank|banks|branch|atm|tehsil|tehsils|tahasil|csc)\b.*(?:near me|nearby|closest|where|list|all|kahan|kidhar|paas|pass|najdeek|kouthi|keunthi)|(?:kouthi|keunthi|pakhare|talika|list).*(?:bank|tehsil|atm|csc)|(?:ପାଖରେ|ଆଖପାଖରେ|ନିକଟତମ|କେଉଁଠି|କୋଉଠି|କୋଉଠି ଅଛି|ଠିକଣା|ତାଲିକା|ସବୁ).*(?:ବ୍ୟାଙ୍କ|ବ୍ୟାଂକ|ତହସିଲ|ତହଶିଲ|ସେବା କେନ୍ଦ୍ର|ମୋ ସେବା କେନ୍ଦ୍ର|ଶାଖା|ଏଟିଏମ୍)|(?:ବ୍ୟାଙ୍କ|ବ୍ୟାଂକ|ତହସିଲ|ତହଶିଲ|ସେବା କେନ୍ଦ୍ର|ମୋ ସେବା କେନ୍ଦ୍ର).*(?:କେଉଁଠି|କୋଉଠି|ପାଖରେ|ଆଖପାଖରେ|ନିକଟ|ମିଳିବ|ତାଲିକା|ସବୁ)|(?:पास|नज़दीकी|नजदीकी|नजदीक|आसपास|कहाँ|कहां|किधर|पता|लिस्ट|सूची|सभी).*(?:बैंक|तहसील|तहसील ऑफिस|जन सेवा|सीएससी|शाखा|एटीएम)|(?:बैंक|तहसील|जन सेवा|सीएससी).*(?:कहाँ|कहां|किधर|पास|नज़दीकी|नजदीकी|नजदीक|लिस्ट|सूची|सभी)/.test(q);
}

export function lowRateQuery(text) {
  const q = normalize(text);
  return /(?:low(?:est)?|cheapest|best|minimum|less)\s*(?:interest|rate|roi|emi)|which bank.*(?:low|cheap|less).*interest|(?:କମ୍|ସବୁଠୁ କମ୍|କମ|ଶସ୍ତା|ସସ୍ତା).*(?:ସୁଧ|ଇଣ୍ଟରେଷ୍ଟ|ଋଣ|ରୁଣ)|(?:ସୁଧ|ଇଣ୍ଟରେଷ୍ଟ).*(?:କମ୍|କମ)|kam\s*(?:sudha|byaj|interest)|(?:सबसे कम|कम|सस्ता).*(?:ब्याज|रेट|इंटरेस्ट|लोन)|(?:ब्याज|इंटरेस्ट).*(?:सबसे कम|कम)/.test(q);
}

export function helpQuery(text) {
  const q = normalize(text).replace(/[,.!?।]+$/g, '').trim();
  return /^(?:please )?(?:help(?: me)?|i need help|what (?:is|does) sahayogi(?: do)?|what can you (?:help with|do)|how does this work)$|^(?:ମୋତେ )?ସାହାଯ୍ୟ (?:କରନ୍ତୁ|ଦରକାର)|ଆପଣ କଣ କରିପାରିବେ$|^(?:मेरी )?मदद (?:करो|करें|चाहिए)|सहायता चाहिए|आप क्या कर सकते हैं$/.test(q);
}

export function loanValue(input, stage) {
  let q = normalize(input).replace(/[?!.।]+$/, '')
    .replace(/\s+(?:ପାଇଁ|ଦରକାର|चाहिए|के लिए|का|में)$/i, '')
    .replace(/[୦-୯]/g, d => String(odiaDigits.indexOf(d)))
    .replace(/[०-९]/g, d => String(hindiDigits.indexOf(d)))
    .replace(/(?:ଟଙ୍କା|ଟଂକା|ପ୍ରତିଶତ|ମାସ|ବର୍ଷ|ଲକ୍ଷ|ହଜାର)/g, m => ' ' + ({'ଟଙ୍କା':'rupees','ଟଂକା':'rupees','ପ୍ରତିଶତ':'percent','ମାସ':'months','ବର୍ଷ':'years','ଲକ୍ଷ':'lakh','ହଜାର':'thousand'})[m] + ' ')
    .replace(/(?:रुपये|रुपए|प्रतिशत|फ़ीसदी|महीने|महीना|साल|वर्ष|लाख|हज़ार|हजार)/g, m => ' ' + ({'रुपये':'rupees','रुपए':'rupees','प्रतिशत':'percent','फ़ीसदी':'percent','महीने':'months','महीना':'months','साल':'years','वर्ष':'years','लाख':'lakh','हज़ार':'thousand','हजार':'thousand'})[m] + ' ')
    .replace(/ଶୂନ|ଏକ|ଦୁଇ|ତିନି|ଚାରି|ପାଞ୍ଚ|ଛଅ|ସାତ|ଆଠ|ନଅ|ଦଶ|ବାର|ପନ୍ଦର|ଷୋହଳ|କୋଡ଼ିଏ|ତିରିଶ|ଚାଳିଶ|ପଚାଶ|ଶହ/g, m => ({'ଶୂନ':'zero','ଏକ':'one','ଦୁଇ':'two','ତିନି':'three','ଚାରି':'four','ପାଞ୍ଚ':'five','ଛଅ':'six','ସାତ':'seven','ଆଠ':'eight','ନଅ':'nine','ଦଶ':'ten','ବାର':'twelve','ପନ୍ଦର':'fifteen','ଷୋହଳ':'sixteen','କୋଡ଼ିଏ':'twenty','ତିରିଶ':'thirty','ଚାଳିଶ':'forty','ପଚାଶ':'fifty','ଶହ':'hundred'})[m])
    .replace(/शून्य|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|बारह|पंद्रह|बीस|तीस|चालीस|पचास|सौ/g, m => ({'शून्य':'zero','एक':'one','दो':'two','तीन':'three','चार':'four','पाँच':'five','पांच':'five','छह':'six','सात':'seven','आठ':'eight','नौ':'nine','दस':'ten','बारह':'twelve','पंद्रह':'fifteen','बीस':'twenty','तीस':'thirty','चालीस':'forty','पचास':'fifty','सौ':'hundred'})[m]).trim();
  const termYears = stage === 'loanMonths' && /years?$/i.test(q);
  const unit = { loanQuestion: /(?:rupees?|ଟଙ୍କା)$/i, loanRate: /(?:percent|per cent|%)$/i, loanMonths: /(?:months?|years?)$/i }[stage];
  if (!unit) return null;
  q = q.replace(unit, '').replace(/^(?:it(?:'s| is)|i want(?: to borrow)?|borrow|around|maybe|about|for|at|rs\.?|inr|₹)\s*/i, '').trim();
  if (!q || q.startsWith('-')) return null;
  const decimal = q.split(/\s+point\s+/);
  let n = readNumber(decimal[0]);
  if (decimal.length > 1) {
    const fraction = decimal[1].split(/\s+/).map(readNumber);
    if (decimal.length !== 2 || fraction.some(v => v === null || v < 0 || v > 9)) return null;
    if (n !== null) n += Number('0.' + fraction.join(''));
  }
  if (n === null) return null;
  if (termYears) n *= 12;
  const valid = stage === 'loanQuestion' ? n >= 1 && n <= 1e9 : stage === 'loanRate' ? n >= 0 && n <= 100 : Number.isInteger(n) && n >= 1 && n <= 600;
  return valid ? n : null;
}

export function spokenLoan(text) {
  const q = normalize(text);
  const english = q.match(/(?:calculate|loan(?: amount)?(?: of)?|emi(?: for)?)[\s₹]+([\da-z ,.-]+?)(?:\s+rupees)?\s+(?:at|with)\s+([\da-z .-]+?)\s*(?:percent|per cent|%)\s+(?:for|over)\s+([\da-z .-]+?)\s+(months?|years?)\b/);
  if (english) {
    const [amount, rate, term] = english.slice(1, 4).map(readNumber);
    const months = term === null ? null : term * (english[4].startsWith('year') ? 12 : 1);
    if ([amount, rate, months].every(Number.isFinite)) return [amount, rate, months];
  }
  const or = q.match(/([\d୦-୯,.]+)\s*ଟଙ୍କା.*?([\d୦-୯.]+)\s*(?:ପ୍ରତିଶତ|%).*?([\d୦-୯]+)\s*(ମାସ|ବର୍ଷ)/);
  if (or) return [readNumber(or[1]), readNumber(or[2]), readNumber(or[3]) * (or[4] === 'ବର୍ଷ' ? 12 : 1)];
  const hi = q.match(/([\d०-९,.]+)\s*(?:रुपये|रुपए).*?([\d०-९.]+)\s*(?:प्रतिशत|फ़ीसदी|%).*?([\d०-९]+)\s*(महीने|महीना|साल|वर्ष)/);
  if (hi) return [readNumber(hi[1]), readNumber(hi[2]), readNumber(hi[3]) * (/साल|वर्ष/.test(hi[4]) ? 12 : 1)];
  return null;
}

export function repayment(amount, annualRate, months) {
  if (!Number.isFinite(amount) || amount < 1 || amount > 1e9 || !Number.isFinite(annualRate) ||
      annualRate < 0 || annualRate > 100 || !Number.isInteger(months) || months < 1 || months > 600) return null;
  const rate = annualRate / 1200;
  const emi = rate === 0 ? amount / months : amount * rate / -Math.expm1(-months * Math.log1p(rate));
  let balance = amount;
  let interestTotal = 0;
  const rows = [];
  for (let n = 1; n <= months; n++) {
    const interest = balance * rate;
    const principal = n === months ? balance : Math.min(emi - interest, balance);
    balance = Math.max(0, balance - principal);
    interestTotal += interest;
    rows.push({ n, principal, interest, payment: principal + interest, balance });
  }
  return { emi, interestTotal, total: amount + interestTotal, rows };
}

export function certificateMatch(ocrText) {
  const text = normalize(ocrText);
  if (/\bapplication\b[\s\S]{0,65}\bincome\s+certificate\b|ଆୟ\s*ପ୍ରମାଣ\s*ପତ୍ର.{0,22}ଆବେଦନ|आय\s*प्रमाण\s*पत्र.{0,22}आवेदन/s.test(text)) return 'other';
  if (/\b(?:income and asset|residence|resident|caste|legal heir|death|birth)\s+certificate\b|ବାସସ୍ଥାନ\s*ପ୍ରମାଣ|ଆୟ ଓ ସମ୍ପତ୍ତି|निवास\s*प्रमाण|जाति\s*प्रमाण/.test(text)) return 'other';
  if (/\bincome\s+certificate\b|ଆୟ\s*ପ୍ରମାଣ\s*ପତ୍ର|आय\s*प्रमाण\s*पत्र/.test(text)) return 'match';
  return 'unknown';
}

export function validTopic(topic) {
  return topic === 'certificate' || Object.hasOwn(guides, topic);
}

export function khajanaEstimate(patta, landType, lastYear, area, lang = 'en', plot = '') {
  const cleanPatta = String(patta || '').trim();
  const cleanPlot = String(plot || '').trim();
  if (!cleanPatta) {
    return {
      valid: false, pendingYears: 0, totalDue: 0, patta: '', plot: cleanPlot, landType, arrearWarning: false,
      summary: lang === 'or'
        ? 'ଦୟାକରି ଆପଣଙ୍କ ଖାତା / ପଟ୍ଟା ନମ୍ବର ଲେଖନ୍ତୁ।'
        : lang === 'hi' ? 'कृपया अपना खाता / पट्टा नंबर दर्ज करें।'
        : 'Please enter your Khata / Patta number to check dues.',
    };
  }
  const yr = Math.min(2030, Math.max(1980, Number(lastYear) || 2023));
  const pendingYears = Math.max(0, 2026 - yr);
  const size = Math.min(5000, Math.max(0.5, Number(area) || 1));
  const plotTag = cleanPlot ? (lang === 'or' ? ` (ପ୍ଲଟ୍/ମୌଜା: ${cleanPlot})` : ` (Plot/Mouza: ${cleanPlot})`) : '';
  if (pendingYears === 0) {
    return {
      valid: true, pendingYears: 0, totalDue: 0, patta: cleanPatta, plot: cleanPlot, landType, arrearWarning: false,
      summary: lang === 'or'
        ? `ପଟ୍ଟା ${cleanPatta}${plotTag}: ୨୦୨୬–୨୭ ପର୍ଯ୍ୟନ୍ତ ଖଜଣା / ପାଣିକର ପୈଠ ସରିଛି (୦ ବର୍ଷ ବାକି)।`
        : lang === 'hi'
          ? `पट्टा ${cleanPatta}${plotTag}: 2026–27 तक खजाना / पानीकर जमा है (0 वर्ष शेष)।`
          : `Patta ${cleanPatta}${plotTag}: Tax paid up to 2026–27 (0 years pending).`,
    };
  }
  if (landType === 'agri') {
    const annualRent = Math.max(40, Math.round(size * 35));
    const annualPanikar = Math.max(80, Math.round(size * 75));
    const totalDue = (annualRent + annualPanikar) * pendingYears;
    return {
      valid: true, pendingYears, totalDue, patta: cleanPatta, plot: cleanPlot, landType,
      arrearWarning: pendingYears >= 5,
      summary: lang === 'or'
        ? `ପଟ୍ଟା ${cleanPatta}${plotTag} · ଶରଦ/ଚାଷ ଜମି: ${pendingYears} ବର୍ଷର ପାଣିକର ଓ ଖଜଣା ବାକି ଅଛି। ଆନୁମାନିକ ମୋଟ ଦେୟ: ₹${totalDue} (ପାଣିକର ₹${annualPanikar * pendingYears} + ଖଜଣା ₹${annualRent * pendingYears})।`
        : lang === 'hi'
          ? `पट्टा ${cleanPatta}${plotTag} · कृषि भूमि: पानीकर और लगान के ${pendingYears} वर्ष शेष हैं। अनुमानित बकाया: ₹${totalDue}।`
          : `Patta ${cleanPatta}${plotTag} (Sarada / Agri): ${pendingYears} year(s) left for Panikar & land rent. Estimated dues: ₹${totalDue} (Panikar ₹${annualPanikar * pendingYears} + Khajana ₹${annualRent * pendingYears}).`,
    };
  }
  const annualKhajana = Math.max(120, Math.round(size * 65));
  const totalDue = annualKhajana * pendingYears;
  return {
    valid: true, pendingYears, totalDue, patta: cleanPatta, plot: cleanPlot, landType,
    arrearWarning: pendingYears >= 5,
    summary: lang === 'or'
      ? `ପଟ୍ଟା ${cleanPatta}${plotTag} · ଘରବାଡ଼ି ଜମି: ${pendingYears} ବର୍ଷର ଖଜଣା ଓ ନିସ୍ତାର ସେସ୍ ବାକି ଅଛି। ଆନୁମାନିକ ଦେୟ: ₹${totalDue}।`
      : lang === 'hi'
        ? `पट्टा ${cleanPatta}${plotTag} · घरबाड़ी: ${pendingYears} वर्ष का खजाना शेष है। अनुमानित बकाया: ₹${totalDue}।`
        : `Patta ${cleanPatta}${plotTag} (Gharabari / Residential): Estimated Khajana & Nistar Cess remaining is ₹${totalDue} (${pendingYears} year(s) pending).`,
  };
}
