// Builds the map's lakes from OpenStreetMap (© OpenStreetMap contributors, ODbL):
//   public/map/lakes.json  { "lakes": [{ "name": "Lake Pichola", "salt": false, "ring": [lng, lat, lng, lat, ...] }, ...] }
//
// Water bodies inside Rajasthan larger than MIN_KM2 (named ones from NAMED_MIN_KM2), outer rings only,
// simplified (~100 m). Relations (big lakes mapped as multipolygons, e.g. Sambhar) are stitched into rings.
//
//   node scripts/build-map-lakes.mjs
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const UA = "RajasthanPlacesMapBuilder/1.0 (build script)";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const MIN_KM2 = 3;
const NAMED_MIN_KM2 = 0.4;
const TOLERANCE = 0.0009; // degrees, ≈100 m

const outlineSrc = await fs.readFile(path.join(ROOT, "lib/map/outline.ts"), "utf8");
const OUTLINE = [...outlineSrc.matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map((m) => [Number(m[1]), Number(m[2])]);

function inside(lng, lat) {
    let hit = false;
    for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
        const [xi, yi] = OUTLINE[i];
        const [xj, yj] = OUTLINE[j];
        if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
}

/** Ring area in km² (equirectangular approximation, fine at lake scale). */
function areaKm2(ring) {
    let a = 0;
    const lat0 = ring[0][1];
    const kx = 111.32 * Math.cos((lat0 * Math.PI) / 180);
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] * kx + ring[i][0] * kx) * (ring[j][1] * 110.57 - ring[i][1] * 110.57);
    return Math.abs(a / 2);
}

function simplify(pts, tol) {
    if (pts.length < 4) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop();
        const [ax, ay] = pts[a];
        const [bx, by] = pts[b];
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1e-12;
        let best = -1;
        let bestD = tol;
        for (let i = a + 1; i < b; i++) {
            const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
            if (d > bestD) {
                bestD = d;
                best = i;
            }
        }
        if (best > 0) {
            keep[best] = 1;
            stack.push([a, best], [best, b]);
        }
    }
    return pts.filter((_, i) => keep[i]);
}

/** Joins way segments (arrays of [lng, lat]) end to end into closed rings. */
function stitch(segments) {
    const key = (p) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`;
    const left = segments.map((s) => s.slice());
    const rings = [];
    while (left.length) {
        let ring = left.shift();
        let grown = true;
        while (grown && key(ring[0]) !== key(ring[ring.length - 1])) {
            grown = false;
            for (let i = 0; i < left.length; i++) {
                const s = left[i];
                const end = key(ring[ring.length - 1]);
                if (key(s[0]) === end) ring = ring.concat(s.slice(1));
                else if (key(s[s.length - 1]) === end) ring = ring.concat(s.slice(0, -1).reverse());
                else continue;
                left.splice(i, 1);
                grown = true;
                break;
            }
        }
        if (key(ring[0]) === key(ring[ring.length - 1]) && ring.length > 3) rings.push(ring);
    }
    return rings;
}

async function overpass(q) {
    for (let i = 0; i < 4; i++) {
        try {
            const res = await fetch(OVERPASS, {
                method: "POST",
                headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
                body: "data=" + encodeURIComponent(q),
                signal: AbortSignal.timeout(400000),
            });
            if (res.ok) return (await res.json()).elements || [];
            console.log(`overpass ${res.status}, retrying`);
        } catch (e) {
            console.log(`overpass error ${e.message}, retrying`);
        }
        await new Promise((r) => setTimeout(r, 20000 * (i + 1)));
    }
    throw new Error("overpass failed");
}

// LAKES_OSM_JSON=<file>: reuse a saved Overpass response (its "elements" array) instead of querying again
const cached = process.env.LAKES_OSM_JSON;
const elements = cached ? JSON.parse(await fs.readFile(cached, "utf8")) : await overpass(`[out:json][timeout:300];
area["ISO3166-2"="IN-RJ"]->.rj;
(
  way(area.rj)["natural"="water"];
  relation(area.rj)["natural"="water"];
  way(area.rj)["landuse"="salt_pond"];
  relation(area.rj)["natural"="salt_pond"];
);
out geom;`);
console.log(`${elements.length} water elements`);

const lakes = [];
for (const el of elements) {
    const tags = el.tags || {};
    const name = tags["name:en"] || tags.name || "";
    // Rivers and canals are mapped as water areas too: lakes and reservoirs only
    if (/^(river|stream|canal|ditch|drain|wastewater)$/.test(tags.water || "") || tags.waterway) continue;
    let rings = [];
    if (el.type === "way" && el.geometry) rings = [el.geometry.map((g) => [g.lon, g.lat])];
    else if (el.type === "relation") rings = stitch((el.members || []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry.map((g) => [g.lon, g.lat])));
    for (const ring of rings) {
        if (ring.length < 4) continue;
        const area = areaKm2(ring);
        if (area < (name ? NAMED_MIN_KM2 : MIN_KM2)) continue;
        // Keep lakes whose centre is in the state
        const c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
        if (!inside(c[0], c[1])) continue;
        // A closed ring starts and ends on the same point, which Douglas–Peucker can't split: simplify the two
        // halves on either side of the point farthest from the start, then rejoin them
        let far = 1;
        for (let i = 1; i < ring.length; i++) {
            if (Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]) > Math.hypot(ring[far][0] - ring[0][0], ring[far][1] - ring[0][1])) far = i;
        }
        const s = [...simplify(ring.slice(0, far + 1), TOLERANCE), ...simplify(ring.slice(far), TOLERANCE).slice(1)];
        if (s.length < 4) continue;
        const salt = /salt/i.test(`${name} ${tags.water || ""} ${tags.landuse || ""} ${tags.natural || ""}`);
        lakes.push({ name, salt, area: Math.round(area * 10) / 10, ring: s.flatMap(([lng, lat]) => [Math.round(lng * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4]) });
    }
}
lakes.sort((a, b) => b.area - a.area);
const json = JSON.stringify({ lakes });
await fs.writeFile(path.join(ROOT, "public", "map", "lakes.json"), json);
console.log(`lakes.json: ${lakes.length} lakes, ${(json.length / 1024).toFixed(0)} KB`);
console.log(lakes.slice(0, 15).map((l) => `${l.name || "(unnamed)"} ${l.area} km²${l.salt ? " salt" : ""}`).join("\n"));
