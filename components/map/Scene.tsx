"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Line, MapControls, PerformanceMonitor, Sparkles } from "@react-three/drei";
import { LineMaterial, LineSegments2, LineSegmentsGeometry, type MapControls as MapControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { BOUNDS, REGIONS, TERRAIN_BBOX, project, unproject } from "@/lib/map/geo";
import type { MapMarker, MapMode } from "@/lib/map/types";
import {
    buildPatchGeometry,
    buildTerrainGeometry,
    colourMatchBias,
    createBorderWall,
    createTerrainMaterial,
    createTerrainUniforms,
    drapedOutline,
    heightAtXZ,
    loadElevation,
    stateMaskTexture,
    type TerrainUniforms,
} from "./terrain";
import { Atmosphere, CityLights, type SkyPhase } from "./Atmosphere";
import { Lakes } from "./Lakes";
import { FestivalFx, ShoppingFx } from "./FestivalFx";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type SceneCommand =
    | { type: "reset"; nonce: number }
    | { type: "north"; nonce: number }
    | { type: "zoom"; factor: number; nonce: number }
    | { type: "level"; level: 1 | 2 | 3 | 4; nonce: number }
    | { type: "fly"; lat: number; lng: number; distance: number; nonce: number };

export type ZoomLevel = 1 | 2 | 3 | 4;

export interface CameraInfo {
    heading: number;
    level: ZoomLevel;
    distance: number;
    lat: number;
    lng: number;
}

export interface ClusterInfo {
    /** Anchor marker id (highest priority member). */
    id: string;
    memberIds: string[];
}

/** DOM elements in the HUD overlay that the scene positions every frame. */
export interface OverlayStore {
    els: Map<string, HTMLElement>;
    regionEls: (HTMLElement | null)[];
}

export interface SceneProps {
    markers: MapMarker[];
    selectedId: string | null;
    /** Show the road layer (highways). */
    roads: boolean;
    /** Time of day: lighting, sky and city lights. */
    sky: SkyPhase;
    /** Festivals tab: sky lanterns and fireworks over upcoming festivals. */
    festivalFx: boolean;
    /** Current tab (drives the tab-change camera swing and shopping hotspots). */
    mode: MapMode;
    /** Places the visitor opened, in order: drawn as a route between them. */
    trail: { lat: number; lng: number }[];
    language: "en" | "hi";
    command: SceneCommand | null;
    quality: "high" | "low";
    reducedMotion: boolean;
    /** Where the preview panel sits, so a selected marker is framed beside it. */
    panelSide: "right" | "bottom";
    onSelect: (id: string | null) => void;
    overlay: OverlayStore;
    onClusters: (c: ClusterInfo[]) => void;
    onCamera: (info: CameraInfo) => void;
    onReady: () => void;
}

// ---------------------------------------------------------------------------
// Look
// ---------------------------------------------------------------------------

/** Background / far haze. Terrain edges and fog dissolve into it. */
const HAZE = "#121823";

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------

const MIN_DIST = 3;
const MAX_DIST = 240;
const LEVEL_DIST: Record<ZoomLevel, number> = { 1: 0, 2: 40, 3: 16, 4: 6 };

export function levelFor(distance: number): ZoomLevel {
    if (distance > 62) return 1;
    if (distance > 26) return 2;
    if (distance > 10) return 3;
    return 4;
}

/**
 * Game-style auto tilt: near top-down when zoomed out (a readable map),
 * leaning toward the horizon as you zoom in (a world you're inside).
 */
export function polarFor(distance: number): number {
    const t = THREE.MathUtils.smoothstep(distance, 5, 160);
    return THREE.MathUtils.lerp(1.16, 0.74, t);
}

// Aim a little south of the middle: with the oblique view that centres the whole state on screen
const CENTER = new THREE.Vector3((BOUNDS.minX + BOUNDS.maxX) / 2, 0, (BOUNDS.minZ + BOUNDS.maxZ) / 2 + 7);

function overviewDistance(aspect: number, fovDeg: number) {
    const half = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
    const fitWidth = 44 / (half * Math.max(aspect, 0.3));
    const fitHeight = 50 / half;
    const portrait = aspect < 0.8;
    return THREE.MathUtils.clamp(Math.max(fitWidth * (portrait ? 0.84 : 0.86), fitHeight * 0.74), 60, 235);
}

interface FlyOptions {
    azimuth?: number;
    /** Extra rotation (radians) added to the heading during the flight. */
    turn?: number;
    duration?: number;
    /** Lift the camera mid-flight so long hops feel like a glide. */
    arc?: boolean;
    /** Shift framing so the point sits beside a panel: [right, toward-camera] × distance. */
    offset?: [number, number];
}

interface RigApi {
    flyTo: (target: THREE.Vector3, distance: number, opts?: FlyOptions) => void;
    /** Tab change: swing ~25° and breathe out, then settle back where it was. */
    swing: (distance: number) => void;
    distance: () => number;
}

interface FlyAnim {
    fromT: THREE.Vector3;
    toT: THREE.Vector3;
    fromR: number;
    toR: number;
    fromTheta: number;
    toTheta: number;
    lift: number;
    /** Turn out and back during the flight (radians at the midpoint); ends on the same heading. */
    sway?: number;
    start: number;
    dur: number;
}

/**
 * Seconds since the world finished loading (null before). Drives the opening sequence:
 * camera descent, terrain rising, border drawing itself, labels fading in.
 */
type IntroClock = RefObject<number | null>;

function introTime(intro: IntroClock) {
    return intro.current === null ? 0 : Math.max(0, (performance.now() - intro.current) / 1000);
}

/** Opening timeline (seconds after load). */
const INTRO = { rise: [0.2, 2.8], border: [1.6, 4.2], labels: [2.6, 4.2] } as const;

function introProgress(intro: IntroClock, span: readonly [number, number], reducedMotion = false) {
    if (reducedMotion) return 1;
    return THREE.MathUtils.smootherstep(introTime(intro), span[0], span[1]);
}

const UP = new THREE.Vector3(0, 1, 0);

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function CameraRig({
    rig,
    command,
    reducedMotion,
    focus,
    loaded,
    onCamera,
}: {
    rig: RefObject<RigApi | null>;
    command: SceneCommand | null;
    reducedMotion: boolean;
    /** The world is ready: the opening flight starts then (not behind the loader). */
    loaded: boolean;
    /** Selected marker: zooming scales around it, so it stays where it is on screen. */
    focus: THREE.Vector3 | null;
    onCamera: (info: CameraInfo) => void;
}) {
    const controls = useRef<MapControlsImpl>(null);
    const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
    const size = useThree((s) => s.size);
    const scene = useThree((s) => s.scene);
    const anim = useRef<FlyAnim | null>(null);
    /** Last user input or command; after a quiet spell the camera slowly circles the state. */
    const lastInput = useRef(performance.now());
    const orbitSpeed = useRef(0);
    const lastReport = useRef({ t: 0, key: "" });
    const tmp = useMemo(() => ({ v: new THREE.Vector3(), s: new THREE.Spherical(), q: new THREE.Quaternion() }), []);
    /** Smoothed pointer position (-1…1) for the parallax tilt. */
    const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
    const parallaxOn = useRef(false);

    // Mouse parallax (desktop pointers only): the view leans a couple of degrees toward the cursor
    useEffect(() => {
        if (reducedMotion || !window.matchMedia("(pointer: fine)").matches) return;
        parallaxOn.current = true;
        const onMove = (e: PointerEvent) => {
            pointer.current.tx = (e.clientX / window.innerWidth) * 2 - 1;
            pointer.current.ty = (e.clientY / window.innerHeight) * 2 - 1;
        };
        const onLeave = () => {
            pointer.current.tx = 0;
            pointer.current.ty = 0;
        };
        window.addEventListener("pointermove", onMove);
        document.documentElement.addEventListener("pointerleave", onLeave);
        return () => {
            parallaxOn.current = false;
            window.removeEventListener("pointermove", onMove);
            document.documentElement.removeEventListener("pointerleave", onLeave);
        };
    }, [reducedMotion]);

    const overview = () => ({ target: CENTER.clone(), distance: overviewDistance(size.width / size.height, camera.fov) });

    const place = (target: THREE.Vector3, r: number, theta: number) => {
        tmp.s.set(r, polarFor(r), theta);
        camera.position.copy(target).add(tmp.v.setFromSpherical(tmp.s));
        camera.lookAt(target);
    };

    const api: RigApi = {
        distance: () => (controls.current ? camera.position.distanceTo(controls.current.target) : 100),
        swing: (distance) => {
            const c = controls.current;
            if (!c) return;
            const from = new THREE.Spherical().setFromVector3(tmp.v.copy(camera.position).sub(c.target));
            lastInput.current = performance.now() + 1800;
            anim.current = {
                fromT: c.target.clone(),
                toT: c.target.clone(),
                fromR: from.radius,
                toR: distance,
                fromTheta: from.theta,
                toTheta: from.theta,
                sway: 0.4,
                lift: distance * 0.12,
                start: performance.now(),
                dur: 1800,
            };
        },
        flyTo: (target, distance, opts = {}) => {
            const c = controls.current;
            if (!c) return;
            const from = new THREE.Spherical().setFromVector3(tmp.v.copy(camera.position).sub(c.target));
            let theta = (opts.azimuth ?? from.theta) + (opts.turn ?? 0);
            while (theta - from.theta > Math.PI) theta -= Math.PI * 2;
            while (theta - from.theta < -Math.PI) theta += Math.PI * 2;
            const toR = THREE.MathUtils.clamp(distance, MIN_DIST, MAX_DIST);

            const toT = target.clone();
            if (opts.offset) {
                const right = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
                const back = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta));
                toT.addScaledVector(right, opts.offset[0] * toR).addScaledVector(back, opts.offset[1] * toR);
            }

            const travel = c.target.distanceTo(toT);
            const radial = Math.abs(from.radius - toR);
            // Already framed: don't animate for nothing
            if (travel < 0.3 && radial < 0.5 && Math.abs(from.theta - theta) < 0.03) return;

            const dur = reducedMotion ? 0 : (opts.duration ?? THREE.MathUtils.clamp(0.9 + travel / 30 + radial / 120, 1, 2.5));
            if (dur === 0) {
                c.target.copy(toT);
                place(toT, toR, theta);
                c.update();
                return;
            }
            // The orbit / idle drift waits until the flight has landed
            lastInput.current = performance.now() + dur * 1000;
            anim.current = {
                fromT: c.target.clone(),
                toT,
                fromR: from.radius,
                toR,
                fromTheta: from.theta,
                toTheta: theta,
                lift: opts.arc && travel > 8 ? Math.min(travel * 0.6, 45) : 0,
                start: performance.now(),
                dur: dur * 1000,
            };
        },
    };
    rig.current = api;

    // Before the world loads: wait high above, looking down
    useEffect(() => {
        const c = controls.current;
        if (!c) return;
        const o = overview();
        c.target.copy(o.target);
        place(o.target, MAX_DIST, -0.9);
        c.update();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Opening flight: a slow swinging descent onto the state while the terrain rises
    useEffect(() => {
        const c = controls.current;
        if (!loaded || !c) return;
        const o = overview();
        if (reducedMotion) {
            place(o.target, o.distance, 0);
            c.update();
        } else {
            api.flyTo(o.target, o.distance, { azimuth: 0, duration: 4.4 });
        }
        lastInput.current = performance.now();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loaded]);

    // User input interrupts any flight (and the idle orbit)
    useEffect(() => {
        const c = controls.current;
        if (!c) return;
        const stop = () => {
            anim.current = null;
            lastInput.current = performance.now();
            orbitSpeed.current = 0;
        };
        c.addEventListener("start", stop);
        return () => c.removeEventListener("start", stop);
    }, []);

    // HUD commands
    useEffect(() => {
        if (!command || !controls.current) return;
        const c = controls.current;
        const cur = new THREE.Spherical().setFromVector3(tmp.v.copy(camera.position).sub(c.target));
        lastInput.current = performance.now();
        orbitSpeed.current = 0;
        const zoomTo = (r: number, duration: number) => {
            const toR = THREE.MathUtils.clamp(r, MIN_DIST, MAX_DIST);
            const t = focus ? focus.clone().lerp(c.target, toR / cur.radius) : c.target;
            api.flyTo(t, toR, { duration });
        };
        switch (command.type) {
            case "reset": {
                const o = overview();
                api.flyTo(o.target, o.distance, { azimuth: 0, arc: true });
                break;
            }
            case "north":
                api.flyTo(c.target, cur.radius, { azimuth: 0, duration: 0.8 });
                break;
            case "zoom":
                zoomTo(cur.radius * command.factor, 0.6);
                break;
            case "level": {
                if (command.level === 1) {
                    const o = overview();
                    api.flyTo(o.target, o.distance, { arc: true });
                } else {
                    zoomTo(LEVEL_DIST[command.level], 1.1);
                }
                break;
            }
            case "fly": {
                const [x, z] = project(command.lng, command.lat);
                api.flyTo(new THREE.Vector3(x, heightAtXZ(x, z), z), command.distance, { arc: true });
                break;
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [command?.nonce]);

    useFrame((_, delta) => {
        const c = controls.current;
        if (!c) return;
        const a = anim.current;
        const dt = Math.min(delta, 0.05);
        const quiet = performance.now() - lastInput.current;

        // Idle drift: with nothing selected the camera slowly circles the state; with a place selected it
        // orbits that place (the place keeps its spot on screen, beside the preview panel)
        const idle = !a && !reducedMotion && loaded && quiet > (focus ? 2500 : 9000);
        orbitSpeed.current = THREE.MathUtils.damp(orbitSpeed.current, idle ? (focus ? 0.07 : 0.028) : 0, 0.8, delta);
        if (orbitSpeed.current > 1e-4) {
            const angle = orbitSpeed.current * dt;
            if (focus) {
                // Turn the whole rig (camera + target) about the vertical axis through the place
                const rot = tmp.q.setFromAxisAngle(UP, angle);
                c.target.sub(focus).applyQuaternion(rot).add(focus);
                camera.position.sub(focus).applyQuaternion(rot).add(focus);
                camera.lookAt(c.target);
            } else {
                const sph = tmp.s.setFromVector3(tmp.v.copy(camera.position).sub(c.target));
                place(c.target, sph.radius, sph.theta + angle);
            }
        }
        if (a) {
            const t = Math.min(1, (performance.now() - a.start) / a.dur);
            const e = easeInOutCubic(t);
            c.target.lerpVectors(a.fromT, a.toT, e);
            const r = THREE.MathUtils.lerp(a.fromR, a.toR, e) + Math.sin(Math.PI * e) * a.lift;
            place(c.target, r, THREE.MathUtils.lerp(a.fromTheta, a.toTheta, e) + Math.sin(Math.PI * e) * (a.sway ?? 0));
            if (t >= 1) anim.current = null;
        }

        const distance = camera.position.distanceTo(c.target);
        // Tilt follows zoom; the user only rotates around (azimuth)
        const polar = polarFor(distance);
        c.minPolarAngle = polar;
        c.maxPolarAngle = polar;

        // Keep the map in reach: clamp the orbit target to the state's bounds
        const pad = 6;
        const cx = THREE.MathUtils.clamp(c.target.x, BOUNDS.minX - pad, BOUNDS.maxX + pad);
        const cz = THREE.MathUtils.clamp(c.target.z, BOUNDS.minZ - pad, BOUNDS.maxZ + pad);
        if (cx !== c.target.x || cz !== c.target.z) {
            camera.position.x += cx - c.target.x;
            camera.position.z += cz - c.target.z;
            c.target.x = cx;
            c.target.z = cz;
        }

        // Parallax: applied on top of the controls' look-at each frame (never accumulates)
        if (parallaxOn.current) {
            const p = pointer.current;
            p.x = THREE.MathUtils.damp(p.x, p.tx, 3, delta);
            p.y = THREE.MathUtils.damp(p.y, p.ty, 3, delta);
            camera.rotateY(-p.x * 0.03);
            camera.rotateX(-p.y * 0.02);
        }
        camera.updateMatrixWorld();

        // Atmospheric perspective that scales with zoom
        const fog = scene.fog as THREE.Fog | null;
        if (fog) {
            fog.near = distance * 0.95;
            fog.far = distance * 3.1 + 20;
        }

        // Report to the HUD at ~10 Hz, only when something visible changed
        const now = performance.now();
        if (now - lastReport.current.t < 100) return;
        const dir = tmp.v.copy(c.target).sub(camera.position);
        let heading = THREE.MathUtils.radToDeg(Math.atan2(dir.x, -dir.z));
        if (heading < 0) heading += 360;
        const [lng, lat] = unproject(c.target.x, c.target.z);
        const key = `${Math.round(heading)}|${distance.toFixed(1)}|${lat.toFixed(2)}|${lng.toFixed(2)}`;
        if (key === lastReport.current.key) return;
        lastReport.current = { t: now, key };
        onCamera({ heading, level: levelFor(distance), distance, lat, lng });
    }, -0.5);

    return (
        <MapControls
            ref={controls}
            makeDefault
            enableDamping
            dampingFactor={0.09}
            screenSpacePanning={false}
            minDistance={MIN_DIST}
            maxDistance={MAX_DIST}
            zoomSpeed={1}
            rotateSpeed={0.5}
            panSpeed={1}
        />
    );
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------

function Terrain({ map, step, uniformsRef }: { map: THREE.Texture; step: number; uniformsRef: RefObject<TerrainUniforms | null> }) {
    const geo = useMemo(() => buildTerrainGeometry(step), [step]);
    const uniforms = useMemo(() => createTerrainUniforms(stateMaskTexture(), HAZE), []);
    const material = useMemo(() => createTerrainMaterial(map, uniforms), [map, uniforms]);
    uniforms.uBase.value = map;
    uniforms.uBaseBias.value = colourMatchBias((map.image as { width: number }).width / (TERRAIN_BBOX.east - TERRAIN_BBOX.west));
    uniformsRef.current = uniforms;
    useEffect(
        () => () => {
            geo.dispose();
            material.dispose();
        },
        [geo, material],
    );
    return <mesh geometry={geo} material={material} castShadow receiveShadow />;
}

const wallMaterial = () =>
    new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color("#E9B865") }, uOpacity: { value: 0.22 } },
        vertexShader: `attribute float alpha; varying float vA;
            void main() { vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA;
            void main() { gl_FragColor = vec4(uColor, vA * vA * uOpacity); }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
    });

/** The state border: a crisp gold line, a soft glow, and a low "zone wall" like a game's play area. */
/** The relief grows out of a flat plain during the opening (everything inside scales with it). */
function Rise({ intro, reducedMotion, children }: { intro: IntroClock; reducedMotion: boolean; children: React.ReactNode }) {
    const group = useRef<THREE.Group>(null);
    useFrame(() => {
        if (!group.current) return;
        const p = introProgress(intro, INTRO.rise, reducedMotion);
        group.current.scale.y = 0.03 + 0.97 * p;
    });
    return <group ref={group}>{children}</group>;
}

type DashedLine = { material: { dashSize: number; gapSize: number; dashOffset: number; opacity: number } };

/**
 * State border: a glowing wall and line that draw themselves around the state during the opening,
 * then a soft light keeps travelling along it.
 */
function Border({ intro, reducedMotion }: { intro: IntroClock; reducedMotion: boolean }) {
    const points = useMemo(() => drapedOutline(), []);
    const length = useMemo(() => points.reduce((sum, p, i) => (i ? sum + p.distanceTo(points[i - 1]) : 0), 0), [points]);
    const wall = useMemo(() => createBorderWall(points, 0.32), [points]);
    const mat = useMemo(wallMaterial, []);
    const glow = useRef<DashedLine | null>(null);
    const line = useRef<DashedLine | null>(null);
    const runner = useRef<DashedLine | null>(null);

    useFrame((_, delta) => {
        const p = introProgress(intro, INTRO.border, reducedMotion);
        // One dash as long as the drawn part, then a gap longer than the line
        for (const l of [glow.current, line.current]) {
            if (!l) continue;
            l.material.dashSize = Math.max(1e-4, length * p);
            l.material.gapSize = length * 2;
        }
        mat.uniforms.uOpacity.value = 0.22 * p;
        // The light runs once the border is drawn
        const r = runner.current;
        if (r) {
            r.material.opacity = reducedMotion ? 0 : 0.85 * THREE.MathUtils.smoothstep(p, 0.9, 1);
            r.material.dashOffset -= Math.min(delta, 0.05) * length * 0.045;
        }
    });

    return (
        <group>
            <mesh geometry={wall} material={mat} renderOrder={2} />
            <Line
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                ref={glow as any}
                points={points}
                color="#F2C46D"
                lineWidth={6}
                transparent
                opacity={0.12}
                depthWrite={false}
                dashed
                dashSize={1e-4}
                gapSize={1e6}
            />
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            <Line ref={line as any} points={points} color="#F2C46D" lineWidth={1.8} transparent opacity={0.95} dashed dashSize={1e-4} gapSize={1e6} />
            <Line
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                ref={runner as any}
                points={points}
                color="#FFF1CC"
                lineWidth={3.4}
                transparent
                opacity={0}
                depthWrite={false}
                dashed
                dashSize={length * 0.05}
                gapSize={length * 0.45}
            />
        </group>
    );
}

// ---------------------------------------------------------------------------
// HD imagery: Sentinel-2 tiles (public/map/tiles, scripts/build-map-tiles.mjs) streamed in around the
// camera as you zoom, drawn over the overview imagery and faded in.
// ---------------------------------------------------------------------------

interface TileManifest {
    west: number;
    north: number;
    step: number;
    size: number;
    tiles: string[];
}

interface LiveTile {
    mesh: THREE.Mesh;
    material: THREE.MeshStandardMaterial;
    texture: THREE.Texture;
    born: number;
}

/** One level of HD imagery: shown fully below `near` camera distance, faded out by `far`. */
interface HDLevel {
    dir: string;
    near: number;
    far: number;
    /** Load radius in degrees for a camera distance. */
    radius: (d: number) => number;
    /** Drawn above lower levels. */
    order: number;
}

const HD_LEVELS: HDLevel[] = [
    // 0.5° tiles (~54 m/px) for the whole state
    { dir: "/map/tiles", near: 16, far: 34, radius: (d) => Math.max(0.6, d * 0.065), order: 1 },
    // 0.125° tiles (~13 m/px) around the places on the map
    { dir: "/map/tiles/d", near: 6, far: 10, radius: (d) => Math.max(0.2, d * 0.07), order: 2 },
];

function HDTiles({ uniformsRef, step, maxTiles, level }: { uniformsRef: RefObject<TerrainUniforms | null>; step: number; maxTiles: number; level: HDLevel }) {
    const controls = useThree((s) => s.controls) as unknown as MapControlsImpl | null;
    const camera = useThree((s) => s.camera);
    const gl = useThree((s) => s.gl);
    const group = useRef<THREE.Group>(null);
    const st = useRef({
        manifest: null as (TileManifest & { set: Set<string> }) | null,
        live: new Map<string, LiveTile>(),
        loading: new Set<string>(),
        last: 0,
    });
    const v = useMemo(() => new THREE.Vector3(), []);

    useEffect(() => {
        let alive = true;
        fetch(`${level.dir}/manifest.json`)
            .then((r) => (r.ok ? r.json() : null))
            .then((m: TileManifest | null) => {
                if (alive && m?.tiles?.length) st.current.manifest = { ...m, set: new Set(m.tiles) };
            })
            .catch(() => {});
        const state = st.current;
        return () => {
            alive = false;
            state.live.forEach((t) => {
                t.mesh.geometry.dispose();
                t.material.dispose();
                t.texture.dispose();
            });
            state.live.clear();
        };
    }, [level.dir]);

    const drop = (id: string) => {
        const t = st.current.live.get(id);
        if (!t) return;
        group.current?.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.material.dispose();
        t.texture.dispose();
        st.current.live.delete(id);
    };

    useFrame(({ clock }) => {
        const state = st.current;
        const m = state.manifest;
        const uniforms = uniformsRef.current;
        if (!m || !controls || !uniforms || !group.current) return;
        const now = clock.getElapsedTime();
        const d = camera.position.distanceTo(controls.target);
        const amount = 1 - THREE.MathUtils.smoothstep(d, level.near, level.far);

        // Fade every live tile with zoom (and in, when it has just arrived)
        state.live.forEach((t) => {
            t.material.opacity = amount * Math.min(1, (now - t.born) / 0.6);
            t.mesh.visible = t.material.opacity > 0.01;
        });

        if (now - state.last < 0.3) return;
        state.last = now;

        if (amount <= 0) {
            // Far away: free GPU memory
            if (d > level.far * 1.8) Array.from(state.live.keys()).forEach(drop);
            return;
        }

        // Look a little ahead of the target: a tilted camera sees more ground in front of it
        v.copy(controls.target)
            .sub(camera.position)
            .setY(0)
            .normalize()
            .multiplyScalar(d * 0.45)
            .add(controls.target);
        const [lng, lat] = unproject(v.x, v.z);
        const radius = level.radius(d); // degrees
        const cosLat = Math.cos((lat * Math.PI) / 180);

        const wanted: { id: string; dist: number; w: number; n: number }[] = [];
        for (const id of m.tiles) {
            const [r, c] = id.split("_").map(Number);
            const w = m.west + c * m.step;
            const n = m.north - r * m.step;
            const dist = Math.hypot((w + m.step / 2 - lng) * cosLat, n - m.step / 2 - lat);
            if (dist < radius) wanted.push({ id, dist, w, n });
        }
        wanted.sort((a, b) => a.dist - b.dist);
        const keep = new Set(wanted.slice(0, maxTiles).map((t) => t.id));

        // Unload tiles that drifted out of range
        Array.from(state.live.keys()).forEach((id) => {
            if (!keep.has(id)) drop(id);
        });

        // Load the nearest missing ones, a few at a time
        for (const t of wanted.slice(0, maxTiles)) {
            if (state.live.has(t.id) || state.loading.has(t.id) || state.loading.size >= 4) continue;
            state.loading.add(t.id);
            new THREE.TextureLoader().load(
                `${level.dir}/${t.id}.webp`,
                (texture) => {
                    state.loading.delete(t.id);
                    if (!group.current || state.live.has(t.id)) {
                        texture.dispose();
                        return;
                    }
                    texture.colorSpace = THREE.SRGBColorSpace;
                    texture.anisotropy = gl.capabilities.getMaxAnisotropy();
                    const material = createTerrainMaterial(texture, uniforms, { hd: level.order, pxPerDeg: m.size / m.step });
                    material.opacity = 0;
                    const mesh = new THREE.Mesh(buildPatchGeometry(t.w, t.n, m.step, step), material);
                    mesh.receiveShadow = true;
                    mesh.renderOrder = level.order;
                    group.current.add(mesh);
                    state.live.set(t.id, { mesh, material, texture, born: clock.getElapsedTime() });
                },
                undefined,
                () => state.loading.delete(t.id),
            );
        }
    });

    return <group ref={group} />;
}

/** Soft pulsing rings on the ground under the selected place. */
function Beacon({ position }: { position: THREE.Vector3 }) {
    const group = useRef<THREE.Group>(null);
    const ring = useRef<THREE.Mesh>(null);
    const ring2 = useRef<THREE.Mesh>(null);
    useFrame(({ clock, camera }) => {
        // Keep a steady on-screen size whatever the zoom
        group.current?.scale.setScalar(THREE.MathUtils.clamp(camera.position.distanceTo(position) / 26, 0.2, 2.5));
        const t = clock.getElapsedTime();
        for (const [r, off] of [
            [ring.current, 0],
            [ring2.current, 0.5],
        ] as const) {
            if (!r) continue;
            const p = (t * 0.7 + off) % 1;
            r.scale.setScalar(0.3 + p * 1.6);
            (r.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - p);
        }
    });
    return (
        <group ref={group} position={position}>
            <sprite position={[0, 0.25, 0]} scale={[2.6, 2.6, 1]} renderOrder={10}>
                <spriteMaterial map={GLOW_TEXTURE()} color="#F2C46D" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.3} />
            </sprite>
            {[ring, ring2].map((r, i) => (
                <mesh key={i} ref={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} renderOrder={10}>
                    <ringGeometry args={[0.85, 1, 48]} />
                    <meshBasicMaterial color="#F2C46D" transparent depthWrite={false} side={THREE.DoubleSide} />
                </mesh>
            ))}
        </group>
    );
}

// ---------------------------------------------------------------------------
// Roads (OpenStreetMap, scripts/build-map-roads.mjs). Never part of the initial load:
// national highways arrive once the opening is over and the browser is idle, state highways only
// when the camera zooms in. Each class is one draw call, draped on the terrain.
// ---------------------------------------------------------------------------

interface RoadFile {
    scale: number;
    lines: number[][];
}

interface RoadClass {
    url: string;
    color: string;
    /** Line width in px, near and far. */
    width: [number, number];
    /** Fully shown below `near` camera distance, hidden above `far`. */
    near: number;
    far: number;
    opacity: number;
    /** Only fetched once the camera is this close. */
    loadBelow: number;
}

const ROAD_CLASSES: RoadClass[] = [
    { url: "/map/roads-nh.json", color: "#F7D58C", width: [2.0, 1.2], near: 60, far: 190, opacity: 0.7, loadBelow: Infinity },
    { url: "/map/roads-sh.json", color: "#EDE6D8", width: [1.7, 0.9], near: 22, far: 46, opacity: 0.6, loadBelow: 60 },
];

/** Decodes a road file into segment pairs draped on the terrain (long segments split to follow the relief). */
function roadSegments(file: RoadFile): Float32Array {
    const out: number[] = [];
    const maxLen = 0.22; // world units
    const lift = 0.05;
    for (const line of file.lines) {
        let lng = 0;
        let lat = 0;
        let prev: [number, number] | null = null;
        for (let i = 0; i < line.length; i += 2) {
            lng = i ? lng + line[i] : line[i];
            lat = i ? lat + line[i + 1] : line[i + 1];
            const p = project(lng / file.scale, lat / file.scale);
            if (prev) {
                const n = Math.max(1, Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / maxLen));
                for (let k = 0; k < n; k++) {
                    const ax = prev[0] + ((p[0] - prev[0]) * k) / n;
                    const az = prev[1] + ((p[1] - prev[1]) * k) / n;
                    const bx = prev[0] + ((p[0] - prev[0]) * (k + 1)) / n;
                    const bz = prev[1] + ((p[1] - prev[1]) * (k + 1)) / n;
                    out.push(ax, heightAtXZ(ax, az) + lift, az, bx, heightAtXZ(bx, bz) + lift, bz);
                }
            }
            prev = p;
        }
    }
    return new Float32Array(out);
}

async function loadRoads(road: RoadClass): Promise<LineSegments2> {
    const res = await fetch(road.url);
    if (!res.ok) throw new Error(`${road.url}: ${res.status}`);
    const geo = new LineSegmentsGeometry();
    geo.setPositions(roadSegments((await res.json()) as RoadFile));
    const mat = new LineMaterial({ color: new THREE.Color(road.color).getHex(), linewidth: road.width[1], transparent: true, opacity: 0, depthWrite: false });
    const lines = new LineSegments2(geo, mat);
    lines.renderOrder = 9;
    lines.frustumCulled = false;
    return lines;
}

function RoadLayer({ road, visible, started }: { road: RoadClass; visible: boolean; started: boolean }) {
    const controls = useThree((st) => st.controls) as unknown as MapControlsImpl | null;
    const size = useThree((st) => st.size);
    const [obj, setObj] = useState<LineSegments2 | null>(null);
    const want = useRef(false);

    // Load: after the opening (idle time) for national highways; when zoomed in for the rest
    useEffect(() => {
        if (!started || !visible) return;
        let alive = true;
        let timer = 0;
        const tryLoad = () => {
            if (!alive || want.current) return;
            want.current = true;
            loadRoads(road)
                .then((lines) => alive && setObj(lines))
                .catch(() => {
                    want.current = false;
                });
        };
        if (road.loadBelow === Infinity) {
            // after the opening sequence, when the browser has a quiet moment
            timer = window.setTimeout(() => {
                const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
                if (ric) ric(tryLoad);
                else tryLoad();
            }, 5500);
        }
        return () => {
            alive = false;
            window.clearTimeout(timer);
        };
    }, [started, visible, road]);

    useEffect(
        () => () => {
            obj?.geometry.dispose();
            (obj?.material as LineMaterial | undefined)?.dispose();
        },
        [obj],
    );

    useFrame(({ camera }) => {
        const d = controls ? camera.position.distanceTo(controls.target) : 100;
        // Zoom-triggered load
        if (!obj && !want.current && visible && started && d < road.loadBelow) {
            want.current = true;
            loadRoads(road)
                .then(setObj)
                .catch(() => {
                    want.current = false;
                });
        }
        if (!obj) return;
        const mat = obj.material as LineMaterial;
        mat.resolution.set(size.width, size.height);
        const zoomT = 1 - THREE.MathUtils.smoothstep(d, road.near, road.far);
        mat.linewidth = THREE.MathUtils.lerp(road.width[1], road.width[0], 1 - THREE.MathUtils.smoothstep(d, 4, road.far));
        // Fade in on arrival / toggle, and with zoom
        const target = visible ? road.opacity * zoomT : 0;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, target, 0.08);
        obj.visible = mat.opacity > 0.01;
    });

    return obj ? <primitive object={obj} /> : null;
}

// ---------------------------------------------------------------------------
// Clouds: soft puffs floating well above the ground. Their parallax against the terrain is what
// makes the map read as a space you look into, not a picture. They thin out as the camera nears.
// ---------------------------------------------------------------------------

function cloudTexture() {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d")!;
    // A few overlapping soft blobs = an irregular puff
    for (let i = 0; i < 9; i++) {
        const x = size * (0.3 + Math.random() * 0.4);
        const y = size * (0.35 + Math.random() * 0.3);
        const r = size * (0.18 + Math.random() * 0.16);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(255,255,255,0.55)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Opening: a deck of cloud placed along the camera's descent, so the first seconds fly down through cloud
 * before the state opens up below. Gone once the opening is over.
 */
function IntroClouds({ intro }: { intro: IntroClock }) {
    const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
    const size = useThree((st) => st.size);
    const group = useRef<THREE.Group>(null);
    const [done, setDone] = useState(false);
    const puffs = useMemo(() => {
        const tex = cloudTexture();
        // The same path the camera rig flies: from high above at -0.9 rad down to the overview, heading north
        const end = overviewDistance(size.width / size.height, camera.fov);
        const at = (f: number) => {
            const r = THREE.MathUtils.lerp(MAX_DIST, end, f);
            return new THREE.Vector3().setFromSpherical(new THREE.Spherical(r, polarFor(r), THREE.MathUtils.lerp(-0.9, 0, f))).add(CENTER);
        };
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        return Array.from({ length: 26 }, (_, i) => {
            const f = 0.28 + (i / 26) * 0.4;
            const p = at(f).lerp(CENTER, 0.18 + rnd() * 0.12); // a little ahead of the camera
            p.x += (rnd() - 0.5) * 60;
            p.z += (rnd() - 0.5) * 50;
            p.y += (rnd() - 0.5) * 12;
            const material = new THREE.SpriteMaterial({
                map: tex,
                color: "#ffffff",
                transparent: true,
                depthWrite: false,
                opacity: 0,
                fog: false,
                toneMapped: false,
            });
            const sprite = new THREE.Sprite(material);
            const w = 34 + rnd() * 40;
            sprite.scale.set(w, w * 0.6, 1);
            sprite.position.copy(p);
            return { sprite, material, base: 0.55 + rnd() * 0.35 };
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const g = group.current;
        puffs.forEach((p) => g?.add(p.sprite));
        return () => {
            puffs.forEach((p) => {
                g?.remove(p.sprite);
                p.material.dispose();
            });
        };
    }, [puffs]);

    useFrame(() => {
        if (done) return;
        const t = introTime(intro);
        if (intro.current !== null && t > 5) {
            setDone(true);
            return;
        }
        // Thick at the start of the descent, thinning out as the state comes into view
        const k = intro.current === null ? 1 : 1 - THREE.MathUtils.smoothstep(t, 1.2, 3.2);
        for (const p of puffs) {
            const d = camera.position.distanceTo(p.sprite.position);
            p.material.opacity = p.base * k * THREE.MathUtils.smoothstep(d, 4, 22);
        }
    });

    return done ? null : <group ref={group} renderOrder={30} />;
}

function CloudLayer({ count, night }: { count: number; night: RefObject<number> }) {
    const group = useRef<THREE.Group>(null);
    const clouds = useMemo(() => {
        const tex = cloudTexture();
        const rand = (a: number, b: number) => a + Math.random() * (b - a);
        return Array.from({ length: count }, () => {
            const material = new THREE.SpriteMaterial({
                map: tex,
                color: "#ffffff",
                transparent: true,
                depthWrite: false,
                opacity: 0,
                fog: false,
                toneMapped: false,
            });
            const sprite = new THREE.Sprite(material);
            const w = rand(5, 10);
            sprite.scale.set(w, w * rand(0.45, 0.65), 1);
            // Over the state (with a little spill), where they read against the bright ground
            sprite.position.set(rand(BOUNDS.minX + 2, BOUNDS.maxX - 2), rand(7, 12), rand(BOUNDS.minZ + 2, BOUNDS.maxZ - 2));
            return { sprite, material, base: rand(0.16, 0.3), speed: rand(0.12, 0.3) };
        });
    }, [count]);

    useEffect(() => {
        const g = group.current;
        clouds.forEach((c) => g?.add(c.sprite));
        return () => {
            clouds.forEach((c) => {
                g?.remove(c.sprite);
                c.material.dispose();
            });
            clouds[0]?.material.map?.dispose();
        };
    }, [clouds]);

    useFrame(({ camera }, delta) => {
        const dt = Math.min(delta, 0.05);
        for (const c of clouds) {
            // Drift east with the prevailing wind, wrap around
            c.sprite.position.x += c.speed * dt;
            if (c.sprite.position.x > BOUNDS.maxX) c.sprite.position.x = BOUNDS.minX;
            // Fade in/out at the wrap edges
            const edge = Math.min(c.sprite.position.x - BOUNDS.minX, BOUNDS.maxX - c.sprite.position.x);
            // Fade out when the camera is close to (or below) the cloud, so they never block the view
            const d = camera.position.distanceTo(c.sprite.position);
            const near = THREE.MathUtils.smoothstep(d, 10, 28);
            const above = THREE.MathUtils.smoothstep(camera.position.y - c.sprite.position.y, 2, 14);
            c.material.opacity = c.base * near * above * THREE.MathUtils.smoothstep(edge, 0, 6) * (1 - 0.6 * (night.current ?? 0));
            c.material.color.setScalar(1 - 0.75 * (night.current ?? 0));
        }
    });

    return <group ref={group} renderOrder={20} />;
}

// ---------------------------------------------------------------------------
// The visitor's route: an arc between each pair of places they opened. Earlier legs stay as a dashed
// trail; the newest leg draws itself in, then a light travels along it.
// ---------------------------------------------------------------------------

const ROUTE_COLOR = "#F2C46D";

/** Radial glow sprite texture (shared). */
let glowTexture: THREE.Texture | null = null;
function GLOW_TEXTURE() {
    if (glowTexture) return glowTexture;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    glowTexture = new THREE.CanvasTexture(c);
    return glowTexture;
}

function legCurve(a: THREE.Vector3, b: THREE.Vector3) {
    const d = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y = Math.max(a.y, b.y) + 0.25 + d * 0.22;
    return new THREE.QuadraticBezierCurve3(a.clone().setY(a.y + 0.04), mid, b.clone().setY(b.y + 0.04));
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
    const r = Math.PI / 180;
    const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r);
    const y = (b.lat - a.lat) * r;
    return Math.sqrt(x * x + y * y) * 6371;
}

const particleVertex = /* glsl */ `
attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = 0.6 * uScale / -mv.z;
    vAlpha = aAlpha;
}`;

const particleFragment = /* glsl */ `
varying float vAlpha;
void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.48) * (1.0 + a), a * a * vAlpha);
}`;

/** Golden sparks streaming along every leg of the route, toward the newest stop. */
function RouteParticles({ legs, reducedMotion }: { legs: { curve: THREE.QuadraticBezierCurve3; length: number }[]; reducedMotion: boolean }) {
    const size = useThree((st) => st.size);
    const sys = useMemo(() => {
        const slots: { leg: number; phase: number; speed: number }[] = [];
        legs.forEach((leg, li) => {
            const n = THREE.MathUtils.clamp(Math.round(leg.length * 2.5), 6, 48);
            for (let i = 0; i < n; i++) slots.push({ leg: li, phase: i / n, speed: 0.12 + (li === legs.length - 1 ? 0.06 : 0) });
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(slots.length * 3), 3));
        g.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(slots.length), 1));
        const m = new THREE.ShaderMaterial({
            uniforms: { uScale: { value: 400 } },
            vertexShader: particleVertex,
            fragmentShader: particleFragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        return { g, m, slots };
    }, [legs]);
    useEffect(
        () => () => {
            sys.g.dispose();
            sys.m.dispose();
        },
        [sys],
    );
    const v = useMemo(() => new THREE.Vector3(), []);
    useFrame(({ clock }) => {
        const t = reducedMotion ? 0 : clock.getElapsedTime();
        const pos = sys.g.attributes.position.array as Float32Array;
        const alpha = sys.g.attributes.aAlpha.array as Float32Array;
        sys.slots.forEach((p, i) => {
            const leg = legs[p.leg];
            // Same speed in world units on every leg, so short and long legs flow alike
            const u = (p.phase + (t * p.speed * 6) / Math.max(leg.length, 1)) % 1;
            leg.curve.getPoint(u, v);
            pos[i * 3] = v.x;
            pos[i * 3 + 1] = v.y + 0.02;
            pos[i * 3 + 2] = v.z;
            alpha[i] = Math.sin(Math.PI * u) * (p.leg === legs.length - 1 ? 1 : 0.6);
        });
        sys.g.attributes.position.needsUpdate = true;
        sys.g.attributes.aAlpha.needsUpdate = true;
        sys.m.uniforms.uScale.value = size.height;
    });
    return <points geometry={sys.g} material={sys.m} renderOrder={12} frustumCulled={false} />;
}

/** "245 km" tag floating over the middle of a leg (constant size on screen). */
function DistanceLabel({ position, km }: { position: THREE.Vector3; km: number }) {
    const size = useThree((st) => st.size);
    const texture = useMemo(() => {
        const c = document.createElement("canvas");
        c.width = 256;
        c.height = 96;
        const ctx = c.getContext("2d")!;
        const text = `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
        ctx.font = "600 44px system-ui, -apple-system, Segoe UI, sans-serif";
        const w = Math.min(240, ctx.measureText(text).width + 44);
        const x = (256 - w) / 2;
        ctx.fillStyle = "rgba(16,23,34,0.86)";
        ctx.strokeStyle = "rgba(242,196,109,0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, 14, w, 68, 34);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#F2C46D";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 128, 50);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }, [km]);
    useEffect(() => () => texture.dispose(), [texture]);
    // ~22 px tall on screen whatever the zoom
    const h = 22 / Math.max(size.height, 1);
    return (
        <sprite position={[position.x, position.y + 0.25, position.z]} scale={[h * (256 / 96), h, 1]} renderOrder={13}>
            <spriteMaterial map={texture} transparent depthWrite={false} depthTest={false} sizeAttenuation={false} toneMapped={false} />
        </sprite>
    );
}

