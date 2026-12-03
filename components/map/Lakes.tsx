"use client";
// Lakes and reservoirs (OpenStreetMap, scripts/build-map-lakes.mjs): a living water surface with ripples,
// sky reflection and sun glints; salt lakes (Sambhar) read as shimmering salt flats.
// Not part of the initial load: fetched once the opening is over and the browser is idle.
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { project } from "@/lib/map/geo";
import { heightAtXZ } from "./terrain";

interface LakeFile {
    lakes: { name: string; salt: boolean; ring: number[] }[];
}

const waterVertex = /* glsl */ `
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}`;

const waterFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSky;
uniform float uNight;
uniform float uSalt;
uniform float uOpacity;
varying vec3 vWorld;
#include <fog_pars_fragment>
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
void main() {
    vec2 p = vWorld.xz;
    // Two drifting ripple layers -> a perturbed normal
    float e = 0.05;
    float a = n2(p * 9.0 + uTime * vec2(0.35, 0.2)) + 0.5 * n2(p * 23.0 - uTime * vec2(0.25, 0.4));
    float ax = n2((p + vec2(e, 0.0)) * 9.0 + uTime * vec2(0.35, 0.2)) + 0.5 * n2((p + vec2(e, 0.0)) * 23.0 - uTime * vec2(0.25, 0.4));
    float az = n2((p + vec2(0.0, e)) * 9.0 + uTime * vec2(0.35, 0.2)) + 0.5 * n2((p + vec2(0.0, e)) * 23.0 - uTime * vec2(0.25, 0.4));
    vec3 n = normalize(vec3((a - ax) * 0.6, 1.0, (a - az) * 0.6));
    vec3 v = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 deep = mix(vec3(0.05, 0.24, 0.30), vec3(0.02, 0.05, 0.10), uNight);
    vec3 col = mix(deep, uSky * 1.15, 0.25 + 0.6 * fres);
    // Sun glints
    vec3 hv = normalize(normalize(uSunDir) + v);
    float spec = pow(max(dot(n, hv), 0.0), 160.0);
    col += vec3(1.0, 0.92, 0.75) * spec * mix(1.6, 0.5, uNight);
    // Salt flats: pale pink-white crust with a faint wet sheen
    vec3 salt = vec3(0.86, 0.80, 0.78) * (0.9 + 0.1 * n2(p * 14.0)) * mix(1.0, 0.35, uNight);
    col = mix(col, salt + spec * 0.4, uSalt);
    gl_FragColor = vec4(col, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}`;

/** One mesh for all lakes: each outline triangulated flat at its shore height. */
function lakeGeometry(file: LakeFile, salt: boolean): THREE.BufferGeometry | null {
    const pos: number[] = [];
    for (const lake of file.lakes) {
        if (lake.salt !== salt) continue;
        const pts: THREE.Vector2[] = [];
        for (let i = 0; i < lake.ring.length; i += 2) {
            const [x, z] = project(lake.ring[i], lake.ring[i + 1]);
            pts.push(new THREE.Vector2(x, z));
        }
        if (pts.length > 3 && pts[0].equals(pts[pts.length - 1])) pts.pop();
        if (pts.length < 3) continue;
        // Water level: the highest of the shore and the middle. The elevation grid is coarse (~1 km), so a lake's
        // bed reads higher than its real surface; a flat sheet at the top of that never disappears under the ground.
        let level = -Infinity;
        let cx = 0;
        let cz = 0;
        for (const q of pts) {
            level = Math.max(level, heightAtXZ(q.x, q.y));
            cx += q.x / pts.length;
            cz += q.y / pts.length;
        }
        level = Math.max(level, heightAtXZ(cx, cz)) + 0.04;
        const tris = THREE.ShapeUtils.triangulateShape(pts, []);
        for (const [a, b, c] of tris) {
            for (const k of [a, b, c]) pos.push(pts[k].x, level, pts[k].y);
        }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return g;
}

export function Lakes({ started, sunDir, night }: { started: boolean; sunDir: THREE.Vector3; night: RefObject<number> }) {
    const [file, setFile] = useState<LakeFile | null>(null);

    // After the opening sequence, in an idle moment
    useEffect(() => {
        if (!started) return;
        let alive = true;
        const timer = window.setTimeout(() => {
            const go = () =>
                fetch("/map/lakes.json")
                    .then((r) => (r.ok ? r.json() : null))
                    .then((f: LakeFile | null) => alive && f && setFile(f))
                    .catch(() => {});
            const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
            if (ric) ric(go);
            else go();
        }, 6500);
        return () => {
            alive = false;
            window.clearTimeout(timer);
        };
    }, [started]);

    const layers = useMemo(() => {
        if (!file) return [];
        return [false, true].flatMap((salt) => {
            const geometry = lakeGeometry(file, salt);
            if (!geometry) return [];
            const material = new THREE.ShaderMaterial({
                uniforms: {
                    ...THREE.UniformsLib.fog,
                    uTime: { value: 0 },
                    uSunDir: { value: sunDir },
                    uSky: { value: new THREE.Color("#6f8fb0") },
                    uNight: { value: 0 },
                    uSalt: { value: salt ? 1 : 0 },
                    uOpacity: { value: 0 },
                },
                vertexShader: waterVertex,
                fragmentShader: waterFragment,
                transparent: true,
                depthWrite: false,
                fog: true,
                polygonOffset: true,
                polygonOffsetFactor: -6,
                polygonOffsetUnits: -12,
                // outlines map from 2D to the ground plane with their winding flipped: draw both faces
                side: THREE.DoubleSide,
            });
            return [{ geometry, material }];
        });
    }, [file, sunDir]);

    useEffect(
        () => () =>
            layers.forEach((l) => {
                l.geometry.dispose();
                l.material.dispose();
            }),
        [layers],
    );

    useFrame(({ clock }) => {
        const n = night.current ?? 0;
        for (const { material } of layers) {
            const u = material.uniforms;
            u.uTime.value = clock.getElapsedTime();
            u.uNight.value = n;
            (u.uSky.value as THREE.Color).setRGB(0.42 - 0.32 * n, 0.55 - 0.4 * n, 0.68 - 0.45 * n);
            u.uOpacity.value = Math.min(0.92, u.uOpacity.value + 0.01); // fade in on arrival
        }
    });

    return (
        <>
            {layers.map(({ geometry, material }, i) => (
                <mesh key={i} geometry={geometry} material={material} renderOrder={6} />
            ))}
        </>
    );
}
