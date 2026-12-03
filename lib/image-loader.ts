// Site-wide next/image loader (next.config.ts → images.loaderFile).
//
// Wikimedia Commons photos are loaded by the browser straight from Wikimedia's thumbnail CDN, at one of
// its standard thumbnail widths. Fetching them through the Next image optimiser (server side) gets
// "429 Too Many Requests" from Wikimedia, which rate-limits server traffic — so those photos never showed.
// Every other image goes through the built-in optimiser exactly as before.

/** Wikimedia's pre-rendered thumbnail widths (other widths are refused or rate-limited). */
const WIKIMEDIA_STEPS = [120, 250, 330, 500, 960, 1280];

function wikimediaThumb(src: string, width: number): string | null {
    let url: URL;
    try {
        url = new URL(src);
    } catch {
        return null;
    }
    if (url.hostname !== "upload.wikimedia.org" && url.hostname !== "thumb.wikimedia.org") return null;
    const step = WIKIMEDIA_STEPS.find((s) => s >= width) ?? WIKIMEDIA_STEPS[WIKIMEDIA_STEPS.length - 1];
    const p = url.pathname;
    // Already a thumbnail: …/thumb/a/ab/Name.jpg/960px-Name.jpg → swap the width (and drop tracking params)
    if (/\/thumb\//.test(p) && /\/\d+px-[^/]+$/.test(p)) return `${url.origin}${p.replace(/\/\d+px-([^/]+)$/, `/${step}px-$1`)}`;
    // Original file: …/commons/a/ab/Name.jpg → …/commons/thumb/a/ab/Name.jpg/<step>px-Name.jpg
    const m = p.match(/^(\/wikipedia\/[^/]+)\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|webp))$/i);
    if (m) return `${url.origin}${m[1]}/thumb/${m[2]}/${m[3]}/${m[4]}/${step}px-${m[4]}`;
    return `${url.origin}${p}`;
}

export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
    return wikimediaThumb(src, width) ?? `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality || 75}`;
}
