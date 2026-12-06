import type { Lang, Region, RegionContent } from './types';

/**
 * Participant-facing text in English and Hindi.
 * Hindi is a draft translation of the English text (drafted 18 Nov 2026),
 * awaiting review by a fluent reader. Source citations stay in their original form.
 */

export const LANGS: { id: Lang; label: string; speechLang: string }[] = [
  { id: 'en', label: 'English', speechLang: 'en-IN' },
  { id: 'hi', label: 'हिंदी', speechLang: 'hi-IN' },
];

export const UI = {
  en: {
    artist: 'Raja Ravi Varma, 1899',
    statusOn: 'Eye tracking on',
    statusManual: 'Click to explore',
    statusLost: 'Face not visible. Look towards the screen.',
    statusOff: 'Eye tracking off',
    notice: 'The window size changed after calibration.',
    introTitle: 'Look closer.',
    introGaze: 'Rest your eyes on any part of the painting. When the ring fills, that detail opens here. It changes as you look around.',
    introManual: 'Click any part of the painting to learn about it.',
    openedGaze: 'Opened by your gaze',
    openedManual: 'Selected',
    openedNext: 'Opened from Next',
    next: 'Next',
    because: 'Since you looked at {x}, you may like',
    startWith: 'Start with',
    allSeen: 'You have looked at every detail.',
    allDetails: 'All details',
    seen: 'seen',
    readAloud: 'Read aloud',
    lockGaze: 'Lock gaze',
    on: 'On',
    off: 'Off',
    reading: 'Reading this detail…',
    readingVoice: 'Playing your recording…',
    paused: 'Paused',
    pause: 'Pause',
    resume: 'Resume',
    replay: 'Replay',
    locked: 'Gaze locked on this detail.',
    unsupported: 'Audio is not available in this browser.',
    audioFailed: 'Audio could not be played. The text is still on screen.',
    recalibrate: 'Recalibrate',
    useTracking: 'Use eye tracking',
    finish: 'Finish',
    language: 'Language',
    sections: { observation: 'What you can see', interpretation: 'One possible reading', context: 'Context' },
    interpretationNote: 'This is an interpretation. You may see it differently.',
    source: 'Source',
    noContent: 'Text for this detail has not been added yet.',
    summaryEyebrow: 'Your exploration',
    summaryLead: 'The details you opened, in the order you first opened them.',
    summaryNone: 'You did not open any details this time.',
    how: { gaze: 'by looking', manual: 'selected', recommendation: 'from Next' },
    reflection: 'What do you think connects Damayanti and the Hamsa?',
    reflectionHint: 'Optional. Stays on this device as part of the research notes.',
  },
  hi: {
    artist: 'राजा रवि वर्मा, 1899',
    statusOn: 'आई ट्रैकिंग चालू',
    statusManual: 'देखने के लिए क्लिक करें',
    statusLost: 'चेहरा नहीं दिख रहा। स्क्रीन की ओर देखें।',
    statusOff: 'आई ट्रैकिंग बंद',
    notice: 'कैलिब्रेशन के बाद विंडो का आकार बदल गया।',
    introTitle: 'ध्यान से देखिए।',
    introGaze: 'चित्र के किसी भी हिस्से पर अपनी नज़र टिकाइए। जब घेरा भर जाएगा, वह विवरण यहाँ खुलेगा। आप जैसे-जैसे देखेंगे, यह बदलता जाएगा।',
    introManual: 'किसी भी हिस्से के बारे में जानने के लिए चित्र पर क्लिक करें।',
    openedGaze: 'आपकी नज़र से खुला',
    openedManual: 'चुना गया',
    openedNext: '“आगे” से खुला',
    next: 'आगे',
    because: 'आपने {x} देखा, आपको यह भी पसंद आ सकता है:',
    startWith: 'शुरुआत करें',
    allSeen: 'आपने हर विवरण देख लिया है।',
    allDetails: 'सभी विवरण',
    seen: 'देखा गया',
    readAloud: 'पढ़कर सुनाएँ',
    lockGaze: 'नज़र लॉक करें',
    on: 'चालू',
    off: 'बंद',
    reading: 'यह विवरण पढ़ा जा रहा है…',
    readingVoice: 'आपकी रिकॉर्डिंग चल रही है…',
    paused: 'रुका हुआ',
    pause: 'रोकें',
    resume: 'जारी रखें',
    replay: 'फिर से सुनें',
    locked: 'नज़र इस विवरण पर लॉक है।',
    unsupported: 'इस ब्राउज़र में ऑडियो उपलब्ध नहीं है।',
    audioFailed: 'ऑडियो नहीं चल सका। हिंदी आवाज़ के लिए Microsoft Edge या Chrome आज़माएँ। पाठ स्क्रीन पर है।',
    recalibrate: 'फिर से कैलिब्रेट करें',
    useTracking: 'आई ट्रैकिंग चालू करें',
    finish: 'समाप्त करें',
    language: 'भाषा',
    sections: { observation: 'आप क्या देख सकते हैं', interpretation: 'एक संभावित व्याख्या', context: 'संदर्भ' },
    interpretationNote: 'यह एक व्याख्या है। आप इसे अलग तरह से भी देख सकते हैं।',
    source: 'स्रोत',
    noContent: 'इस विवरण का पाठ अभी जोड़ा नहीं गया है।',
    summaryEyebrow: 'आपकी यात्रा',
    summaryLead: 'आपने जो विवरण खोले, उसी क्रम में जिसमें आपने उन्हें पहली बार खोला।',
    summaryNone: 'इस बार आपने कोई विवरण नहीं खोला।',
    how: { gaze: 'देखकर', manual: 'चुनकर', recommendation: '“आगे” से' },
    reflection: 'आपके अनुसार दमयंती और हंस को क्या जोड़ता है?',
    reflectionHint: 'वैकल्पिक। यह इसी डिवाइस पर शोध नोट्स के रूप में रहता है।',
  },
} as const;