function Journey({ trail, reducedMotion }: { trail: { lat: number; lng: number }[]; reducedMotion: boolean }) {
    const legs = useMemo(() => {
        const pts = trail.map((p) => {
            const [x, z] = project(p.lng, p.lat);
            return new THREE.Vector3(x, heightAtXZ(x, z), z);
        });
        const out: { curve: THREE.QuadraticBezierCurve3; points: THREE.Vector3[]; length: number; km: number }[] = [];
        for (let i = 1; i < pts.length; i++) {
            const curve = legCurve(pts[i - 1], pts[i]);
            out.push({ curve, points: curve.getPoints(80), length: curve.getLength(), km: distanceKm(trail[i - 1], trail[i]) });
        }
        return out;
    }, [trail]);

    const latest = legs[legs.length - 1];
    const lineRef = useRef<{ material: { dashSize: number; gapSize: number; dashOffset: number } } | null>(null);
    const dot = useRef<THREE.Mesh>(null);
    const start = useRef(0);
    const v = useMemo(() => new THREE.Vector3(), []);

    // Restart the draw-in whenever a new leg is added
    useEffect(() => {
        start.current = -1;
    }, [latest]);

    useFrame(({ clock, camera }) => {
        if (!latest) return;
        const now = clock.getElapsedTime();
        if (start.current < 0) start.current = now;
        const t = now - start.current;
        const drawn = reducedMotion ? 1 : THREE.MathUtils.smootherstep(t, 0.2, 1.8);
        // One dash as long as the drawn part, then a gap longer than the line: reveals it from the start
        const m = lineRef.current?.material;
        if (m) {
            m.dashSize = Math.max(1e-4, latest.length * drawn);
            m.gapSize = latest.length * 2;
            m.dashOffset = 0;
        }
        // A light that travels the newest leg once it is drawn
        if (dot.current) {
            const travel = drawn < 1 ? drawn : ((t - 1.8) / 2.6) % 1;
            latest.curve.getPoint(travel, v);
            dot.current.position.copy(v);
            dot.current.scale.setScalar(THREE.MathUtils.clamp(camera.position.distanceTo(v) / 40, 0.12, 2));
        }
    });

    if (!legs.length) return null;
    return (
        <group>
            {legs.slice(0, -1).map((leg, i) => (
                <Line
                    key={i}
                    points={leg.points}
                    color={ROUTE_COLOR}
                    lineWidth={2}
                    dashed
                    dashSize={Math.max(0.05, leg.length / 30)}
                    gapSize={Math.max(0.04, leg.length / 45)}
                    transparent
                    opacity={0.55}
                    depthWrite={false}
                    renderOrder={10}
                />
            ))}
            {/* Soft glow under the newest leg, then the leg itself */}
            <Line points={latest.points} color={ROUTE_COLOR} lineWidth={9} transparent opacity={0.14} depthWrite={false} renderOrder={10} />
            <Line
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                ref={lineRef as any}
                points={latest.points}
                color="#FFE2A3"
                lineWidth={3.2}
                dashed
                dashSize={1e-4}
                gapSize={1000}
                depthWrite={false}
                transparent
                renderOrder={11}
            />
            <RouteParticles legs={legs} reducedMotion={reducedMotion} />
            {/* Distance tags on the longer legs (a short hop's midpoint sits under its pins) */}
            {legs.map((leg, i) => (leg.km >= 15 ? <DistanceLabel key={`${i}-${leg.km.toFixed(1)}`} position={leg.curve.getPoint(0.5)} km={leg.km} /> : null))}
            <mesh ref={dot} renderOrder={12}>
                <sphereGeometry args={[0.35, 16, 12]} />
                <meshBasicMaterial color="#FFF3D6" toneMapped={false} />
                {/* soft bloom around the light */}
                <sprite scale={[3.2, 3.2, 1]} renderOrder={12}>
                    <spriteMaterial map={GLOW_TEXTURE()} color="#FFD27A" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.45} />
                </sprite>
            </mesh>
        </group>
    );
}

