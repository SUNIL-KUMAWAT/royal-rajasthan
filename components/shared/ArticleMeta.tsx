"use client";

import { CalendarClock, UserRound } from "lucide-react";
import Link from "@/components/LocalizedLink";
import { useLanguage } from "@/components/LanguageProvider";
import { AUTHOR, hasAuthor } from "@/constants/author";
import { formatUpdatedAt } from "@/lib/contentDates";

/**
 * Byline under an article title: "By <author> · Last updated <date>".
 * Each half shows only when it is real: the author once constants/author.ts is
 * filled in, the date when lib/contentDates has one for this page.
 */
export function ArticleMeta({ updatedAt, className = "" }: { updatedAt?: string; className?: string }) {
    const { language } = useLanguage();
    const isHi = language === "hi";
    if (!hasAuthor && !updatedAt) return null;

    return (
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-sm ${className}`}>
            {hasAuthor && (
                <span className="inline-flex items-center gap-1.5">
                    <UserRound size={14} aria-hidden="true" />
                    {isHi ? "लेखक: " : "By "}
                    <Link href="/about#author" rel="author" className="font-semibold underline-offset-2 hover:underline">
                        {AUTHOR.name}
                    </Link>
                </span>
            )}
            {updatedAt && (
                <span className="inline-flex items-center gap-1.5">
                    <CalendarClock size={14} aria-hidden="true" />
                    {isHi ? "अंतिम अपडेट: " : "Last updated: "}
                    <time dateTime={updatedAt}>{formatUpdatedAt(updatedAt, language)}</time>
                </span>
            )}
        </div>
    );
}
