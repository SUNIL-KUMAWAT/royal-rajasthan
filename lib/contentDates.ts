// lib/contentDates.ts
//
// Real "last updated" dates for every page, generated from git by
// scripts/generate-content-dates.mjs (run `npm run content-dates` after committing content).
// A page with no recorded date returns undefined: callers then leave the date out
// rather than inventing one.

import dates from "@/constants/contentDates.json";

type DateMap = Record<string, string | undefined>;

const pages = dates.pages as DateMap;
const places = dates.places as DateMap;
const festivals = dates.festivals as DateMap;
const shoppingDistricts = dates.shoppingDistricts as DateMap;
const shoppingPlaces = dates.shoppingPlaces as DateMap;

/** Static route, e.g. "/about". */
export const pageUpdatedAt = (route: string) => pages[route];
export const placeUpdatedAt = (slug: string) => places[slug];
export const festivalUpdatedAt = (id: number | string) => festivals[String(id)];
export const shoppingDistrictUpdatedAt = (slug: string) => shoppingDistricts[slug];
/** Market/bazaar, by its data id (shared by English and Hindi data). */
export const shoppingPlaceUpdatedAt = (id: string) => shoppingPlaces[id];

/** "10 December 2026" / "10 दिसंबर 2026" */
export function formatUpdatedAt(isoDay: string, language: "en" | "hi" = "en") {
    return new Date(`${isoDay}T00:00:00+05:30`).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
    });
}
