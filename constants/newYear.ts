// New Year content: the home page section and the /new-year-in-rajasthan guide.
// Plain data (no "use client") so both server pages and client components can import it.

export const NEW_YEAR_PATH = "/new-year-in-rajasthan";

/**
 * The New Year a visitor is planning for: from March onwards that is next year's,
 * in January and February it is the one just celebrated. Uses India time.
 */
export function upcomingNewYear(now: Date): number {
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const year = ist.getUTCFullYear();
    return ist.getUTCMonth() >= 2 ? year + 1 : year;
}

/** The home page section shows from 1 December to 15 January (India time); null outside it. */
export function newYearSeason(now: Date): number | null {
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const month = ist.getUTCMonth(); // 0 = Jan, 11 = Dec
    if (month === 11) return ist.getUTCFullYear() + 1;
    if (month === 0 && ist.getUTCDate() <= 15) return ist.getUTCFullYear();
    return null;
}

type Text = { en: string; hi: string };

export type NewYearCity = {
    /** In-page anchor, e.g. #jaipur */
    id: string;
    /** Link text used in the jump menu and as the section heading */
    title: Text;
    /** One line for the home page card */
    teaser: Text;
    /**
     * Optional card photo, e.g. "/new-year/jaipur.webp" (file in public/new-year/).
     * Without it the card uses the first place's photo.
     */
    image?: string;
    intro: Text;
    tips: Text[];
    /** Existing place pages shown as cards */
    places: string[];
    /** City value understood by the /places?city= filter */
    filterCity: string;
    exploreLabel: Text;
};

