"use client";

import { motion } from "framer-motion";
import Link from "@/components/LocalizedLink";
import { SafeImage as Image } from "@/components/shared/SafeImage";
import { ArrowRight, PartyPopper } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { NEW_YEAR_CITIES, NEW_YEAR_PATH } from "@/constants/newYear";

type Props = {
  year: number;
  /** Card photo per city id, resolved on the server (see app/page.tsx). */
  images: Record<string, string>;
};

/**
 * Round to 2 decimals: Node (server) and the browser can differ in the last digits of
 * Math.sin/cos, which makes SVG attributes mismatch during hydration.
 */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Gold firework bursts drawn in SVG, purely decorative. */
function Fireworks({ className }: { className?: string }) {
  const burst = (cx: number, cy: number, r: number, color: string) =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return (
        <line
          key={i}
          x1={r2(cx + Math.cos(a) * r * 0.35)}
          y1={r2(cy + Math.sin(a) * r * 0.35)}
          x2={r2(cx + Math.cos(a) * r)}
          y2={r2(cy + Math.sin(a) * r)}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
        />
      );
    });
  return (
    <svg viewBox="0 0 400 200" className={className} aria-hidden="true" focusable="false">
      <g opacity={0.9}>{burst(70, 70, 45, "#FBBF24")}</g>
      <g opacity={0.7}>{burst(330, 60, 35, "#FDE68A")}</g>
      <g opacity={0.5}>{burst(210, 150, 25, "#F59E0B")}</g>
      {[[30, 160], [120, 30], [280, 140], [370, 170], [250, 25]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2} fill="#FDE68A" />
      ))}
    </svg>
  );
}

export function NewYearSection({ year, images }: Props) {
  const { language } = useLanguage();
  const isHi = language === "hi";

  const t = {
    badge: isHi ? `नया साल ${year}` : `New Year ${year}`,
    title: isHi
      ? `राजस्थान में नया साल ${year} कहां मनाएं`
      : `Where to Celebrate New Year ${year} in Rajasthan`,
    intro: isHi
      ? "जयपुर के जगमगाते किले, उदयपुर की झीलें, जैसलमेर के डेजर्ट कैंप, माउंट आबू की ठंडी शामें, पुष्कर का शांत सूर्योदय या रणथंभौर की टाइगर सफारी। दिसंबर-जनवरी में राजस्थान घूमने का सबसे अच्छा मौसम होता है, इसलिए होटल और कैंप पहले से बुक करें।"
      : "Illuminated forts in Jaipur, lakes in Udaipur, desert camps in Jaisalmer, cold evenings in Mount Abu, a peaceful sunrise in Pushkar or a tiger safari in Ranthambore. December and January bring Rajasthan's best travel weather, so book hotels and camps early.",
    explore: isHi ? "और जानें" : "Explore",
    guide: isHi ? "पूरी न्यू ईयर गाइड पढ़ें" : "Read the Full New Year Guide",
    plan: isHi ? "यात्रा प्लान करें" : "Plan Your Trip",
  };

  return (
    <section
      id="new-year"
      aria-labelledby="new-year-heading"
      className="relative overflow-hidden py-20 bg-gradient-to-b from-[#0b1026] via-[#1a1240] to-[#2a0f2e]"
    >
      {/* Night-sky decoration */}
      <Fireworks className="pointer-events-none absolute -top-4 left-0 w-[420px] max-w-[70%] opacity-80" />
      <Fireworks className="pointer-events-none absolute bottom-0 right-0 w-[360px] max-w-[60%] opacity-50 rotate-180" />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute right-4 top-6 font-playfair font-black text-[7rem] md:text-[11rem] leading-none text-white/5"
      >
        {year}
      </span>

      <div className="relative max-w-7xl mx-auto px-4">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gold-400/15 border border-gold-400/40 text-gold-300 text-sm font-semibold mb-4">
            <PartyPopper size={16} aria-hidden="true" /> {t.badge}
          </span>
          <h2 id="new-year-heading" className="font-playfair text-3xl md:text-5xl font-bold text-white mb-4">
            {t.title}
          </h2>
          <p className="text-white/75 text-lg max-w-3xl mx-auto">{t.intro}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {NEW_YEAR_CITIES.map((city, idx) => {
            const title = isHi ? city.title.hi : city.title.en;
            const image = images[city.id];
            return (
              <motion.article
                key={city.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: Math.min(idx, 5) * 0.08 }}
                className="group relative h-72 overflow-hidden rounded-2xl border border-white/10 shadow-lg"
              >
                <Link href={`${NEW_YEAR_PATH}#${city.id}`} className="absolute inset-0 flex flex-col justify-end">
                  {image && (
                    <Image
                      src={image}
                      alt={title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                  {/* Festive glow on hover */}
                  <div className="absolute inset-0 bg-gold-400/0 group-hover:bg-gold-400/10 transition-colors" />
                  <div className="relative p-5">
                    <h3 className="font-playfair text-2xl font-bold text-white mb-1">{title}</h3>
                    <p className="text-white/80 text-sm mb-3">{isHi ? city.teaser.hi : city.teaser.en}</p>
                    <span className="inline-flex items-center gap-1 text-gold-300 text-sm font-semibold group-hover:gap-2 transition-all">
                      {t.explore} <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </motion.article>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href={NEW_YEAR_PATH}
            className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-gold-400 text-gray-950 font-semibold hover:bg-gold-300 hover:scale-105 transition-all"
          >
            {t.guide} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/plan-trip"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-full border border-white/40 text-white font-semibold hover:bg-white/10 transition-all"
          >
            {t.plan}
          </Link>
        </div>
      </div>
    </section>
  );
}
