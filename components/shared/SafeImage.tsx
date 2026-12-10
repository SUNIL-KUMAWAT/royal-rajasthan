"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { ImageOff } from "lucide-react";

/**
 * next/image that shows a neutral placeholder instead of the browser's broken-image icon
 * and alt text when the photo fails to load (e.g. the remote host rate-limits the image optimizer).
 * Use with `fill` inside a positioned container, like next/image.
 */
export function SafeImage({ className, alt, ...props }: ImageProps) {
    const [failed, setFailed] = useState(false);

    if (failed) {
        return (
            <div
                role="img"
                aria-label={alt}
                className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gold-200 via-gold-100 to-maroon-100 dark:from-gray-800 dark:via-gray-800 dark:to-gray-900"
            >
                <ImageOff size={28} className="text-gold-700/50 dark:text-gray-600" aria-hidden="true" />
            </div>
        );
    }

    return <Image {...props} alt={alt} className={className} onError={() => setFailed(true)} />;
}
