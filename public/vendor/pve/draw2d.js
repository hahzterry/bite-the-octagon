// Adapted from Probable Video Editor by Fuou Marinas (MIT). See licenses/PVE-MIT.txt.
import { rnd } from './util.js';
export function polyline(c, pts) {
    pts.forEach((p, i)=>i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
}
export function circle(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
}
export function poly(c, pts, fill, lw, stroke) {
    c.beginPath();
    polyline(c, pts);
    c.closePath();
    if (fill) {
        c.fillStyle = fill;
        c.fill();
    }
    if (lw > 0) {
        c.lineWidth = lw;
        c.strokeStyle = stroke;
        c.stroke();
    }
}
export function inkRect(c, x, y, w, h, fill, lw, edge) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    c.lineWidth = lw;
    c.strokeStyle = edge;
    c.strokeRect(x, y, w, h);
}
export function grid(c, x, y, w, h, step, o) {
    const major = o.major ?? 5, lw = o.width ?? 1;
    c.save();
    c.strokeStyle = o.color;
    for (const heavy of [
        false,
        true
    ]){
        c.lineWidth = heavy ? lw * 2.2 : lw;
        c.beginPath();
        for(let i = 0; i * step <= w + 1e-6; i++)if (i % major === 0 === heavy) {
            c.moveTo(x + i * step, y);
            c.lineTo(x + i * step, y + h);
        }
        for(let j = 0; j * step <= h + 1e-6; j++)if (j % major === 0 === heavy) {
            c.moveTo(x, y + j * step);
            c.lineTo(x + w, y + j * step);
        }
        c.stroke();
    }
    c.restore();
}
export function fillLabel(c, text, x, y, o) {
    c.save();
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    c.font = `${o.weight ?? 500} ${o.size ?? 22}px ${o.family}`;
    c.textAlign = o.align ?? 'left';
    c.textBaseline = o.baseline ?? 'alphabetic';
    c.fillStyle = o.color;
    c.fillText(text, 0, 0);
    c.restore();
}
export function burst(c, x, y, r, o) {
    const n = o.n ?? 14, rr = rnd(o.seed ?? 1);
    c.beginPath();
    for(let i = 0; i < n * 2; i++){
        const a = i / (n * 2) * Math.PI * 2 + (o.rot ?? 0), k = i % 2 ? (o.inner ?? 0.55) * (0.85 + 0.3 * rr()) : 0.8 + 0.4 * rr();
        c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
    c.closePath();
    c.fillStyle = o.fill;
    c.fill();
    if (o.edge !== undefined) {
        c.lineWidth = 6;
        c.lineJoin = 'miter';
        c.strokeStyle = o.edge;
        c.stroke();
    }
}
export function flash(c, x, y, age, dur, r0, r1, o) {
    if (age >= 0 && age < dur) burst(c, x, y, r0 + r1 * (1 - age / dur), o);
}
export function reticle(c, x, y, w, h, o) {
    const col = o.color, lw = o.lw, k = Math.min(w, h) * 0.16;
    c.save();
    c.strokeStyle = col;
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    c.lineWidth = lw * 0.3;
    c.strokeRect(x, y, w, h);
    c.lineWidth = lw;
    c.beginPath();
    for (const [cx, cy, dx, dy] of [
        [
            x,
            y,
            1,
            1
        ],
        [
            x + w,
            y,
            -1,
            1
        ],
        [
            x,
            y + h,
            1,
            -1
        ],
        [
            x + w,
            y + h,
            -1,
            -1
        ]
    ]){
        c.moveTo(cx + dx * k, cy);
        c.lineTo(cx, cy);
        c.lineTo(cx, cy + dy * k);
    }
    if (o.cross) {
        const mx = x + w / 2, my = y + h / 2;
        c.moveTo(mx - k * 0.5, my);
        c.lineTo(mx + k * 0.5, my);
        c.moveTo(mx, my - k * 0.5);
        c.lineTo(mx, my + k * 0.5);
    }
    c.stroke();
    const tag = o.tag;
    if (tag) {
        const size = tag.size;
        c.font = `500 ${size}px ${tag.family}`;
        const tw = c.measureText(tag.text).width + 24;
        c.fillStyle = col;
        c.fillRect(x - lw / 2, y - size - 18, tw, size + 18);
        c.restore();
        fillLabel(c, tag.text, x - lw / 2 + 12, y - 14, {
            size,
            family: tag.family,
            color: tag.color
        });
        return;
    }
    c.restore();
}
export function fillAll(c, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, 1920, 1080);
}
export function zoom(c, cx, cy, k, fn, rot = 0) {
    c.save();
    c.translate(960, 540);
    c.rotate(rot);
    c.scale(k, k);
    c.translate(-cx, -cy);
    fn();
    c.restore();
}
export function crack(c, at, seed, ink) {
    const r = rnd(seed);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.lineJoin = 'miter';
    const ends = [];
    for(let i = 0; i < 13; i++){
        const an = i / 13 * Math.PI * 2 + (r() - 0.5) * 0.4, len = 110 + r() * 220;
        let [x, y] = at;
        c.beginPath();
        c.moveTo(x, y);
        for(let q = 1; q <= 4; q++){
            x = at[0] + Math.cos(an + (r() - 0.5) * 0.25) * (len * q) / 4;
            y = at[1] + Math.sin(an + (r() - 0.5) * 0.25) * (len * q) / 4;
            c.lineTo(x, y);
        }
        c.stroke();
        ends.push([
            at[0] + Math.cos(an) * len * 0.4,
            at[1] + Math.sin(an) * len * 0.4
        ]);
    }
    c.beginPath();
    polyline(c, ends);
    c.closePath();
    c.stroke();
    circle(c, at[0], at[1], 22);
    c.fillStyle = ink;
    c.fill();
}
let paneCanvas = null;
export function shatter(c, box, at, age, seed, ink, draw) {
    if (age < 0.07) {
        draw(c);
        const r = rnd(seed);
        c.strokeStyle = ink;
        c.lineWidth = 3;
        for(let i = 0; i < 9; i++){
            const an = i / 9 * Math.PI * 2 + r(), len = 80 + r() * 200;
            c.beginPath();
            c.moveTo(at[0], at[1]);
            c.lineTo(at[0] + Math.cos(an) * len, at[1] + Math.sin(an) * len);
            c.stroke();
        }
        return;
    }
    const u = age - 0.07;
    if (u > 1) return;
    const m = c.getTransform(), s = Math.hypot(m.a, m.b), pw = Math.ceil(box.w * s), ph = Math.ceil(box.h * s);
    paneCanvas ??= document.createElement('canvas');
    if (paneCanvas.width < pw || paneCanvas.height < ph) {
        paneCanvas.width = Math.max(paneCanvas.width, pw);
        paneCanvas.height = Math.max(paneCanvas.height, ph);
    }
    const g = paneCanvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pw, ph);
    g.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
    g.lineJoin = c.lineJoin;
    g.lineCap = c.lineCap;
    draw(g);
    const pane = c.createPattern(paneCanvas, 'no-repeat');
    pane.setTransform(new DOMMatrix([
        1 / s,
        0,
        0,
        1 / s,
        box.x,
        box.y
    ]));
    const w = box, r = rnd(seed), cols = 3, rows = 2, grid = [];
    for(let j = 0; j <= rows; j++){
        const row = [];
        for(let i = 0; i <= cols; i++){
            const ji = i > 0 && i < cols ? (r() - 0.5) * (w.w / cols) * 0.5 : 0, jj = j > 0 && j < rows ? (r() - 0.5) * (w.h / rows) * 0.5 : 0;
            row.push([
                w.x + i * w.w / cols + ji,
                w.y + j * w.h / rows + jj
            ]);
        }
        grid.push(row);
    }
    for(let j = 0; j < rows; j++){
        for(let i = 0; i < cols; i++){
            const a = grid[j][i], b = grid[j][i + 1], d = grid[j + 1][i + 1], e = grid[j + 1][i];
            for (const tri of [
                [
                    a,
                    b,
                    d
                ],
                [
                    a,
                    d,
                    e
                ]
            ]){
                const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
                const dx = cx - at[0], dy = cy - at[1], dl = Math.hypot(dx, dy) || 1, v = 300 + r() * 260, spin = (r() - 0.5) * 7;
                c.save();
                c.translate(Math.round(cx + dx / dl * v * u), Math.round(cy + dy / dl * v * u - 260 * u + 2600 * u * u));
                c.rotate(spin * u);
                c.translate(-cx, -cy);
                c.beginPath();
                polyline(c, tri);
                c.closePath();
                c.fillStyle = pane;
                c.fill();
                c.lineWidth = 4;
                c.strokeStyle = ink;
                c.stroke();
                c.restore();
            }
        }
    }
}
