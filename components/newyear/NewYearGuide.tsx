"use client";

import Link from "@/components/LocalizedLink";
import { SafeImage as Image } from "@/components/shared/SafeImage";
import { ArrowRight, Lightbulb, MapPin, PartyPopper, Star } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { NEW_YEAR_CITIES, NEW_YEAR_FAQ } from "@/constants/newYear";
import type { PlaceCard } from "@/lib/places";

type Props = {
  year: number;
  /** Hero photo per city id (see lib/newYear.ts). */
  images: Record<string, string>;
  places: PlaceCard[];
  placesHi: PlaceCard[];
};

export default function NewYearGuide({ year, images, places, placesHi }: Props) {
  const { language } = useLanguage();
  const isHi = language === "hi";
  const lang = isHi ? "hi" : "en";
  const list = isHi ? placesHi : places;
  const bySlug = new Map(list.map((p) => [p.slug, p]));

  const t = {
    badge: isHi ? `नया साल ${year}` : `New Year ${year}`,
    h1: isHi
      ? `राजस्थान में नया साल ${year}: जश्न मनाने की सबसे अच्छी जगहें`
      : `New Year ${year} in Rajasthan: Best Places to Celebrate`,
    intro: isHi
      ? "नए साल का जश्न किलों की रोशनी में, झील किनारे, रेगिस्तान के कैंप में, ठंडे हिल स्टेशन पर, पवित्र घाटों पर या जंगल सफारी में: राजस्थान में हर तरह के यात्री के लिए कुछ खास है, चाहे 31 दिसंबर की पार्टी हो या क्रिसमस से नए साल तक की पूरी छुट्टी। दिसंबर और जनवरी राजस्थान घूमने का सबसे अच्छा मौसम है, इसलिए यह पीक सीज़न भी होता है। नीचे अपनी पसंद की जगह चुनें और समय रहते बुकिंग करें।"
      : "Celebrate under lit-up forts, by a lake, in a desert camp, at a cold hill station, on sacred ghats or on a jungle safari: Rajasthan has a New Year for every kind of traveller, whether you want a 31st December party or a full Christmas-to-New Year holiday. December and January bring the state's best weather, which also makes it peak season. Pick your style below and book in time.",
    jump: isHi ? "सीधे जाएं:" : "Jump to:",
    tips: isHi ? "यात्रा टिप्स" : "Travel tips",
    view: isHi ? "पूरी जानकारी" : "View details",
    faq: isHi ? "अक्सर पूछे जाने वाले सवाल" : "Frequently Asked Questions",
    ctaTitle: isHi ? "अपनी न्यू ईयर ट्रिप प्लान करें" : "Plan Your New Year Trip",
    ctaText: isHi
      ? "हमारे ट्रिप प्लानर से दिन-ब-दिन का कार्यक्रम बनाएं।"
      : "Build a day-by-day itinerary with our trip planner.",
    ctaButton: isHi ? "ट्रिप प्लानर खोलें" : "Open Trip Planner",
  };

  return (
    <article>
      {/* Hero */}
      <header className="relative overflow-hidden bg-gradient-to-b from-[#0b1026] via-[#1a1240] to-[#2a0f2e] pt-32 pb-16">
        <span
          aria-hidden="true"
          className="pointer-events-none select-none absolute right-4 top-20 font-playfair font-black text-[8rem] md:text-[14rem] leading-none text-white/5"
        >
          {year}
        </span>
        <div className="relative max-w-5xl mx-auto px-4 text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gold-400/15 border border-gold-400/40 text-gold-300 text-sm font-semibold mb-5">
            <PartyPopper size={16} aria-hidden="true" /> {t.badge}
          </span>
          <h1 className="font-playfair text-4xl md:text-6xl font-bold text-white mb-6">{t.h1}</h1>
          <p className="text-white/80 text-lg max-w-3xl mx-auto">{t.intro}</p>

          {/* Jump menu */}
          <nav aria-label={t.jump} className="mt-10">
            <p className="text-white/60 text-sm mb-3">{t.jump}</p>
            <ul className="flex flex-wrap justify-center gap-2">
              {NEW_YEAR_CITIES.map((city) => (
                <li key={city.id}>
                  <a
                    href={`#${city.id}`}
                    className="inline-block rounded-full border border-white/25 bg-white/5 px-4 py-2 text-sm text-white hover:bg-gold-400 hover:text-gray-950 hover:border-gold-400 transition-colors"
                  >
                    {city.title[lang]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      {/* City sections */}
      <div className="bg-white dark:bg-gray-950">
        {NEW_YEAR_CITIES.map((city, idx) => {
          const cityPlaces = city.places.flatMap((s) => bySlug.get(s) ?? []);
          const image = images[city.id];
          return (
            <section
              key={city.id}
              id={city.id}
              aria-labelledby={`${city.id}-heading`}
              className={`scroll-mt-24 py-16 ${idx % 2 ? "bg-gold-50/60 dark:bg-gray-900" : ""}`}
            >
              <div className="max-w-6xl mx-auto px-4">
                <div className="grid gap-8 lg:grid-cols-2 lg:items-center mb-10">
                  <div>
                    <h2
                      id={`${city.id}-heading`}
                      className="font-playfair text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4"
                    >
                      {city.title[lang]}
                    </h2>
                    <p className="text-gray-700 dark:text-gray-300 text-lg mb-6">{city.intro[lang]}</p>
                    <div className="rounded-2xl border border-gold-200 dark:border-gray-700 bg-gold-50 dark:bg-gray-800/60 p-5">
                      <p className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white mb-3">
                        <Lightbulb size={18} className="text-gold-600" aria-hidden="true" /> {t.tips}
                      </p>
                      <ul className="list-disc pl-5 space-y-1.5 text-gray-700 dark:text-gray-300">
                        {city.tips.map((tip) => (
                          <li key={tip.en}>{tip[lang]}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {image && (
                    <div className="relative h-64 md:h-80 overflow-hidden rounded-3xl shadow-xl">
                      <Image
                        src={image}
                        alt={city.title[lang]}
                        fill
                        sizes="(max-width: 1024px) 100vw, 50vw"
                        className="object-cover"
                        priority={idx === 0}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
                  {cityPlaces.map((place) => (
                    <Link
                      key={place.slug}
                      href={`/places/${place.slug}`}
                      className="group flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all"
                    >
                      <div className="relative h-40 w-full overflow-hidden">
                        {place.images[0] && (
                          <Image
                            src={place.images[0]}
                            alt={`${place.name}, ${place.city}`}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                            className="object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                        )}
                        <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-white/90 dark:bg-gray-900/80 px-2 py-0.5 text-xs font-semibold text-gray-900 dark:text-white">
                          <Star size={12} className="fill-gold-400 text-gold-400" aria-hidden="true" /> {place.rating}
                        </span>
                      </div>
                      <div className="p-4 flex flex-col grow">
                        <h3 className="font-playfair text-lg font-bold text-gray-900 dark:text-white mb-1">{place.name}</h3>
                        <p className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 mb-2">
                          <MapPin size={14} aria-hidden="true" /> {place.city}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2 mb-3 grow">{place.description}</p>
                        <span className="text-gold-700 dark:text-gold-400 text-sm font-semibold flex items-center gap-1 group-hover:gap-2 transition-all">
                          {t.view} <ArrowRight size={14} aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                <Link
                  href={`/places?city=${encodeURIComponent(city.filterCity)}`}
                  className="inline-flex items-center gap-2 font-semibold text-gold-700 dark:text-gold-400 hover:gap-3 transition-all"
                >
                  {city.exploreLabel[lang]} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </section>
          );
        })}
      </div>

      {/* FAQ */}
      <section aria-labelledby="new-year-faq" className="py-16 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-3xl mx-auto px-4">
          <h2 id="new-year-faq" className="font-playfair text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            {t.faq}
          </h2>
          <div className="space-y-3">
            {NEW_YEAR_FAQ.map((item, i) => (
              <details
                key={item.q.en}
                open={i === 0}
                className="group rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5"
              >
                <summary className="cursor-pointer list-none font-semibold text-gray-900 dark:text-white flex justify-between gap-4">
                  {item.q[lang]}
                  <span aria-hidden="true" className="text-gold-600 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-gray-700 dark:text-gray-300">{item.a[lang]}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-gradient-to-r from-gold-500 to-gold-600">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="font-playfair text-3xl md:text-4xl font-bold text-white mb-3">{t.ctaTitle}</h2>
          <p className="text-white/85 text-lg mb-8">{t.ctaText}</p>
          <Link
            href="/plan-trip"
            className="inline-flex items-center gap-2 bg-white text-gold-700 px-8 py-3 rounded-full font-bold hover:shadow-2xl hover:scale-105 transition-all"
          >
            {t.ctaButton} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </article>
  );
}