export const NEW_YEAR_CITIES: NewYearCity[] = [
    {
        id: "jaipur",
        title: { en: "New Year in Jaipur", hi: "जयपुर में नया साल" },
        teaser: { en: "Sunset at Nahargarh, city lights and rooftop parties", hi: "नाहरगढ़ का सूर्यास्त, जगमगाता शहर और रूफटॉप पार्टियां" },
        intro: {
            en: "Jaipur is Rajasthan's busiest New Year destination, with heritage hotels, rooftop restaurants and illuminated forts. Watch the last sunset of the year from Nahargarh Fort and see the Pink City light up below, then start the new year early at Amber Fort before the crowds arrive. For a 31st December party, many hotels, clubs and rooftop restaurants in Jaipur host New Year's Eve events.",
            hi: "जयपुर राजस्थान में नए साल का सबसे लोकप्रिय शहर है, जहां हेरिटेज होटल, रूफटॉप रेस्टोरेंट और रोशनी से सजे किले हैं। साल का आखिरी सूर्यास्त नाहरगढ़ किले से देखें और नीचे जगमगाता गुलाबी शहर निहारें, फिर नए साल की सुबह भीड़ से पहले आमेर किला घूमें। 31 दिसंबर की पार्टी के लिए जयपुर के कई होटल, क्लब और रूफटॉप रेस्टोरेंट न्यू ईयर ईव इवेंट रखते हैं।",
        },
        tips: [
            {
                en: "Compare New Year's Eve party passes early; the best venues sell out in the last week of December.",
                hi: "न्यू ईयर ईव पार्टी पास पहले से देखें, अच्छी जगहें दिसंबर के आखिरी हफ्ते में भर जाती हैं।",
            },
            {
                en: "Nahargarh gets very crowded on the evening of 31 December, so reach early.",
                hi: "31 दिसंबर की शाम नाहरगढ़ पर बहुत भीड़ होती है, इसलिए जल्दी पहुंचें।",
            },
            {
                en: "Hotel rates rise in the last week of December; book early.",
                hi: "दिसंबर के आखिरी हफ्ते में होटल महंगे हो जाते हैं, पहले से बुक करें।",
            },
            {
                en: "Winter nights are cold, so carry a warm jacket.",
                hi: "सर्दियों की रातें ठंडी होती हैं, गर्म जैकेट साथ रखें।",
            },
        ],
        places: ["nahargarh-fort", "amber-fort", "hawa-mahal", "jal-mahal"],
        filterCity: "Jaipur",
        exploreLabel: { en: "All places to visit in Jaipur", hi: "जयपुर के सभी पर्यटन स्थल" },
    },
    {
        id: "udaipur",
        title: { en: "New Year in Udaipur", hi: "उदयपुर में नया साल" },
        teaser: { en: "Sunset boat rides and lakeside evenings", hi: "सूर्यास्त में नाव की सवारी और झील किनारे की शामें" },
        intro: {
            en: "The City of Lakes is a favourite New Year getaway for couples, honeymooners and families. Take a sunset boat ride on Lake Pichola, spend the evening by Fateh Sagar Lake, and watch the city from the hilltop Sajjangarh (Monsoon) Palace. Lakeside hotels and restaurants make it one of the most romantic places in Rajasthan to welcome the new year.",
            hi: "झीलों का शहर उदयपुर नए साल पर कपल्स, हनीमून पर आए जोड़ों और परिवारों की पसंदीदा जगह है। पिछोला झील में सूर्यास्त के समय नाव की सवारी करें, शाम फतेह सागर झील के किनारे बिताएं और पहाड़ी पर बने सज्जनगढ़ (मानसून) पैलेस से शहर का नज़ारा देखें। झील किनारे के होटल और रेस्टोरेंट इसे नए साल के स्वागत के लिए राजस्थान की सबसे रोमांटिक जगहों में से एक बनाते हैं।",
        },
        tips: [
            {
                en: "Sunset boat rides on Lake Pichola are the most popular; book them in advance.",
                hi: "पिछोला झील की सूर्यास्त नाव सवारी सबसे लोकप्रिय है, इसे पहले से बुक करें।",
            },
            {
                en: "Lake-view hotels fill up first for 31 December.",
                hi: "31 दिसंबर के लिए झील किनारे के होटल सबसे पहले भर जाते हैं।",
            },
        ],
        places: ["lake-pichola", "city-palace-udaipur", "fateh-sagar-lake", "sajjangarh-palace"],
        filterCity: "Udaipur",
        exploreLabel: { en: "All places to visit in Udaipur", hi: "उदयपुर के सभी पर्यटन स्थल" },
    },
    {
        id: "jaisalmer",
        title: { en: "Desert New Year Experience", hi: "रेगिस्तान में नए साल का अनुभव" },
        teaser: { en: "Desert camps with bonfire, folk music and dance", hi: "अलाव, लोक संगीत और नृत्य के साथ डेजर्ट कैंप" },
        intro: {
            en: "For something different, spend New Year's Eve in a desert camp at the Sam or Khuri sand dunes near Jaisalmer. Many camps offer New Year packages with camel rides, a bonfire, folk music and dance. On 1 January, explore the golden Jaisalmer Fort and Gadisar Lake.",
            hi: "कुछ अलग अनुभव के लिए नए साल की शाम जैसलमेर के पास सम या खुड़ी के रेत के टीलों पर डेजर्ट कैंप में बिताएं। कई कैंप ऊंट सवारी, अलाव, लोक संगीत और नृत्य के साथ न्यू ईयर पैकेज देते हैं। 1 जनवरी को सुनहरा जैसलमेर किला और गड़ीसर झील घूमें।",
        },
        tips: [
            {
                en: "Late December is peak season for desert camps; book your package early.",
                hi: "दिसंबर का आखिरी हफ्ता डेजर्ट कैंप का पीक सीज़न है, पैकेज जल्दी बुक करें।",
            },
            {
                en: "Desert nights can get close to freezing, so pack heavy woollens.",
                hi: "रेगिस्तान की रातें बहुत ठंडी हो सकती हैं, भारी ऊनी कपड़े साथ रखें।",
            },
        ],
        places: ["sam-sand-dunes", "jaisalmer-fort", "khuri-sand-dunes", "gadisar-lake"],
        filterCity: "Jaisalmer",
        exploreLabel: { en: "All places to visit in Jaisalmer", hi: "जैसलमेर के सभी पर्यटन स्थल" },
    },
    {
        id: "mount-abu",
        title: { en: "Winter Holiday in Mount Abu", hi: "माउंट आबू में सर्दियों की छुट्टियां" },
        teaser: { en: "The coldest, cosiest winter in Rajasthan", hi: "राजस्थान की सबसे ठंडी और सुकून भरी सर्दियां" },
        intro: {
            en: "Rajasthan's only hill station is also its coldest place in winter, and night temperatures can drop below freezing. Go boating on Nakki Lake, drive up to Guru Shikhar, the highest peak in Rajasthan, and visit the marble Dilwara Temples.",
            hi: "राजस्थान का इकलौता हिल स्टेशन सर्दियों में राज्य की सबसे ठंडी जगह भी है, जहां रात का तापमान शून्य से नीचे जा सकता है। नक्की झील में बोटिंग करें, राजस्थान की सबसे ऊंची चोटी गुरु शिखर तक जाएं और संगमरमर के दिलवाड़ा मंदिर देखें।",
        },
        tips: [
            {
                en: "Pack your warmest clothes; mornings and nights are very cold.",
                hi: "सबसे गर्म कपड़े साथ रखें, सुबह और रात बहुत ठंडी होती हैं।",
            },
            {
                en: "Dilwara Temples have fixed visiting hours; check them on the temple's page before you go.",
                hi: "दिलवाड़ा मंदिर के दर्शन का समय तय है, जाने से पहले मंदिर के पेज पर समय देख लें।",
            },
        ],
        places: ["nakki-lake", "guru-shikhar-peak", "dilwara-temples", "achalgarh-fort"],
        filterCity: "Mount Abu",
        exploreLabel: { en: "All places to visit in Mount Abu", hi: "माउंट आबू के सभी पर्यटन स्थल" },
    },
    {
        id: "pushkar",
        title: { en: "New Year Trip in Pushkar", hi: "पुष्कर में नए साल की यात्रा" },
        teaser: { en: "A calm, spiritual first sunrise of the year", hi: "शांति और आध्यात्म के साथ साल का पहला सूर्योदय" },
        intro: {
            en: "Pushkar suits travellers who want a calm, spiritual start to the year. Join the evening aarti at the ghats of the sacred Pushkar Lake, visit the Brahma Temple, and climb to the hilltop Savitri Temple for the first sunrise of the year.",
            hi: "पुष्कर उन यात्रियों के लिए है जो साल की शुरुआत शांति और आध्यात्म के साथ करना चाहते हैं। पवित्र पुष्कर झील के घाटों पर शाम की आरती में शामिल हों, ब्रह्मा मंदिर के दर्शन करें और साल का पहला सूर्योदय देखने पहाड़ी पर बने सावित्री मंदिर तक जाएं।",
        },
        tips: [
            {
                en: "Pushkar is a holy town: alcohol and non-vegetarian food are not served here.",
                hi: "पुष्कर एक तीर्थ नगरी है: यहां शराब और मांसाहारी भोजन नहीं मिलता।",
            },
            {
                en: "Dress modestly at the ghats and temples.",
                hi: "घाटों और मंदिरों में शालीन कपड़े पहनें।",
            },
        ],
        places: ["pushkar-lake-brahma-temple", "savitri-temple"],
        filterCity: "Pushkar",
        exploreLabel: { en: "All places to visit in Pushkar", hi: "पुष्कर के सभी पर्यटन स्थल" },
    },
    {
        id: "ranthambore",
        title: { en: "Wildlife Winter Trip", hi: "सर्दियों में वाइल्डलाइफ ट्रिप" },
        teaser: { en: "Start the year with a tiger safari", hi: "टाइगर सफारी के साथ साल की शुरुआत" },
        intro: {
            en: "Begin the year with a tiger safari in Ranthambore National Park near Sawai Madhopur. Winter is a pleasant time for safaris, and the historic Ranthambore Fort and Trinetra Ganesh Temple stand inside the reserve.",
            hi: "साल की शुरुआत सवाई माधोपुर के पास रणथंभौर नेशनल पार्क में टाइगर सफारी से करें। सर्दियां सफारी के लिए सुहावना समय है, और ऐतिहासिक रणथंभौर किला व त्रिनेत्र गणेश मंदिर भी रिज़र्व के अंदर ही हैं।",
        },
        tips: [
            {
                en: "Safari seats for late December and early January sell out; book through the official booking portal well in advance.",
                hi: "दिसंबर के आखिर और जनवरी की शुरुआत की सफारी सीटें जल्दी भर जाती हैं, आधिकारिक पोर्टल से काफी पहले बुक करें।",
            },
            {
                en: "Morning safaris in an open vehicle are very cold; carry a jacket, cap and gloves.",
                hi: "खुली गाड़ी में सुबह की सफारी बहुत ठंडी होती है, जैकेट, टोपी और दस्ताने साथ रखें।",
            },
        ],
        places: ["ranthambore-national-park", "ranthambore-fort", "trinetra-ganesh-temple"],
        filterCity: "Sawai Madhopur",
        exploreLabel: { en: "All places to visit in Ranthambore", hi: "रणथंभौर के सभी पर्यटन स्थल" },
    },
];

