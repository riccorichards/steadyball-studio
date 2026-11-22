/** SteadyBall's look: deep green pitch, sky-blue team, rose opponents, the child in yellow, cyan for everything interactive. */
export const COLORS = {
  grass: "#13381e",
  grassStripe: "#164024",
  grassStripe2: "#1a472a",
  chalk: "#ffffff",
  home: "#0284c7",
  homeStroke: "#7dd3fc",
  homeInk: "#FFFFFF",
  away: "#be123c",
  awayStroke: "#fda4af",
  awayInk: "#FFFFFF",
  keeperHome: "#059669",
  keeperHomeStroke: "#6ee7b7",
  keeperAway: "#7c3aed",
  keeperAwayStroke: "#c4b5fd",
  /** The child's own player. */
  avatar: "#facc15",
  avatarInk: "#0f172a",
  /** Interactive highlights: zones, lanes, glows. (Named flood for history.) */
  flood: "#22d3ee",
  pass: "#fde047",
  gold: "#facc15",
  navy: "#020617",
  panel: "#0f172a",
  wrong: "#fb7185",
  almost: "#fbbf24",
  ok: "#34d399",
} as const;

/** Sizes in metres (the SVG is drawn in metres, D10). Tokens are scaled up to a minimum size on screen. */
export const TOKEN_R_M = 1.1;
export const BALL_R_M = 0.45;
export const LINE_W_M = 0.22;
/** Token radius on screen (px), within limits in metres so wide shots don't turn into blobs. */
/** Vision cone (D22): what a player looks at. Drawn for our outfield players by default. */
export const VISION_CONE = { radiusM: 11, halfAngle: 60, opacity: 0.4 } as const;

export const TOKEN_PX = 16;
export const TOKEN_MAX_R_M = 2.4;

const FONT = `ui-sans-serif, system-ui, "Noto Sans Georgian", "BPG Glaho", "Sylfaen", "Segoe UI", Roboto, sans-serif`;
const GLASS = "backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)";

