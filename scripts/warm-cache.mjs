// scripts/warm-cache.mjs
//
// Fills Next.js's image cache (.next/cache/images) after a deploy, so the first real visitor
// does not wait while the server downloads and re-encodes every remote photo (1-2 s per image,
// 20-40 s for a whole page on a cold cache).
//
// It reads the sitemap, opens every page, collects every /_next/image URL in its src/srcset
// (all widths a browser can ask for), and requests each one as WebP and as JPEG, like a modern
// and an old browser would. The cache is shared by all visitors, so one run warms it for everyone.
//
// Run it on the server, after `pm2 restart`:
//   npm run warm
// Options (env):
//   WARM_BASE=http://localhost:4333   server to warm (default: the local Next server, skips nginx)
//   WARM_CONCURRENCY=2                images encoded at once; keep low on a small VPS
//   WARM_WAIT_SECONDS=120             how long to wait for the server to come up
//   WARM_LEGACY=1                     also warm JPEG/PNG copies for browsers without WebP (doubles the work)

const BASE = (process.env.WARM_BASE || "http://localhost:4333").replace(/\/$/, "");
const CONCURRENCY = Number(process.env.WARM_CONCURRENCY) || 2;
const WAIT_SECONDS = Number(process.env.WARM_WAIT_SECONDS) || 120;

// Accept headers browsers send for images: WebP-capable first, then a legacy browser (JPEG/PNG).
// WebP only by default: practically every browser in use supports it.
const IMAGE_ACCEPTS = ["image/avif,image/webp,image/apng,image/*,*/*;q=0.8"];
if (process.env.WARM_LEGACY === "1") IMAGE_ACCEPTS.push("image/*,*/*;q=0.8");

// Remote hosts (Wikimedia above all) answer 429 when the optimizer fetches too fast: back off and retry.
const RETRY_DELAYS_MS = [5000, 15000, 45000];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
    const deadline = Date.now() + WAIT_SECONDS * 1000;
    while (Date.now() < deadline) {
        try {
            const res = await fetch(`${BASE}/`, { method: "HEAD" });
            if (res.ok) return;
        } catch {
            // not up yet
        }
        await sleep(2000);
    }
    throw new Error(`Server at ${BASE} did not respond within ${WAIT_SECONDS}s`);
}

async function getPagePaths() {
    const res = await fetch(`${BASE}/sitemap.xml`);
    if (!res.ok) throw new Error(`sitemap.xml: HTTP ${res.status}`);
    const xml = await res.text();
    const paths = new Set();
    for (const [, loc] of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
        const url = new URL(loc);
        paths.add(url.pathname + url.search);
    }
    return [...paths];
}

function extractImageUrls(html) {
    const urls = new Set();
    for (const [raw] of html.matchAll(/\/_next\/image\?[^"'\s,\\]+/g)) {
        urls.add(raw.replace(/&amp;/g, "&"));
    }
    return urls;
}

// Runs `worker` over `items` with at most `limit` in flight.
async function runPool(items, limit, worker) {
    let next = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (next < items.length) {
            const i = next++;
            await worker(items[i], i);
        }
    });
    await Promise.all(runners);
}

async function main() {
    const started = Date.now();
    console.log(`Warming ${BASE} ...`);
    await waitForServer();

    const pages = await getPagePaths();
    console.log(`Sitemap: ${pages.length} pages`);

    // 1. Open every page (also warms the page cache) and collect image URLs.
    const images = new Set();
    let pageErrors = 0;
    await runPool(pages, 4, async (path) => {
        try {
            const res = await fetch(BASE + path);
            if (!res.ok) {
                pageErrors++;
                console.warn(`  page ${res.status} ${path}`);
                return;
            }
            for (const u of extractImageUrls(await res.text())) images.add(u);
        } catch (err) {
            pageErrors++;
            console.warn(`  page failed ${path}: ${err.message}`);
        }
    });
    console.log(`Found ${images.size} image variants on ${pages.length} pages`);

    // 2. Request every image variant in both formats.
    const jobs = [...images].flatMap((u) => IMAGE_ACCEPTS.map((accept) => ({ u, accept })));
    let done = 0;
    let hits = 0;
    let misses = 0;
    let failed = 0;
    await runPool(jobs, CONCURRENCY, async ({ u, accept }) => {
        try {
            let res;
            for (let attempt = 0; ; attempt++) {
                res = await fetch(BASE + u, { headers: { Accept: accept } });
                await res.arrayBuffer();
                const retryable = res.status === 429 || res.status >= 500;
                if (!retryable || attempt >= RETRY_DELAYS_MS.length) break;
                await sleep(RETRY_DELAYS_MS[attempt]);
            }
            if (!res.ok) {
                failed++;
                console.warn(`  image ${res.status} ${decodeURIComponent(u).slice(0, 140)}`);
            } else if (res.headers.get("x-nextjs-cache") === "HIT") hits++;
            else misses++;
        } catch (err) {
            failed++;
            console.warn(`  image failed ${u.slice(0, 120)}: ${err.message}`);
        }
        done++;
        if (done % 200 === 0 || done === jobs.length) {
            console.log(`  ${done}/${jobs.length} (newly cached ${misses}, already cached ${hits}, failed ${failed})`);
        }
    });

    const secs = Math.round((Date.now() - started) / 1000);
    console.log(
        `Done in ${secs}s: ${misses} images newly cached, ${hits} already cached, ${failed} failed, ${pageErrors} page errors.`,
    );
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
