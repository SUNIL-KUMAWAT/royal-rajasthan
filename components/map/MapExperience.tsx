"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    ArrowRight,
    Bookmark,
    Calendar,
    ChevronDown,
    Compass,
    List,
    MapPin,
    Minus,
    Moon,
    Navigation,
    Pause,
    Plane,
    Play,
    Plus,
    SkipBack,
    SkipForward,
    Sun,
    Sunset,
    RotateCcw,
    Route,
    Search,
    Star,
    Waypoints,
    X,
} from "lucide-react";
import Link from "@/components/LocalizedLink";
import { useLanguage } from "@/components/LanguageProvider";
import { CITY_COORDS, REGIONS } from "@/lib/map/geo";
import type { MapMarker, MapMode, MarkerGroup } from "@/lib/map/types";
import type { CameraInfo, ClusterInfo, OverlayStore, SceneCommand, SceneProps } from "./Scene";
import { GROUP_STYLE } from "./markerStyle";
import { Pin } from "./Pins";
import { TOURS, type MapTour } from "@/lib/map/tours";
import { phaseForHour, type SkyPhase } from "@/lib/map/sky";

/** A scene command without its nonce (distributes over the union). */
type CommandInput = SceneCommand extends infer C ? (C extends SceneCommand ? Omit<C, "nonce"> : never) : never;

const Scene = memo(dynamic<SceneProps>(() => import("./Scene"), { ssr: false }));

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

const T = {
    en: {
        modes: { places: "Places", festivals: "Festivals", shopping: "Shopping" },
        search: "Search cities, forts, lakes, festivals…",
        searchShort: "Search",
        list: "List view",
        all: "All",
        upcoming: "Upcoming",
        layers: "Layers",
        explore: "Explore",
        save: "Save",
        soon: "Coming soon",
        close: "Close",
        bestTime: "Best time to visit",
        when: "When",
        markets: "Markets",
        nearby: "Nearby",
        reset: "Reset view",
        north: "Face north",
        zoomIn: "Zoom in",
        zoomOut: "Zoom out",
        loading: "Entering Rajasthan",
        hint: "Drag to move · Scroll to zoom · Right-drag to turn · Click a place — your route is traced as you go",
        top: {
            places: "Top destinations",
            festivals: "Upcoming festivals",
            shopping: "Top shopping cities",
        },
        roads: "Roads",
        credit: "Roads & lakes © OpenStreetMap contributors · Imagery: NASA Blue Marble; Sentinel-2 cloudless 2016 by EOX (Copernicus data, CC BY 4.0) · Elevation: SRTM via AWS Terrain Tiles",
        hintTouch: "Drag to move · Pinch to zoom · Tap a place to trace your route",
        browse: "Browse as list",
        noWebgl: "Your browser can't show the 3D map. Browse every destination as a list below.",
        noResults: "No matches",
        city: "City",
        allIn: (n: number, mode: string) => `${n} ${mode}`,
        listTitle: {
            places: "All places",
            festivals: "All festivals",
            shopping: "Markets by district",
        },
        open: "Open page",
        route: "Your route",
        stops: (n: number) => `${n} stops`,
        clearRoute: "Clear route",
        from: (name: string) => `From ${name}`,
        tours: "Tours",
        toursTitle: "Guided tours",
        toursSub: "Sit back: the map flies you from stop to stop",
        tourMeta: (n: number, km: string) => `${n} stops · ${km}`,
        tourStep: (i: number, n: number) => `Stop ${i} of ${n}`,
        tourDone: "Tour complete",
        prev: "Previous stop",
        next: "Next stop",
        pause: "Pause",
        play: "Play",
        endTour: "End tour",
        sky: { auto: "Time of day: your local time", day: "Time of day: day", golden: "Time of day: golden hour", night: "Time of day: night" },
    },
    hi: {
        modes: { places: "स्थान", festivals: "त्यौहार", shopping: "खरीदारी" },
        search: "शहर, किले, झीलें, त्यौहार खोजें…",
        searchShort: "खोजें",
        list: "सूची",
        all: "सभी",
        upcoming: "आने वाले",
        layers: "परतें",
        explore: "देखें",
        save: "सेव",
        soon: "जल्द आ रहा है",
        close: "बंद करें",
        bestTime: "घूमने का सही समय",
        when: "कब",
        markets: "बाज़ार",
        nearby: "आस-पास",
        reset: "पूरा नक्शा",
        north: "उत्तर दिशा",
        zoomIn: "ज़ूम इन",
        zoomOut: "ज़ूम आउट",
        loading: "राजस्थान में प्रवेश",
        hint: "खींचें · स्क्रॉल से ज़ूम · राइट-ड्रैग से घुमाएँ · किसी स्थान पर क्लिक करें — आपका रास्ता बनता जाएगा",
        top: {
            places: "प्रमुख स्थल",
            festivals: "आने वाले त्यौहार",
            shopping: "प्रमुख खरीदारी शहर",
        },
        roads: "सड़कें",
        credit: "सड़कें व झीलें © OpenStreetMap योगदानकर्ता · चित्र: NASA Blue Marble; Sentinel-2 cloudless 2016, EOX (Copernicus डेटा, CC BY 4.0) · ऊँचाई: SRTM (AWS Terrain Tiles)",
        hintTouch: "खींचें · पिंच से ज़ूम · स्थान पर टैप करें, रास्ता बनता जाएगा",
        browse: "सूची में देखें",
        noWebgl: "आपका ब्राउज़र 3D नक्शा नहीं दिखा सकता। नीचे सूची में सभी स्थान देखें।",
        noResults: "कुछ नहीं मिला",
        city: "शहर",
        allIn: (n: number, mode: string) => `${n} ${mode}`,
        listTitle: {
            places: "सभी स्थान",
            festivals: "सभी त्यौहार",
            shopping: "ज़िलेवार बाज़ार",
        },
        open: "पेज खोलें",
        route: "आपका रास्ता",
        stops: (n: number) => `${n} पड़ाव`,
        clearRoute: "रास्ता हटाएँ",
        from: (name: string) => `${name} से`,
        tours: "टूर",
        toursTitle: "गाइडेड टूर",
        toursSub: "आराम से बैठिए: नक्शा आपको एक पड़ाव से दूसरे तक ले जाएगा",
        tourMeta: (n: number, km: string) => `${n} पड़ाव · ${km}`,
        tourStep: (i: number, n: number) => `पड़ाव ${i} / ${n}`,
        tourDone: "टूर पूरा हुआ",
        prev: "पिछला पड़ाव",
        next: "अगला पड़ाव",
        pause: "रोकें",
        play: "चलाएँ",
        endTour: "टूर बंद करें",
        sky: { auto: "समय: आपका स्थानीय समय", day: "समय: दिन", golden: "समय: सुनहरी शाम", night: "समय: रात" },
    },
};

type Copy = (typeof T)["en"];

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

const PLACE_GROUPS: MarkerGroup[] = ["heritage", "lake", "nature", "spiritual", "desert"];

function useToday() {
    const [today, setToday] = useState<Date | null>(null);
    useEffect(() => setToday(new Date()), []);
    return today;
}

function matchesFilter(m: MapMarker, filter: string, today: Date | null): boolean {
    if (filter === "all") return true;
    if (m.mode === "places") return m.group === filter;
    if (m.mode === "festivals") {
        if (filter === "upcoming") {
            if (!m.nextDate || !today) return false;
            const d = new Date(m.nextDate).getTime();
            const t = today.getTime() - 86400000;
            return d >= t && d <= t + 120 * 86400000;
        }
        return (m.month || "").toLowerCase().includes(filter.toLowerCase());
    }
    return true;
}

// ---------------------------------------------------------------------------
// Small hooks
// ---------------------------------------------------------------------------

function useMedia(query: string, initial = false) {
    const [match, setMatch] = useState(initial);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const on = () => setMatch(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, [query]);
    return match;
}

function formatKm(km: number) {
    return `${km < 10 ? Math.max(0.5, Math.round(km * 10) / 10) : Math.round(km)} km`;
}

