// Builds the map's road layer from OpenStreetMap (© OpenStreetMap contributors, ODbL):
//   public/map/roads-nh.json  national highways + expressways (motorway, trunk)
//   public/map/roads-sh.json  state highways / main roads (primary)
//
// Only roads inside Rajasthan are kept, simplified (~150 m tolerance) and stored compactly:
//   { "scale": 10000, "lines": [[lng0, lat0, dLng1, dLat1, dLng2, dLat2, ...], ...], "refs": ["NH 48", ...] }
// (integer 1e-4° units, delta-encoded) so each file is small and only fetched when the map needs it.
//
//   node scripts/build-map-roads.mjs
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "public", "map");
const UA = "RajasthanPlacesMapBuilder/1.0 (build script)";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const SCALE = 10000; // 1e-4° ≈ 11 m
const TOLERANCE = 0.0014; // degrees, ≈150 m

// --- the state outline, read from lib/map/outline.ts ---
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

async function overpass(highway) {
    const q = `[out:json][timeout:300];
area["ISO3166-2"="IN-RJ"]->.rj;
way(area.rj)["highway"~"^(${highway})$"];
out geom tags;`;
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

/** Douglas–Peucker on [lng, lat] points. */
function simplify(pts, tol) {
    if (pts.length < 3) return pts;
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

function encode(ways) {
    const lines = [];
    const refs = [];
    let points = 0;
    for (const w of ways) {
        if (!w.geometry) continue;
        // Split into runs that stay inside the state
        let run = [];
        const flush = () => {
            const s = simplify(run, TOLERANCE);
            if (s.length >= 2) {
                const out = [];
                let px = 0;
                let py = 0;
                s.forEach(([lng, lat], i) => {
                    const x = Math.round(lng * SCALE);
                    const y = Math.round(lat * SCALE);
                    out.push(i ? x - px : x, i ? y - py : y);
                    px = x;
                    py = y;
                });
                lines.push(out);
                refs.push((w.tags?.ref || "").split(";")[0].trim());
                points += s.length;
            }
            run = [];
        };
        for (const g of w.geometry) {
            if (inside(g.lon, g.lat)) run.push([g.lon, g.lat]);
            else flush();
        }
        flush();
    }
    return { data: { scale: SCALE, lines, refs }, points };
}

for (const [file, highway] of [
    ["roads-nh.json", "motorway|motorway_link|trunk"],
    ["roads-sh.json", "primary"],
]) {
    console.log(`fetching ${highway} ...`);
    const ways = await overpass(highway);
    const { data, points } = encode(ways);
    const json = JSON.stringify(data);
    await fs.writeFile(path.join(OUT, file), json);
    console.log(`${file}: ${ways.length} ways -> ${data.lines.length} lines, ${points} points, ${(json.length / 1024).toFixed(0)} KB`);
}
