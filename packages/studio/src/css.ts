const FONT = `system-ui, "Noto Sans Georgian", "Sylfaen", "Segoe UI", Roboto, sans-serif`;

/** Studio CSS, injected once. Everything is prefixed "pst-". */
export const STUDIO_CSS = `
.pst{--bg:#0b1726;--panel:#12233a;--panel2:#172c47;--line:#22385a;--ink:#eef3f8;--muted:#8ea3bd;--flood:#ffd23f;--ok:#3ddc97;--bad:#ff6b6b;--warn:#ffb020;--home:#1e7cf2;--away:#f25c3b;
  position:relative;display:grid;grid-template-rows:52px 1fr auto;grid-template-columns:300px 1fr 340px;grid-template-areas:"top top top" "left main right" "left tl right";
  width:100%;height:100%;min-width:1024px;background:var(--bg);color:var(--ink);font:14px/1.45 ${FONT};overflow:hidden}
.pst *{box-sizing:border-box}
.pst button{font:inherit;color:inherit;cursor:pointer}
.pst button:disabled{cursor:not-allowed;opacity:.45}
.pst :focus-visible{outline:2px solid var(--flood);outline-offset:1px}
.pst input,.pst select,.pst textarea{font:inherit;color:var(--ink);background:#0d1b2d;border:1px solid var(--line);border-radius:8px;padding:6px 8px;min-width:0}
.pst textarea{resize:vertical;width:100%;min-height:52px}
.pst input[type=range]{padding:0;accent-color:var(--flood)}
.pst input[type=checkbox]{accent-color:var(--flood);width:16px;height:16px}
.pst label{display:grid;gap:4px;color:var(--muted);font-size:13px}
.pst h2{font-size:13px;font-weight:700;margin:16px 0 8px;color:var(--ink)}
.pst h2:first-child{margin-top:0}
.pst p{margin:0 0 8px}
.pst .muted{color:var(--muted)}
.pst .small{font-size:12px}

.pst-top{grid-area:top;display:flex;align-items:center;gap:12px;padding:0 12px;border-bottom:1px solid var(--line);background:var(--panel)}
.pst-title{font-weight:700;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pst-tabs{display:flex;gap:2px;margin:0 8px;background:#0d1b2d;border-radius:10px;padding:3px}
.pst-picks{display:flex;flex-wrap:wrap;gap:6px}
.pst-picks .pst-chip{border:0;cursor:pointer;width:30px;height:30px;font-size:13px}
.pst-picks .pst-chip.off{opacity:.35}
.pst-picks .pst-chip.on{outline:2px solid var(--flood);outline-offset:1px}
.pst-stages{display:flex;gap:2px;margin:0 8px 0 0;background:#0d1b2d;border-radius:10px;padding:3px;align-items:center}
.pst-stages::before{content:"Stage";font-size:11px;color:var(--muted);padding:0 6px}
.pst-pack{display:flex;gap:4px;align-items:center}
.pst-pack select{max-width:190px;padding:3px 6px;font-size:12px}
.pst-tab{border:0;background:transparent;padding:6px 10px;white-space:nowrap;border-radius:8px;color:var(--muted)}
.pst-tab[aria-selected=true]{background:var(--flood);color:#0a1b2e;font-weight:700}
.pst-spacer{flex:1}
.pst-btn{border:1px solid var(--line);background:var(--panel2);border-radius:9px;padding:6px 11px;white-space:nowrap}
.pst-btn:hover:not(:disabled){border-color:#35517a}
.pst-btn.primary{background:var(--flood);border-color:var(--flood);color:#0a1b2e;font-weight:700}
.pst-btn.danger{color:var(--bad)}
.pst-btn.on{border-color:var(--flood);color:var(--flood)}
.pst-btn.sm{padding:3px 8px;font-size:12px;border-radius:7px}
.pst-status{font-size:12px;color:var(--muted);min-width:110px;text-align:right}

.pst-left,.pst-right{overflow:auto;padding:14px;background:var(--panel);border-right:1px solid var(--line)}
.pst-left{grid-area:left}
.pst-right{grid-area:right;border-right:0;border-left:1px solid var(--line)}
.pst-main{grid-area:main;position:relative;min-height:0;min-width:0;background:#0e2a1e}
.pst-tl{grid-area:tl;border-top:1px solid var(--line);background:var(--panel);min-width:0}

.pst-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.pst-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pst-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.pst-item{display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:1px solid transparent;background:transparent;border-radius:9px;padding:6px 8px}
.pst-item:hover{background:rgba(255,255,255,.04)}
.pst-item.sel{border-color:var(--flood);background:rgba(255,210,63,.07)}
.pst-chip{display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:50%;font-weight:800;font-size:12px;color:#fff}
.pst-chip.home{background:var(--home)}.pst-chip.away{background:var(--away)}.pst-chip.gk-home{background:#12b886}.pst-chip.gk-away{background:#7048e8}
.pst-card{border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--panel2);display:grid;gap:8px;margin-bottom:8px}
.pst-card.sel{border-color:var(--flood)}
.pst-card-head{display:flex;align-items:center;gap:6px}
.pst-card-head strong{flex:1}
.pst-sep{height:1px;background:var(--line);margin:12px 0}

.pst-issue{display:grid;grid-template-columns:10px 1fr;gap:8px;padding:7px 8px;border-radius:9px;cursor:pointer;border:0;background:transparent;text-align:left;width:100%}
.pst-issue:hover{background:rgba(255,255,255,.04)}
.pst-issue i{width:10px;height:10px;border-radius:50%;margin-top:5px}
.pst-issue .fix{margin-top:4px}
.pst-ready{padding:8px 10px;border-radius:10px;font-weight:700;margin-bottom:8px}
.pst-ready.ok{background:rgba(61,220,151,.12);color:var(--ok)}
.pst-ready.bad{background:rgba(255,107,107,.12);color:var(--bad)}

.pst-notes{position:absolute;left:12px;right:12px;top:12px;z-index:5;background:var(--panel);border:1px solid var(--warn);border-radius:12px;padding:10px 12px}
.pst-notes ul{margin:4px 0 8px;padding-left:18px}
.pst-hud{position:absolute;left:12px;bottom:12px;z-index:4;display:flex;gap:6px;flex-wrap:wrap;pointer-events:none}
.pst-hud span{background:rgba(10,27,46,.88);border-radius:8px;padding:4px 8px;font-size:12px}
.pst-hud .good{color:var(--ok)}.pst-hud .badc{color:var(--bad)}
.pst-viewbar{position:absolute;right:12px;top:12px;z-index:4;display:flex;gap:6px}
.pst-svg{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;user-select:none}

.pst-tl-bar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line)}
.pst-tl-body{position:relative;height:190px;overflow:auto}
.pst-lane{position:relative;height:30px;border-bottom:1px solid rgba(34,56,90,.6)}
.pst-lane-name{position:sticky;left:0;z-index:2;display:inline-flex;align-items:center;gap:6px;height:30px;width:110px;padding:0 10px;background:var(--panel);font-size:12px}
.pst-block{position:absolute;top:4px;height:22px;border-radius:6px;font-size:11px;line-height:22px;padding:0 6px;white-space:nowrap;overflow:hidden;cursor:grab;border:1px solid rgba(255,255,255,.18)}
.pst-block.sel{outline:2px solid var(--flood)}
.pst-block .grip{position:absolute;right:0;top:0;bottom:0;width:7px;cursor:ew-resize;background:rgba(255,255,255,.25)}
.pst-ruler{position:relative;height:20px;border-bottom:1px solid var(--line);cursor:pointer}
.pst-ruler span{position:absolute;top:2px;font-size:10px;color:var(--muted)}
.pst-head{position:absolute;top:0;bottom:0;width:2px;background:var(--flood);z-index:3;pointer-events:none}
.pst-rec{color:var(--bad);font-weight:700}

.pst-phones{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:28px;overflow:auto;padding:16px}
.pst-phone{flex:none;border-radius:26px;overflow:hidden;box-shadow:0 0 0 9px #050c15,0 18px 40px rgba(0,0,0,.45)}
.pst-phone-cap{text-align:center;font-size:12px;color:var(--muted);margin-top:16px}

.pst-dialog{position:absolute;inset:0;z-index:20;background:rgba(5,12,21,.6);display:grid;place-items:center}
.pst-dialog-card{width:min(720px,92%);max-height:82%;overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px}
.pst-dialog-card h3{margin:0 0 12px;font-size:17px}
.pst-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.pst-pick button{text-align:left;border:1px solid var(--line);background:var(--panel2);border-radius:12px;padding:10px;display:grid;gap:2px}
.pst-pick button:hover{border-color:var(--flood)}
.pst-count{font-size:11px;color:var(--muted);text-align:right}
.pst-count.over{color:var(--warn)}
`;

let injected = false;
export function injectStudioCss(doc: Document | undefined = typeof document === "undefined" ? undefined : document) {
  if (injected || !doc) return;
  injected = true;
  const el = doc.createElement("style");
  el.setAttribute("data-pss-studio", "");
  el.textContent = STUDIO_CSS;
  doc.head.appendChild(el);
}
