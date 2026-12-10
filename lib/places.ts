import type { Place } from "@/types";

/** Card-sized place record for listing pages (no history / gallery), keeps client bundles small. */
export type PlaceCard = Pick<
    Place,
    | "id" | "name" | "slug" | "city" | "category" | "description" | "rating"
    | "tags" | "isUNESCO" | "isOpen" | "visitDuration" | "bestTimeToVisit"
    | "reviews" | "isFeatured" | "yearBuilt" | "images"
> & {
    // Long "note" texts are only shown on the detail page
    timing: Omit<Place["timing"], "note">;
    ticket: Omit<Place["ticket"], "note">;
};

export function toPlaceCards(places: Place[]): PlaceCard[] {
    return places.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        city: p.city,
        category: p.category,
        description: p.description,
        rating: p.rating,
        reviews: p.reviews,
        isFeatured: p.isFeatured,
        timing: { open: p.timing.open, close: p.timing.close, closedOn: p.timing.closedOn },
        ticket: {
            isFree: p.ticket.isFree,
            indian: p.ticket.indian,
            foreigner: p.ticket.foreigner,
            childIndian: p.ticket.childIndian,
            childForeigner: p.ticket.childForeigner,
            camera: p.ticket.camera,
        },
        tags: p.tags || [],
        isUNESCO: p.isUNESCO,
        isOpen: p.isOpen,
        visitDuration: p.visitDuration,
        bestTimeToVisit: p.bestTimeToVisit,
        yearBuilt: p.yearBuilt,
        images: (p.images || []).slice(0, 1),
    }));
}

/**
 * Smallest card for the home page "Famous Places" grid: only the fields that grid shows
 * or filters on. The home page ships every place in both languages, so this keeps its HTML light.
 */
export type HomePlaceCard = Pick<
    Place,
    "id" | "name" | "slug" | "city" | "category" | "rating" | "tags" | "isUNESCO" | "isOpen" | "isFeatured"
> & {
    /** Shortened: the card shows two lines */
    description: string;
    images: string[];
    timing: Pick<Place["timing"], "open" | "close" | "closedOn">;
    ticket: Pick<Place["ticket"], "isFree" | "indian">;
    bestTimeToVisit: Pick<Place["bestTimeToVisit"], "months">;
    visitDuration: Pick<Place["visitDuration"], "recommended">;
};

const HOME_DESCRIPTION_LENGTH = 140;

function shorten(text: string, max: number): string {
    if (!text || text.length <= max) return text;
    const cut = text.slice(0, max);
    return cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).trimEnd() + "…";
}

export function toHomePlaceCards(places: Place[]): HomePlaceCard[] {
    return places.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        city: p.city,
        category: p.category,
        description: shorten(p.description, HOME_DESCRIPTION_LENGTH),
        rating: p.rating,
        isFeatured: p.isFeatured,
        isUNESCO: p.isUNESCO,
        isOpen: p.isOpen,
        tags: p.tags || [],
        images: (p.images || []).slice(0, 1),
        timing: { open: p.timing.open, close: p.timing.close, closedOn: p.timing.closedOn },
        ticket: { isFree: p.ticket.isFree, indian: p.ticket.indian },
        bestTimeToVisit: { months: p.bestTimeToVisit?.months },
        visitDuration: { recommended: p.visitDuration?.recommended },
    }));
}

/** Fields the trip planner needs to build an itinerary. */
export type TripPlace = Pick<
    Place,
    "id" | "name" | "slug" | "city" | "category" | "rating" | "ticket" | "timing" | "visitDuration" | "location" | "images"
>;

export function toTripPlaces(places: Place[]): TripPlace[] {
    return places.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        city: p.city,
        category: p.category,
        rating: p.rating,
        ticket: p.ticket,
        timing: p.timing,
        visitDuration: p.visitDuration,
        location: p.location,
        images: (p.images || []).slice(0, 1),
    }));
}