function distanceKm(a: MapMarker, b: MapMarker) {
    const r = Math.PI / 180;
    const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r);
    const y = (b.lat - a.lat) * r;
    return Math.sqrt(x * x + y * y) * 6371;
}

// ---------------------------------------------------------------------------
// HUD pieces
// ---------------------------------------------------------------------------

const glass = "border border-white/10 bg-[#101722]/70 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.35)]";

/**
 * Motion for the HUD:
 *  rp-pin-in  pins drop onto the map with a small bounce (anchored at the pin's tip)
 *  rp-rise    content fades up into place (panels, cards), staggered with animation-delay
 */
const MOTION_CSS = `
@keyframes rp-pin-in {
  0% { opacity: 0; transform: translateY(-28px) scale(0.55); }
  60% { opacity: 1; transform: translateY(3px) scale(1.06); }
  80% { transform: translateY(-1px) scale(0.98); }
  100% { opacity: 1; transform: none; }
}
@keyframes rp-tour-fill { from { width: 0%; } to { width: 100%; } }
.rp-tour-fill { animation-name: rp-tour-fill; animation-timing-function: linear; animation-fill-mode: forwards; }
@keyframes rp-rise {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}
.rp-pin-in { transform-origin: 0 0; animation: rp-pin-in 0.62s cubic-bezier(0.22, 1, 0.36, 1) both; }
.rp-rise, .rp-stagger > * { animation: rp-rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }
.rp-stagger > :nth-child(1) { animation-delay: 140ms; }
.rp-stagger > :nth-child(2) { animation-delay: 200ms; }
.rp-stagger > :nth-child(3) { animation-delay: 260ms; }
.rp-stagger > :nth-child(4) { animation-delay: 320ms; }
.rp-stagger > :nth-child(5) { animation-delay: 380ms; }
.rp-stagger > :nth-child(n+6) { animation-delay: 440ms; }
@media (prefers-reduced-motion: reduce) { .rp-pin-in, .rp-rise, .rp-stagger > * { animation: none; } }
`;

/** Inline delay for the n-th item of a staggered entrance. */
const stagger = (i: number, step = 55, base = 0) => ({ animationDelay: `${base + i * step}ms` });

/** Heading tape: the compass points slide under a fixed marker as the map turns. */
function CompassTape({ heading }: { heading: number }) {
    const ppd = 2.2; // px per degree
    const width = 300;
    const ticks = useMemo(() => {
        const out: { deg: number; label?: string }[] = [];
        const names: Record<number, string> = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
        for (let d = -180; d <= 540; d += 15) out.push({ deg: d, label: names[((d % 360) + 360) % 360] });
        return out;
    }, []);
    return (
        <div className="relative h-9 overflow-hidden" style={{ width }} aria-hidden>
            <div className="absolute top-0 h-full" style={{ transform: `translateX(${width / 2 - (heading + 180) * ppd}px)`, width: 720 * ppd }}>
                {ticks.map((t) => (
                    <div key={t.deg} className="absolute top-0 flex flex-col items-center" style={{ left: (t.deg + 180) * ppd, transform: "translateX(-50%)" }}>
                        <span className={`w-px ${t.label ? "h-2.5 bg-[#F5EBDD]/80" : "h-1.5 bg-[#F5EBDD]/35"}`} />
                        {t.label && (
                            <span className={`mt-0.5 text-[10px] font-semibold tracking-wider ${t.label === "N" ? "text-[#D6A85C]" : "text-[#F5EBDD]/75"}`}>
                                {t.label}
                            </span>
                        )}
                    </div>
                ))}
            </div>
            <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#0c121c] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0c121c] to-transparent" />
            <div className="absolute left-1/2 top-0 h-0 w-0 -translate-x-1/2 border-x-[5px] border-t-[6px] border-x-transparent border-t-[#D6A85C]" />
        </div>
    );
}

function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className="flex h-10 w-10 items-center justify-center text-[#F5EBDD]/85 transition hover:bg-white/5 hover:text-[#D6A85C] focus-visible:text-[#D6A85C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D6A85C]/70"
        >
            {children}
        </button>
    );
}

