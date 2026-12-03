"use client";
// Festivals tab: sky lanterns drift up from the places with upcoming festivals, and fireworks burst over
// the next one. Two particle systems (one draw call each), generated in code — nothing to download.
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useMemo, useRef } from "react";
import { project } from "@/lib/map/geo";
import type { MapMarker } from "@/lib/map/types";
import { heightAtXZ } from "./terrain";

const LANTERNS_PER_PLACE = 14;
const FIREWORK_SPARKS = 90;

/** Festivals to celebrate: those coming up soonest (else the featured ones), one per town. */
function pickFestivals(markers: MapMarker[], today: number) {
    const fest = markers.filter((m) => m.mode === "festivals");
    const upcoming = fest
        .filter((m) => m.nextDate && new Date(m.nextDate).getTime() >= today - 86400000)
        .sort((a, b) => new Date(a.nextDate!).getTime() - new Date(b.nextDate!).getTime());
    const list = upcoming.length ? upcoming : [...fest].sort((a, b) => b.priority - a.priority);
    const seen = new Set<string>();
    return list.filter((m) => !seen.has(m.city) && seen.add(m.city)).slice(0, 6);
}

const particleVertex = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / -mv.z;
    vColor = aColor;
    vAlpha = aAlpha;
}`;

const particleFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float core = smoothstep(0.45, 0.0, r);
    float glow = smoothstep(1.0, 0.0, r) * 0.45;
    gl_FragColor = vec4(vColor * (1.0 + core), (core + glow) * vAlpha);
}`;

function makePoints(count: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(count), 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(count), 1));
    const m = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 400 } },
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    return { geometry: g, material: m };
}

const FIREWORK_COLORS = ["#ffd27a", "#ff7aa8", "#7ae3ff", "#b9ff8a", "#ffa35c"].map((c) => new THREE.Color(c));

export function FestivalFx({ markers, active, reducedMotion }: { markers: MapMarker[]; active: boolean; reducedMotion: boolean }) {
    const size = useThree((s) => s.size);
    const places = useMemo(() => {
        return pickFestivals(markers, Date.now()).map((m) => {
            const [x, z] = project(m.lng, m.lat);
            return new THREE.Vector3(x, heightAtXZ(x, z), z);
        });
    }, [markers]);

    const lanterns = useMemo(() => {
        const sys = makePoints(places.length * LANTERNS_PER_PLACE);
        // Each lantern: a home place, an offset, a life phase and a drift
        const seeds = Array.from({ length: places.length * LANTERNS_PER_PLACE }, (_, i) => ({
            home: places[Math.floor(i / LANTERNS_PER_PLACE)],
            ox: (Math.random() - 0.5) * 1.2,
            oz: (Math.random() - 0.5) * 1.2,
            phase: Math.random(),
            life: 7 + Math.random() * 5,
            sway: Math.random() * Math.PI * 2,
            size: 2.2 + Math.random() * 1.6,
        }));
        return { ...sys, seeds };
    }, [places]);

    const fireworks = useMemo(() => {
        const sys = makePoints(FIREWORK_SPARKS);
        const vel = new Float32Array(FIREWORK_SPARKS * 3);
        return { ...sys, vel, start: -10, origin: new THREE.Vector3(), color: FIREWORK_COLORS[0] };
    }, []);

    const fade = useRef(0);
    const v = useMemo(() => new THREE.Vector3(), []);

    useFrame(({ clock }, delta) => {
        const t = clock.getElapsedTime();
        fade.current = THREE.MathUtils.damp(fade.current, active && !reducedMotion ? 1 : 0, 2.5, delta);
        const f = fade.current;
        lanterns.material.uniforms.uScale.value = size.height;
        fireworks.material.uniforms.uScale.value = size.height;
        if (f < 0.01) return;

        // Lanterns rise, sway and fade over their life, then start again
        const lp = lanterns.geometry.attributes.position.array as Float32Array;
        const ls = lanterns.geometry.attributes.aSize.array as Float32Array;
        const lc = lanterns.geometry.attributes.aColor.array as Float32Array;
        const la = lanterns.geometry.attributes.aAlpha.array as Float32Array;
        lanterns.seeds.forEach((s, i) => {
            const p = (t / s.life + s.phase) % 1;
            const rise = p * 4.2;
            lp[i * 3] = s.home.x + s.ox + Math.sin(t * 0.6 + s.sway) * 0.25 + p * 0.8; // drift east with the breeze
            lp[i * 3 + 1] = s.home.y + 0.3 + rise;
            lp[i * 3 + 2] = s.home.z + s.oz + Math.cos(t * 0.5 + s.sway) * 0.2;
            ls[i] = s.size;
            lc[i * 3] = 1.0;
            lc[i * 3 + 1] = 0.55 + 0.1 * Math.sin(t * 7 + i);
            lc[i * 3 + 2] = 0.2;
            la[i] = f * THREE.MathUtils.smoothstep(p, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(p, 0.7, 1)) * (0.75 + 0.25 * Math.sin(t * 9 + i * 3));
        });
        lanterns.geometry.attributes.position.needsUpdate = true;
        lanterns.geometry.attributes.aSize.needsUpdate = true;
        lanterns.geometry.attributes.aColor.needsUpdate = true;
        lanterns.geometry.attributes.aAlpha.needsUpdate = true;

        // Fireworks over the next festival: a burst every few seconds
        if (!places.length) return;
        const fw = fireworks;
        if (t - fw.start > 3.2) {
            fw.start = t;
            fw.origin.copy(places[0]).add(v.set((Math.random() - 0.5) * 1.5, 3.2 + Math.random(), (Math.random() - 0.5) * 1.5));
            fw.color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
            for (let i = 0; i < FIREWORK_SPARKS; i++) {
                // Even spread over a sphere
                const y = 1 - (2 * (i + 0.5)) / FIREWORK_SPARKS;
                const r = Math.sqrt(1 - y * y);
                const a = i * 2.39996;
                const speed = 1.6 + Math.random() * 0.5;
                fw.vel[i * 3] = Math.cos(a) * r * speed;
                fw.vel[i * 3 + 1] = y * speed;
                fw.vel[i * 3 + 2] = Math.sin(a) * r * speed;
            }
        }
        const age = t - fw.start;
        const fp = fw.geometry.attributes.position.array as Float32Array;
        const fs = fw.geometry.attributes.aSize.array as Float32Array;
        const fc = fw.geometry.attributes.aColor.array as Float32Array;
        const fa = fw.geometry.attributes.aAlpha.array as Float32Array;
        const spread = 1 - Math.exp(-age * 2.2); // fast out, then slows (drag)
        for (let i = 0; i < FIREWORK_SPARKS; i++) {
            fp[i * 3] = fw.origin.x + fw.vel[i * 3] * spread;
            fp[i * 3 + 1] = fw.origin.y + fw.vel[i * 3 + 1] * spread - age * age * 0.35; // gravity
            fp[i * 3 + 2] = fw.origin.z + fw.vel[i * 3 + 2] * spread;
            fs[i] = 1.8;
            fc[i * 3] = fw.color.r;
            fc[i * 3 + 1] = fw.color.g;
            fc[i * 3 + 2] = fw.color.b;
            fa[i] = f * (1 - THREE.MathUtils.smoothstep(age, 0.6, 1.9)) * (0.7 + 0.3 * Math.sin(age * 30 + i));
        }
        fw.geometry.attributes.position.needsUpdate = true;
        fw.geometry.attributes.aSize.needsUpdate = true;
        fw.geometry.attributes.aColor.needsUpdate = true;
        fw.geometry.attributes.aAlpha.needsUpdate = true;
    });

    return (
        <>
            <points geometry={lanterns.geometry} material={lanterns.material} renderOrder={15} frustumCulled={false} />
            <points geometry={fireworks.geometry} material={fireworks.material} renderOrder={15} frustumCulled={false} />
        </>
    );
}

