// constants/author.ts
//
// The person behind the site. Fill these in with real details: Google rewards
// travel content written by someone who has actually been there.
//
// Until `name` is filled in, the site shows no author anywhere (no byline on
// articles, no author section on /about), so nothing made-up goes live.

export interface Author {
    /** Your real name, as you want it on every article. */
    name: string;
    /** Optional photo in /public, e.g. "/author.jpg". */
    photo?: string;
    /** Who you are and your connection to Rajasthan (2–4 sentences). */
    bio: { en: string; hi: string };
    /** Places you have visited yourself. Each one shows as a chip on /about. */
    placesVisited: { en: string; hi: string }[];
    /** Profiles that confirm who you are (Instagram, LinkedIn, YouTube...). */
    sameAs: string[];
}

export const AUTHOR: Author = {
    name: "",
    photo: undefined,
    bio: {
        en: "",
        hi: "",
    },
    placesVisited: [
        // { en: "Amber Fort, Jaipur", hi: "आमेर किला, जयपुर" },
    ],
    sameAs: [],
};

export const hasAuthor = AUTHOR.name.trim().length > 0;
