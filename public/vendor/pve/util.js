// Adapted from Probable Video Editor by Fuou Marinas (MIT). See licenses/PVE-MIT.txt.
import { FRAME_SKEW } from './skew.js';
export const clamp = (x, a = 0, b = 1)=>x < a ? a : x > b ? b : x;
export const clamp01 = (x)=>x < 0 ? 0 : x > 1 ? 1 : x;
export const clampMinMax = (u, a, b)=>Math.max(a, Math.min(b, u));
export const lerp = (a, b, t)=>a + (b - a) * t;
export const smooth = (x)=>{
    const t = x < 0 ? 0 : x > 1 ? 1 : x;
    return t * t * (3 - 2 * t);
};
export const smoothstep = (a, b, x)=>{
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
};
export const smoother = (x)=>{
    const t = clamp01(x);
    return t * t * t * (t * (6 * t - 15) + 10);
};
export const fract = (x)=>x - Math.floor(x);
export const mod = (x, m)=>(x % m + m) % m;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const projectToRect = (q, rect)=>[
        Math.round(rect[0] + (q.x * 0.5 + 0.5) * rect[2]),
        Math.round(rect[1] + (0.5 - q.y * 0.5) * rect[3])
    ];
export const ease = {
    linear: (t)=>t,
    inQuad: (t)=>t * t,
    outQuad: (t)=>1 - (1 - t) * (1 - t),
    inOutQuad: (t)=>t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    inCubic: (t)=>t * t * t,
    outCubic: (t)=>1 - Math.pow(1 - t, 3),
    inOutCubic: (t)=>t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    inQuart: (t)=>t * t * t * t,
    outQuart: (t)=>1 - Math.pow(1 - t, 4),
    inOutQuart: (t)=>t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
    outQuint: (t)=>1 - Math.pow(1 - t, 5),
    inExpo: (t)=>t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
    outExpo: (t)=>t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    inOutExpo: (t)=>t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
    outBack: (t, s = 1.70158)=>1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
    inBack: (t, s = 1.70158)=>(s + 1) * t * t * t - s * t * t,
    outElastic: (t)=>t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1
};
export const prog = (x, a, b, fn = ease.linear)=>fn(clamp((x - a) / (b - a)));
export const springStep = (t, freq = 4, damping = 0.35)=>{
    if (t <= 0) return 0;
    const w = TAU * freq;
    return 1 - Math.exp(-damping * w * t) * Math.cos(w * Math.sqrt(1 - damping * damping) * t);
};
export const springImpulse = (t, freq = 4, damping = 0.35)=>{
    if (t <= 0) return 0;
    const w = 2 * Math.PI * freq, wd = w * Math.sqrt(1 - damping * damping);
    return Math.exp(-damping * w * t) * Math.sin(wd * t) * 1.6;
};
export const pulse = (t, t0, hl = 0.12)=>t < t0 ? 0 : Math.pow(0.5, (t - t0) / hl);
export const freeFall = (u, g, v0 = 0)=>0.5 * g * u * u - v0 * u;
export function mulberry32(seed) {
    let a = seed >>> 0;
    return ()=>{
        a = a + 0x6d2b79f5 >>> 0;
        let t = a;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
export const rnd = (seed)=>mulberry32(Math.floor(seed * 9973) ^ 0x9e3779b9);
export function cutSpan(entries, t) {
    let lo = -Infinity, hi = Infinity;
    for (const e of entries){
        for (const b of [
            e.start,
            e.end
        ]){
            if (b <= t) {
                if (b > lo) lo = b;
            } else if (b < hi) hi = b;
        }
    }
    return [
        lo,
        hi
    ];
}
export const frameIdx = (t, fps = 60)=>Math.round(t * fps);
export function stepN(t, fps, skew = FRAME_SKEW.value) {
    return Math.floor((t + skew) * fps + 1e-4);
}
export function stepT(t, fps, skew = FRAME_SKEW.value) {
    return stepN(t, fps, skew) / fps;
}
export function lastBefore(arr, pred, fallback) {
    for(let i = arr.length - 1; i >= 0; i--)if (pred(arr[i])) return arr[i];
    return fallback !== undefined ? fallback : arr[0];
}
export function lastTime(list, t) {
    let lo = 0, hi = list.length - 1, best = null;
    while(lo <= hi){
        const mid = lo + hi >> 1;
        if (list[mid] <= t) {
            best = list[mid];
            lo = mid + 1;
        } else hi = mid - 1;
    }
    return best;
}
export function r2(i) {
    return [
        (0.5 + (i + 1) * 0.7548776662) % 1,
        (0.5 + (i + 1) * 0.569840291) % 1
    ];
}
export function hash(...xs) {
    let h = 2166136261 >>> 0;
    for (const x of xs){
        h ^= Math.floor(x * 1000003) | 0;
        h = Math.imul(h, 16777619);
        h ^= h >>> 13;
        h = Math.imul(h, 0x5bd1e995);
        h ^= h >>> 15;
    }
    return (h >>> 0) / 4294967296;
}
export const hashSin = (a, b = 0)=>{
    const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return x - Math.floor(x);
};
const fade = (t)=>t * t * t * (t * (t * 6 - 15) + 10);
export function noise1(x, seed = 0) {
    const i = Math.floor(x);
    const f = x - i;
    return lerp(hash(i, seed) * 2 - 1, hash(i + 1, seed) * 2 - 1, fade(f));
}
export function noise2(x, y, seed = 0) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = fade(x - ix), fy = fade(y - iy);
    const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed);
    const c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy) * 2 - 1;
}
export function noise3(x, y, z, seed = 0) {
    const iz = Math.floor(z);
    const fz = fade(z - iz);
    return lerp(noise2(x + iz * 17.13, y - iz * 31.7, seed), noise2(x + (iz + 1) * 17.13, y - (iz + 1) * 31.7, seed), fz);
}
export function keys(t, ks) {
    if (ks.length === 0) return 0;
    if (t <= ks[0][0]) return ks[0][1];
    for(let i = 1; i < ks.length; i++){
        const k = ks[i];
        if (t <= k[0]) {
            const p = ks[i - 1];
            const u = (t - p[0]) / (k[0] - p[0]);
            return lerp(p[1], k[1], (k[2] ?? ease.inOutCubic)(u));
        }
    }
    return ks[ks.length - 1][1];
}
export function keys2(t, ks, easeFn = ease.inOutCubic) {
    if (t <= ks[0][0]) return [
        ks[0][1],
        ks[0][2]
    ];
    for(let i = 1; i < ks.length; i++){
        const [t1, x1, y1] = ks[i];
        if (t < t1) {
            const [t0, x0, y0] = ks[i - 1], e = easeFn(clamp01((t - t0) / (t1 - t0)));
            return [
                lerp(x0, x1, e),
                lerp(y0, y1, e)
            ];
        }
    }
    const z = ks[ks.length - 1];
    return [
        z[1],
        z[2]
    ];
}
export const dist = (a, b)=>Math.hypot(a.x - b.x, a.y - b.y);
export function polylineLengths(pts) {
    const L = new Float32Array(pts.length);
    for(let i = 1; i < pts.length; i++)L[i] = L[i - 1] + dist(pts[i - 1], pts[i]);
    return L;
}
export function pointAtLength(pts, L, s) {
    const n = pts.length;
    if (n === 0) return {
        x: 0,
        y: 0,
        angle: 0
    };
    if (n === 1) return {
        x: pts[0].x,
        y: pts[0].y,
        angle: 0
    };
    s = clamp(s, 0, L[n - 1]);
    let lo = 0, hi = n - 1;
    while(hi - lo > 1){
        const mid = lo + hi >> 1;
        if (L[mid] < s) lo = mid;
        else hi = mid;
    }
    const a = pts[lo], b = pts[hi];
    const seg = L[hi] - L[lo];
    const u = seg > 0 ? (s - L[lo]) / seg : 0;
    return {
        x: lerp(a.x, b.x, u),
        y: lerp(a.y, b.y, u),
        angle: Math.atan2(b.y - a.y, b.x - a.x)
    };
}
export function clipPolygonRect(pts, x0 = 0, y0 = 0, x1 = 1920, y1 = 1080) {
    const edges = [
        {
            inside: (p)=>p[0] >= x0,
            intersect: (a, b)=>[
                    x0,
                    a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])
                ]
        },
        {
            inside: (p)=>p[0] <= x1,
            intersect: (a, b)=>[
                    x1,
                    a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])
                ]
        },
        {
            inside: (p)=>p[1] >= y0,
            intersect: (a, b)=>[
                    a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]),
                    y0
                ]
        },
        {
            inside: (p)=>p[1] <= y1,
            intersect: (a, b)=>[
                    a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]),
                    y1
                ]
        }
    ];
    let output = pts;
    for (const edge of edges){
        if (output.length === 0) break;
        const input = output;
        output = [];
        let s = input[input.length - 1];
        for (const e of input){
            if (edge.inside(e)) {
                if (!edge.inside(s)) output.push(edge.intersect(s, e));
                output.push(e);
            } else if (edge.inside(s)) {
                output.push(edge.intersect(s, e));
            }
            s = e;
        }
    }
    return output;
}
export function polygonArea(pts) {
    let a = 0;
    for(let i = 0; i < pts.length; i++){
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
        a += x1 * y2 - x2 * y1;
    }
    return Math.abs(a) / 2;
}
export function hexToLinear(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    const c = [
        n >> 16 & 255,
        n >> 8 & 255,
        n & 255
    ].map((v)=>{
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return c;
}
export function project3D(p, ro, ta, fov, roll = 0, w = 1920, h = 1080) {
    const [px, py, pz] = Array.isArray(p) ? p : [
        p.x,
        p.y,
        p.z
    ];
    const [rox, roy, roz] = Array.isArray(ro) ? ro : [
        ro.x,
        ro.y,
        ro.z
    ];
    const [tax, tay, taz] = Array.isArray(ta) ? ta : [
        ta.x,
        ta.y,
        ta.z
    ];
    const dx = tax - rox, dy = tay - roy, dz = taz - roz;
    const fLen = Math.hypot(dx, dy, dz) || 1e-6;
    const fwx = dx / fLen, fwy = dy / fLen, fwz = dz / fLen;
    const sr = Math.sin(roll), cr = Math.cos(roll);
    const rx = -fwz * cr;
    const ry = fwz * sr;
    const rz = fwx * cr - fwy * sr;
    const rLen = Math.hypot(rx, ry, rz) || 1e-6;
    const rtx = rx / rLen, rty = ry / rLen, rtz = rz / rLen;
    const upx = rty * fwz - rtz * fwy;
    const upy = rtz * fwx - rtx * fwz;
    const upz = rtx * fwy - rty * fwx;
    const vx = px - rox, vy = py - roy, vz = pz - roz;
    const z = vx * fwx + vy * fwy + vz * fwz;
    const f = Math.tan(fov * 0.5);
    const dotRt = vx * rtx + vy * rty + vz * rtz;
    const dotUp = vx * upx + vy * upy + vz * upz;
    const halfH = h * 0.5;
    const halfW = w * 0.5;
    return {
        x: halfW + dotRt / (z * f) * halfH,
        y: halfH - dotUp / (z * f) * halfH,
        z
    };
}
export const pad0 = (n, width = 2)=>String(Math.floor(n)).padStart(width, '0');
export function formatTime(s, precision = 1) {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    if (precision === 0) {
        return `${m}:${pad0(rem, 2)}`;
    }
    const frac = rem.toFixed(precision);
    return `${m}:${frac.padStart(3 + precision, '0')}`;
}
export function formatClock(t) {
    const s = Math.floor(t);
    return `${pad0(s / 60)}:${pad0(s % 60)}`;
}
export const cameraDistance = (fovDeg, h = 1080)=>h / 2 / Math.tan(fovDeg * Math.PI / 360);
export function roundRectFill(c, x, y, w, h, r) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
}
