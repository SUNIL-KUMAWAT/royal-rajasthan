// Server-side helpers for the New Year section and guide (reads the full places data).
import { PLACES } from "@/constants/places";
import { NEW_YEAR_CITIES } from "@/constants/newYear";

/** Photo per city id: the city's own `image` if set, otherwise its first place's photo. */
export function newYearCityImages(): Record<string, string> {
    const images: Record<string, string> = {};
    for (const city of NEW_YEAR_CITIES) {
        const fallback = PLACES.find((p) => p.slug === city.places[0])?.images?.[0];
        const image = city.image ?? fallback;
        if (image) images[city.id] = image;
    }
    return images;
}