// ---------------------------------------------------------------------------
// Markers: clustered in screen space; the DOM pins live in an overlay outside the
// canvas (one React root) and are positioned here every frame.
// ---------------------------------------------------------------------------

function MarkerProjector({
    markers,
    selectedId,
    overlay,
    onClusters,
}: {
    markers: MapMarker[];
    selectedId: string | null;
    overlay: OverlayStore;
    onClusters: (c: ClusterInfo[]) => void;
}) {
    const camera = useThree((s) => s.camera);
    const size = useThree((s) => s.size);
    const world = useMemo(
        () =>
            markers
                .map((m) => {
                    const [x, z] = project(m.lng, m.lat);
                    return { id: m.id, priority: m.priority, pos: new THREE.Vector3(x, heightAtXZ(x, z), z) };
                })
                .sort((a, b) => b.priority - a.priority),
        [markers],
    );
    const byId = useMemo(() => new Map(world.map((w) => [w.id, w.pos])), [world]);
    const current = useRef<ClusterInfo[]>([]);
    const sig = useRef("");
    const last = useRef(0);
    const lastCam = useRef(new THREE.Matrix4());
    const dirty = useRef(true);
    const v = useMemo(() => new THREE.Vector3(), []);

    useEffect(() => {
        dirty.current = true;
    }, [world, selectedId, size.width, size.height]);

    useFrame(() => {
        // 1) Re-cluster at most ~9×/s, and only when the camera or data changed
        const now = performance.now();
        if (now - last.current > 110 && (dirty.current || !lastCam.current.equals(camera.matrixWorld))) {
            last.current = now;
            lastCam.current.copy(camera.matrixWorld);
            dirty.current = false;

            const radius = size.width < 640 ? 62 : 74;
            const margin = 80;
            const out: { id: string; memberIds: string[]; sx: number; sy: number; locked: boolean }[] = [];
            const ordered = selectedId ? [...world].sort((a, b) => Number(b.id === selectedId) - Number(a.id === selectedId)) : world;
            for (const w of ordered) {
                v.copy(w.pos).project(camera);
                if (v.z > 1) continue;
                const sx = ((v.x + 1) / 2) * size.width;
                const sy = ((1 - v.y) / 2) * size.height;
                if (sx < -margin || sy < -margin || sx > size.width + margin || sy > size.height + margin) continue;
                const isSel = w.id === selectedId;
                let joined = false;
                if (!isSel) {
                    for (const c of out) {
                        if (!c.locked && Math.hypot(c.sx - sx, c.sy - sy) < radius) {
                            c.memberIds.push(w.id);
                            joined = true;
                            break;
                        }
                    }
                }
                if (!joined) out.push({ id: w.id, memberIds: [w.id], sx, sy, locked: isSel });
            }
            const key = out.map((c) => c.memberIds.join(",")).join("|");
            if (key !== sig.current) {
                sig.current = key;
                current.current = out.map(({ id, memberIds }) => ({ id, memberIds }));
                onClusters(current.current);
            }
        }

        // 2) Every frame: move the pins with the camera
        for (const c of current.current) {
            const el = overlay.els.get(c.id);
            const p = byId.get(c.id);
            if (!el || !p) continue;
            v.copy(p).project(camera);
            if (v.z > 1) {
                el.style.visibility = "hidden";
                continue;
            }
            const x = ((v.x + 1) / 2) * size.width;
            const y = ((1 - v.y) / 2) * size.height;
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
            el.style.zIndex = c.id === selectedId ? "100000" : String(Math.round((1 - v.z) * 50000));
            el.style.visibility = "visible";
        }
    });

    return null;
}