function SearchBox({
    markers,
    language,
    copy,
    onPickMarker,
    onPickCity,
    autoFocus,
    onClose,
}: {
    markers: MapMarker[];
    language: "en" | "hi";
    copy: Copy;
    onPickMarker: (m: MapMarker) => void;
    onPickCity: (name: string, lat: number, lng: number) => void;
    autoFocus?: boolean;
    onClose?: () => void;
}) {
    const [q, setQ] = useState("");
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const hi = language === "hi";

    const results = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (s.length < 2) return [];
        type R = { kind: "marker"; m: MapMarker; score: number } | { kind: "city"; name: string; lat: number; lng: number; score: number };
        const out: R[] = [];
        const seenCities = new Set<string>();
        for (const m of markers) {
            const names = [m.name, m.nameHi].map((x) => x.toLowerCase());
            const cities = [m.city, m.cityHi].map((x) => x.toLowerCase());
            let score = 0;
            if (names.some((n) => n.startsWith(s))) score = 3;
            else if (names.some((n) => n.includes(s))) score = 2;
            else if (cities.some((c) => c.includes(s))) score = 1;
            if (score) out.push({ kind: "marker", m, score: score + m.priority / 1000 });
        }
        for (const [name, [lat, lng]] of Object.entries(CITY_COORDS)) {
            if (name.startsWith(s) && !name.includes("rural") && !seenCities.has(name)) {
                seenCities.add(name);
                out.push({
                    kind: "city",
                    name: name.replace(/\b\w/g, (c) => c.toUpperCase()),
                    lat,
                    lng,
                    score: 3.5,
                });
            }
        }
        return out.sort((a, b) => b.score - a.score).slice(0, 8);
    }, [q, markers]);

    const pick = (i: number) => {
        const r = results[i];
        if (!r) return;
        if (r.kind === "marker") onPickMarker(r.m);
        else onPickCity(r.name, r.lat, r.lng);
        setQ("");
        setOpen(false);
        onClose?.();
    };

    return (
        <div className="relative w-full">
            <div className={`flex h-11 items-center gap-2 rounded-full px-4 ${glass} focus-within:border-[#D6A85C]/60`}>
                <Search size={16} className="shrink-0 text-[#D6A85C]" />
                <input
                    autoFocus={autoFocus}
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setOpen(true);
                        setActive(0);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setActive((a) => Math.min(a + 1, results.length - 1));
                        } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setActive((a) => Math.max(a - 1, 0));
                        } else if (e.key === "Enter") {
                            pick(active);
                        } else if (e.key === "Escape") {
                            setOpen(false);
                            onClose?.();
                        }
                    }}
                    placeholder={copy.search}
                    aria-label={copy.search}
                    role="combobox"
                    aria-expanded={open && results.length > 0}
                    aria-controls="map-search-results"
                    className="w-full bg-transparent text-sm text-[#F5EBDD] placeholder:text-[#8e9bb0] focus:outline-none"
                />
                {onClose && (
                    <button type="button" onClick={onClose} aria-label={copy.close} className="text-[#8e9bb0] hover:text-[#F5EBDD]">
                        <X size={16} />
                    </button>
                )}
            </div>
            {open && q.trim().length >= 2 && (
                <ul
                    id="map-search-results"
                    role="listbox"
                    className={`absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl py-1.5 ${glass} bg-[#101722]/95`}
                >
                    {results.length === 0 && <li className="px-4 py-3 text-sm text-[#8e9bb0]">{copy.noResults}</li>}
                    {results.map((r, i) => {
                        const isCity = r.kind === "city";
                        const style = isCity ? null : GROUP_STYLE[r.m.group];
                        const Icon = style ? style.icon : MapPin;
                        return (
                            <li key={isCity ? `c-${r.name}` : r.m.id} role="option" aria-selected={i === active}>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => pick(i)}
                                    onMouseEnter={() => setActive(i)}
                                    className={`flex w-full items-center gap-3 px-4 py-2 text-left transition ${i === active ? "bg-white/[0.06]" : ""}`}
                                >
                                    <span
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
                                        style={{
                                            borderColor: style?.color ?? "#D6A85C",
                                            color: style?.color ?? "#D6A85C",
                                        }}
                                    >
                                        <Icon size={14} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm text-[#F5EBDD]">{isCity ? r.name : hi ? r.m.nameHi : r.m.name}</span>
                                        <span className="block truncate text-[11px] text-[#8e9bb0]">
                                            {isCity ? copy.city : `${hi ? r.m.cityHi : r.m.city} · ${copy.modes[r.m.mode]}`}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

/**
 * Small photo at the top of the preview drawer. Loaded only when a place is opened (never on the map),
 * fades in once it arrives; places without a photo, or whose photo fails, simply show none.
 */
function PreviewPhoto({ marker, mobile, alt }: { marker: MapMarker; mobile: boolean; alt: string }) {
    const [state, setState] = useState<"loading" | "ok" | "failed">("loading");
    if (!marker.image || state === "failed") return null;
    const style = GROUP_STYLE[marker.group];
    return (
        <div
            className={`relative w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 ${mobile ? "h-28" : "h-36"}`}
            style={{ background: `linear-gradient(135deg, ${style.color}33, #101722)` }}
        >
            <Image
                src={marker.image}
                alt={alt}
                fill
                sizes={mobile ? "100vw" : "340px"}
                onLoad={() => setState("ok")}
                onError={() => setState("failed")}
                className={`object-cover transition-all duration-700 ${state === "ok" ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101722]/50 via-transparent to-transparent" />
        </div>
    );
}

function PreviewPanel({
    marker,
    nearby,
    copy,
    language,
    mobile,
    leg,
    onClose,
    onSelect,
}: {
    marker: MapMarker;
    nearby: MapMarker[];
    /** The previous stop on the visitor's route and how far it is. */
    leg: { from: MapMarker; km: number } | null;
    copy: Copy;
    language: "en" | "hi";
    mobile: boolean;
    onClose: () => void;
    onSelect: (id: string) => void;
}) {
    const hi = language === "hi";
    const style = GROUP_STYLE[marker.group];
    const Icon = style.icon;
    const timeLabel = marker.mode === "places" ? copy.bestTime : marker.mode === "festivals" ? copy.when : copy.markets;
    const timeValue = marker.mode === "shopping" ? (hi ? marker.categoryHi : marker.category) : hi ? marker.bestTimeHi : marker.bestTime;

    return (
        <motion.aside
            key={marker.id}
            role="dialog"
            aria-label={hi ? marker.nameHi : marker.name}
            initial={mobile ? { y: "100%" } : { x: 40, opacity: 0 }}
            animate={mobile ? { y: 0 } : { x: 0, opacity: 1 }}
            exit={mobile ? { y: "100%" } : { x: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            drag={mobile ? "y" : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
                if (info.offset.y > 90) onClose();
            }}
            className={`pointer-events-auto absolute z-40 flex flex-col overflow-hidden ${glass} bg-[#101722]/85 ${
                mobile ? "inset-x-0 bottom-0 max-h-[54dvh] rounded-t-3xl" : "bottom-5 right-5 top-24 w-[380px] rounded-3xl"
            }`}
        >
            {mobile && <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/25" />}
            <div className="rp-rise relative flex shrink-0 items-center gap-3 px-5 pb-1 pt-5" style={stagger(0, 0, 80)}>
                <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[#101722] shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
                    style={{ background: `linear-gradient(150deg, ${style.color}, ${style.color}b0)` }}
                >
                    <Icon size={24} strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1 text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: style.color }}>
                    {hi ? marker.categoryHi : marker.category}
                </span>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={copy.close}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#F5EBDD]/80 transition hover:border-[#D6A85C]/70 hover:text-[#D6A85C]"
                >
                    <X size={16} />
                </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5 pt-3 rp-stagger">
                <PreviewPhoto marker={marker} mobile={mobile} alt={hi ? marker.nameHi : marker.name} />
                <div>
                    <h2 className="font-playfair text-2xl font-semibold leading-tight text-[#F5EBDD]">{hi ? marker.nameHi : marker.name}</h2>
                    <p className="mt-1 flex items-center gap-3 text-[13px] text-[#9aa7bb]">
                        <span className="flex items-center gap-1">
                            <MapPin size={13} className="text-[#D6A85C]" />
                            {hi ? marker.cityHi : marker.city}
                        </span>
                        {marker.rating ? (
                            <span className="flex items-center gap-1">
                                <Star size={13} className="fill-[#D6A85C] text-[#D6A85C]" />
                                {marker.rating.toFixed(1)}
                            </span>
                        ) : null}
                    </p>
                </div>

                {leg && (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-[#D6A85C]/25 bg-[#D6A85C]/[0.08] px-3.5 py-2.5 text-[13px]">
                        <Navigation size={15} className="shrink-0 text-[#D6A85C]" />
                        <span className="min-w-0 flex-1 truncate text-[#e3e8f0]">{copy.from(hi ? leg.from.nameHi : leg.from.name)}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-[#F2C46D]">{formatKm(leg.km)}</span>
                    </div>
                )}

                <p className="text-sm leading-relaxed text-[#cfd6e2]">{hi ? marker.descriptionHi : marker.description}</p>

                {timeValue && (
                    <div className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                        <Calendar size={16} className="mt-0.5 shrink-0 text-[#D6A85C]" />
                        <div>
                            <div className="text-[11px] uppercase tracking-wider text-[#8e9bb0]">{timeLabel}</div>
                            <div className="text-sm text-[#F5EBDD]">{timeValue}</div>
                        </div>
                    </div>
                )}

                {nearby.length > 0 && (
                    <div>
                        <div className="mb-2 text-[11px] uppercase tracking-wider text-[#8e9bb0]">{copy.nearby}</div>
                        <div className="flex flex-col gap-1">
                            {nearby.map((n) => {
                                const s = GROUP_STYLE[n.group];
                                const NIcon = s.icon;
                                return (
                                    <button
                                        key={n.id}
                                        type="button"
                                        onClick={() => onSelect(n.id)}
                                        className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/[0.05]"
                                    >
                                        <NIcon size={14} style={{ color: s.color }} className="shrink-0" />
                                        <span className="min-w-0 flex-1 truncate text-sm text-[#e3e8f0]">{hi ? n.nameHi : n.name}</span>
                                        <span className="shrink-0 text-[11px] text-[#8e9bb0]">{formatKm(distanceKm(marker, n))}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="mt-auto flex gap-2 pt-1">
                    <Link
                        href={marker.href}
                        className="group flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D6A85C] to-[#e9c37f] text-sm font-semibold text-[#101722] shadow-[0_6px_24px_rgba(214,168,92,0.35)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EBDD]"
                    >
                        {copy.explore}
                        <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                    </Link>
                    <button
                        type="button"
                        disabled
                        title={copy.soon}
                        aria-label={`${copy.save} — ${copy.soon}`}
                        className="flex h-11 items-center gap-1.5 rounded-full border border-white/10 px-4 text-sm text-[#8e9bb0] opacity-70"
                    >
                        <Bookmark size={15} />
                        {copy.save}
                    </button>
                </div>
            </div>
        </motion.aside>
    );
}

/** Closest camera distance (Scene's MIN_DIST); kept here so this file doesn't pull in three.js. */
const MIN_ZOOM_DIST = 3;

/** How long a guided tour stays at each stop. */
const TOUR_STOP_MS = 8000;

function ListPanel({
    markers,
    mode,
    copy,
    language,
    mobile,
    title,
    onSelect,
    onClose,
}: {
    markers: MapMarker[];
    mode: MapMode;
    copy: Copy;
    language: "en" | "hi";
    mobile: boolean;
    /** Overrides the layer title (a cluster's place name). */
    title?: string;
    onSelect: (id: string) => void;
    onClose: () => void;
}) {
    const hi = language === "hi";
    const groups = useMemo(() => {
        const map = new Map<string, MapMarker[]>();
        for (const m of [...markers].sort((a, b) => b.priority - a.priority)) {
            const key = hi ? m.cityHi : m.city;
            if (!map.has(key)) map.set(key, []);
            map.get(key)!.push(m);
        }
        return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
    }, [markers, hi]);

    return (
        <motion.aside
            initial={mobile ? { y: "100%" } : { x: -40, opacity: 0 }}
            animate={mobile ? { y: 0 } : { x: 0, opacity: 1 }}
            exit={mobile ? { y: "100%" } : { x: -40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            aria-label={title ?? copy.listTitle[mode]}
            className={`pointer-events-auto absolute z-40 flex flex-col overflow-hidden ${glass} bg-[#101722]/90 ${
                mobile ? "inset-x-0 bottom-0 max-h-[70dvh] rounded-t-3xl" : "bottom-5 left-5 top-24 w-[340px] rounded-3xl"
            }`}
        >
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
                <div>
                    <h2 className="font-playfair text-lg text-[#F5EBDD]">{title ?? copy.listTitle[mode]}</h2>
                    <p className="text-[11px] text-[#8e9bb0]">{copy.allIn(markers.length, copy.modes[mode])}</p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={copy.close}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#8e9bb0] hover:bg-white/5 hover:text-[#F5EBDD]"
                >
                    <X size={16} />
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
                {groups.map(([city, list]) => (
                    <div key={city} className="mb-2">
                        <div className="sticky top-0 z-10 bg-[#101722]/95 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D6A85C]">
                            {city} <span className="text-[#8e9bb0]">· {list.length}</span>
                        </div>
                        {list.map((m) => {
                            const s = GROUP_STYLE[m.group];
                            const Icon = s.icon;
                            return (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => onSelect(m.id)}
                                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-white/[0.05] focus-visible:bg-white/[0.06] focus-visible:outline-none"
                                >
                                    <Icon size={15} style={{ color: s.color }} className="shrink-0" />
                                    <span className="min-w-0 flex-1 truncate text-sm text-[#e3e8f0]">{hi ? m.nameHi : m.name}</span>
                                    <span className="shrink-0 text-[11px] text-[#8e9bb0]">{hi ? m.categoryHi : m.category}</span>
                                </button>
                            );
                        })}
                    </div>
                ))}
            </div>
        </motion.aside>
    );
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export default function MapExperience({ markers }: { markers: MapMarker[] }) {
    const { language, toggleLanguage } = useLanguage();
    const copy = T[language];
    const hi = language === "hi";
    const today = useToday();

    const [mode, setMode] = useState<MapMode>("places");
    const [filter, setFilter] = useState("all");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [listOpen, setListOpen] = useState(false);
    /** When set, the list shows only these markers (a cluster that can't be split by zooming). */
    const [listIds, setListIds] = useState<string[] | null>(null);
    const [mobileSearch, setMobileSearch] = useState(false);
    const [command, setCommand] = useState<SceneCommand | null>(null);
    const [cam, setCam] = useState<CameraInfo>({
        heading: 0,
        level: 1,
        distance: 100,
        lat: 26.6,
        lng: 73.87,
    });
    const [ready, setReady] = useState(false);
    const [webgl, setWebgl] = useState<boolean | null>(null);
    const [interacted, setInteracted] = useState(false);
    const [clusters, setClusters] = useState<ClusterInfo[]>([]);
    /** A reveal is running: pins drop in one after another (opening waits for the terrain to rise). */
    const [reveal, setReveal] = useState<{ base: number } | null>(null);
    /** Places visited in this session, in order: drawn on the map as the visitor's route. */
    const [trail, setTrail] = useState<string[]>([]);
    /** Road layer on/off. */
    const [roads, setRoads] = useState(true);
    /** Time of day: follow the visitor's clock, or a phase they picked. */
    const [skyMode, setSkyMode] = useState<"auto" | SkyPhase>("auto");
    const [clockPhase, setClockPhase] = useState<SkyPhase>("day");
    useEffect(() => {
        const update = () => setClockPhase(phaseForHour(new Date().getHours() + new Date().getMinutes() / 60));
        update();
        const id = window.setInterval(update, 5 * 60 * 1000);
        return () => window.clearInterval(id);
    }, []);
    const skyPhase = skyMode === "auto" ? clockPhase : skyMode;
    /** Guided tour in progress (stops resolved to markers). */
    const [tour, setTour] = useState<{ tour: MapTour; stops: MapMarker[]; step: number; playing: boolean; done: boolean } | null>(null);
    const [toursOpen, setToursOpen] = useState(false);
    const overlay = useRef<OverlayStore>({
        els: new Map(),
        regionEls: [],
    }).current;

    const mobile = useMedia("(max-width: 767px)");
    const coarse = useMedia("(pointer: coarse)");
    const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
    const quality: "high" | "low" = mobile || coarse ? "low" : "high";

    const nonce = useRef(0);
    const send = useCallback((c: CommandInput) => {
        nonce.current += 1;
        setCommand({ ...c, nonce: nonce.current } as SceneCommand);
    }, []);

    const markerById = useMemo(() => new Map(markers.map((m) => [m.id, m])), [markers]);

    /**
     * Fly in until a cluster's members separate. At full zoom they can still overlap (places in the
     * same spot), so then list them instead.
     */
    const zoomInto = useCallback(
        (ids: string[], currentDistance: number) => {
            const list = ids.map((id) => markerById.get(id)).filter((m): m is MapMarker => !!m);
            if (!list.length) return;
            const lats = list.map((m) => m.lat);
            const lngs = list.map((m) => m.lng);
            const lat = (Math.min(...lats) + Math.max(...lats)) / 2;
            const lng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
            const spanUnits = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs)) * 10;
            const distance = Math.max(Math.min(Math.max(spanUnits * 2.4, 4.5), currentDistance * 0.55), MIN_ZOOM_DIST);
            if (distance > currentDistance * 0.85) {
                setSelectedId(null);
                setListIds(list.map((m) => m.id));
                setListOpen(true);
                return;
            }
            send({ type: "fly", lat, lng, distance });
        },
        [markerById, send],
    );

    useEffect(() => {
        try {
            const c = document.createElement("canvas");
            setWebgl(!!(c.getContext("webgl2") || c.getContext("webgl")));
        } catch {
            setWebgl(false);
        }
    }, []);

    // Every place opened joins the route (re-opening an earlier stop moves it to the end)
    useEffect(() => {
        if (!selectedId) return;
        setTrail((t) => (t[t.length - 1] === selectedId ? t : [...t.filter((id) => id !== selectedId), selectedId].slice(-10)));
    }, [selectedId]);

    const trailMarkers = useMemo(() => trail.map((id) => markerById.get(id)).filter((m): m is MapMarker => !!m), [trail, markerById]);
    const trailCoords = useMemo(() => trailMarkers.map((m) => ({ lat: m.lat, lng: m.lng })), [trailMarkers]);
    const visited = useMemo(() => new Set(trail), [trail]);
    const routeKm = useMemo(() => trailMarkers.reduce((sum, m, i) => (i ? sum + distanceKm(trailMarkers[i - 1], m) : 0), 0), [trailMarkers]);

    const visible = useMemo(() => markers.filter((m) => m.mode === mode && matchesFilter(m, filter, today)), [markers, mode, filter, today]);
    const selected = useMemo(() => markers.find((m) => m.id === selectedId) ?? null, [markers, selectedId]);
    const listMarkers = useMemo(() => (listIds ? visible.filter((m) => listIds.includes(m.id)) : visible), [visible, listIds]);

    /** Bottom strip: the best of the current layer (upcoming first for festivals). */
    const featured = useMemo(() => {
        let list = [...visible].sort((a, b) => b.priority - a.priority);
        if (mode === "festivals" && today) {
            const t = today.getTime() - 86400000;
            const upcoming = list
                .filter((m) => m.nextDate && new Date(m.nextDate).getTime() >= t)
                .sort((a, b) => new Date(a.nextDate!).getTime() - new Date(b.nextDate!).getTime());
            list = [...upcoming, ...list.filter((m) => !upcoming.includes(m))];
        }
        return list.slice(0, 12);
    }, [visible, mode, today]);
    const nearby = useMemo(() => {
        if (!selected) return [];
        return markers
            .filter((m) => m.mode === selected.mode && m.id !== selected.id)
            .map((m) => ({ m, d: distanceKm(selected, m) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 3)
            .map((x) => x.m);
    }, [markers, selected]);

    const filters = useMemo(() => {
        if (mode === "places") {
            return [
                {
                    id: "all",
                    label: copy.all,
                    color: "#D6A85C",
                    count: markers.filter((m) => m.mode === "places").length,
                },
                ...PLACE_GROUPS.map((g) => ({
                    id: g,
                    label: hi ? GROUP_STYLE[g].labelHi : GROUP_STYLE[g].label,
                    color: GROUP_STYLE[g].color,
                    count: markers.filter((m) => m.mode === "places" && m.group === g).length,
                })).filter((f) => f.count > 0),
            ];
        }
        if (mode === "festivals") {
            const fest = markers.filter((m) => m.mode === "festivals");
            return [
                { id: "all", label: copy.all, color: "#E07F8A", count: fest.length },
                {
                    id: "upcoming",
                    label: copy.upcoming,
                    color: "#D6A85C",
                    count: fest.filter((m) => matchesFilter(m, "upcoming", today)).length,
                },
                ...MONTHS.map((mo, i) => ({
                    id: mo,
                    label: hi ? MONTHS_HI[i] : mo.slice(0, 3),
                    color: "#E07F8A",
                    count: fest.filter((m) => matchesFilter(m, mo, today)).length,
                })).filter((f) => f.count > 0),
            ];
        }
        return [];
    }, [mode, markers, copy, hi, today]);

    const handleSelect = useCallback((id: string | null) => {
        setSelectedId(id);
        if (id) setListOpen(false);
    }, []);

    const pickMarker = useCallback((m: MapMarker) => {
        setMode(m.mode);
        setFilter("all");
        setSelectedId(m.id);
        setListOpen(false);
    }, []);

    /** Tours with their stops resolved to markers (unknown names skipped) and their length. */
    const tours = useMemo(
        () =>
            TOURS.map((t) => {
                const stops = t.stops.map((n) => markers.find((m) => m.mode === "places" && m.name === n)).filter((m): m is MapMarker => !!m);
                const km = stops.reduce((sum, m, i) => (i ? sum + distanceKm(stops[i - 1], m) : 0), 0);
                return { tour: t, stops, km };
            }).filter((t) => t.stops.length >= 2),
        [markers],
    );

    const startTour = (t: (typeof tours)[number]) => {
        setToursOpen(false);
        setListOpen(false);
        setMode("places");
        setFilter("all");
        setTrail([]);
        setTour({ tour: t.tour, stops: t.stops, step: 0, playing: true, done: false });
        setSelectedId(t.stops[0].id);
    };
    const tourGo = (step: number) => {
        if (!tour) return;
        const i = Math.max(0, Math.min(step, tour.stops.length - 1));
        setTour({ ...tour, step: i, done: false });
        setSelectedId(tour.stops[i].id);
    };

    // Auto-advance: a few seconds at each stop (the flight takes ~2 s of that)
    useEffect(() => {
        if (!tour || !tour.playing) return;
        const last = tour.step >= tour.stops.length - 1;
        const id = window.setTimeout(() => {
            if (last) setTour((t) => t && { ...t, playing: false, done: true });
            else {
                setTour((t) => t && { ...t, step: t.step + 1 });
                setSelectedId(tour.stops[tour.step + 1].id);
            }
        }, TOUR_STOP_MS);
        return () => window.clearTimeout(id);
    }, [tour]);

    // Closing the preview ends the tour; picking another place pauses it
    useEffect(() => {
        if (!tour) return;
        if (!selectedId) setTour(null);
        else if (selectedId !== tour.stops[tour.step].id && tour.playing) setTour({ ...tour, playing: false });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedId]);

    const switchMode = (m: MapMode) => {
        if (m === mode) return;
        setMode(m);
        setFilter("all");
        setSelectedId(null);
    };

    const onCamera = useCallback((info: CameraInfo) => setCam(info), []);
    const onReady = useCallback(() => setReady(true), []);

    // Pins drop in when the map opens (after the terrain rises) and whenever the layer changes
    const firstReveal = useRef(true);
    useEffect(() => {
        if (!ready) return;
        setReveal({ base: firstReveal.current ? 2700 : 0 });
        firstReveal.current = false;
        const t = setTimeout(() => setReveal(null), 4200);
        return () => clearTimeout(t);
    }, [ready, mode, filter]);

    // The controls hint is a first-visit nudge: hide it after a few seconds
    useEffect(() => {
        if (!ready) return;
        const t = setTimeout(() => setInteracted(true), 11000);
        return () => clearTimeout(t);
    }, [ready]);

    // Esc closes the topmost layer
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            if (mobileSearch) setMobileSearch(false);
            else if (selectedId) setSelectedId(null);
            else if (listOpen) setListOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [mobileSearch, selectedId, listOpen]);

    const panelOpen = !!selected;
    const leg = useMemo(() => {
        const n = trailMarkers.length;
        if (!selected || n < 2 || trailMarkers[n - 1].id !== selected.id) return null;
        return { from: trailMarkers[n - 2], km: distanceKm(trailMarkers[n - 2], selected) };
    }, [selected, trailMarkers]);
    const resetView = () => {
        setSelectedId(null);
        setTour(null);
        setTrail([]);
        send({ type: "reset" });
    };

    return (
        <section
            aria-label={hi ? "राजस्थान का 3D नक्शा" : "Interactive 3D map of Rajasthan"}
            className="relative h-[100dvh] min-h-[560px] w-full select-none overflow-hidden bg-[#080C14] text-[#F5EBDD]"
            onPointerDown={() => !interacted && setInteracted(true)}
        >
            {/* 3D world */}
            <div className="absolute inset-0 z-0">
                {webgl && (
                    <Scene
                        markers={visible}
                        selectedId={selectedId}
                        trail={trailCoords}
                        roads={roads}
                        sky={skyPhase}
                        festivalFx={mode === "festivals"}
                        mode={mode}
                        language={language}
                        command={command}
                        quality={quality}
                        reducedMotion={reducedMotion}
                        panelSide={mobile ? "bottom" : "right"}
                        onSelect={handleSelect}
                        overlay={overlay}
                        onClusters={setClusters}
                        onCamera={onCamera}
                        onReady={onReady}
                    />
                )}
            </div>

            {/* Region names + map pins (positioned by the scene every frame) */}
            <div className="pointer-events-none absolute inset-0 z-[6] overflow-hidden">
                {REGIONS.map((r, i) => (
                    <span
                        key={r.name}
                        ref={(el) => {
                            overlay.regionEls[i] = el;
                        }}
                        aria-hidden
                        className="absolute left-0 top-0 select-none whitespace-nowrap font-playfair text-[12px] uppercase tracking-[0.35em] text-[#F5EBDD] md:text-[15px]"
                        style={{ opacity: 0, textShadow: "0 1px 8px rgba(8,12,20,0.9)" }}
                    >
                        {hi ? r.nameHi : r.name}
                    </span>
                ))}
                {clusters.map((c, i) => {
                    const m = markerById.get(c.id);
                    if (!m) return null;
                    const count = c.memberIds.length;
                    return (
                        <div
                            key={c.id}
                            ref={(el) => {
                                if (el) overlay.els.set(c.id, el);
                                else overlay.els.delete(c.id);
                            }}
                            className="absolute left-0 top-0 will-change-transform"
                            style={{ visibility: "hidden" }}
                        >
                            {/* New pins pop in; during a reveal they drop one after another */}
                            <div className="rp-pin-in" style={reveal ? stagger(Math.min(i, 30), 45, reveal.base) : undefined}>
                                <Pin
                                    marker={m}
                                    count={count}
                                    selected={c.id === selectedId && count === 1}
                                    visited={count === 1 && visited.has(c.id)}
                                    dimmed={!!selectedId && c.id !== selectedId}
                                    showLabel={cam.distance < 16}
                                    showPhoto={cam.distance < 22}
                                    compact={mobile}
                                    language={language}
                                    onClick={() => (count > 1 ? zoomInto(c.memberIds, cam.distance) : handleSelect(c.id))}
                                    onDoubleClick={() => send({ type: "fly", lat: m.lat, lng: m.lng, distance: 6 })}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>

            <style>{MOTION_CSS}</style>

            {/* Tilt-shift: the far and near edges of the view softly out of focus (desktop; pins and HUD stay sharp) */}
            {quality === "high" && !mobile && (
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 z-[1]"
                    style={{
                        backdropFilter: "blur(2.4px)",
                        WebkitBackdropFilter: "blur(2.4px)",
                        maskImage:
                            "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0.55) 16%, transparent 34%, transparent 74%, rgba(0,0,0,0.6) 92%, #000 100%)",
                        WebkitMaskImage:
                            "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0.55) 16%, transparent 34%, transparent 74%, rgba(0,0,0,0.6) 92%, #000 100%)",
                    }}
                />
            )}

            {/* Vignette for cinematic depth */}
            <div className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(8,12,20,0.75)_100%)]" />

            {/* ---------------- Top HUD ---------------- */}
            <header className="pointer-events-none absolute inset-x-0 top-0 z-[45] px-3 pt-3 md:px-5 md:pt-4">
                <div className="flex items-center justify-between gap-3">
                    <Link
                        href="/"
                        onClick={(e) => {
                            e.preventDefault();
                            resetView();
                        }}
                        className="group pointer-events-auto relative -my-1 block shrink-0 rounded-2xl border border-[#D6A85C]/70 bg-[#F8F0E3]/95 px-1.5 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform duration-300 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A85C]"
                        aria-label="Rajasthan Places and Festivals — reset map"
                    >
                        {/* The logo is drawn for a light background: show it on a cream plaque so its maroon lettering reads */}
                        <Image
                            src={hi ? "/hindi-logo-bg.png" : "/english-logo-bg.png"}
                            alt={hi ? "राजस्थान प्लेसेज़ एंड फ़ेस्टिवल्स" : "Rajasthan Places and Festivals"}
                            width={hi ? 516 : 509}
                            height={hi ? 484 : 490}
                            priority
                            sizes="96px"
                            className="h-12 w-auto object-contain md:h-[76px]"
                        />
                    </Link>

                    {/* Mode tabs (desktop center) */}
                    <nav aria-label={hi ? "नक्शा मोड" : "Map mode"} className={`pointer-events-auto hidden rounded-full p-1 md:flex ${glass}`}>
                        {(["places", "festivals", "shopping"] as MapMode[]).map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => switchMode(m)}
                                aria-pressed={mode === m}
                                className={`relative rounded-full px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A85C]/70 ${
                                    mode === m ? "text-[#101722]" : "text-[#F5EBDD]/80 hover:text-[#F5EBDD]"
                                }`}
                            >
                                {mode === m && (
                                    <motion.span
                                        layoutId="map-mode-pill"
                                        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#D6A85C] to-[#e9c37f] shadow-[0_0_20px_rgba(214,168,92,0.45)]"
                                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                                    />
                                )}
                                <span className="relative">{copy.modes[m]}</span>
                            </button>
                        ))}
                    </nav>

                    <div className="pointer-events-auto flex items-center gap-2">
                        <div className="hidden w-72 lg:block">
                            <SearchBox
                                markers={markers}
                                language={language}
                                copy={copy}
                                onPickMarker={pickMarker}
                                onPickCity={(_, lat, lng) => send({ type: "fly", lat, lng, distance: 16 })}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setMobileSearch(true)}
                            aria-label={copy.searchShort}
                            className={`flex h-11 w-11 items-center justify-center rounded-full text-[#D6A85C] lg:hidden ${glass}`}
                        >
                            <Search size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setToursOpen((o) => !o)}
                            aria-expanded={toursOpen}
                            aria-label={copy.toursTitle}
                            title={copy.toursTitle}
                            className={`flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold transition ${glass} ${
                                toursOpen || tour ? "text-[#D6A85C] ring-1 ring-[#D6A85C]/60" : "text-[#F5EBDD]/85 hover:text-[#D6A85C]"
                            }`}
                        >
                            <Plane size={17} />
                            <span className="hidden xl:inline">{copy.tours}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setListOpen((o) => !o);
                                setListIds(null);
                                setSelectedId(null);
                            }}
                            aria-pressed={listOpen}
                            aria-label={copy.list}
                            title={copy.list}
                            className={`flex h-11 w-11 items-center justify-center rounded-full transition ${glass} ${listOpen ? "text-[#D6A85C] ring-1 ring-[#D6A85C]/60" : "text-[#F5EBDD]/85"}`}
                        >
                            <List size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={toggleLanguage}
                            aria-label={hi ? "Switch to English" : "हिंदी में देखें"}
                            className={`flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-xs font-bold tracking-wider text-[#F5EBDD]/85 hover:text-[#D6A85C] ${glass}`}
                        >
                            {hi ? "EN" : "हिं"}
                        </button>
                    </div>
                </div>

                {/* Mobile tabs */}
                <nav aria-label={hi ? "नक्शा मोड" : "Map mode"} className={`pointer-events-auto mt-2.5 flex rounded-full p-1 md:hidden ${glass}`}>
                    {(["places", "festivals", "shopping"] as MapMode[]).map((m) => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => switchMode(m)}
                            aria-pressed={mode === m}
                            className={`relative flex-1 rounded-full py-2 text-[13px] font-semibold ${mode === m ? "text-[#101722]" : "text-[#F5EBDD]/80"}`}
                        >
                            {mode === m && (
                                <motion.span
                                    layoutId="map-mode-pill-m"
                                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#D6A85C] to-[#e9c37f]"
                                />
                            )}
                            <span className="relative">{copy.modes[m]}</span>
                        </button>
                    ))}
                </nav>

                {/* Compass (desktop): click to face north */}
                <div className="mt-3 hidden justify-center md:flex">
                    <button
                        type="button"
                        onClick={() => send({ type: "north" })}
                        title={copy.north}
                        aria-label={`${copy.north} (${Math.round(cam.heading)}°)`}
                        className={`pointer-events-auto flex flex-col items-center rounded-2xl px-2 pb-1 pt-1.5 ${glass} bg-[#0c121c]/60 ${
                            panelOpen ? "md:mr-[400px]" : ""
                        }`}
                    >
                        <CompassTape heading={cam.heading} />
                        <span className="text-[10px] font-semibold tabular-nums text-[#D6A85C]">{String(Math.round(cam.heading) % 360).padStart(3, "0")}°</span>
                    </button>
                </div>

                {/* Guided tour controls */}
                <AnimatePresence>
                    {tour && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="mt-2.5 flex justify-center md:mt-3"
                        >
                            <div
                                className={`pointer-events-auto relative w-full max-w-md overflow-hidden rounded-2xl px-3 pb-2.5 pt-2 ${glass} ${panelOpen && !mobile ? "md:mr-[400px]" : ""}`}
                            >
                                <div className="flex items-center gap-2">
                                    <Plane size={15} className="shrink-0 text-[#D6A85C]" />
                                    <div className="min-w-0 flex-1 leading-tight">
                                        <div className="truncate text-[13px] font-semibold text-[#F5EBDD]">{hi ? tour.tour.nameHi : tour.tour.name}</div>
                                        <div className="text-[11px] text-[#9aa7bb]">
                                            {tour.done ? copy.tourDone : copy.tourStep(tour.step + 1, tour.stops.length)} ·{" "}
                                            <span className="tabular-nums text-[#F2C46D]">{formatKm(routeKm)}</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => tourGo(tour.step - 1)}
                                        disabled={tour.step === 0}
                                        aria-label={copy.prev}
                                        title={copy.prev}
                                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5EBDD]/80 transition hover:bg-white/10 disabled:opacity-30"
                                    >
                                        <SkipBack size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => (tour.done ? tourGo(0) : setTour({ ...tour, playing: !tour.playing }))}
                                        aria-label={tour.playing ? copy.pause : copy.play}
                                        title={tour.playing ? copy.pause : copy.play}
                                        className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-[#D6A85C] to-[#e9c37f] text-[#101722] shadow-[0_4px_16px_rgba(214,168,92,0.35)] transition hover:brightness-110"
                                    >
                                        {tour.playing ? <Pause size={15} /> : <Play size={15} className="translate-x-px" />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => tourGo(tour.step + 1)}
                                        disabled={tour.step >= tour.stops.length - 1}
                                        aria-label={copy.next}
                                        title={copy.next}
                                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5EBDD]/80 transition hover:bg-white/10 disabled:opacity-30"
                                    >
                                        <SkipForward size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTour(null);
                                            setSelectedId(null);
                                        }}
                                        aria-label={copy.endTour}
                                        title={copy.endTour}
                                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#8e9bb0] transition hover:bg-white/10 hover:text-[#F5EBDD]"
                                    >
                                        <X size={15} />
                                    </button>
                                </div>
                                {/* Stops, with a timer filling the current one */}
                                <div className="mt-2 flex gap-1">
                                    {tour.stops.map((m, i) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => tourGo(i)}
                                            aria-label={hi ? m.nameHi : m.name}
                                            title={hi ? m.nameHi : m.name}
                                            className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"
                                        >
                                            {i < tour.step || tour.done ? (
                                                <span className="absolute inset-0 bg-[#D6A85C]" />
                                            ) : i === tour.step ? (
                                                <span
                                                    key={`${tour.step}-${tour.playing}`}
                                                    className="rp-tour-fill absolute inset-y-0 left-0 bg-[#F2C46D]"
                                                    style={{ animationDuration: `${TOUR_STOP_MS}ms`, animationPlayState: tour.playing ? "running" : "paused" }}
                                                />
                                            ) : null}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* The visitor's route so far */}
                <AnimatePresence>
                    {!tour && trailMarkers.length >= 2 && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="mt-2.5 flex justify-center md:mt-3"
                        >
                            <div
                                className={`pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full py-1.5 pl-3 pr-1.5 text-[12px] ${glass} ${
                                    panelOpen && !mobile ? "md:mr-[400px]" : ""
                                }`}
                            >
                                <Route size={15} className="shrink-0 text-[#D6A85C]" />
                                <span className="hidden shrink-0 font-semibold text-[#F5EBDD] sm:inline">{copy.route}</span>
                                <span className="min-w-0 truncate text-[#cfd6e2]">{trailMarkers.map((m) => (hi ? m.nameHi : m.name)).join(" → ")}</span>
                                <span className="shrink-0 whitespace-nowrap rounded-full bg-[#D6A85C]/15 px-2 py-0.5 font-semibold tabular-nums text-[#F2C46D]">
                                    {formatKm(routeKm)} · {copy.stops(trailMarkers.length)}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setTrail(selectedId ? [selectedId] : [])}
                                    aria-label={copy.clearRoute}
                                    title={copy.clearRoute}
                                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#8e9bb0] transition hover:bg-white/10 hover:text-[#F5EBDD]"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Mobile filter chips */}
                {
                    <div className="pointer-events-auto -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:hidden">
                        <button
                            type="button"
                            onClick={() => setRoads((r) => !r)}
                            aria-pressed={roads}
                            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs backdrop-blur-xl transition ${
                                roads ? "border-[#F7D58C]/60 bg-[#F7D58C]/10 text-[#F5EBDD]" : "border-white/10 bg-[#101722]/70 text-[#F5EBDD]/60"
                            }`}
                        >
                            <Waypoints size={13} className={roads ? "text-[#F7D58C]" : ""} />
                            {copy.roads}
                        </button>
                        {filters.map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setFilter(f.id)}
                                aria-pressed={filter === f.id}
                                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs backdrop-blur-xl transition ${
                                    filter === f.id ? "border-[#D6A85C]/70 bg-[#D6A85C]/15 text-[#F5EBDD]" : "border-white/10 bg-[#101722]/70 text-[#F5EBDD]/75"
                                }`}
                            >
                                <span className="h-1.5 w-1.5 rounded-full" style={{ background: f.color }} />
                                {f.label}
                            </button>
                        ))}
                    </div>
                }
            </header>

            {/* ---------------- Layers panel (desktop) ---------------- */}
            <AnimatePresence>
                {!listOpen && (
                    <motion.div
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        className={`pointer-events-auto absolute left-5 top-[112px] z-20 hidden w-56 rounded-2xl p-2 md:block ${glass}`}
                    >
                        <div className="flex items-center justify-between px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8e9bb0]">
                            {copy.layers}
                            <ChevronDown size={12} />
                        </div>
                        <div className="flex max-h-[46vh] flex-col gap-0.5 overflow-y-auto">
                            {filters.map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setFilter(f.id)}
                                    aria-pressed={filter === f.id}
                                    className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D6A85C]/70 ${
                                        filter === f.id ? "bg-[#D6A85C]/[0.14] text-[#F5EBDD]" : "text-[#F5EBDD]/70 hover:bg-white/[0.04] hover:text-[#F5EBDD]"
                                    }`}
                                >
                                    <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{
                                            background: f.color,
                                            boxShadow: filter === f.id ? `0 0 10px ${f.color}` : undefined,
                                        }}
                                    />
                                    <span className="flex-1 truncate">{f.label}</span>
                                    <span className="text-[11px] tabular-nums text-[#8e9bb0]">{f.count}</span>
                                </button>
                            ))}
                        </div>
                        <div className="mt-1 border-t border-white/[0.07] pt-1">
                            <button
                                type="button"
                                role="switch"
                                aria-checked={roads}
                                onClick={() => setRoads((r) => !r)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] text-[#F5EBDD]/80 transition hover:bg-white/[0.04] hover:text-[#F5EBDD] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D6A85C]/70"
                            >
                                <Waypoints size={14} className="shrink-0 text-[#F7D58C]" />
                                <span className="flex-1">{copy.roads}</span>
                                <span className={`relative h-4 w-7 rounded-full transition-colors ${roads ? "bg-[#D6A85C]" : "bg-white/15"}`}>
                                    <span
                                        className={`absolute top-0.5 h-3 w-3 rounded-full bg-[#F5EBDD] shadow transition-all ${roads ? "left-3.5" : "left-0.5"}`}
                                    />
                                </span>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ---------------- Right rail: zoom / level / north / reset ---------------- */}
            <div
                className={`pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-2xl transition-all duration-300 ${glass} ${
                    mobile
                        ? `right-3 top-[46%] -translate-y-1/2 ${panelOpen || listOpen ? "hidden" : ""}`
                        : panelOpen
                          ? "right-[410px] top-1/2 -translate-y-1/2"
                          : "right-5 top-1/2 -translate-y-1/2"
                }`}
            >
                <RailButton label={copy.zoomIn} onClick={() => send({ type: "zoom", factor: 0.6 })}>
                    <Plus size={18} />
                </RailButton>
                <div className="border-t border-white/[0.07]" />
                <RailButton label={copy.zoomOut} onClick={() => send({ type: "zoom", factor: 1.6 })}>
                    <Minus size={18} />
                </RailButton>
                <div className="border-t border-white/[0.07]">
                    <RailButton label={copy.north} onClick={() => send({ type: "north" })}>
                        <Compass size={18} style={{ transform: `rotate(${-cam.heading - 45}deg)` }} className="transition-transform" />
                    </RailButton>
                </div>
                <div className="border-t border-white/[0.07]">
                    <RailButton
                        label={copy.sky[skyMode]}
                        onClick={() => setSkyMode((m) => (m === "auto" ? "day" : m === "day" ? "golden" : m === "golden" ? "night" : "auto"))}
                    >
                        <span className="relative">
                            {skyPhase === "night" ? <Moon size={17} /> : skyPhase === "golden" ? <Sunset size={17} /> : <Sun size={17} />}
                            {skyMode === "auto" && (
                                <span className="absolute -bottom-1.5 -right-2 rounded-sm bg-[#D6A85C] px-[2px] text-[7px] font-bold leading-[9px] text-[#101722]">
                                    A
                                </span>
                            )}
                        </span>
                    </RailButton>
                </div>
                <div className="border-t border-white/[0.07]">
                    <RailButton label={copy.reset} onClick={resetView}>
                        <RotateCcw size={17} />
                    </RailButton>
                </div>
            </div>

            {/* ---------------- Bottom HUD ---------------- */}
            <div
                className={`pointer-events-none absolute bottom-5 left-5 z-20 hidden flex-col gap-1.5 transition-opacity xl:flex ${listOpen ? "opacity-0" : "opacity-100"}`}
            >
                <p className="pl-1 text-[10px] text-[#F5EBDD]/40">{copy.credit}</p>
            </div>

            <div
                className={`pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 transition-all duration-300 md:bottom-5 ${
                    panelOpen || listOpen ? "translate-y-4 opacity-0" : "opacity-100"
                }`}
            >
                <AnimatePresence>
                    {ready && !interacted && (
                        <motion.p
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0, transition: { delay: 3.4 } }}
                            exit={{ opacity: 0 }}
                            className="mx-3 rounded-full bg-black/45 px-4 py-1.5 text-center text-[11px] text-[#F5EBDD]/85 backdrop-blur-md sm:text-xs"
                        >
                            {coarse ? copy.hintTouch : copy.hint}
                        </motion.p>
                    )}
                </AnimatePresence>
                {ready && !panelOpen && !listOpen && featured.length > 0 && (
                    <div className={`pointer-events-auto w-[calc(100vw-24px)] max-w-[860px] rounded-2xl p-1.5 md:p-2 ${glass}`}>
                        <div className="hidden items-center justify-between px-2 pb-1.5 pt-0.5 md:flex">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6A85C]">{copy.top[mode]}</span>
                            <a href="#explore-list" className="flex items-center gap-1 text-[11px] text-[#F5EBDD]/60 transition hover:text-[#D6A85C]">
                                {copy.browse}
                                <ChevronDown size={12} />
                            </a>
                        </div>
                        <div className="flex snap-x gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                            {featured.map((m, i) => {
                                const gs = GROUP_STYLE[m.group];
                                const GIcon = gs.icon;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => pickMarker(m)}
                                        style={stagger(i, 45, reveal?.base ?? 0)}
                                        className="rp-rise group flex w-[138px] shrink-0 snap-start items-center gap-2 rounded-xl p-1 text-left transition hover:bg-white/[0.06] focus-visible:bg-white/[0.08] focus-visible:outline-none md:w-[180px]"
                                    >
                                        <span
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#101722] transition-transform duration-300 group-hover:scale-105 md:h-11 md:w-11"
                                            style={{ background: `linear-gradient(150deg, ${gs.color}, ${gs.color}b0)` }}
                                        >
                                            <GIcon size={18} strokeWidth={2.1} />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block truncate text-[12px] font-semibold text-[#F5EBDD] md:text-[13px]">
                                                {hi ? m.nameHi : m.name}
                                            </span>
                                            <span className="block truncate text-[10px] text-[#9aa7bb] md:text-[11px]">{hi ? m.cityHi : m.city}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* ---------------- Tours menu ---------------- */}
            <AnimatePresence>
                {toursOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className={`pointer-events-auto absolute z-[46] overflow-hidden rounded-3xl p-2 ${glass} bg-[#101722]/92 ${
                            mobile ? "inset-x-3 top-[64px]" : "right-5 top-[76px] w-[380px]"
                        }`}
                    >
                        <div className="flex items-start justify-between px-3 pb-2 pt-2">
                            <div>
                                <h2 className="font-playfair text-lg text-[#F5EBDD]">{copy.toursTitle}</h2>
                                <p className="text-[11px] text-[#8e9bb0]">{copy.toursSub}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setToursOpen(false)}
                                aria-label={copy.close}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#8e9bb0] hover:bg-white/10 hover:text-[#F5EBDD]"
                            >
                                <X size={15} />
                            </button>
                        </div>
                        <div className="flex flex-col gap-1">
                            {tours.map((t, i) => (
                                <button
                                    key={t.tour.id}
                                    type="button"
                                    onClick={() => startTour(t)}
                                    style={stagger(i, 50, 40)}
                                    className="rp-rise group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white/[0.06] focus-visible:bg-white/[0.08] focus-visible:outline-none"
                                >
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D6A85C] to-[#b9863f] text-[#101722] shadow-[0_6px_18px_rgba(214,168,92,0.3)] transition-transform group-hover:scale-105">
                                        <Play size={16} className="translate-x-px" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-[#F5EBDD]">{hi ? t.tour.nameHi : t.tour.name}</span>
                                        <span className="block truncate text-[11px] text-[#9aa7bb]">{hi ? t.tour.blurbHi : t.tour.blurb}</span>
                                        <span className="mt-0.5 block text-[11px] font-semibold tabular-nums text-[#F2C46D]">
                                            {copy.tourMeta(t.stops.length, formatKm(t.km))}
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ---------------- Panels ---------------- */}
            <AnimatePresence>
                {selected && (
                    <PreviewPanel
                        marker={selected}
                        nearby={nearby}
                        leg={leg}
                        copy={copy}
                        language={language}
                        mobile={mobile}
                        onClose={() => setSelectedId(null)}
                        onSelect={(id) => {
                            const m = markers.find((x) => x.id === id);
                            if (m) pickMarker(m);
                        }}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence>
                {listOpen && !selected && (
                    <ListPanel
                        markers={listMarkers}
                        title={listIds && listMarkers[0] ? (hi ? listMarkers[0].cityHi : listMarkers[0].city) : undefined}
                        mode={mode}
                        copy={copy}
                        language={language}
                        mobile={mobile}
                        onSelect={(id) => handleSelect(id)}
                        onClose={() => {
                            setListOpen(false);
                            setListIds(null);
                        }}
                    />
                )}
            </AnimatePresence>

            {/* Mobile search overlay */}
            <AnimatePresence>
                {mobileSearch && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-50 bg-[#080C14]/80 p-3 backdrop-blur-sm lg:hidden"
                        onClick={(e) => e.target === e.currentTarget && setMobileSearch(false)}
                    >
                        <SearchBox
                            markers={markers}
                            language={language}
                            copy={copy}
                            autoFocus
                            onClose={() => setMobileSearch(false)}
                            onPickMarker={pickMarker}
                            onPickCity={(_, lat, lng) => send({ type: "fly", lat, lng, distance: 16 })}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ---------------- Loader / fallback ---------------- */}
            <AnimatePresence>
                {webgl !== false && !ready && (
                    <motion.div
                        initial={{ opacity: 1 }}
                        exit={{ opacity: 0, transition: { duration: 0.6 } }}
                        className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-[#080C14]"
                    >
                        <Image
                            src={hi ? "/hindi-logo-bg.png" : "/english-logo-bg.png"}
                            alt={hi ? "राजस्थान प्लेसेज़ एंड फ़ेस्टिवल्स" : "Rajasthan Places and Festivals"}
                            width={hi ? 516 : 509}
                            height={hi ? 484 : 490}
                            priority
                            sizes="200px"
                            className="h-36 w-auto object-contain drop-shadow-[0_10px_30px_rgba(214,168,92,0.25)] md:h-44"
                        />
                        <div className="relative h-0.5 w-48 overflow-hidden rounded-full bg-white/10">
                            <motion.div
                                className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D6A85C] to-transparent"
                                animate={{ x: ["-100%", "300%"] }}
                                transition={{
                                    repeat: Infinity,
                                    duration: 1.4,
                                    ease: "easeInOut",
                                }}
                            />
                        </div>
                        <div className="text-[11px] uppercase tracking-[0.35em] text-[#8e9bb0]">{copy.loading}</div>
                    </motion.div>
                )}
            </AnimatePresence>
            {webgl === false && (
                <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-[#080C14] px-6 text-center">
                    <p className="max-w-md text-[#F5EBDD]/85">{copy.noWebgl}</p>
                    <a href="#explore-list" className="rounded-full bg-[#D6A85C] px-5 py-2.5 text-sm font-semibold text-[#101722]">
                        {copy.browse}
                    </a>
                </div>
            )}
        </section>
    );
}