/** Player CSS, injected once. All classes are prefixed "pss-". */
export const PLAYER_CSS = `
.pss-root{position:relative;width:100%;height:100%;overflow:hidden;background:#020617;font-family:${FONT};color:#fff;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;contain:layout paint}
.pss-root *{box-sizing:border-box}
.pss-root::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 50px rgba(0,0,0,.55)}
.pss-svg{position:absolute;inset:0;width:100%;height:100%;display:block;transition:filter .45s ease}
.pss-blur .pss-svg{filter:blur(2px) brightness(.8)}
.pss-shake{animation:pss-shake .45s cubic-bezier(.36,.07,.19,.97)}
@keyframes pss-shake{10%,90%{transform:translate(-1px,1px)}20%,80%{transform:translate(2px,-1px)}30%,50%,70%{transform:translate(-4px,2px)}40%,60%{transform:translate(4px,-2px)}}

.pss-banner{position:absolute;left:8px;right:8px;top:8px;min-height:40px;padding:9px 12px 9px 14px;border-radius:16px;z-index:3;
  background:rgba(15,23,42,.72);border:1px solid rgba(255,255,255,.1);${GLASS};box-shadow:0 10px 30px rgba(0,0,0,.35);
  font-weight:800;font-size:15px;line-height:1.3;transform:translateY(-140%);transition:transform .35s cubic-bezier(.2,.9,.3,1.2);display:flex;align-items:center;gap:10px}
.pss-banner.pss-in{transform:none}
.pss-banner-text{flex:1;min-width:0}
.pss-timer{position:absolute;left:14px;right:14px;bottom:4px;height:3px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}
.pss-timer>i{display:block;height:100%;background:linear-gradient(90deg,#22d3ee,#34d399);transform-origin:left}
.pss-hint{flex:none;width:30px;height:30px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06);color:#e2e8f0;font:800 15px/1 ${FONT}}

.pss-toast{position:absolute;left:8px;right:8px;top:8px;z-index:4;display:flex;gap:10px;align-items:flex-start;padding:11px 12px;border-radius:16px;
  ${GLASS};box-shadow:0 18px 40px rgba(0,0,0,.45);animation:pss-drop .38s cubic-bezier(.2,.9,.3,1.25)}
.pss-toast.pss-bad{background:rgba(76,5,25,.82);border:1px solid rgba(251,113,133,.4)}
.pss-toast.pss-meh{background:rgba(69,26,3,.82);border:1px solid rgba(251,191,36,.4)}
.pss-toast svg{flex:none;width:20px;height:20px;margin-top:1px}
.pss-toast.pss-bad svg{color:#fda4af}
.pss-toast.pss-meh svg{color:#fcd34d}
.pss-toast-title{margin:0;font-size:14px;font-weight:800;line-height:1.3}
.pss-toast-msg{margin:2px 0 0;font-size:12.5px;line-height:1.38;color:#e2e8f0}
@keyframes pss-drop{from{transform:translateY(-30px) scale(.95);opacity:0}}

.pss-bar{position:absolute;left:8px;right:8px;bottom:8px;height:56px;display:flex;gap:8px;z-index:3}
.pss-btn{flex:1;border:0;border-radius:18px;font:900 18px/1 ${FONT};cursor:pointer;touch-action:manipulation;min-height:44px;
  display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .12s,opacity .2s}
.pss-btn:active{transform:scale(.96)}
.pss-btn svg{width:20px;height:20px}
.pss-btn:focus-visible{outline:3px solid #fff;outline-offset:2px}
.pss-btn-main{background:linear-gradient(90deg,#22d3ee,#38bdf8,#34d399);color:#020617;box-shadow:0 10px 35px rgba(34,211,238,.45)}
.pss-btn-main:disabled{opacity:.55;box-shadow:0 6px 20px rgba(34,211,238,.18)}
.pss-btn-ghost{flex:0 0 auto;padding:0 16px;background:rgba(15,23,42,.72);border:1px solid rgba(255,255,255,.12);color:#e2e8f0;font-size:16px;${GLASS}}

.pss-moves{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:0 14px;border-radius:18px;background:rgba(15,23,42,.72);
  border:1px solid rgba(255,255,255,.12);${GLASS};font:900 17px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#e2e8f0}
.pss-moves svg{width:18px;height:18px;color:#22d3ee}
.pss-moves[data-flash]{animation:pss-nope .4s}
@keyframes pss-nope{20%,60%{transform:translateX(-5px);border-color:#fb7185}40%,80%{transform:translateX(5px);border-color:#fb7185}}
.pss-goal{position:absolute;left:0;right:0;top:34%;text-align:center;font-weight:900;font-size:56px;letter-spacing:.02em;
  background:linear-gradient(180deg,#fde68a,#f59e0b);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 4px 0 #020617) drop-shadow(0 0 24px rgba(250,204,21,.55));transform:scale(.2);opacity:0;pointer-events:none;z-index:2}
.pss-goal.pss-in{animation:pss-goal 1.4s cubic-bezier(.2,.9,.3,1.3) forwards}
@keyframes pss-goal{0%{transform:scale(.2) rotate(-6deg);opacity:0}25%{transform:scale(1.15) rotate(2deg);opacity:1}40%{transform:scale(1)}85%{opacity:1}100%{opacity:0;transform:scale(1.05)}}
.pss-flood{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% -10%,rgba(165,243,252,.75),rgba(34,211,238,.2) 40%,transparent 70%)}
.pss-flood.pss-in{animation:pss-flood 1.2s ease-out}
@keyframes pss-flood{0%{opacity:0}15%{opacity:1}100%{opacity:0}}

.pss-modal{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.72);
  -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:0;transition:opacity .3s}
.pss-modal.pss-in{opacity:1}
.pss-card{position:relative;width:100%;overflow:hidden;border-radius:30px;border:1px solid rgba(255,255,255,.1);
  background:linear-gradient(180deg,rgba(30,41,59,.92),rgba(15,23,42,.96));padding:22px 18px 14px;box-shadow:0 0 60px rgba(34,211,238,.25);
  transform:scale(.6) translateY(40px);opacity:0;transition:transform .5s cubic-bezier(.2,1.3,.4,1),opacity .3s}
.pss-modal.pss-in .pss-card{transform:none;opacity:1}
.pss-card::before{content:"";position:absolute;top:-96px;left:50%;width:192px;height:192px;margin-left:-96px;border-radius:50%;background:rgba(34,211,238,.2);filter:blur(40px);pointer-events:none}
.pss-trophy{position:relative;width:88px;height:88px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;
  background:linear-gradient(135deg,#fde047,#f59e0b);box-shadow:0 0 40px rgba(250,204,21,.55);animation:pss-trophy .6s cubic-bezier(.2,1.5,.4,1) .1s both}
.pss-trophy svg{width:44px;height:44px;color:#0f172a}
.pss-trophy i{position:absolute;left:50%;top:50%;width:7px;height:7px;margin:-3.5px;border-radius:50%;opacity:0;animation:pss-spark 1.1s ease-out .15s}
@keyframes pss-trophy{from{transform:rotate(-25deg) scale(0)}}
@keyframes pss-spark{0%{opacity:1;transform:translate(0,0) scale(0)}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(1.2)}}
.pss-line{position:relative;text-align:center;font-size:20px;font-weight:900;line-height:1.25;margin:0 0 4px}
.pss-sub{position:relative;text-align:center;font-size:13px;line-height:1.5;color:#cbd5e1;margin:10px 0 0}
.pss-stats{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
.pss-stat{border-radius:16px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);padding:10px;text-align:center}
.pss-stat b{display:block;font:900 22px/1.15 ui-monospace,SFMono-Regular,Menlo,monospace}
.pss-stat span{display:block;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8;margin-bottom:3px}
.pss-stat.pss-xp{border-color:rgba(52,211,153,.3);background:rgba(52,211,153,.1)}
.pss-stat.pss-xp b{color:#6ee7b7}
.pss-stat.pss-xp span{color:#6ee7b7}
.pss-card .pss-bar{position:relative;left:0;right:0;bottom:0;height:52px;margin-top:16px}

.pss-pulse{transform-box:fill-box;transform-origin:center;animation:pss-pulse 1.6s ease-in-out infinite}
@keyframes pss-pulse{0%,100%{opacity:.35;transform:scale(.92)}50%{opacity:1;transform:scale(1.12)}}
.pss-halo{transform-box:fill-box;transform-origin:center;animation:pss-halo 2s ease-in-out infinite}
@keyframes pss-halo{0%,100%{opacity:.14;transform:scale(1)}50%{opacity:.32;transform:scale(1.15)}}
.pss-march{animation:pss-march 1.6s linear infinite}
@keyframes pss-march{to{stroke-dashoffset:-6}}
.pss-net-go{animation:pss-net .7s cubic-bezier(.2,.9,.3,1.4)}
@keyframes pss-net{0%{transform:scaleY(1)}30%{transform:scaleY(1.6)}60%{transform:scaleY(.85)}100%{transform:scaleY(1)}}

.pss-stages{flex:none;display:flex;gap:4px}
.pss-stages i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.2)}
.pss-stages i.pss-done{background:#34d399}
.pss-stages i.pss-now{background:#22d3ee;box-shadow:0 0 8px rgba(34,211,238,.9)}
.pss-caption{position:absolute;left:50%;top:64px;z-index:3;max-width:calc(100% - 32px);padding:9px 18px;border-radius:999px;
  background:rgba(15,23,42,.8);border:1px solid rgba(34,211,238,.55);${GLASS};box-shadow:0 0 28px rgba(34,211,238,.35);
  font-weight:900;font-size:18px;line-height:1.25;text-align:center;pointer-events:none;transform:translate(-50%,-12px) scale(.9);opacity:0}
.pss-caption.pss-in{animation:pss-pop .35s cubic-bezier(.2,.9,.3,1.3) forwards}
.pss-caption.pss-done-toast{border-color:rgba(52,211,153,.6);box-shadow:0 0 28px rgba(52,211,153,.35)}
@keyframes pss-pop{to{transform:translate(-50%,0) scale(1);opacity:1}}
.pss-chip{position:absolute;left:12px;right:12px;top:62px;z-index:3;display:flex;gap:8px;align-items:flex-start;padding:8px 12px;border-radius:14px;
  background:rgba(69,26,3,.78);border:1px solid rgba(251,191,36,.45);${GLASS};font-weight:700;font-size:13.5px;line-height:1.35;color:#fef3c7;
  pointer-events:none;animation:pss-pop-l .3s ease-out}
.pss-chip svg{flex:none;width:16px;height:16px;margin-top:1px;color:#fbbf24}
@keyframes pss-pop-l{from{transform:translateY(-8px);opacity:0}}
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
