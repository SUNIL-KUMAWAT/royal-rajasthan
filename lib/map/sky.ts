// Time of day for the 3D map (no three.js here: safe for the HUD bundle).

export type SkyPhase = "day" | "golden" | "night";

/** The phase for a local hour: golden around sunrise and sunset, night after dark. */
export function phaseForHour(hour: number): SkyPhase {
    if (hour >= 19 || hour < 5) return "night";
    if (hour < 7.5 || hour >= 16.5) return "golden";
    return "day";
}