/** Moves the region-name labels (DOM, in the overlay) and fades them as the camera closes in. */
function RegionProjector({ overlay, intro, reducedMotion }: { overlay: OverlayStore; intro: IntroClock; reducedMotion: boolean }) {
    const camera = useThree((s) => s.camera);
    const size = useThree((s) => s.size);
    const controls = useThree((s) => s.controls) as unknown as MapControlsImpl | null;
    const items = useMemo(
        () =>
            REGIONS.map((r) => {
                const [x, z] = project(r.lng, r.lat);
                return new THREE.Vector3(x, heightAtXZ(x, z) + 0.4, z);
            }),
        [],
    );
    const v = useMemo(() => new THREE.Vector3(), []);
    useFrame(() => {
        const d = controls ? camera.position.distanceTo(controls.target) : 100;
        const opacity = THREE.MathUtils.clamp((d - 28) / 16, 0, 1) * 0.7 * introProgress(intro, INTRO.labels, reducedMotion);
        items.forEach((p, i) => {
            const el = overlay.regionEls[i];
            if (!el) return;
            v.copy(p).project(camera);
            if (v.z > 1 || opacity === 0) {
                el.style.opacity = "0";
                return;
            }
            const x = ((v.x + 1) / 2) * size.width;
            const y = ((1 - v.y) / 2) * size.height;
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
            el.style.opacity = String(opacity);
            el.style.letterSpacing = `${0.35 + (1 - introProgress(intro, INTRO.labels, reducedMotion)) * 0.4}em`;
        });
    });
    return null;
}

