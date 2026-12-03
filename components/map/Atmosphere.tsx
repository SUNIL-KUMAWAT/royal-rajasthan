"use client";
// Sky, sun and time of day for the 3D map.
//  - A sky dome with a vertical gradient, a sun (or moon) glow and, at night, stars.
//  - The sun, sky light and haze change with the phase (day / golden hour / night) and glide between phases.
//  - At night, city lights glow across the state.
// Everything is generated in code: nothing to download.
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useMemo, useRef, type RefObject } from "react";
import { CITY_COORDS, inRajasthan, project } from "@/lib/map/geo";
import type { SkyPhase } from "@/lib/map/sky";
import { heightAtXZ, type TerrainUniforms } from "./terrain";

export type { SkyPhase };

interface Look {
    skyTop: string;
    /** Sky colour at the horizon (seen when the camera tilts toward it). */
    horizon: string;
    /** Deep haze below the horizon: the terrain's far edges, the fog and the backdrop dissolve into it. */
    ground: string;
    sunColor: string;
    sunIntensity: number;
    /** Direction the light comes from (normalised in use). */
    sunDir: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    fill: number;
    exposure: number;
    /** 0 = day, 1 = full night (stars, city lights). */
    night: number;
}

const LOOKS: Record<SkyPhase | "dawn", Look> = {
    day: {
        skyTop: "#10233d",
        horizon: "#4e6680",
        ground: "#111925",
        sunColor: "#fff1da",
        sunIntensity: 3.2,
        sunDir: [-0.55, 0.62, -0.42],
        hemiSky: "#dfe9ff",
        hemiGround: "#6b5940",
        hemiIntensity: 1.0,
        fill: 0.3,
        exposure: 1.22,
        night: 0,
    },
    golden: {
        skyTop: "#1f1834",
        horizon: "#b06a3e",
        ground: "#1d1519",
        sunColor: "#ffae66",
        sunIntensity: 3.4,
        sunDir: [-0.95, 0.2, -0.12],
        hemiSky: "#ffd3ad",
        hemiGround: "#4b3122",
        hemiIntensity: 0.78,
        fill: 0.18,
        exposure: 1.16,
        night: 0.15,
    },
    // Morning golden hour: the same light from the east
    dawn: {
        skyTop: "#1b1a36",
        horizon: "#a8704d",
        ground: "#1b161d",
        sunColor: "#ffc185",
        sunIntensity: 3.2,
        sunDir: [0.95, 0.22, -0.1],
        hemiSky: "#ffdcc0",
        hemiGround: "#4b3122",
        hemiIntensity: 0.8,
        fill: 0.18,
        exposure: 1.16,
        night: 0.1,
    },
    night: {
        skyTop: "#03050b",
        horizon: "#141d33",
        ground: "#05070c",
        sunColor: "#a9bdff",
        sunIntensity: 0.75,
        sunDir: [0.45, 0.7, -0.55],
        hemiSky: "#4d5f8c",
        hemiGround: "#15151c",
        hemiIntensity: 0.38,
        fill: 0.12,
        exposure: 1.02,
        night: 1,
    },
};

function lookFor(phase: SkyPhase): Look {
    if (phase === "golden" && new Date().getHours() < 12) return LOOKS.dawn;
    return LOOKS[phase];
}

// ---------------------------------------------------------------------------
// Sky dome
// ---------------------------------------------------------------------------

const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane
}`;

// Colours are sRGB and written as-is (no tone mapping), so the horizon matches the terrain's edge haze exactly
const skyFragment = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uTime;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.55, h));
    // Below the horizon: fade from the horizon glow into the deep ground haze
    col = mix(uGround, col, smoothstep(-0.14, 0.0, h));
    // Sun / moon: a tight core and a wide glow
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunColor * (pow(s, 900.0) * 1.2 + pow(s, 24.0) * 0.22 + pow(s, 4.0) * 0.06) * smoothstep(-0.1, 0.05, h);
    // Stars
    if (uNight > 0.0) {
        vec3 g = floor(d * 260.0);
        float st = step(0.9965, hash(g));
        float tw = 0.6 + 0.4 * sin(uTime * (1.0 + hash(g + 1.0) * 3.0) + hash(g) * 30.0);
        col += vec3(0.9, 0.93, 1.0) * st * tw * uNight * smoothstep(0.04, 0.35, h) * 0.85;
    }
    gl_FragColor = vec4(col, 1.0);
}`;

