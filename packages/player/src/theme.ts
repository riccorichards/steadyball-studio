/** Floodlit night match. One bold moment (the goal); everything else quiet. */
export const COLORS = {
  grass: "#0E5A36",
  grassStripe: "#116A40",
  chalk: "#F2F7EE",
  home: "#1E7CF2",
  homeInk: "#FFFFFF",
  away: "#F25C3B",
  awayInk: "#FFFFFF",
  keeperHome: "#12B886",
  keeperAway: "#7048E8",
  flood: "#FFD23F",
  navy: "#0A1B2E",
  wrong: "#FF6B6B",
  almost: "#FFB020",
} as const;

/** Sizes in metres (the SVG is drawn in metres, D10). */
export const TOKEN_R_M = 1.1;
export const BALL_R_M = 0.45;
export const LINE_W_M = 0.12;

const FONT = `system-ui, "Noto Sans Georgian", "BPG Glaho", "Sylfaen", "Segoe UI", Roboto, sans-serif`;

/** Player CSS, injected once. All classes are prefixed "pss-". */
export const PLAYER_CSS = `
.pss-root{position:relative;width:100%;height:100%;overflow:hidden;background:${COLORS.grass};font-family:${FONT};color:#fff;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;contain:layout paint}
.pss-root *{box-sizing:border-box}
.pss-svg{position:absolute;inset:0;width:100%;height:100%;display:block;transition:filter .45s ease}
.pss-blur .pss-svg{filter:blur(2px) brightness(.8)}
.pss-shake{animation:pss-shake .45s cubic-bezier(.36,.07,.19,.97)}
@keyframes pss-shake{10%,90%{transform:translate(-1px,1px)}20%,80%{transform:translate(2px,-1px)}30%,50%,70%{transform:translate(-4px,2px)}40%,60%{transform:translate(4px,-2px)}}

.pss-banner{position:absolute;left:8px;right:8px;top:8px;min-height:40px;padding:9px 14px;border-radius:14px;
  background:color-mix(in srgb,${COLORS.navy} 88%,transparent);font-weight:700;font-size:17px;line-height:1.3;
  transform:translateY(-140%);transition:transform .35s cubic-bezier(.2,.9,.3,1.2);display:flex;align-items:center;gap:10px}
.pss-banner.pss-in{transform:none}
.pss-banner-text{flex:1;min-width:0}
.pss-timer{position:absolute;left:14px;right:14px;bottom:4px;height:3px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden}
.pss-timer>i{display:block;height:100%;background:${COLORS.flood};transform-origin:left}
.pss-hint{flex:none;width:30px;height:30px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font:700 16px/1 ${FONT}}

.pss-bar{position:absolute;left:8px;right:8px;bottom:8px;height:56px;display:flex;gap:8px}
.pss-btn{flex:1;border:0;border-radius:16px;font:800 18px/1 ${FONT};cursor:pointer;touch-action:manipulation;min-height:44px}
.pss-btn:focus-visible{outline:3px solid #fff;outline-offset:2px}
.pss-btn-main{background:${COLORS.flood};color:${COLORS.navy}}
.pss-btn-main:disabled{background:rgba(255,255,255,.18);color:rgba(255,255,255,.55)}
.pss-btn-ghost{flex:0 0 auto;padding:0 16px;background:rgba(10,27,46,.75);color:#fff}

.pss-sheet{position:absolute;left:8px;right:8px;bottom:8px;padding:14px 14px 10px;border-radius:18px;background:${COLORS.navy};
  transform:translateY(120%);transition:transform .35s cubic-bezier(.2,.9,.3,1.1)}
.pss-sheet.pss-in{transform:none}
.pss-sheet-msg{font-weight:700;font-size:17px;line-height:1.35;margin:0 0 12px;display:flex;gap:10px;align-items:flex-start}
.pss-dot{flex:none;width:12px;height:12px;border-radius:50%;margin-top:5px}
.pss-sheet .pss-bar{position:static;height:52px}

.pss-goal{position:absolute;left:0;right:0;top:34%;text-align:center;font-weight:900;font-size:56px;letter-spacing:.02em;color:${COLORS.flood};
  text-shadow:0 4px 0 ${COLORS.navy},0 0 30px rgba(255,210,63,.6);transform:scale(.2);opacity:0;pointer-events:none}
.pss-goal.pss-in{animation:pss-goal 1.4s cubic-bezier(.2,.9,.3,1.3) forwards}
@keyframes pss-goal{0%{transform:scale(.2) rotate(-6deg);opacity:0}25%{transform:scale(1.15) rotate(2deg);opacity:1}40%{transform:scale(1)}85%{opacity:1}100%{opacity:0;transform:scale(1.05)}}
.pss-flood{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% -10%,rgba(255,240,180,.9),rgba(255,210,63,.25) 40%,transparent 70%)}
.pss-flood.pss-in{animation:pss-flood 1.2s ease-out}
@keyframes pss-flood{0%{opacity:0}15%{opacity:1}100%{opacity:0}}

.pss-modal{position:absolute;inset:0;display:flex;align-items:flex-end;padding:8px;background:rgba(10,27,46,.35);opacity:0;transition:opacity .3s}
.pss-modal.pss-in{opacity:1}
.pss-card{width:100%;border-radius:22px;background:${COLORS.navy};padding:20px 16px 12px;transform:translateY(30px);transition:transform .4s cubic-bezier(.2,.9,.3,1.2)}
.pss-modal.pss-in .pss-card{transform:none}
.pss-xp{font-weight:900;font-size:40px;line-height:1;color:${COLORS.flood};margin:0 0 6px}
.pss-xp small{font-size:18px;font-weight:800;margin-left:6px;color:#fff}
.pss-line{font-size:18px;font-weight:700;line-height:1.35;margin:0 0 6px}
.pss-sub{font-size:15px;line-height:1.4;color:rgba(255,255,255,.75);margin:0 0 14px}
.pss-card .pss-bar{position:static;height:52px}

.pss-pulse{transform-box:fill-box;transform-origin:center;animation:pss-pulse 1.6s ease-in-out infinite}
@keyframes pss-pulse{0%,100%{opacity:.25;transform:scale(.9)}50%{opacity:1;transform:scale(1.15)}}
.pss-net-go{animation:pss-net .7s cubic-bezier(.2,.9,.3,1.4)}
@keyframes pss-net{0%{transform:scaleY(1)}30%{transform:scaleY(1.6)}60%{transform:scaleY(.85)}100%{transform:scaleY(1)}}
@media (prefers-reduced-motion:reduce){.pss-root *{animation-duration:.01s!important;transition-duration:.01s!important}}
`;

let injected = false;
export function injectCss(doc: Document | undefined = typeof document === "undefined" ? undefined : document) {
  if (injected || !doc) return;
  injected = true;
  const el = doc.createElement("style");
  el.setAttribute("data-pss-player", "");
  el.textContent = PLAYER_CSS;
  doc.head.appendChild(el);
}
