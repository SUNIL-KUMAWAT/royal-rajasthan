"use client";
// Map pins: lightweight icon markers. Zoomed in to city level, single pins also show a small photo
// (fetched then, only for the pins on screen — never during the initial load). They live in a plain
// DOM overlay above the canvas; Scene positions them every frame.
import { memo, useState } from "react";
import Image from "next/image";
import type { MapMarker } from "@/lib/map/types";
import { GROUP_STYLE } from "./markerStyle";

export const Pin = memo(function Pin({
    marker: m,
    count,
    selected,
    visited,
    dimmed,
    showLabel,
    showPhoto = false,
    compact = false,
    language,
    onClick,
    onDoubleClick,
}: {
    marker: MapMarker;
    count: number;
    selected: boolean;
    /** Already on the visitor's route. */
    visited?: boolean;
    dimmed: boolean;
    showLabel: boolean;
    /** Zoomed in: show the place's photo in the marker (the icon stays underneath as a fallback). */
    showPhoto?: boolean;
    /** Small screens: slightly smaller pins. */
    compact?: boolean;
    language: "en" | "hi";
    onClick: () => void;
    onDoubleClick: () => void;
}) {
    const style = GROUP_STYLE[m.group];
    const Icon = style.icon;
    const hi = language === "hi";
    const name = hi ? m.nameHi : m.name;
    const city = hi ? m.cityHi : m.city;
    const cluster = count > 1;
    const photo = showPhoto && !cluster && !!m.image;
    const [photoState, setPhotoState] = useState<"loading" | "ok" | "failed">("loading");
    const size = selected ? (compact ? 44 : 50) : cluster ? (compact ? 34 : 40) : photo ? (compact ? 34 : 40) : compact ? 28 : 32;

    // Cluster label: "Jaipur · 23 places"; single label: the place name (on hover, focus, zoom or selection)
    const labelAlways = cluster || selected || showLabel;
    const label = cluster ? city : name;
    const sub = cluster ? `${count} ${hi ? "स्थान" : "places"}` : `${hi ? m.categoryHi : m.category} · ${city}`;

    return (
        <button
            type="button"
            onClick={onClick}
            onDoubleClick={cluster ? undefined : onDoubleClick}
            aria-label={cluster ? `${city}: ${count} ${hi ? "स्थान — ज़ूम करें" : "places — zoom in"}` : `${name}, ${city}`}
            aria-pressed={cluster ? undefined : selected}
            className="group pointer-events-auto absolute left-0 top-0 flex -translate-x-1/2 -translate-y-full flex-col items-center outline-none transition-opacity duration-300"
            style={{ opacity: dimmed ? 0.55 : 1 }}
        >
            {/* Label */}
            <span
                className={`mb-1.5 flex flex-col items-center whitespace-nowrap rounded-lg border text-center ${compact ? "px-2 py-0.5" : "px-2.5 py-1"} leading-tight shadow-[0_4px_16px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all duration-200 ${
                    selected ? "border-[#D6A85C]/70 bg-[#101722]/90" : "border-white/10 bg-[#101722]/75"
                } ${
                    labelAlways
                        ? "opacity-100"
                        : "pointer-events-none translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
                }`}
            >
                <span className={`font-semibold text-[#F5EBDD] ${compact ? "text-[11px]" : "text-[12px]"}`}>{label}</span>
                <span
                    className={`text-[10px] text-[#a9b3c4] ${(cluster && !compact) || selected ? "block" : "hidden group-hover:block group-focus-visible:block"}`}
                >
                    {sub}
                </span>
            </span>

            {/* Marker */}
            <span className="relative block">
                {selected && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: style.color }} />}
                <span
                    className={`relative flex items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110 group-focus-visible:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-[#F5EBDD] ${
                        selected
                            ? "shadow-[0_0_0_3px_#101722,0_0_0_5px_#F2C46D,0_8px_24px_rgba(0,0,0,0.5)]"
                            : "shadow-[0_0_0_2px_rgba(16,23,34,0.9),0_6px_16px_rgba(0,0,0,0.45)]"
                    }`}
                    style={{
                        width: size,
                        height: size,
                        background: `linear-gradient(160deg, ${style.color} 0%, ${style.color}d0 100%)`,
                        color: "#101722",
                    }}
                >
                    {cluster ? (
                        <span className={`font-bold tabular-nums ${compact ? "text-[13px]" : "text-[15px]"}`}>{count}</span>
                    ) : (
                        <Icon size={Math.round(size * 0.5)} strokeWidth={2.2} />
                    )}
                    {photo && photoState !== "failed" && (
                        <span className="absolute inset-[2.5px] overflow-hidden rounded-full">
                            <Image
                                src={m.image!}
                                alt=""
                                fill
                                sizes="48px"
                                draggable={false}
                                onLoad={() => setPhotoState("ok")}
                                onError={() => setPhotoState("failed")}
                                className={`object-cover transition-opacity duration-500 ${photoState === "ok" ? "opacity-100" : "opacity-0"}`}
                            />
                        </span>
                    )}
                </span>
                {/* Category badge on photo pins, so the type still reads */}
                {photo && photoState === "ok" && (
                    <span
                        className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#101722] text-[#101722]"
                        style={{ background: style.color }}
                    >
                        <Icon size={8} strokeWidth={2.8} />
                    </span>
                )}
                {/* Small category icon on clusters; a tick on visited places */}
                {cluster && (
                    <span className="absolute -right-1.5 -top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[#101722] bg-[#F5EBDD] text-[#101722]">
                        <Icon size={10} strokeWidth={2.6} />
                    </span>
                )}
                {!cluster && visited && !selected && (
                    <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#101722] bg-[#F2C46D]" aria-hidden />
                )}
            </span>

            {/* Stem down to the exact spot: grows on hover, so the pin rises off the map */}
            <span className="h-2.5 w-0.5 rounded-full bg-[#F5EBDD]/80 transition-all duration-200 group-hover:h-4 group-focus-visible:h-4" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#F5EBDD] shadow-[0_0_6px_rgba(245,235,221,0.8)]" />
            {/* Soft ground shadow under the spot (shows as the pin lifts) */}
            <span
                aria-hidden
                className="pointer-events-none absolute -bottom-1 left-1/2 h-1.5 w-3 -translate-x-1/2 rounded-full bg-black/50 opacity-0 blur-[2px] transition-all duration-200 group-hover:w-5 group-hover:opacity-80"
            />
        </button>
    );
});