/** Per-frame shader inputs: drifting cloud shadows, ground detail with zoom. */
function TerrainAnimator({ uniformsRef }: { uniformsRef: RefObject<TerrainUniforms | null> }) {
    const controls = useThree((s) => s.controls) as unknown as MapControlsImpl | null;
    useFrame(({ clock, camera }) => {
        const u = uniformsRef.current;
        if (!u) return;
        u.uTime.value = clock.getElapsedTime();
        const d = controls ? camera.position.distanceTo(controls.target) : 100;
        u.uDetail.value = 1 - THREE.MathUtils.smoothstep(d, 8, 45);
        // Contours: from city level out to the whole state (too dense right up close)
        u.uContour.value = THREE.MathUtils.smoothstep(d, 5, 14) * (1 - THREE.MathUtils.smoothstep(d, 190, 240));
    });
    return null;
}

// ---------------------------------------------------------------------------
// Scene root
// ---------------------------------------------------------------------------

function useTerrainAssets(quality: "high" | "low") {
    const gl = useThree((s) => s.gl);
    const [map, setMap] = useState<THREE.Texture | null>(null);
    useEffect(() => {
        let alive = true;
        const url = quality === "high" ? "/map/satellite.jpg" : "/map/satellite-sm.jpg";
        Promise.all([loadElevation(), new THREE.TextureLoader().loadAsync(url)]).then(([, tex]) => {
            if (!alive) return;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = gl.capabilities.getMaxAnisotropy();
            setMap(tex);
        });
        return () => {
            alive = false;
        };
    }, [quality, gl]);
    return map;
}

