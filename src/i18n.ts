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
  face: {
    title: 'दमयंती का चेहरा',
    content: {
      observation: [
        'दमयंती अपना सिर झुकाए हुए हैं और अपना गाल उँगलियों पर टिकाए हुए हैं। उनकी आँखें आधार पर खड़े हंस की ओर हैं।',
        'उनके काले बाल पीछे की ओर बँधे हैं और उनमें एक गुलाबी फूल लगा है।',
      ],
      interpretation: [
        'उनका टिका हुआ सिर और झुकी हुई आँखें शांत होकर सुनने जैसी लगती हैं, या ऐसा लगता है जैसे वे जो सुन रही हैं, उसी में खोई हुई हैं।',
      ],
      context: [{ text: 'रवि वर्मा ने दमयंती को एक से अधिक बार चित्रित किया, जिसमें उनके जीवन को एक युवा कन्या से लेकर एक विवाहित स्त्री तक दिखाया गया।', source: GAC }],
    },
  },
  gesture: {
    title: 'उनका हाथ और मुद्रा',
    content: {
      observation: ['एक हाथ उनके गाल तक उठा हुआ है। उनकी दूसरी बाँह पत्थर की मुंडेर पर टिकी है, और उनके हाथ उस किनारे के पास हैं जहाँ हंस खड़ा है।'],
      interpretation: ['गाल पर रखा हाथ अक्सर विचार या लालसा की मुद्रा माना जाता है। मुंडेर पर झुकने से वे हंस के और पास आ जाती हैं, मानो ध्यान से सुन रही हों।'],
      context: [],
    },
  },
  jewellery: {
    title: 'आभूषण',
    content: {
      observation: ['उनके गले में मोतियों की एक लंबी माला है। वे कानों में बालियाँ, दोनों कलाइयों में चूड़ियाँ और नंगे पैर में पायल पहने हुए हैं।'],
      interpretation: ['आभूषण सुंदर हैं, पर भारी नहीं। ये उनके राजसी दर्जे की ओर संकेत कर सकते हैं, बिना उनके चेहरे और हंस से ध्यान हटाए।'],
      context: [],
    },
  },
  sari: {
    title: 'साड़ी',
    content: {
      observation: ['वे गुलाबी ब्लाउज़ के ऊपर सुनहरे किनारे वाली गहरे लाल रंग की साड़ी पहने हुए हैं। किनारा उनके शरीर पर तिरछा जाता है और कपड़ा सिलवटों में उनके पैरों तक गिरता है।'],
      interpretation: ['गहरा लाल रंग उन्हें वह पहली चीज़ बना देता है जिस पर कई दर्शकों की नज़र जाती है। कुछ लोग इस रंग को भावना या लालसा का संकेत मानते हैं।'],
      context: [],
    },
  },
  hamsa: {
    title: 'हंस',
    content: {
      observation: ['आधार के ऊपर एक बड़े हरे पत्ते पर एक सफ़ेद हंस खड़ा है। उसकी गर्दन मुड़ी हुई है, सिर दमयंती की ओर है और पंख थोड़े उठे हुए हैं।'],
      interpretation: ['हंस उनकी ओर ऐसे झुका है मानो बात कर रहा हो। आप इस चित्र को उस क्षण के रूप में देख सकते हैं जब संदेश पहुँचाया जा रहा है।'],
      context: [
        {
          text: 'महाभारत में राजा नल सुनहरे पंखों वाले एक हंस को पकड़ते हैं। हंस वादा करता है कि वह दमयंती से उनके बारे में बात करेगा, दमयंती के नगर तक उड़कर जाता है, और मनुष्य की वाणी में उन्हें नल के बारे में बताता है।',
          source: MB,
        },
      ],
    },
  },
  architecture: {
    title: 'स्तंभ और आधार',
    content: {
      observation: ['उनके पीछे एक ऊँचा, धारीदार स्तंभ है जिसके आधार पर पंखुड़ियों जैसी नक्काशी है। दाईं ओर, नक्काशीदार पैनलों वाला एक अष्टकोणीय आधार हंस को थामे हुए है। वे हल्के रंग की पत्थर की सीढ़ियों पर खड़ी हैं।'],
      interpretation: ['पत्थर की भारी आकृतियाँ दोनों ओर से दोनों पात्रों को घेरती हैं, जिससे दमयंती और हंस के बीच की खाली जगह चित्र का केंद्र बन जाती है।'],
      context: [],
    },
  },
  garden: {
    title: 'बगीचा और तालाब',
    content: {
      observation: ['छत के पीछे, लाल और भूरे रंग के पेड़ पृष्ठभूमि भरते हैं। नीचे दाईं ओर, एक तालाब से गुलाबी कमल की कलियाँ उठती हैं, और नीचे बाईं ओर सीढ़ी पर कमल का एक पत्ता पड़ा है।'],
      interpretation: ['शांत बगीचा इस दृश्य को एक निजी, शांत माहौल देता है, मानो यह बातचीत महल की बाकी हलचल से दूर हो रही हो।'],
      context: [],
    },
  },
};

/** The region with its title and content in the chosen language. Geometry is unchanged. */
export function localizeRegion(region: Region, lang: Lang): Region {
  if (lang === 'en') return region;
  const hi = HI[region.id];
  return hi ? { ...region, title: hi.title, content: hi.content } : region;
}