function SkyDome({ uniforms }: { uniforms: Record<string, THREE.IUniform> }) {
    const mesh = useRef<THREE.Mesh>(null);
    const material = useMemo(
        () =>
            new THREE.ShaderMaterial({
                uniforms,
                vertexShader: skyVertex,
                fragmentShader: skyFragment,
                side: THREE.BackSide,
                depthWrite: false,
                toneMapped: false,
                fog: false,
            }),
        [uniforms],
    );
    useFrame(({ camera }) => {
        mesh.current?.position.copy(camera.position);
    });
    return (
        <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
            <sphereGeometry args={[800, 32, 16]} />
        </mesh>
    );
}

// ---------------------------------------------------------------------------
// City lights (night)
// ---------------------------------------------------------------------------

/** Rough brightness of the bigger cities; others get a small glow. */
const CITY_WEIGHT: Record<string, number> = {
    jaipur: 1,
    jodhpur: 0.85,
    kota: 0.75,
    udaipur: 0.7,
    bikaner: 0.7,
    ajmer: 0.65,
    alwar: 0.55,
    bhilwara: 0.55,
    "sri ganganagar": 0.5,
    bharatpur: 0.5,
    sikar: 0.45,
    pali: 0.4,
    jaisalmer: 0.4,
    chittorgarh: 0.4,
};

const lightVertex = /* glsl */ `
attribute float aSize;
attribute float aSeed;
uniform float uScale;
uniform float uTime;
varying float vFlicker;
void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / -mv.z;
    vFlicker = 0.85 + 0.15 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 40.0);
}`;

const lightFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vFlicker;
void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, r);
    a = a * a;
    gl_FragColor = vec4(uColor * (0.6 + 0.8 * a), a * uOpacity * vFlicker);
}`;

/** City lights; place inside the terrain group (they sit on the ground). Visible at night only. */
export function CityLights({ night }: { night: RefObject<number> }) {
    const size = useThree((s) => s.size);
    const { geometry, material } = useMemo(() => {
        const pos: number[] = [];
        const sizes: number[] = [];
        const seeds: number[] = [];
        let seed = 1;
        const rnd = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        for (const [name, [lat, lng]] of Object.entries(CITY_COORDS)) {
            if (/rural/.test(name) || !inRajasthan(lat, lng)) continue;
            const w = CITY_WEIGHT[name] ?? 0.22;
            const [cx, cz] = project(lng, lat);
            // A soft core glow plus a scatter of street-light specks around it
            const specks = Math.round(4 + w * 26);
            for (let i = 0; i <= specks; i++) {
                const core = i === 0;
                const r = core ? 0 : Math.sqrt(rnd()) * (0.25 + w * 0.9);
                const a = rnd() * Math.PI * 2;
                const x = cx + Math.cos(a) * r;
                const z = cz + Math.sin(a) * r;
                pos.push(x, heightAtXZ(x, z) + 0.08, z);
                sizes.push(core ? 5 + w * 14 : 1.1 + rnd() * 1.8);
                seeds.push(rnd());
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
        g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
        const m = new THREE.ShaderMaterial({
            uniforms: { uColor: { value: new THREE.Color("#ffc46b") }, uOpacity: { value: 0 }, uScale: { value: 300 }, uTime: { value: 0 } },
            vertexShader: lightVertex,
            fragmentShader: lightFragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        return { geometry: g, material: m };
    }, []);
    const points = useRef<THREE.Points>(null);
    useFrame(({ clock }) => {
        const n = night.current ?? 0;
        material.uniforms.uOpacity.value = 0.7 * THREE.MathUtils.smoothstep(n, 0.3, 1);
        material.uniforms.uScale.value = size.height * 0.9;
        material.uniforms.uTime.value = clock.getElapsedTime();
        if (points.current) points.current.visible = n > 0.3;
    });
    return <points ref={points} geometry={geometry} material={material} renderOrder={8} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Atmosphere: lights + sky + haze, gliding between phases
// ---------------------------------------------------------------------------

export function Atmosphere({
    phase,
    terrain,
    sunDir,
    castShadow,
    nightRef,
}: {
    phase: SkyPhase;
    terrain: RefObject<TerrainUniforms | null>;
    /** Shared with the lakes and route glow (current sun direction). */
    sunDir: THREE.Vector3;
    castShadow: boolean;
    /** Current night amount (0–1), shared with other layers. */
    nightRef: RefObject<number>;
}) {
    const gl = useThree((s) => s.gl);
    const scene = useThree((s) => s.scene);
    const sun = useRef<THREE.DirectionalLight>(null);
    const fill = useRef<THREE.DirectionalLight>(null);
    const hemi = useRef<THREE.HemisphereLight>(null);

    // Current (displayed) values, eased toward the target look
    const cur = useMemo(() => {
        const l = lookFor(phase);
        return {
            top: new THREE.Color(l.skyTop),
            horizon: new THREE.Color(l.horizon),
            ground: new THREE.Color(l.ground),
            sunColor: new THREE.Color(l.sunColor),
            hemiSky: new THREE.Color(l.hemiSky),
            hemiGround: new THREE.Color(l.hemiGround),
            dir: new THREE.Vector3(...l.sunDir).normalize(),
            sunIntensity: l.sunIntensity,
            hemiIntensity: l.hemiIntensity,
            fill: l.fill,
            exposure: l.exposure,
            night: l.night,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const target = useMemo(() => {
        const l = lookFor(phase);
        return {
            ...l,
            top: new THREE.Color(l.skyTop),
            horizon: new THREE.Color(l.horizon),
            ground: new THREE.Color(l.ground),
            sunColor: new THREE.Color(l.sunColor),
            hemiSky: new THREE.Color(l.hemiSky),
            hemiGround: new THREE.Color(l.hemiGround),
            dir: new THREE.Vector3(...l.sunDir).normalize(),
        };
    }, [phase]);

    const skyUniforms = useMemo(
        () => ({
            uTop: { value: new THREE.Vector3() },
            uHorizon: { value: new THREE.Vector3() },
            uGround: { value: new THREE.Vector3() },
            uSunDir: { value: new THREE.Vector3() },
            uSunColor: { value: new THREE.Vector3() },
            uNight: { value: 0 },
            uTime: { value: 0 },
        }),
        [],
    );

    const toSrgb = (c: THREE.Color, out: THREE.Vector3) => {
        const s = c.clone().convertLinearToSRGB();
        return out.set(s.r, s.g, s.b);
    };

    useFrame(({ clock }, delta) => {
        const k = 1 - Math.exp(-Math.min(delta, 0.1) * 1.6); // ~1.5 s glide
        cur.top.lerp(target.top, k);
        cur.horizon.lerp(target.horizon, k);
        cur.ground.lerp(target.ground, k);
        cur.sunColor.lerp(target.sunColor, k);
        cur.hemiSky.lerp(target.hemiSky, k);
        cur.hemiGround.lerp(target.hemiGround, k);
        cur.dir.lerp(target.dir, k).normalize();
        cur.sunIntensity += (target.sunIntensity - cur.sunIntensity) * k;
        cur.hemiIntensity += (target.hemiIntensity - cur.hemiIntensity) * k;
        cur.fill += (target.fill - cur.fill) * k;
        cur.exposure += (target.exposure - cur.exposure) * k;
        cur.night += (target.night - cur.night) * k;

        sunDir.copy(cur.dir);
        nightRef.current = cur.night;

        if (sun.current) {
            sun.current.position.copy(cur.dir).multiplyScalar(70);
            sun.current.color.copy(cur.sunColor);
            sun.current.intensity = cur.sunIntensity;
        }
        if (fill.current) fill.current.intensity = cur.fill;
        if (hemi.current) {
            hemi.current.color.copy(cur.hemiSky);
            hemi.current.groundColor.copy(cur.hemiGround);
            hemi.current.intensity = cur.hemiIntensity;
        }
        gl.toneMappingExposure = cur.exposure;

        // Sky
        toSrgb(cur.top, skyUniforms.uTop.value);
        toSrgb(cur.horizon, skyUniforms.uHorizon.value);
        toSrgb(cur.ground, skyUniforms.uGround.value);
        toSrgb(cur.sunColor, skyUniforms.uSunColor.value);
        skyUniforms.uSunDir.value.copy(cur.dir);
        skyUniforms.uNight.value = cur.night;
        skyUniforms.uTime.value = clock.getElapsedTime();

        // Haze: fog, background and the terrain's dissolving edges all match the ground haze
        if (scene.fog) (scene.fog as THREE.Fog).color.copy(cur.ground);
        if (scene.background instanceof THREE.Color) scene.background.copy(cur.ground);
        const t = terrain.current;
        if (t) toSrgb(cur.ground, t.uEdgeColor.value);
    });

    return (
        <>
            <hemisphereLight ref={hemi} args={["#e6eeff", "#6b5940", 1.0]} />
            <directionalLight
                ref={sun}
                position={[-62, 27, -24]}
                intensity={3.3}
                color="#ffe6c2"
                castShadow={castShadow}
                shadow-mapSize={[4096, 4096]}
                shadow-camera-left={-55}
                shadow-camera-right={55}
                shadow-camera-top={50}
                shadow-camera-bottom={-50}
                shadow-camera-near={1}
                shadow-camera-far={220}
                shadow-bias={-0.0002}
                shadow-normalBias={0.04}
            />
            <directionalLight ref={fill} position={[50, 20, 40]} intensity={0.3} color="#8fb3d9" />
            <SkyDome uniforms={skyUniforms} />
        </>
    );
}
