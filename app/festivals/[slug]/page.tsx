import { FESTIVALS } from "@/constants/data";
import { alternatesFor } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import FestivalDetailClient from "./FestivalDetailClient";
import { FESTIVALS_HINDI } from "@/constants/festivals-hindi";
import { festivalUpdatedAt } from "@/lib/contentDates";

// Helper: Convert festival name to URL slug
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function findFestivalBySlug(slug: string) {
  const cleanSlug = slug.toLowerCase().trim();
  return FESTIVALS.find((f) => {
    const s = toSlug(f.name);
    return (
      s === cleanSlug ||
      s === `${cleanSlug}-festival` ||
      cleanSlug === s.replace("-festival", "")
    );
  });
}

// Generate all static params for SSG
export async function generateStaticParams() {
  return FESTIVALS.map((festival) => ({
    slug: toSlug(festival.name),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const festival = findFestivalBySlug(slug);
  if (!festival) return { title: "Festival Not Found" };

  const canonicalSlug = toSlug(festival.name);
  const title = festival.seo?.title || `${festival.name} - Dates, Highlights & Guide`;
  const description = festival.seo?.description || festival.description;
  const customKeywords = festival.seo?.keywords || festival.keywords || [];

  return {
    title,
    description,
    keywords: [
      festival.name,
      `${festival.name} festival`,
      `${festival.name} dates`,
      festival.location,
      ...customKeywords,
    ],
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    other: {
      "geo.region": "IN-RJ",
      "geo.placename": `${festival.location}, Rajasthan, India`,
    },
    openGraph: {
      title,
      description,
      images: [festival.image],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [festival.image],
    },
    alternates: alternatesFor(`/festivals/${canonicalSlug}`),
  };
}

export default async function FestivalDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const festival = findFestivalBySlug(slug);

  if (!festival) {
    notFound();
  }

  const canonicalSlug = toSlug(festival.name);

  // Find related festivals (same location or month, exclude self)
  const related = FESTIVALS.filter(
    (f) =>
      f.id !== festival.id &&
      (f.location === festival.location || f.month === festival.month)
  ).slice(0, 4);

  // If not enough related by location/month, fill with random ones
  if (related.length < 4) {
    const additional = FESTIVALS.filter(
      (f) => f.id !== festival.id && !related.find((r) => r.id === f.id)
    ).slice(0, 4 - related.length);
    related.push(...additional);
  }

  // JSON-LD Schemas for AI Search & Google Rich Snippets
  const eventSchema = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: festival.name,
    description: festival.description,
    image: festival.image,
    url: `https://rajasthanplaces.in/festivals/${canonicalSlug}`,
    location: {
      "@type": "Place",
      name: festival.location,
      address: {
        "@type": "PostalAddress",
        addressLocality: festival.location,
        addressRegion: "Rajasthan",
        addressCountry: "IN",
      },
    },
    startDate: festival.nextDate || undefined,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    organizer: {
      "@type": "Organization",
      name: "Department of Tourism, Government of Rajasthan",
      url: "https://www.tourism.rajasthan.gov.in",
    },
    performer: {
      "@type": "PerformingGroup",
      name: "Local Folk Artists",
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: `https://rajasthanplaces.in/festivals/${canonicalSlug}`,
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://rajasthanplaces.in",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Festivals",
        item: "https://rajasthanplaces.in/culture",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: festival.name,
        item: `https://rajasthanplaces.in/festivals/${canonicalSlug}`,
      },
    ],
  };

  const faqSchema =
    festival.faqs && festival.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: festival.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer,
            },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
      <FestivalDetailClient
        festival={festival}
        related={related}
        festivalHi={FESTIVALS_HINDI.find((f) => f.id === festival.id)}
        relatedHi={related.map((r) => FESTIVALS_HINDI.find((f) => f.id === r.id) ?? r)}
        updatedAt={festivalUpdatedAt(festival.id)}
      />
    </>
  );
}