export type UIText = (typeof UI)[Lang];

const MB = 'Mahabharata, Vana Parva, Section LIII, translated by K. M. Ganguli';
const GAC = 'Google Arts & Culture, “Damayanti And Hamsam”, Raja Ravi Varma, 1899 (description by the Sandeep & Gitanjali Maini Foundation)';

/** Hindi titles and content, keyed by region id. Draft translation; sources unchanged. */
const HI: Record<string, { title: string; content: RegionContent }> = {
  "face": { title: "दमयंती का चेहरा", content: { observation: ["दमयंती अपना सिर झुकाए हुए हैं और अपना गाल उँगलियों पर टिकाए हुए हैं। उनकी आँखें आधार पर खड़े हंस की ओर हैं।"], interpretation: ["उनका टिका हुआ सिर और झुकी हुई आँखें शांत होकर सुनने जैसी लगती हैं, या ऐसा लगता है जैसे वे जो सुन रही हैं, उसी में खोई हुई हैं।"], context: [{ text: "रवि वर्मा ने दमयंती को एक से अधिक बार चित्रित किया, जिसमें उनके जीवन को एक युवा कन्या से लेकर एक विवाहित स्त्री तक दिखाया गया।", source: GAC }] } },
  "hair-flower": { title: "बाल और फूल", content: { observation: ["उनके काले बाल सिर के पीछे जूड़े में बँधे हैं, और उनमें एक गुलाबी फूल लगा है।"], interpretation: ["अकेला फूल एक छोटा, ताज़ा स्पर्श है जो औपचारिक मुद्रा को कोमल बनाता है।"], context: [] } },
  "jewellery": { title: "आभूषण", content: { observation: ["उनके गले में मोतियों की एक लंबी माला है, और कानों की छोटी सुनहरी बालियाँ रोशनी में चमकती हैं।"], interpretation: ["आभूषण सुंदर हैं, पर भारी नहीं। ये उनके राजसी दर्जे की ओर संकेत कर सकते हैं, बिना उनके चेहरे और हंस से ध्यान हटाए।"], context: [] } },
  "gesture": { title: "उनका हाथ और मुद्रा", content: { observation: ["उनका एक हाथ गाल तक उठा हुआ है, और कलाई में बैंगनी और सुनहरी चूड़ियाँ हैं।"], interpretation: ["गाल पर रखा हाथ अक्सर विचार या लालसा की मुद्रा माना जाता है।"], context: [] } },
  "resting-hands": { title: "मुंडेर पर हाथ", content: { observation: ["उनकी दूसरी बाँह पत्थर की मुंडेर पर टिकी है। कलाई में चूड़ियाँ पहने उनके हाथ किनारे के पास हैं, जहाँ हंस खड़ा है।"], interpretation: ["यहाँ टिककर वे हंस के और पास आ जाती हैं, मानो उसे बेहतर सुनने के लिए झुकी हों।"], context: [] } },
  "blouse": { title: "गुलाबी ब्लाउज़", content: { observation: ["छोटी बाँहों वाला गुलाबी ब्लाउज़ उनके कंधे और ऊपरी बाँह को ढकता है।"], interpretation: ["हल्का गुलाबी रंग साड़ी के लाल और त्वचा के रंग के बीच आकर तेज़ अंतर को नरम करता है।"], context: [] } },
  "sleeve-border": { title: "सुनहरी आस्तीन की पट्टी", content: { observation: ["ब्लाउज़ की आस्तीन के किनारे पर, ऊपरी बाँह पर एक चौड़ी सुनहरी पट्टी है।"], interpretation: ["यह सुनहरी पट्टी साड़ी के किनारे के सुनहरे रंग को दोहराती है और पूरे पहनावे को जोड़ती है।"], context: [] } },
  "pallu": { title: "पल्लू", content: { observation: ["साड़ी का छोर उनके कंधे पर से होकर शरीर के सामने नीचे गिरता है, जिसके किनारे पर सुनहरी पट्टी है।"], interpretation: ["पल्लू की गिरती रेखा नज़र को उनके चेहरे से नीचे उनके हाथों और मुंडेर की ओर ले जाती है।"], context: [] } },
  "sari": { title: "साड़ी", content: { observation: ["वे गुलाबी ब्लाउज़ के ऊपर सुनहरे किनारे वाली गहरे लाल रंग की साड़ी पहने हुए हैं। कपड़ा सिलवटों में उनके पैरों तक गिरता है।"], interpretation: ["गहरा लाल रंग उन्हें वह पहली चीज़ बना देता है जिस पर कई दर्शकों की नज़र जाती है। कुछ लोग इस रंग को भावना या लालसा का संकेत मानते हैं।"], context: [] } },
  "zari-border": { title: "साड़ी का सुनहरा किनारा", content: { observation: ["साड़ी पर एक सुनहरी किनारी कमर से घुटनों तक तिरछी चलती है।"], interpretation: ["तिरछी किनारी एक स्थिर आकृति में गति लाती है और चित्र में सीढ़ियों की ओर एक रेखा खींचती है।"], context: [] } },
  "pleats": { title: "निचली सिलवटें", content: { observation: ["पैरों के पास साड़ी भारी सिलवटों में गिरती है, और नीचे उसका सुनहरा किनारा मुड़ता है।"], interpretation: ["सिलवटों पर रोशनी और छाया का सावधानी से किया गया काम दिखाता है कि चित्रकार ने कपड़े को कितनी बारीकी से देखा।"], context: [] } },
  "feet": { title: "नंगे पैर और पायल", content: { observation: ["उनके पैर हल्के रंग की पत्थर की सीढ़ी पर नंगे हैं, और एक टखने में सुनहरी पायल है।"], interpretation: ["ठंडे पत्थर पर नंगे पैर किसी सार्वजनिक अवसर की बजाय घर के एक निजी, शांत क्षण का संकेत देते हैं।"], context: [] } },
  "hamsa": { title: "हंस", content: { observation: ["आधार के ऊपर एक बड़े हरे पत्ते पर एक सफ़ेद हंस खड़ा है, और उसके पंख थोड़े उठे हुए हैं।"], interpretation: ["हंस उनकी ओर ऐसे झुका है मानो बात कर रहा हो। आप इस चित्र को उस क्षण के रूप में देख सकते हैं जब संदेश पहुँचाया जा रहा है।"], context: [{ text: "महाभारत में राजा नल सुनहरे पंखों वाले एक हंस को पकड़ते हैं। हंस वादा करता है कि वह दमयंती से उनके बारे में बात करेगा, दमयंती के नगर तक उड़कर जाता है, और मनुष्य की वाणी में उन्हें नल के बारे में बताता है।", source: MB }] } },
  "hamsa-head": { title: "हंस का सिर", content: { observation: ["हंस की लंबी गर्दन ऊपर की ओर मुड़ी है, और नारंगी चोंच वाला उसका सिर दमयंती की ओर मुड़ा है।"], interpretation: ["मुड़ा हुआ सिर दोनों आकृतियों के बीच ध्यान की एक रेखा बनाता है, मानो हंस उनसे बात कर रहा हो।"], context: [] } },
  "lotus-leaf": { title: "हंस के नीचे पत्ता", content: { observation: ["हंस आधार के ऊपर बिछे एक बड़े हरे पत्ते पर खड़ा है।"], interpretation: ["ताज़ा हरा पत्ता सफ़ेद हंस को उभारता है और उसे नीचे के तालाब के पानी से जोड़ता है।"], context: [] } },
  "hanging-leaf": { title: "आधार पर पत्ता", content: { observation: ["आधार के किनारे पर एक हरा पत्ता लटका है।"], interpretation: ["ऐसे छोटे प्राकृतिक स्पर्श आधार के कठोर पत्थर को नरम बनाते हैं।"], context: [] } },
  "column": { title: "धारीदार स्तंभ", content: { observation: ["उनके पीछे लंबवत धारियों वाला एक ऊँचा स्तंभ है, जो चित्र के ऊपर तक जाता है।"], interpretation: ["स्तंभ एक भव्य महल का संकेत देता है और दृश्य को ऊँचाई देता है।"], context: [] } },
  "column-base": { title: "स्तंभ का आधार", content: { observation: ["स्तंभ के आधार पर, सीढ़ीदार साँचों के ऊपर, पंखुड़ियों जैसी नक्काशी की एक पट्टी है।"], interpretation: ["पंखुड़ियों की नक्काशी तालाब के कमलों की याद दिलाती है और महल को बगीचे से जोड़ती है।"], context: [] } },
  "carved-ledge": { title: "नक्काशीदार मुंडेर", content: { observation: ["उनके पीछे कमर की ऊँचाई पर नक्काशीदार पट्टी वाली एक पत्थर की मुंडेर है।"], interpretation: ["मुंडेर छत को बगीचे से अलग करती है और उन्हें सुनते समय टिकने की जगह देती है।"], context: [] } },
  "red-wall": { title: "लाल दीवार", content: { observation: ["मुंडेर के नीचे, उनके पीछे गहरे लाल रंग की दीवार है।"], interpretation: ["लाल दीवार उनकी साड़ी के रंग को दोहराती है, जिससे वे अपने आसपास के महल में लगभग घुलमिल जाती हैं।"], context: [] } },
  "pedestal": { title: "आधार", content: { observation: ["मेहराबदार पैनलों वाला एक अष्टकोणीय पत्थर का आधार हंस को उनकी ऊँचाई पर थामे हुए है।"], interpretation: ["हंस को उनकी आँखों के स्तर तक उठाने से यह मुलाकात बराबरी की बातचीत जैसी लगती है।"], context: [] } },
  "quatrefoil": { title: "नक्काशीदार फूल पैनल", content: { observation: ["आधार के निचले भाग में चौकोर पैनलों पर चार पंखुड़ियों वाले फूल उकेरे गए हैं।"], interpretation: ["दोहराए गए नक्काशीदार फूल सादे पत्थर में लय और बारीकी जोड़ते हैं।"], context: [] } },
  "steps": { title: "पत्थर की सीढ़ियाँ", content: { observation: ["वे हल्के रंग की पत्थर की सीढ़ियों पर खड़ी हैं जो पानी की ओर नीचे जाती हैं। सबसे निचली सीढ़ी पर कमल का एक पत्ता पड़ा है।"], interpretation: ["सीढ़ियाँ नज़र को नीचे और महल से बाहर बगीचे और तालाब की ओर ले जाती हैं।"], context: [] } },
  "pond": { title: "तालाब और कमल की कलियाँ", content: { observation: ["नीचे दाईं ओर, तैरते पत्तों के बीच तालाब के गहरे पानी से गुलाबी कमल की कलियाँ उठती हैं।"], interpretation: ["बंद कमल की कलियों को किसी खिलने वाली चीज़ के रूप में पढ़ा जा सकता है, उस भावना की तरह जो अभी कही नहीं गई।"], context: [] } },
  "garden": { title: "बगीचा और पेड़", content: { observation: ["छत के पीछे, लाल, भूरे और हरे रंग के पेड़ पृष्ठभूमि भरते हैं, जिन्हें कोमलता से चित्रित किया गया है।"], interpretation: ["शांत बगीचा इस दृश्य को एक निजी, शांत माहौल देता है, मानो यह बातचीत महल की बाकी हलचल से दूर हो रही हो।"], context: [] } },
  "signature": { title: "चित्रकार के हस्ताक्षर", content: { observation: ["नीचे बाएँ कोने में चित्रकार के हस्ताक्षर और एक तारीख़ छोटे अक्षरों में लिखी है।"], interpretation: ["इतने छोटे हस्ताक्षर दृश्य से ध्यान नहीं खींचते; वे चुपचाप बताते हैं कि चित्र किसने और कब बनाया।"], context: [] } },
};

/** The region with its title and content in the chosen language. Geometry is unchanged. */
export function localizeRegion(region: Region, lang: Lang): Region {
  if (lang === 'en') return region;
  const hi = HI[region.id];
  return hi ? { ...region, title: hi.title, content: hi.content } : region;
}