// ---------------------------------------------------------------------------
// Shopping tab: pulsing rings on the ground at each market town, sized by how many markets it has.
// ---------------------------------------------------------------------------

const ringVertex = /* glsl */ `
attribute float aSize;
attribute float aSeed;
uniform float uScale;
varying float vSeed;
void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / -mv.z;
    vSeed = aSeed;
}`;

const ringFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying float vSeed;
void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    // Two rings expanding outward, plus a soft core
    float a = 0.0;
    for (int k = 0; k < 2; k++) {
        float p = fract(uTime * 0.45 + vSeed + float(k) * 0.5);
        a += smoothstep(0.08, 0.0, abs(r - p)) * (1.0 - p);
    }
    a += smoothstep(0.35, 0.0, r) * 0.55;
    vec3 col = mix(vec3(0.72, 0.6, 0.86), vec3(1.0, 0.8, 0.45), smoothstep(0.0, 0.5, r));
    gl_FragColor = vec4(col, a * uOpacity);
}`;

export function ShoppingFx({ markers, active, reducedMotion }: { markers: MapMarker[]; active: boolean; reducedMotion: boolean }) {
    const size = useThree((s) => s.size);
    const sys = useMemo(() => {
        const shops = markers.filter((m) => m.mode === "shopping");
        const g = new THREE.BufferGeometry();
        const pos: number[] = [];
        const sizes: number[] = [];
        const seeds: number[] = [];
        shops.forEach((m, i) => {
            const [x, z] = project(m.lng, m.lat);
            pos.push(x, heightAtXZ(x, z) + 0.06, z);
            // priority ≈ number of markets (+20 for towns): bigger bazaars, bigger rings
            sizes.push(6 + Math.min(14, Math.max(0, m.priority - 15) * 0.6));
            seeds.push((i * 0.37) % 1);
        });
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
        g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
        const m = new THREE.ShaderMaterial({
            uniforms: { uScale: { value: 400 }, uTime: { value: 0 }, uOpacity: { value: 0 } },
            vertexShader: ringVertex,
            fragmentShader: ringFragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        return { g, m };
    }, [markers]);
    const fade = useRef(0);
    useFrame(({ clock }, delta) => {
        fade.current = THREE.MathUtils.damp(fade.current, active ? 1 : 0, 3, delta);
        sys.m.uniforms.uOpacity.value = fade.current * 0.9;
        sys.m.uniforms.uTime.value = reducedMotion ? 0.3 : clock.getElapsedTime();
        sys.m.uniforms.uScale.value = size.height;
    });
    return <points geometry={sys.g} material={sys.m} renderOrder={9} frustumCulled={false} visible={fade.current > 0.01 || active} />;
}
