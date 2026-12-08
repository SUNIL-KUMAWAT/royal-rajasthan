"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HINDI_PAGES_ENABLED, hasHindiVersion, languageFromPath, localizePath, type Language } from "@/lib/i18n";

export type { Language };

const STORAGE_KEY = "language";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function persist(lang: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage unavailable (private mode etc.) */
  }
}

/**
 * Two modes (HINDI_PAGES_ENABLED in lib/i18n.ts):
 * - On: the language comes from the URL ("/hi/..." = Hindi), so Hindi pages are
 *   server-rendered in Hindi and indexable. Switching language navigates to the counterpart URL.
 * - Off: one URL per page. The server always renders English (what search engines see);
 *   the toggle switches to Hindi in place and the choice is remembered in localStorage.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  // In-place mode: start in English so the first client render matches the server HTML
  const [inPlaceLanguage, setInPlaceLanguage] = useState<Language>("en");
  const language = HINDI_PAGES_ENABLED ? languageFromPath(pathname) : inPlaceLanguage;

  // Returning visitors who picked Hindi earlier get Hindi again
  useEffect(() => {
    try {
      if (!HINDI_PAGES_ENABLED) {
        if (localStorage.getItem(STORAGE_KEY) === "hi") setInPlaceLanguage("hi");
        return;
      }
      if (
        localStorage.getItem(STORAGE_KEY) === "hi" &&
        languageFromPath(window.location.pathname) === "en" &&
        hasHindiVersion(window.location.pathname)
      ) {
        router.replace(localizePath(window.location.pathname + window.location.search + window.location.hash, "hi"));
      }
    } catch {
      /* ignore */
    }
    // only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep <html lang> in sync for screen readers, translation tools and fonts
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback(
    (lang: Language) => {
      persist(lang);
      if (!HINDI_PAGES_ENABLED) {
        setInPlaceLanguage(lang);
        return;
      }
      const current = window.location.pathname + window.location.search + window.location.hash;
      const target = localizePath(current, lang);
      if (target !== current) router.push(target);
    },
    [router]
  );

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "hi" : "en");
  }, [language, setLanguage]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage }),
    [language, setLanguage, toggleLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