export const NEW_YEAR_FAQ: { q: Text; a: Text }[] = [
    {
        q: {
            en: "Which is the best place to celebrate New Year in Rajasthan?",
            hi: "राजस्थान में नया साल मनाने के लिए सबसे अच्छी जगह कौन सी है?",
        },
        a: {
            en: "It depends on the kind of trip you want. Jaipur and Udaipur are best for parties and city celebrations, Jaisalmer for a desert camp, Mount Abu for cold hill-station weather, Pushkar for a peaceful spiritual start, and Ranthambore for a wildlife safari.",
            hi: "यह आपकी यात्रा के तरीके पर निर्भर है। पार्टी और शहर के जश्न के लिए जयपुर और उदयपुर, डेजर्ट कैंप के लिए जैसलमेर, ठंडे हिल स्टेशन के लिए माउंट आबू, शांत और आध्यात्मिक शुरुआत के लिए पुष्कर, और वाइल्डलाइफ सफारी के लिए रणथंभौर सबसे अच्छे हैं।",
        },
    },
    {
        q: {
            en: "What is the weather like in Rajasthan at New Year?",
            hi: "नए साल पर राजस्थान का मौसम कैसा रहता है?",
        },
        a: {
            en: "Days are usually pleasant and sunny, while nights are cold in most cities. The desert around Jaisalmer and the hill station of Mount Abu get much colder at night and can approach freezing, so pack warm clothes.",
            hi: "दिन आमतौर पर सुहावने और धूप वाले होते हैं, जबकि ज़्यादातर शहरों में रातें ठंडी होती हैं। जैसलमेर के रेगिस्तान और माउंट आबू में रातें और भी ठंडी होती हैं और तापमान शून्य के करीब जा सकता है, इसलिए गर्म कपड़े ज़रूर रखें।",
        },
    },
    {
        q: {
            en: "How early should I book a New Year trip to Rajasthan?",
            hi: "राजस्थान की न्यू ईयर ट्रिप कितने पहले बुक करनी चाहिए?",
        },
        a: {
            en: "As early as you can. The last week of December is peak season, when hotels, desert camps and Ranthambore safaris fill up and prices rise.",
            hi: "जितना जल्दी हो सके। दिसंबर का आखिरी हफ्ता पीक सीज़न होता है, जब होटल, डेजर्ट कैंप और रणथंभौर सफारी भर जाते हैं और कीमतें बढ़ जाती हैं।",
        },
    },
    {
        q: {
            en: "Is Rajasthan good for a New Year trip with family?",
            hi: "क्या परिवार के साथ नए साल की यात्रा के लिए राजस्थान अच्छा है?",
        },
        a: {
            en: "Yes. Forts and palaces, lake boat rides, camel rides and wildlife safaris suit all ages. When booking a desert camp or hotel for 31 December, check whether its New Year programme is family-friendly.",
            hi: "हां। किले और महल, झील में नाव की सवारी, ऊंट सवारी और वाइल्डलाइफ सफारी हर उम्र के लिए हैं। 31 दिसंबर के लिए डेजर्ट कैंप या होटल बुक करते समय देख लें कि उसका न्यू ईयर प्रोग्राम परिवार के लिए उपयुक्त है या नहीं।",
        },
    },
    {
        q: {
            en: "Where should I go in Rajasthan for the Christmas and New Year week?",
            hi: "क्रिसमस और नए साल वाले हफ्ते में राजस्थान में कहां जाएं?",
        },
        a: {
            en: "The week from Christmas (25 December) to 1 January is the busiest travel time of the year, so plan a short circuit instead of one city. Popular combinations are Jaipur and Udaipur, or Jaipur and Jaisalmer with a desert camp. Spend 31 December wherever you most want to celebrate, and book that stay first.",
            hi: "क्रिसमस (25 दिसंबर) से 1 जनवरी तक का हफ्ता साल का सबसे व्यस्त यात्रा समय होता है, इसलिए एक शहर की जगह छोटा सर्किट प्लान करें। जयपुर और उदयपुर, या डेजर्ट कैंप के साथ जयपुर और जैसलमेर लोकप्रिय कॉम्बिनेशन हैं। 31 दिसंबर उस जगह बिताएं जहां आप सबसे ज़्यादा जश्न मनाना चाहते हैं, और वहां की बुकिंग सबसे पहले करें।",
        },
    },
    {
        q: {
            en: "Which is the best place for a 31st December party in Rajasthan?",
            hi: "राजस्थान में 31 दिसंबर की पार्टी के लिए सबसे अच्छी जगह कौन सी है?",
        },
        a: {
            en: "Jaipur and Udaipur have the widest choice of New Year's Eve parties at hotels, clubs and rooftop restaurants. For a different kind of celebration, desert camps near Jaisalmer host bonfire nights with folk music and dance.",
            hi: "जयपुर और उदयपुर में होटल, क्लब और रूफटॉप रेस्टोरेंट में न्यू ईयर ईव पार्टियों के सबसे ज़्यादा विकल्प हैं। कुछ अलग जश्न के लिए जैसलमेर के पास के डेजर्ट कैंप में लोक संगीत और नृत्य के साथ अलाव वाली रातें होती हैं।",
        },
    },
    {
        q: {
            en: "Is Udaipur good for a New Year trip for couples or a honeymoon?",
            hi: "क्या कपल्स या हनीमून के लिए नए साल पर उदयपुर अच्छा है?",
        },
        a: {
            en: "Yes. Udaipur is one of the most romantic places in Rajasthan, with sunset boat rides on Lake Pichola, lakeside dinners and views from Sajjangarh Palace. Lake-view rooms are in high demand for 31 December, so book early.",
            hi: "हां। उदयपुर राजस्थान की सबसे रोमांटिक जगहों में से एक है, जहां पिछोला झील में सूर्यास्त की नाव सवारी, झील किनारे डिनर और सज्जनगढ़ पैलेस से शानदार नज़ारे हैं। 31 दिसंबर के लिए झील की ओर वाले कमरों की भारी मांग रहती है, इसलिए जल्दी बुक करें।",
        },
    },
    {
        q: {
            en: "Which Rajasthan places are closest for a New Year trip from Delhi or Ahmedabad?",
            hi: "दिल्ली या अहमदाबाद से नए साल की ट्रिप के लिए राजस्थान की सबसे नज़दीकी जगहें कौन सी हैं?",
        },
        a: {
            en: "From Delhi, Jaipur is the easiest choice: about 280 km, roughly 5 to 6 hours by road, and well connected by train and flights. From Ahmedabad, Mount Abu (about 220 km) and Udaipur (about 260 km) are the closest. Roads and trains are busy in the last week of December, so book tickets early.",
            hi: "दिल्ली से जयपुर सबसे आसान विकल्प है: लगभग 280 किमी, सड़क से करीब 5 से 6 घंटे, और ट्रेन व फ्लाइट से अच्छी तरह जुड़ा हुआ। अहमदाबाद से माउंट आबू (लगभग 220 किमी) और उदयपुर (लगभग 260 किमी) सबसे नज़दीक हैं। दिसंबर के आखिरी हफ्ते में सड़कों और ट्रेनों में भीड़ रहती है, इसलिए टिकट जल्दी बुक करें।",
        },
    },
    {
        q: {
            en: "Can I have a New Year party in Pushkar?",
            hi: "क्या पुष्कर में न्यू ईयर पार्टी कर सकते हैं?",
        },
        a: {
            en: "Pushkar is a holy town where alcohol and non-vegetarian food are not served, so it is better for a quiet celebration. For parties, choose Jaipur, Udaipur or a desert camp in Jaisalmer.",
            hi: "पुष्कर एक तीर्थ नगरी है जहां शराब और मांसाहारी भोजन नहीं मिलता, इसलिए यह शांत जश्न के लिए बेहतर है। पार्टी के लिए जयपुर, उदयपुर या जैसलमेर का डेजर्ट कैंप चुनें।",
        },
    },
];
