// scripts/generate-content-dates.mjs
//
// Writes constants/contentDates.json: the real "last updated" date of every page,
// taken from git. For a place, festival or market it is the newest commit that touched
// that entry's lines (English or Hindi data); for a static page, the newest commit that
// touched its files. The sitemap's <lastmod> and the "Last updated" line on articles
// both read this file, so they change only when the content does.
//
// Run after committing content changes:   npm run content-dates
// Needs full git history (not a shallow clone).

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const OUT = "constants/contentDates.json";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 30 });

/** Commit date (YYYY-MM-DD, IST) of every line of a file. Uncommitted lines get today. */
function lineDates(file) {
    const out = git("blame", "--line-porcelain", "--", file).split("\n");
    const dates = [];
    let time = 0;
    for (const line of out) {
        if (line.startsWith("committer-time ")) time = Number(line.slice(15));
        else if (line.startsWith("\t")) dates.push(toDay(time * 1000));
    }
    return dates;
}

/** Last commit date of any of the given paths. */
function pathDate(paths) {
    const iso = git("log", "-1", "--format=%cI", "--", ...paths).trim();
    if (!iso) throw new Error(`No git history for ${paths.join(", ")}`);
    return toDay(Date.parse(iso));
}

const toDay = (ms) => new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10); // IST
const max = (a, b) => (!a || b > a ? b : a);

/**
 * Splits a data file into the objects that start at `indent` spaces, and returns
 * key -> newest date among that object's lines. The key is the first `"<keyField>": value`
 * line inside the object.
 */
function entryDates(file, indent, keyField, into = {}) {
    const src = readFileSync(file, "utf8").replace(/\n$/, "").split("\n");
    const dates = lineDates(file);
    if (src.length !== dates.length) throw new Error(`Line count mismatch for ${file}: ${src.length} vs ${dates.length}`);

    const open = " ".repeat(indent) + "{";
    const close = new RegExp(`^ {${indent}}\\},?\\s*$`);
    const keyRe = new RegExp(`^\\s*"${keyField}":\\s*"?([^",]+)"?,?\\s*$`);
    let start = -1;
    let key = null;
    for (let i = 0; i < src.length; i++) {
        const line = src[i].replace(/\r$/, "");
        if (start < 0) {
            if (line === open) { start = i; key = null; }
            continue;
        }
        if (key === null) {
            const m = keyRe.exec(line);
            if (m) key = m[1];
        }
        if (close.test(line)) {
            if (key !== null) {
                let d = into[key];
                for (let j = start; j <= i; j++) d = max(d, dates[j]);
                into[key] = d;
            }
            start = -1;
        }
    }
    return into;
}

// --- data-driven pages (English + Hindi data merged: either one changing updates the page)
const places = {};
entryDates("constants/places.ts", 4, "slug", places);
entryDates("constants/places-hindi.ts", 4, "slug", places);

const festivals = {}; // keyed by id: the URL slug is derived from the English name
entryDates("constants/festivals.ts", 4, "id", festivals);
entryDates("constants/festivals-hindi.ts", 4, "id", festivals);

const shoppingDistricts = {};
entryDates("constants/shopping.ts", 8, "slug", shoppingDistricts);
entryDates("constants/shopping-hindi.ts", 8, "slug", shoppingDistricts);

const shoppingPlaces = {}; // keyed by place id (shared by English and Hindi data)
entryDates("constants/shopping.ts", 16, "id", shoppingPlaces);
entryDates("constants/shopping-hindi.ts", 16, "id", shoppingPlaces);

// --- static pages: route -> the files that make up its content
const STATIC = {
    "/": ["app/page.tsx", "components/home"],
    "/places": ["app/places/page.tsx", "app/places/PlacesClient.tsx"],
    "/culture": ["app/culture"],
    "/new-year-in-rajasthan": ["app/new-year-in-rajasthan", "components/newyear", "constants/newYear.ts", "lib/newYear.ts"],
    "/festivals": ["app/festivals/page.tsx"],
    "/shopping": ["app/shopping/page.tsx", "app/shopping/ShoppingClient.tsx"],
    "/plan-trip": ["app/plan-trip"],
    "/destinations": ["app/destinations", "constants/destinations.ts"],
    "/gallery": ["app/gallery"],
    "/about": ["app/about", "constants/author.ts"],
    "/contact": ["app/contact"],
    "/privacy-policy": ["app/privacy-policy"],
    "/terms-of-service": ["app/terms-of-service"],
    "/cookie-policy": ["app/cookie-policy"],
};
const pages = {};
for (const [route, paths] of Object.entries(STATIC)) pages[route] = pathDate(paths);

const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
writeFileSync(
    OUT,
    JSON.stringify(
        {
            pages,
            places: sortKeys(places),
            festivals: sortKeys(festivals),
            shoppingDistricts: sortKeys(shoppingDistricts),
            shoppingPlaces: sortKeys(shoppingPlaces),
        },
        null,
        2
    ) + "\n"
);
console.log(
    `${OUT}: ${Object.keys(pages).length} pages, ${Object.keys(places).length} places, ` +
        `${Object.keys(festivals).length} festivals, ${Object.keys(shoppingDistricts).length} districts, ` +
        `${Object.keys(shoppingPlaces).length} markets`
);
