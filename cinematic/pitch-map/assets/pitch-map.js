// The Pitch Map scene, built once for the whole series (cinematic/pitch-map).
//
// A reel's stage composition calls PitchMap.create(svg) and then writes its choreography:
//   const map = PitchMap.create(document.getElementById("x-svg"));
//   map.camera([[t, [mx, my], yaw, elev, dist], ...]);        // cinematic camera (spline, never stops at a seam)
//   map.zone("zone14").light(10.2).halo(10.6).label("?", 10.8).dim(16);
//   map.paint("Build-up", [34, 17.5]).show(2.7);              // a word painted flat on the grass
//   map.line([0, 35], [68, 35]).draw(2.1);                    // a line drawn on along the grass
//   map.player([27.2, 60.9]).show(7.3);                       // a player standing still (pocket, gap only)
//   tl.to(clock, { t: D, duration: D, ease: "none", onUpdate: () => map.render(clock.t) }, 0);
//
// Every zone comes from assets/zones.js (= playbook/pitch-map.md). Positions are the page's metres:
// mx across from the left touchline, my along from OUR goal line; our team attacks up, so their
// goal is at the top of the screen. Everything drawn is a pure function of the time t.
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const D2R = Math.PI / 180;
  const PAGE = window.PM_PAGE;
  const COL = {
    sky: "#1B1446", deep: "#120C33", apron: "#468F30", stripeA: "#4A9B33", stripeB: "#58AC3D",
    away: "#BE123C", awayEdge: "#FDA4AF", home: "#0284C7", homeEdge: "#7DD3FC", keeper: "#7C3AED", keeperEdge: "#C4B5FD", dark: "#0F172A", head: "#F2C9A0",
  };

  // ---------- small maths ----------
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const E = (n) => (n === "linear" ? (p) => p : gsap.parseEase(n));
  const fx = (n) => n.toFixed(1);
  /** page metres (mx, my) -> world metres. The world has their goal line at y = 0 and z up; that
   *  frame is mirror-handed, so x is flipped (68 - mx) to keep our left on the screen's left when the
   *  camera looks up the pitch from behind our goal (the page: left and right are our team's). */
  const V = (p) => [PAGE.pitch.w - p[0], PAGE.pitch.l - p[1], p[2] || 0];

  /** A keyframed number: keys [t, value, ease]; holds before the first and after the last. */
  function Track(initial) {
    const keys = [];
    const f = (t) => {
      if (!keys.length || t <= keys[0][0]) return keys.length ? keys[0][1] : initial;
      for (let i = 1; i < keys.length; i++) {
        if (t <= keys[i][0]) {
          const a = keys[i - 1], b = keys[i];
          const p = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
          return lerp(a[1], b[1], b[2](clamp(p, 0, 1)));
        }
      }
      return keys[keys.length - 1][1];
    };
    /** go from the current value at t to v at t + d (calls must be in time order) */
    f.to = (t, v, d = 0.35, ease = "power2.out") => {
      const now = f(t);
      keys.push([t, now, E("linear")], [t + Math.max(d, 0.001), v, E(ease)]);
      keys.sort((a, b) => a[0] - b[0]);
      return f;
    };
    return f;
  }

  /** Cubic Hermite through camera keys: velocity stays continuous, so the camera never stops at a seam. */
  function spline(keys) {
    const n = keys.length, m = [];
    for (let i = 0; i < n; i++) {
      const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
      // a key marked "hold" (5th element true) has zero velocity: the camera rests on it
      m.push(keys[i][2] ? keys[i][1].map(() => 0) : keys[i][1].map((_, j) => (b[1][j] - a[1][j]) / (b[0] - a[0] || 1)));
    }
    return (t) => {
      if (t <= keys[0][0]) return keys[0][1];
      if (t >= keys[n - 1][0]) return keys[n - 1][1];
      let i = 0;
      while (t > keys[i + 1][0]) i++;
      const t0 = keys[i][0], h = keys[i + 1][0] - t0, s = (t - t0) / h;
      const s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      return keys[i][1].map((p0, j) => h00 * p0 + h10 * h * m[i][j] + h01 * keys[i + 1][1][j] + h11 * h * m[i + 1][j]);
    };
  }

  function create(svg, opts = {}) {
    const lang = opts.lang || (window.SB ? window.SB.lang() : "en");
    const KA = lang === "ka";
    const caps = (s) => (KA ? s : String(s).toUpperCase());
    const FONT = KA ? '"Noto Sans Georgian", sans-serif' : '"Exo 2", sans-serif', STYLE = KA ? "normal" : "italic";
    const CX = opts.cx || 510, CY = opts.cy || 1040, F = opts.f || 1150, NEAR = 0.6, PH = 2.8;

    // ---------- layers ----------
    function el(tag, attrs, parent) {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    const defs = el("defs", {}, svg);
    const blurId = svg.id + "-glow";
    const filt = el("filter", { id: blurId, x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
    el("feGaussianBlur", { stdDeviation: 9 }, filt);
    const world = el("g", {}, svg);
    if (opts.mask) world.setAttribute("mask", `url(#${opts.mask})`);
    const L = {};
    ["apron", "stripes", "fills", "chalk", "net", "glows", "edges", "lines", "paint", "ground", "actors"].forEach((k) => (L[k] = el("g", {}, world)));
    L.tags = el("g", {}, svg);
    L.glows.setAttribute("filter", `url(#${blurId})`);

    // ---------- camera: [target mx, target my, yaw deg, elevation deg, distance m] ----------
    let camF = () => [34, 52.5, 0, 60, 130];
    let C, f, r, u;
    function setCam(k) {
      const [tmx, tmy, yaw, elev, dist] = k;
      const [tx, ty] = V([tmx, tmy]);
      const yr = yaw * D2R, er = elev * D2R;
      C = [tx + dist * Math.cos(er) * Math.sin(yr), ty + dist * Math.cos(er) * Math.cos(yr), dist * Math.sin(er)];
      f = norm([tx - C[0], ty - C[1], -C[2]]);
      r = norm([f[1], -f[0], 0]);
      u = cross(r, f);
    }
    const toCam = (pv) => { const v = [pv[0] - C[0], pv[1] - C[1], (pv[2] || 0) - C[2]]; return [dot(v, r), dot(v, u), dot(v, f)]; };
    const scr = (c) => [CX + (F * c[0]) / c[2], CY - (F * c[1]) / c[2]];
    const projV = (pv) => scr(toCam(pv));
    /** page metres -> screen pixels at the current camera */
    const project = (p) => projV(V(p));

    function polyD(ptsV) {
      const cs = ptsV.map(toCam), out = [];
      for (let i = 0; i < cs.length; i++) {
        const a = cs[i], b = cs[(i + 1) % cs.length], ain = a[2] > NEAR, bin = b[2] > NEAR;
        if (ain) out.push(a);
        if (ain !== bin) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); }
      }
      if (out.length < 3) return "";
      return "M" + out.map((c) => { const s = scr(c); return fx(s[0]) + " " + fx(s[1]); }).join("L") + "Z";
    }
    function segD(p, q) {
      let a = toCam(p), b = toCam(q);
      if (a[2] < NEAR && b[2] < NEAR) return "";
      if (a[2] < NEAR) { const k = (NEAR - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]; }
      if (b[2] < NEAR) { const k = (NEAR - b[2]) / (a[2] - b[2]); b = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k, NEAR]; }
      const sa = scr(a), sb = scr(b);
      return `M${fx(sa[0])} ${fx(sa[1])}L${fx(sb[0])} ${fx(sb[1])}`;
    }
    const polyLineD = (pts) => pts.slice(1).map((q, i) => segD(pts[i], q)).join("");
    const circleV = (c, rad, n = 48, a0 = 0, a1 = Math.PI * 2) =>
      Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + rad * Math.cos(a), c[1] + rad * Math.sin(a), 0]; });
    const rectV = (x0, y0, x1, y1) => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
    /** a page rectangle [mx0, mx1, my0, my1] as a closed view polygon, cut at "upto" (0-1, from our end) */
    const rectPage = (R, upto = 1) => { const my1 = R[2] + (R[3] - R[2]) * upto; return [[R[0], R[2]], [R[1], R[2]], [R[1], my1], [R[0], my1]].map(V); };

    // ---------- the pitch (markings by the Laws, view metres: their goal at y = 0) ----------
    const stripes = Array.from({ length: 14 }, (_, i) => el("path", { fill: i % 2 ? COL.stripeB : COL.stripeA }, L.stripes));
    const apron = el("path", { fill: COL.apron }, L.apron);
    const chalk = el("path", { fill: "none", stroke: "#FFFFFF", "stroke-opacity": 0.72, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }, L.chalk);
    const netParts = Array.from({ length: 4 }, () => el("path", { fill: "rgba(255,255,255,0.16)", stroke: "rgba(255,255,255,0.45)", "stroke-width": 1.5 }, L.net));
    const frame = el("path", { fill: "none", stroke: "#FFFFFF", "stroke-width": 5, "stroke-linecap": "round" }, L.net);
    const GL = 30.34, GR = 37.66, GH = 2.44, GD = -2;
    const chalkShapes = [
      [[0, 0, 0], [68, 0, 0], [68, 105, 0], [0, 105, 0], [0, 0, 0]],
      [[13.84, 0, 0], [13.84, 16.5, 0], [54.16, 16.5, 0], [54.16, 0, 0]],
      [[24.84, 0, 0], [24.84, 5.5, 0], [43.16, 5.5, 0], [43.16, 0, 0]],
      [[13.84, 105, 0], [13.84, 88.5, 0], [54.16, 88.5, 0], [54.16, 105, 0]],
      [[24.84, 105, 0], [24.84, 99.5, 0], [43.16, 99.5, 0], [43.16, 105, 0]],
      [[0, 52.5, 0], [68, 52.5, 0]],
      circleV([34, 11], 9.15, 24, 0.9273, Math.PI - 0.9273),
      circleV([34, 94], 9.15, 24, Math.PI + 0.9273, 2 * Math.PI - 0.9273),
      circleV([34, 52.5], 9.15, 48),
      circleV([34, 11], 0.25, 8),
      circleV([34, 94], 0.25, 8),
      circleV([34, 52.5], 0.3, 8),
    ];
    function drawPitch() {
      apron.setAttribute("d", polyD([[-7, -7, 0], [75, -7, 0], [75, 112, 0], [-7, 112, 0]]));
      stripes.forEach((s, i) => s.setAttribute("d", polyD(rectV(0, i * 7.5, 68, (i + 1) * 7.5))));
      chalk.setAttribute("d", chalkShapes.map(polyLineD).join(""));
      const nets = [
        [[GL, GD, 0], [GR, GD, 0], [GR, GD, GH], [GL, GD, GH]],
        [[GL, 0, GH], [GR, 0, GH], [GR, GD, GH], [GL, GD, GH]],
        [[GL, 0, 0], [GL, GD, 0], [GL, GD, GH], [GL, 0, GH]],
        [[GR, 0, 0], [GR, GD, 0], [GR, GD, GH], [GR, 0, GH]],
      ];
      netParts.forEach((p, i) => p.setAttribute("d", polyD(nets[i])));
      frame.setAttribute("d", polyLineD([[GL, 0, 0], [GL, 0, GH], [GR, 0, GH], [GR, 0, 0]]));
    }

    // ---------- items ----------
    const items = [];
    const add = (it) => (items.push(it), it);

    /** A word painted flat on the grass: h metres tall, never wider than maxW metres. */
    function makePaint(text, at, o = {}) {
      const g = el("g", { opacity: 0 }, L.paint);
      const tx = el("text", {
        x: 0, y: 0, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 100,
        "font-weight": 800, "font-style": STYLE, "font-family": FONT,
        "letter-spacing": KA ? "0" : "4", fill: o.color || "#FFFFFF",
      }, g);
      tx.textContent = o.raw ? text : caps(text);
      const len = Math.max(1, tx.getComputedTextLength());
      const k = Math.min((o.h || 3) / 72, (o.maxW || 40) / len);
      const it = { kind: "paint", g, at: V(at), k, op: Track(0) };
      it.show = (t, d = 0.4, to = o.peak || 0.9) => (it.op.to(t, to, d), it);
      it.hide = (t, d = 0.35) => (it.op.to(t, 0, d, "power2.in"), it);
      it.render = () => {
        const o2 = it.op(T);
        if (o2 <= 0.001) return g.setAttribute("opacity", 0);
        const c = toCam([it.at[0], it.at[1], 0.02]);
        if (c[2] < NEAR + 2) return g.setAttribute("opacity", 0);
        const O = scr(c), X = projV([it.at[0] + 0.5, it.at[1], 0.02]), Y = projV([it.at[0], it.at[1] + 0.5, 0.02]);
        let jx = [(X[0] - O[0]) * 2, (X[1] - O[1]) * 2], jy = [(Y[0] - O[0]) * 2, (Y[1] - O[1]) * 2];
        if (jx[0] < 0) jx = [-jx[0], -jx[1]];
        if (jy[1] < 0) jy = [-jy[0], -jy[1]];
        g.setAttribute("transform", `matrix(${(jx[0] * k).toFixed(4)} ${(jx[1] * k).toFixed(4)} ${(jy[0] * k).toFixed(4)} ${(jy[1] * k).toFixed(4)} ${fx(O[0])} ${fx(O[1])})`);
        g.setAttribute("opacity", o2.toFixed(3));
      };
      return add(it);
    }

    /** A line drawn on along the grass, from a to b (page metres). */
    function makeLine(a0, b0, o = {}) {
      const A = typeof a0 === "function" ? a0 : () => a0, B = typeof b0 === "function" ? b0 : () => b0;
      const e = el("path", { fill: "none", stroke: o.color || "#FFFFFF", "stroke-width": o.width || 4, "stroke-linecap": "round", "stroke-dasharray": o.dash || "none" }, L.lines);
      const it = { kind: "line", p: Track(0), op: Track(0) };
      it.draw = (t, d = 0.7, ease = "power3.inOut") => (it.op.to(t, o.peak || 1, 0.05), it.p.to(t, 1, d, ease), it);
      it.fade = (t, to, d = 0.4) => (it.op.to(t, to, d), it);
      it.hide = (t, d = 0.35) => (it.op.to(t, 0, d, "power2.in"), it);
      it.render = () => {
        const op = it.op(T), p = it.p(T);
        if (op <= 0.001 || p <= 0.001) return e.setAttribute("d", "");
        const a = A(T), b = B(T), bb = lerp(a, b, p);
        e.setAttribute("d", segD(V([a[0], a[1], 0.02]), V([bb[0], bb[1], 0.02])));
        e.setAttribute("opacity", op.toFixed(3));
      };
      return add(it);
    }

    /** A label plate (screen-space, always upright and readable) anchored at a page point:
     *  the zone's colour behind violet text, as the page asks. size = font px. */
    function makeTag(text, colour, at, o = {}) {
      const g = el("g", { opacity: 0 }, L.tags);
      const inner = el("g", {}, g);
      const size = o.size || 40;
      const plate = el("path", { fill: colour, stroke: COL.sky, "stroke-width": 3, "stroke-linejoin": "round" }, inner);
      const tx = el("text", { x: 0, y: size * 0.36, "text-anchor": "middle", "font-size": size, "font-weight": 800, "font-style": STYLE, "font-family": FONT, "letter-spacing": KA ? "0" : "1", fill: o.ink || PAGE.labelInk }, inner);
      tx.textContent = o.raw ? text : caps(text);
      const w = Math.max(size * 1.25, tx.getComputedTextLength() + size * 0.9), h = size * 1.45, sk = 7;
      plate.setAttribute("d", `M${-w / 2 + sk} ${-h / 2}L${w / 2 + sk} ${-h / 2}L${w / 2 - sk} ${h / 2}L${-w / 2 - sk} ${h / 2}Z`);
      const it = { kind: "tag", s: Track(0), at: V(at), scale: o.scale || 1, w, h };
      it.show = (t, d = 0.4) => (it.s.to(t, 1, d, "back.out(2.2)"), it);
      it.hide = (t, d = 0.2) => (it.s.to(t, 0, d, "power2.in"), it);
      it.render = () => {
        const s = it.s(T);
        if (s <= 0.001) return g.setAttribute("opacity", 0);
        const c = toCam(it.at);
        if (c[2] < NEAR) return g.setAttribute("opacity", 0);
        const P = scr(c);
        g.setAttribute("opacity", Math.min(1, s * 3).toFixed(3));
        g.setAttribute("transform", `translate(${fx(P[0])} ${fx(P[1])})`);
        inner.setAttribute("transform", `scale(${(s * it.scale).toFixed(3)})`);
        it.screen = P;
      };
      return add(it);
    }

    /** A zone: fill (0-1 of the page's 20%), edge, glow and a "?"/name label plate in its colour. */
    function makeZone(id, shape, colour, o = {}) {
      const fill = el("path", { fill: colour }, L.fills);
      const glow = el("path", { fill: "none", stroke: colour, "stroke-width": 16, "stroke-linejoin": "round" }, L.glows);
      const edge = el("path", { fill: "none", stroke: colour, "stroke-width": o.edgeWidth || 6, "stroke-linejoin": "round", pathLength: 100 }, L.edges);
      const it = { kind: "zone", id, colour, shape, fill: Track(0), edge: Track(0), draw: Track(1), grow: Track(1), glow: Track(0), strength: o.strength || 1 };
      /** light: fill to the page's 20% and the edge on (the zone grows in from our end if grow) */
      it.light = (t, d = 0.35, o2 = {}) => {
        if (o2.grow) { it.grow.to(t - 0.001, 0, 0.001); it.grow.to(t, 1, o2.grow, "power2.inOut"); }
        if (o2.drawEdge) { it.draw.to(t - 0.001, 0, 0.001); it.draw.to(t, 1, o2.drawEdge, "power2.inOut"); }
        it.fill.to(t, o2.fill != null ? o2.fill : 1, d); it.edge.to(t, o2.edge != null ? o2.edge : 1, d * 0.6);
        // a soft halo in the zone's colour along the edge: at 35% fill a colour turns grey-ish on
        // grass, the halo and the full-colour edge keep each zone's colour unmistakable
        const halo = o2.halo != null ? o2.halo : o2.edge === 0 ? 0 : 0.6;
        if (halo > 0) it.glow.to(t, halo, d + 0.2);
        return it;
      };
      it.dim = (t, level = 0.3, d = 0.35) => (it.fill.to(t, level, d), it.edge.to(t, level, d), it.glow.to(t, 0, d), it);
      it.off = (t, d = 0.3) => (it.fill.to(t, 0, d, "power2.in"), it.edge.to(t, 0, d, "power2.in"), it.glow.to(t, 0, d), tags.forEach((tg) => tg.hide(t, d * 0.7)), it);
      /** glow: a soft halo on the edge; pulse > 0 breathes it (period 1.2 s) until "until" */
      it.halo = (t, v = 1, d = 0.5) => (it.glow.to(t, v, d), it);
      it.pulse = null;
      it.breathe = (t0, t1, depth = 0.35) => ((it.pulse = [t0, t1, depth]), it);
      const tags = [];
      /** label: a plate in the zone's colour with violet text (the page's label style), at its centre or o2.at */
      it.label = (text, t, o2 = {}) => {
        const tg = makeTag(text, colour, o2.at || centre(), o2);
        tags.push(tg);
        tg.show(t);
        return it;
      };
      it.unlabel = (t, d = 0.2) => (tags.forEach((tg) => tg.hide(t, d)), it);
      /** the zone's centre in page metres */
      const centre = () => {
        const pts = shape(1); let x = 0, y = 0; pts.forEach((p) => { x += p[0]; y += p[1]; });
        return [PAGE.pitch.w - x / pts.length, PAGE.pitch.l - y / pts.length];
      };
      it.render = () => {
        const fo = it.fill(T) * PAGE.fill * it.strength, eo = it.edge(T), go = it.glow(T);
        const pts = shape(it.grow(T));
        const d = fo > 0.001 || eo > 0.001 || go > 0.001 ? polyD(pts) : "";
        fill.setAttribute("d", fo > 0.001 ? d : ""); fill.setAttribute("opacity", fo.toFixed(3));
        edge.setAttribute("d", eo > 0.001 ? d : ""); edge.setAttribute("opacity", eo.toFixed(3));
        const dr = it.draw(T);
        edge.setAttribute("stroke-dasharray", dr >= 0.999 ? "none" : `${(dr * 100).toFixed(2)} 200`);
        let breath = 1;
        if (it.pulse && T >= it.pulse[0] && T <= it.pulse[1]) breath = 1 - it.pulse[2] * 0.5 * (1 - Math.cos(((T - it.pulse[0]) / 1.2) * Math.PI * 2));
        glow.setAttribute("d", go > 0.001 ? d : ""); glow.setAttribute("opacity", (go * 0.85 * breath).toFixed(3));
        if (it.pulse && T >= it.pulse[0] && T <= it.pulse[1]) fill.setAttribute("opacity", (fo * (0.75 + 0.25 * breath)).toFixed(3));
      };
      return add(it);
    }

    /** A player standing still (only where a zone needs them: the pocket, the gap). */
    function makePlayer(at0, o = {}) {
      const kit = o.kit === "home" ? [COL.home, COL.homeEdge] : o.kit === "keeper" ? [COL.keeper, COL.keeperEdge] : [COL.away, COL.awayEdge];
      const shirt = o.shirt || kit[0], edgeC = o.edge || kit[1];
      const posF = typeof at0 === "function" ? at0 : () => at0;
      const g = el("g", { opacity: 0 }, L.actors);
      const body = el("g", {}, g);
      el("rect", { x: -11, y: -46, width: 9, height: 46, rx: 4, fill: shirt }, body);
      el("rect", { x: 2, y: -46, width: 9, height: 46, rx: 4, fill: shirt }, body);
      el("rect", { x: -11, y: -46, width: 9, height: 12, rx: 3, fill: COL.dark }, body);
      el("rect", { x: 2, y: -46, width: 9, height: 12, rx: 3, fill: COL.dark }, body);
      el("rect", { x: -15, y: -60, width: 30, height: 18, rx: 5, fill: COL.dark }, body);
      el("rect", { x: -25, y: -90, width: 9, height: 30, rx: 4.5, fill: shirt, stroke: edgeC, "stroke-width": 2 }, body);
      el("rect", { x: 16, y: -90, width: 9, height: 30, rx: 4.5, fill: shirt, stroke: edgeC, "stroke-width": 2 }, body);
      el("path", { d: "M-17 -58L-17 -84Q-17 -92 -9 -92L9 -92Q17 -92 17 -84L17 -58Z", fill: shirt, stroke: edgeC, "stroke-width": 2.5 }, body);
      el("circle", { cx: 0, cy: -104, r: 11, fill: COL.head }, body);
      const shadow = el("path", { fill: "rgba(2,6,23,0.32)" }, L.ground);
      const it = { kind: "player", g, op: Track(0) };
      it.show = (t, d = 0.3) => (it.op.to(t, 1, d), it);
      it.hide = (t, d = 0.3) => (it.op.to(t, 0, d, "power2.in"), it);
      it.render = () => {
        const op = it.op(T);
        if (op <= 0.001) { g.setAttribute("opacity", 0); shadow.setAttribute("d", ""); return; }
        it.at = V(posF(T));
        const cf = toCam(it.at);
        if (cf[2] < NEAR + 0.5) { it.z = 0; return g.setAttribute("opacity", 0); }
        const foot = scr(cf), top = projV([it.at[0], it.at[1], PH]);
        const s = (foot[1] - top[1]) / 118;
        g.setAttribute("transform", `translate(${fx(foot[0])} ${fx(foot[1])}) scale(${s.toFixed(3)})`);
        g.setAttribute("opacity", op.toFixed(3));
        shadow.setAttribute("d", polyD(circleV(it.at, 0.75, 16)));
        shadow.setAttribute("opacity", op.toFixed(3));
        it.z = cf[2];
      };
      return add(it);
    }

    /** The ball: pos(t) -> [mx, my], h(t) -> height in metres (0 on the grass). */
    function makeBall(posF, hF = () => 0) {
      const shadow = el("path", { fill: "rgba(2,6,23,0.35)" }, L.ground);
      const g = el("g", { opacity: 0 }, L.actors);
      const c = el("circle", { r: 1, fill: "#FFFFFF", stroke: COL.dark, "stroke-width": 2 }, g);
      const pnt = el("circle", { r: 1, fill: COL.dark }, g);
      const it = { kind: "player", g, op: Track(0) };
      it.show = (t, d = 0.15) => (it.op.to(t, 1, d), it);
      it.hide = (t, d = 0.2) => (it.op.to(t, 0, d, "power2.in"), it);
      it.render = () => {
        const op = it.op(T);
        if (op <= 0.001) { g.setAttribute("opacity", 0); shadow.setAttribute("d", ""); it.z = 0; return; }
        const p = posF(T), h = hF(T), bc = toCam(V([p[0], p[1], 0.3 + h])); // drawn 3x real size so it reads on a phone
        if (bc[2] < NEAR + 0.3) { g.setAttribute("opacity", 0); it.z = 0; return; }
        const bs = scr(bc), br = Math.max(4, (F * 0.3) / bc[2]);
        c.setAttribute("cx", fx(bs[0])); c.setAttribute("cy", fx(bs[1])); c.setAttribute("r", br.toFixed(2));
        pnt.setAttribute("cx", fx(bs[0] + br * 0.15)); pnt.setAttribute("cy", fx(bs[1] - br * 0.1)); pnt.setAttribute("r", (br * 0.38).toFixed(2));
        g.setAttribute("opacity", op.toFixed(3));
        shadow.setAttribute("d", polyD(circleV(V(p), 0.3, 12))); shadow.setAttribute("opacity", op.toFixed(3));
        it.z = bc[2] - 0.6;
      };
      return add(it);
    }

    /** A curved arrow on the grass around a point (a turn): radius r m, from angle a0 to a1 (degrees,
     *  0 = towards their goal, positive = to our right), drawn on by p(t). */
    function makeArc(centreF, r, a0, a1, o = {}) {
      const main = el("path", { fill: "none", stroke: o.color || "#FFFFFF", "stroke-width": o.width || 6, "stroke-linecap": "round" }, L.lines);
      const head = el("path", { fill: o.color || "#FFFFFF" }, L.lines);
      const it = { kind: "arc", p: Track(0), op: Track(0) };
      it.draw = (t, d = 0.5) => (it.op.to(t, 1, 0.05), it.p.to(t, 1, d, "power2.inOut"), it);
      it.hide = (t, d = 0.3) => (it.op.to(t, 0, d, "power2.in"), it);
      it.render = () => {
        const op = it.op(T), p = it.p(T);
        if (op <= 0.001 || p <= 0.01) { main.setAttribute("d", ""); head.setAttribute("d", ""); return; }
        const c = centreF(T), n = Math.max(2, Math.round(28 * p));
        const pts = Array.from({ length: n + 1 }, (_, i) => {
          const a = (a0 + (a1 - a0) * p * (i / n)) * D2R;
          return V([c[0] + r * Math.sin(a), c[1] + r * Math.cos(a), 0.05]);
        });
        main.setAttribute("d", polyLineD(pts)); main.setAttribute("opacity", op.toFixed(3));
        const q1 = projV(pts[pts.length - 2]), q2 = projV(pts[pts.length - 1]);
        const dx = q2[0] - q1[0], dy = q2[1] - q1[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, s = o.head || 22;
        head.setAttribute("d", `M${fx(q2[0] + ux * s * 0.6)} ${fx(q2[1] + uy * s * 0.6)}L${fx(q2[0] - ux * s * 0.6 + uy * s * 0.6)} ${fx(q2[1] - uy * s * 0.6 - ux * s * 0.6)}L${fx(q2[0] - ux * s * 0.6 - uy * s * 0.6)} ${fx(q2[1] - uy * s * 0.6 + ux * s * 0.6)}Z`);
        head.setAttribute("opacity", op.toFixed(3));
      };
      return add(it);
    }

    // ---------- every zone of the page, ready to light ----------
    const zones = {};
    PAGE.thirds.forEach((z) => (zones[z.id] = makeZone(z.id, (g) => rectPage(z.rect, g), PAGE.colour[z.colour], { edgeWidth: 6 })));
    PAGE.lanes.forEach((z) => (zones[z.id] = makeZone(z.id, (g) => rectPage(z.rect, g), PAGE.colour.lanes, { edgeWidth: 3 })));
    PAGE.halfSpaces.forEach((z) => (zones[z.id] = makeZone(z.id, (g) => rectPage(z.rect, g), PAGE.colour.half)));
    zones.zone14 = makeZone("zone14", (g) => rectPage(PAGE.zone14.rect, g), PAGE.colour.zone14, { edgeWidth: 7 });
    zones.golden = makeZone("golden", (g) => rectPage(PAGE.golden.rect, g), PAGE.colour.golden);
    const X = PAGE.examples;
    const pk = PAGE.pocket(X.their6, X.their8, X.theirCBLeft, X.theirCBRight);
    zones.pocket = makeZone("pocket", (g) => rectPage(pk.rect, g), PAGE.colour.pocket);
    const gp = PAGE.gap(X.theirCBLeft, X.theirFBLeft);
    zones.gap = makeZone("gap", () => gp.poly.map(V), PAGE.colour.gap);
    const players = {
      their6: makePlayer(X.their6), their8: makePlayer(X.their8),
      theirCBLeft: makePlayer(X.theirCBLeft), theirCBRight: makePlayer(X.theirCBRight), theirFBLeft: makePlayer(X.theirFBLeft),
    };

    let T = 0;
    const api = {
      PAGE, zones, players,
      zone: (id) => zones[id],
      player: (at, o) => makePlayer(at, o),
      paint: (text, at, o) => makePaint(text, at, o),
      /** a free label plate: map.tag(text, colour, [mx, my], {size, raw, scale}).show(t).hide(t) */
      tag: (text, colour, at, o) => makeTag(text, colour, at, o),
      line: (a, b, o) => makeLine(a, b, o),
      /** the ball: map.ball(t => [mx, my], t => height).show(t) */
      ball: (pos, h) => makeBall(pos, h),
      /** a turn arrow on the grass around a (moving) point */
      arc: (centre, r, a0, a1, o) => makeArc(typeof centre === "function" ? centre : () => centre, r, a0, a1, o),
      /** keys: [t, [mx, my], yaw, elev, dist, hold?] */
      camera(keys) { const s = spline(keys.map((k) => [k[0], [k[1][0], k[1][1], k[2], k[3], k[4]], !!k[5]])); camF = s; return api; },
      /** a camera key that frames a page rectangle: centre, and a distance that fits its width */
      frame(rect, o = {}) {
        const w = Math.max(rect[1] - rect[0], (rect[3] - rect[2]) * 0.9);
        return [[(rect[0] + rect[1]) / 2, (rect[2] + rect[3]) / 2 + (o.shift || 0)], o.yaw || 0, o.elev || 55, (F * w) / ((o.fill || 0.7) * 1080)];
      },
      project,
      render(t) {
        T = t;
        setCam(camF(t));
        drawPitch();
        items.forEach((it) => it.render());
        items.filter((it) => it.kind === "player" && it.z > 0).sort((a, b) => b.z - a.z).forEach((p) => L.actors.appendChild(p.g));
      },
    };
    return api;
  }

  /** Slow motion: reel time -> action time through [reelT, actionT] points (piecewise linear;
   *  a slope under 1 is slow motion). Holds before the first and after the last point. */
  function warp(points) {
    return (t) => {
      if (t <= points[0][0]) return points[0][1];
      for (let i = 1; i < points.length; i++) {
        if (t <= points[i][0]) {
          const a = points[i - 1], b = points[i];
          return a[1] + ((t - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
        }
      }
      return points[points.length - 1][1];
    };
  }
  /** a point moving from a to b over action time [t0, t1] with an ease */
  function move(a, b, t0, t1, ease = "linear") {
    const e = E(ease);
    return (m) => lerp(a, b, e(clamp((m - t0) / (t1 - t0), 0, 1)));
  }

  window.PitchMap = { create, warp, move };
})();