function SceneContent(props: SceneProps & { lowPower: boolean }) {
    const {
        lowPower,
        markers,
        selectedId,
        trail,
        roads,
        sky,
        festivalFx,
        mode,
        command,
        quality,
        reducedMotion,
        panelSide,
        overlay,
        onClusters,
        onCamera,
        onReady,
    } = props;
    const rig = useRef<RigApi | null>(null);
    const uniforms = useRef<TerrainUniforms | null>(null);
    const map = useTerrainAssets(quality);
    const loaded = !!map;
    /** Set when the first frames are on screen: the opening sequence runs from then (not behind the loader). */
    const intro = useRef<number | null>(null);
    const [started, setStarted] = useState(false);
    /** Current sun direction and night amount, shared by the sky, water and city lights. */
    const sunDir = useMemo(() => new THREE.Vector3(-0.55, 0.62, -0.42).normalize(), []);
    const night = useRef(0);
    /** Grid cell (degrees) for terrain and HD patches; must divide the 0.5° tile size. */
    const terrainStep = quality === "high" ? 0.025 : 0.05;

    const selected = useMemo(() => {
        if (!loaded) return null;
        const m = markers.find((x) => x.id === selectedId);
        if (!m) return null;
        const [x, z] = project(m.lng, m.lat);
        return new THREE.Vector3(x, heightAtXZ(x, z), z);
    }, [markers, selectedId, loaded]);

    // Fly to a newly selected marker, framed beside the preview panel
    useEffect(() => {
        if (!selected || !rig.current) return;
        const d = Math.min(rig.current.distance(), 12);
        // Desktop: sit left of the side panel. Mobile: sit in the upper half, above the bottom sheet.
        // The camera swings round a little as it comes in.
        const turn = reducedMotion ? 0 : 0.22;
        rig.current.flyTo(selected, d, panelSide === "right" ? { offset: [0.2, 0], arc: true, turn } : { offset: [0, 0.15], arc: true, turn });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selected]);

    // Switching tabs: a short cinematic swing (pull back a little while turning)
    const firstMode = useRef(true);
    useEffect(() => {
        if (firstMode.current || !started) {
            firstMode.current = false;
            return;
        }
        if (reducedMotion || selectedId || !rig.current) return;
        const d = rig.current.distance();
        const ctl = rig.current;
        ctl.swing(d);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    useEffect(() => {
        if (!loaded) return;
        let id = requestAnimationFrame(() => {
            id = requestAnimationFrame(() => {
                // The loader takes ~0.5 s to fade: start the show as it clears
                intro.current = performance.now() + 350;
                setStarted(true);
                onReady();
            });
        });
        return () => cancelAnimationFrame(id);
    }, [loaded, onReady]);

    return (
        <>
            <color attach="background" args={[HAZE]} />
            <fog attach="fog" args={[HAZE, 120, 400]} />

            <Atmosphere phase={sky} terrain={uniforms} sunDir={sunDir} castShadow={quality === "high" && !lowPower} nightRef={night} />

            <CameraRig rig={rig} command={command} reducedMotion={reducedMotion} focus={selected} loaded={started} onCamera={onCamera} />

            {map && (
                <>
                    <Rise intro={intro} reducedMotion={reducedMotion}>
                        <Terrain map={map} step={terrainStep} uniformsRef={uniforms} />
                        {HD_LEVELS.map((l) => (
                            <HDTiles key={l.dir} level={l} uniformsRef={uniforms} step={terrainStep} maxTiles={quality === "high" ? 20 : 9} />
                        ))}
                        <Border intro={intro} reducedMotion={reducedMotion} />
                        {ROAD_CLASSES.map((r) => (
                            <RoadLayer key={r.url} road={r} visible={roads} started={started} />
                        ))}
                        <Lakes started={started} sunDir={sunDir} night={night} />
                        <CityLights night={night} />
                    </Rise>
                    <FestivalFx markers={markers} active={festivalFx} reducedMotion={reducedMotion} />
                    <ShoppingFx markers={markers} active={mode === "shopping"} reducedMotion={reducedMotion} />
                    <TerrainAnimator uniformsRef={uniforms} />
                    {!reducedMotion && (
                        <Sparkles
                            count={quality === "high" ? 28 : 14}
                            scale={[80, 8, 75]}
                            position={[CENTER.x, 5, CENTER.z]}
                            size={1.6}
                            speed={0.15}
                            opacity={0.14}
                            color="#E7C27D"
                        />
                    )}
                    <RegionProjector overlay={overlay} intro={intro} reducedMotion={reducedMotion} />
                    <MarkerProjector markers={markers} selectedId={selectedId} overlay={overlay} onClusters={onClusters} />
                    <CloudLayer count={quality === "high" && !lowPower ? 10 : 6} night={night} />
                    {!reducedMotion && <IntroClouds intro={intro} />}
                    <Journey trail={trail} reducedMotion={reducedMotion} />
                    {selected && <Beacon position={selected} />}
                </>
            )}
        </>
    );
}

export default function Scene(props: SceneProps) {
    const maxDpr = props.quality === "high" ? 2 : 1.5;
    // Adaptive quality: resolution follows the measured frame rate; a struggling device also drops shadows
    const [dpr, setDpr] = useState(Math.min(maxDpr, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));
    const [lowPower, setLowPower] = useState(false);
    // Don't render while the map is scrolled out of view (the list below it, other tabs of the page)
    const wrap = useRef<HTMLDivElement>(null);
    const [onScreen, setOnScreen] = useState(true);
    useEffect(() => {
        const el = wrap.current;
        if (!el) return;
        const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.02 });
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return (
        <div ref={wrap} className="h-full w-full">
            <Canvas
                frameloop={onScreen ? "always" : "never"}
                shadows={props.quality === "high" && !lowPower}
                dpr={dpr}
                camera={{ fov: 40, near: 0.3, far: 1200, position: [0, 220, 40] }}
                gl={{ antialias: true, powerPreference: "high-performance" }}
                onCreated={({ gl }) => {
                    gl.toneMapping = THREE.NeutralToneMapping;
                    gl.toneMappingExposure = 1.22;
                }}
                onPointerMissed={() => props.onSelect(null)}
            >
                <PerformanceMonitor
                    flipflops={3}
                    onChange={({ factor }) => setDpr(Math.round((1 + (maxDpr - 1) * factor) * 4) / 4)}
                    onFallback={() => {
                        setDpr(1);
                        setLowPower(true);
                    }}
                >
                    <SceneContent {...props} lowPower={lowPower} />
                </PerformanceMonitor>
            </Canvas>
        </div>
    );
}
