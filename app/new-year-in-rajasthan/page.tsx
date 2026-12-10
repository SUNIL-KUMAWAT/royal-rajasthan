// app/new-year-in-rajasthan/page.tsx — evergreen New Year guide (same URL every year, year only in the title).
import type { Metadata } from "next";
import { alternatesFor, SITE_URL } from "@/lib/i18n";
import { PLACES } from "@/constants/places";
import { PLACES_HINDI } from "@/constants/places-hindi";
import { toPlaceCards } from "@/lib/places";
import { NEW_YEAR_CITIES, NEW_YEAR_FAQ, NEW_YEAR_PATH, upcomingNewYear } from "@/constants/newYear";
import { newYearCityImages } from "@/lib/newYear";
import NewYearGuide from "@/components/newyear/NewYearGuide";
import { pageUpdatedAt } from "@/lib/contentDates";

// Rebuild daily so the year in the title and content rolls over on its own.
export const revalidate = 86400;

const PAGE_URL = `${SITE_URL}${NEW_YEAR_PATH}`;

export async function generateMetadata(): Promise<Metadata> {
    const year = upcomingNewYear(new Date());
    const title = `New Year ${year} in Rajasthan - Best Places to Celebrate`;
    const description = `Where to celebrate New Year ${year} in Rajasthan: 31st December parties in Jaipur and Udaipur, Jaisalmer desert camps, Mount Abu, Pushkar and Ranthambore, plus Christmas-to-New Year travel tips.`;
    const image = newYearCityImages().jaisalmer;
    return {
        title,
        description,
        keywords: [
            `New Year ${year} in Rajasthan`,
            "New Year in Rajasthan",
            "best places to celebrate New Year in Rajasthan",
            "New Year in Jaipur",
            "New Year in Udaipur",
            "New Year desert camp Jaisalmer",
            "Mount Abu in winter",
            "Pushkar New Year",
            "Ranthambore safari in winter",
            "Rajasthan winter trip",
            "Christmas and New Year trip Rajasthan",
            "31st December party in Jaipur",
            "New Year party in Udaipur",
            "Udaipur honeymoon New Year",
            "New Year trip from Delhi to Jaipur",
        ],
        alternates: alternatesFor(NEW_YEAR_PATH),
        openGraph: {
            title,
            description,
            url: PAGE_URL,
            siteName: "Rajasthan Tourism Places",
            locale: "en_IN",
            type: "article",
            ...(image ? { images: [{ url: image, alt: `New Year ${year} in Rajasthan` }] } : {}),
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
            ...(image ? { images: [image] } : {}),
        },
        robots: {
            index: true,
            follow: true,
            googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
        },
    };
}

function cardsFor(list: typeof PLACES) {
    const slugs = new Set(NEW_YEAR_CITIES.flatMap((c) => c.places));
    return toPlaceCards(list.filter((p) => slugs.has(p.slug)));
}

export default function NewYearPage() {
    const year = upcomingNewYear(new Date());

    const breadcrumbSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: `New Year ${year} in Rajasthan`, item: PAGE_URL },
        ],
    };

    const faqSchema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: NEW_YEAR_FAQ.map((item) => ({
            "@type": "Question",
            name: item.q.en,
            acceptedAnswer: { "@type": "Answer", text: item.a.en },
        })),
    };

    const placesSchema = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `Best places to celebrate New Year ${year} in Rajasthan`,
        url: PAGE_URL,
        itemListElement: NEW_YEAR_CITIES.map((city, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: city.title.en,
            url: `${PAGE_URL}#${city.id}`,
        })),
    };

    return (
        <>
            {[breadcrumbSchema, faqSchema, placesSchema].map((schema) => (
                <script
                    key={schema["@type"]}
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
                />
            ))}
            <NewYearGuide
                year={year}
                images={newYearCityImages()}
                places={cardsFor(PLACES)}
                placesHi={cardsFor(PLACES_HINDI)}
                updatedAt={pageUpdatedAt("/new-year-in-rajasthan")}
            />
        </>
    );
}
