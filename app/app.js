(() => {
"use strict";
const C = Core, { H, D, MEDS, N, dayKey } = C, $ = (i) => document.getElementById(i);
const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const KEY = "recovery.log.v1", UKEY = "recovery.undo.v1", CLS = { tylenol: "ty", oxycodone: "ox", advil: "ad", dulc: "du", water: "wa", pain: "pa" }, K = Object.keys(MEDS);

/* ---------- saving ----------
   Every change is written to localStorage at once (so closing the app can't lose it) and copied to IndexedDB as a second copy. On launch the newer one wins. */
let anyway = () => {}, S = C.clean(null), undo = [], redo = null, kept = null, ready = false;
const idb = () => new Promise((ok, no) => { const r = indexedDB.open("recovery", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function idbDo(mode, f) { const d = await idb(); try { return await new Promise((ok, no) => { const t = d.transaction("kv", mode), q = f(t.objectStore("kv")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } }
function persist() {
  S.rev++; const j = JSON.stringify(S); let a = false;
  try { localStorage.setItem(KEY, j); a = true; } catch {}
  try { localStorage.setItem(UKEY, JSON.stringify(undo)); } catch {}
  const warn = (b) => { $("warn").hidden = !b; if (b) $("warn").textContent = "This phone isn't saving. Go to Settings, Backup and export, and save a backup now."; };
  /* A stored copy that is newer than this log was never loaded: set it aside instead of writing over it. */
  idbDo("readwrite", (s) => { const q = s.get("log"); q.onsuccess = () => { const o = q.result && parse(q.result); if (o && o.rev > S.rev && o.entries.length) { s.put(q.result, "kept"); kept = o; } s.put(j, "log"); }; return q; }).then(() => warn(false), () => warn(!a));
}
const parse = (j) => { try { const o = JSON.parse(j); return o && typeof o === "object" ? C.clean(o) : null; } catch { return null; } };
const snap = (what) => ({ j: JSON.stringify(S), what, at: Date.now() });
function change(f, msg, what) { undo.push(snap(what || msg || "Your last change")); if (undo.length > 8) undo.shift(); redo = null; f(); S.entries.sort((a, b) => a.at - b.at); persist(); draw(); if (msg) toast(msg, "undo", "Undo"); }
/* Going back keeps the theme and the last backup date, and can itself be taken back. */
function goTo(j) { const { rev, backupAt, settings: { theme: t } } = S; S = C.clean(JSON.parse(j)); S.rev = rev; S.backupAt = backupAt; S.settings.theme = t; persist(); draw(); }
function doUndo() { const u = undo.pop(); close(); if (!u) return toast("Nothing to undo"); redo = snap(u.what); goTo(u.j); toast("Taken back: " + u.what, "redo", "Put back"); }
function doRedo() { if (!redo) return; close(); const r = redo; redo = null; undo.push(snap(r.what)); goTo(r.j); toast("Put back: " + r.what); }
/* From History it may be hours later, so say what would go first. */
function askUndo() {
  const u = undo[undo.length - 1], back = redo ? [["redo", "Put back: " + E(redo.what)]] : []; if (!u && !redo) return toast("Nothing to undo"); if (!u) return sheet(`<h2>Undo</h2><p>Nothing left to undo.</p>${acts([["close", "Close", "prim"]].concat(back))}`);
  const o = C.clean(JSON.parse(u.j)), was = new Map(o.entries.map((e) => [e.id, e])), is = new Map(S.entries.map((e) => [e.id, e])), say = (e) => label(e) + ", " + when(e.at), l = [];
  for (const e of S.entries) { const w = was.get(e.id); if (!w) l.push("Takes out " + say(e)); else if (JSON.stringify(w) !== JSON.stringify(e)) l.push("Changes " + say(e) + " back to " + (say(w) === say(e) ? "how it was" : say(w))); } for (const e of o.entries) if (!is.has(e.id)) l.push("Brings back " + say(e));
  sheet(`<h2>Undo this?</h2>${l.length ? "" : `<p><b>${E(u.what)}</b></p>`}${u.at ? `<p class="help">Changed ${E(when(u.at))}</p>` : ""}${l.length ? `<ul>${l.slice(0, 6).map((x) => `<li>${E(x)}</li>`).join("")}${l.length > 6 ? `<li>and ${l.length - 6} more</li>` : ""}</ul>` : ""}${acts([["close", "Keep it", "prim"], ["undo", "Undo it"]].concat(back))}`);
}
const readUndo = () => { try { const u = JSON.parse(localStorage.getItem(UKEY)); return Array.isArray(u) ? u.map((x) => (typeof x === "string" ? { j: x, what: "The last change before the update", at: 0 } : x)).filter((x) => x && typeof x.j === "string") : []; } catch { return []; } };

/* ---------- words ---------- */
const tm = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dt = (t, o) => new Date(t).toLocaleDateString("en-US", o || { weekday: "short", month: "short", day: "numeric" });
const when = (t) => (dayKey(t) === dayKey(Date.now()) ? "" : dt(t, { weekday: "short" }) + " ") + tm(t);
const soon = (t, now) => (t - now < 12 * H ? tm(t) : when(t)); // a time in the next 12 hours needs no day
const span = (ms) => { const m = Math.max(0, Math.floor(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d > 1 ? d + " days" : h ? h + "h " + (m % 60) + "m" : m + "m"; };
const left = (ms) => (ms < 6e4 ? Math.ceil(ms / 1e3) + "s" : span(Math.ceil(ms / 6e4) * 6e4));
const local = (t) => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const keyDate = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const mgText = (e) => (e.mg == null ? "amount not recorded" : N(e.mg) + " mg"), one = (x) => +(+x).toFixed(1);
const PAINW = (v) => (v === 0 ? "None" : v < 4 ? "Mild" : v < 7 ? "Moderate" : v < 10 ? "Severe" : "Worst");
function label(e) {
  if (e.type === "med") return e.med === "other" ? e.name + (e.mg == null ? "" : " " + N(e.mg) + " mg") : MEDS[e.med].name + (e.mg == null ? ", amount not recorded" : " " + N(e.mg) + " mg");
  if (e.type === "dulc") return "Dulcolax × " + N(e.qty);
  if (e.type === "pain") return "Pain " + e.score + " of 10";
  if (e.type === "bm") return "Bowel movement" + (e.kind ? ", " + e.kind.toLowerCase() : "");
  return e.type === "sitz" ? "Sitz bath" : "Note";
}
const sub = (e) => [e.type === "dulc" ? [e.strength, e.form].filter(Boolean).join(" ") : "", e.type === "bm" && e.blood ? "Blood: " + e.blood.toLowerCase() : "", e.approx ? "Time is approximate" : "", e.note].filter(Boolean).join(". ");
const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
const txt = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const lastOf = (type, now) => S.entries.filter((e) => e.type === type && e.at <= now).pop();

/* ---------- sliders ----------
   SL[id] = {min, max, step, get, input, done, say}. One set of touch code runs them all. */
const SL = {};
const slider = (id, name, cls = "") => `<div class="sl ${cls}" data-s="${id}" role="slider" tabindex="0" aria-label="${E(name)}"><i></i><b></b></div>`;
function slShow(el, v) { const s = SL[el.dataset.s]; if (!s) return; const x = v == null ? s.get() : v; el.style.setProperty("--f", ((x - s.min) / (s.max - s.min)) * 100); el.setAttribute("aria-valuemin", s.min); el.setAttribute("aria-valuemax", s.max); el.setAttribute("aria-valuenow", x); el.setAttribute("aria-valuetext", s.say ? s.say(x) : x); }
const slAll = (root) => root.querySelectorAll(".sl").forEach((el) => { if (!drag || drag.el !== el) slShow(el); });
let drag = null;
const slAt = (el, x) => { const s = SL[el.dataset.s], r = el.getBoundingClientRect(), f = Math.min(1, Math.max(0, (x - r.left - 17) / (r.width - 34))); return Math.min(s.max, Math.max(s.min, Math.round((Math.round((s.min + f * (s.max - s.min)) / s.step) * s.step) * 100) / 100)); };
const slGo = (x) => { const v = slAt(drag.el, x); if (v !== drag.v) { drag.v = v; slShow(drag.el, v); drag.s.input && drag.s.input(v); } };
document.addEventListener("pointerdown", (e) => { const el = e.target.closest && e.target.closest(".sl"); if (!el || !ready || (e.button | 0) > 0) return; drag = { el, s: SL[el.dataset.s], x: e.clientX, from: SL[el.dataset.s].raw ? SL[el.dataset.s].raw() : SL[el.dataset.s].get(), v: null, on: false, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch {} });
document.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; if (!drag.on && Math.abs(e.clientX - drag.x) < 5) return; drag.on = true; slGo(e.clientX); });
document.addEventListener("pointerup", (e) => { if (!drag || e.pointerId !== drag.id) return; slGo(e.clientX); const d = drag; drag = null; if (d.s.done) d.s.done(d.v); live(); });
document.addEventListener("pointercancel", (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.v != null) { d.s.input && d.s.input(d.from); slShow(d.el); } live(); });
document.addEventListener("keydown", (e) => { const el = e.target.closest && e.target.closest(".sl"), k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!el || !k) return; e.preventDefault(); const s = SL[el.dataset.s], v = Math.min(s.max, Math.max(s.min, s.get() + k * s.step)); slShow(el, v); s.input && s.input(v); s.done && s.done(v); });

/* ---------- today ---------- */
const R = {};
function shells() {
  $("cards").innerHTML = K.map((k) => `<article class="c ${CLS[k]}" data-a="detail" data-m="${k}" id="c-${k}"><button class="hd" data-a="detail" data-m="${k}" aria-label="${MEDS[k].name} details"><h2>${MEDS[k].name}</h2><span></span></button>
    <div class="rg"><svg viewBox="0 0 112 112" aria-hidden="true"><circle class="tk" cx="56" cy="56" r="49"/><circle class="arc" cx="56" cy="56" r="49" pathLength="100" stroke-dasharray="0 200"/><g></g></svg><div><b></b><small></small></div></div>
    <div class="ms"></div><div class="bar"><i></i></div><p class="t"></p><p class="t hot" hidden></p><button class="b" data-a="log" data-m="${k}">Log a dose</button></article>`).join("") +
    `<article class="c wa" data-a="waterMore" id="c-water"><button class="hd" data-a="waterMore" aria-label="Water details"><h2>Water</h2><span></span></button><div class="bt"></div>${slider("water", "Fill level of this bottle")}<div class="lb"><span>Slide to fill</span><span></span></div><button class="b" data-a="waterDone" style="margin-top:auto">Finish bottle</button></article>
    <article class="c du" data-a="dulcMore" id="c-dulc"><button class="hd" data-a="dulcMore" aria-label="Dulcolax details"><h2>Dulcolax</h2><span></span></button><div class="pl"></div><p class="t" style="margin-bottom:auto"></p><button class="b" data-a="dulc">Log 1 taken</button></article>
    <article class="c pa" id="c-pain"><div class="hd"><h2>Pain</h2><span></span></div><div class="rgp" style="margin:auto 0;text-align:center"><b style="font-size:34px;font-weight:700;line-height:1.1"></b><p class="t"></p></div>${slider("pain", "Pain from 0 to 10")}<div class="lb"><span>None</span><span>Worst</span></div><button class="b" data-a="painSave">Save</button></article>`;
  for (const k of K) { const c = $("c-" + k), q = (s) => c.querySelector(s); R[k] = { sub: q(".hd span"), arc: q(".arc"), dots: q("svg g"), big: q(".rg b"), sm: q(".rg small"), ms: q(".ms"), bar: q(".bar"), fill: q(".bar i"), t: q(".t"), hot: q(".hot") }; }
}
function medCard(k, now) {
  const r = R[k], m = C.marks(S, k, now), c = S.settings[k], t = C.rolling(S, k, now), n = m ? m.at.findIndex((x) => x > now) : -1;
  txt(r.sub, m ? (m.last.mg == null ? "Amount unknown" : N(m.last.mg) + " mg") + ", " + (m.last.approx ? "~" : "") + when(m.last.at) : MEDS[k].generic);
  const end = m && m.at[m.at.length - 1], f = !m ? 0 : Math.min(100, ((now - m.last.at) / (end - m.last.at)) * 100);
  r.arc.setAttribute("stroke-dasharray", f < 0.5 ? "0 200" : f.toFixed(1) + " 200"); r.arc.style.opacity = f < 0.5 ? 0 : n < 0 ? 0.45 : 1;
  put(r.dots, !m ? "" : m.at.slice(0, -1).map((x) => { const a = ((x - m.last.at) / (end - m.last.at)) * 2 * Math.PI; return `<circle class="dot" cx="${(56 + 49 * Math.cos(a)).toFixed(1)}" cy="${(56 + 49 * Math.sin(a)).toFixed(1)}" r="4"/>`; }).join(""));
  txt(r.big, !m ? "None" : n < 0 ? "Passed" : left(m.at[n] - now)); txt(r.sm, !m ? "logged yet" : n < 0 ? span(now - end) + " ago" : "to " + m.hours[n] + "-hour");
  put(r.ms, !m ? "" : m.at.map((x, i) => `<p class="${x <= now ? "ps" : ""}"><span>${m.hours[i]}${x <= now ? "h passed" : "-hour"}</span><b>${x <= now ? tm(x) : soon(x, now)}</b></p>`).join(""));
  const top = Math.max(c.limit, t.mg); r.fill.style.width = (t.mg / top) * 100 + "%";
  if (k === "tylenol") { let b = r.bar.querySelector("b"); if (top > C.APAP_OTC) { if (!b) r.bar.append((b = document.createElement("b"))); b.style.left = (C.APAP_OTC / top) * 100 + "%"; } else if (b) b.remove(); }
  txt(r.t, "24 h: " + N(t.mg) + (t.unknown ? "+" : "") + " / " + N(c.limit) + " mg");
  const next = m && m.last.mg, fit = next && C.fitsAt(S, k, next, now), h = [];
  if (t.unknown) h.push("At least. A dose has no amount.");
  if (t.mg > c.limit) h.push("Over your limit"); else if (fit) h.push(N(next) + " mg more is over your limit" + (fit === Infinity ? "" : " until " + soon(fit, now))); else if (k === "tylenol" && t.mg > C.APAP_OTC) h.push("Above the 3,000 mg label limit"); else if (k === "tylenol" && next && t.mg + next > C.APAP_OTC) h.push(N(next) + " mg more passes the label limit"); else if (k === "oxycodone" && m && m.at[0] <= now) h.push("Only if you need it");
  r.hot.hidden = !h.length; put(r.hot, h.map(E).join("<br>"));
}
/* The next hours at a glance: one lane per medicine that still has a mark ahead. */
function timeline(now) {
  const L = K.map((k) => [k, C.marks(S, k, now)]).filter(([, m]) => m && m.at[m.at.length - 1] > now), w = $("tl").clientWidth || $("p-today").clientWidth - 4;
  $("tl").hidden = !L.length; if (!L.length) return;
  const end = Math.max(now + 6 * H, ...L.map(([, m]) => m.at[m.at.length - 1] + 0.6 * H)), X = (t) => ((t - now) / (end - now)) * w, step = end - now > 7 * H ? 3 : 2, tick = [];
  for (let d = new Date(now), i = 0; i < 14; i++) { d.setHours(d.getHours() + 1, 0, 0, 0); if (d.getHours() % step === 0 && X(+d) > 62 && X(+d) < w - 18) tick.push(+d); }
  $("tl").style.height = L.length * 33 + 21 + "px";
  put($("tl"), `<span class="hr" style="left:0"></span><span class="hl" style="left:0;transform:none">Now</span>` + tick.map((t) => `<span class="hr" style="left:${X(t).toFixed(0)}px"></span><span class="hl" style="left:${X(t).toFixed(0)}px">${new Date(t).toLocaleTimeString("en-US", { hour: "numeric" })}</span>`).join("") +
    L.map(([k, m], i) => { const a = m.at.map((t, j) => [t, m.hours[j]]).filter(([t]) => t > now), x = a.map(([t]) => Math.max(18, X(t))), nm = MEDS[k].name, inside = x[0] - 17 > nm.length * 8 + 14; return `<div class="ln ${CLS[k]}" style="top:${i * 33}px" aria-label="${nm}: ${a.map(([t, h]) => h + "-hour mark at " + soon(t, now)).join(", ")}" role="img"><i style="width:${x[x.length - 1].toFixed(0)}px"></i>${a.map(([, h], j) => `<b style="left:${x[j].toFixed(0)}px">${h}h</b>`).join("")}<span style="left:${inside ? 11 : (x[x.length - 1] + 25).toFixed(0)}px">${nm}</span></div>`; }).join(""));
}
const bottle = (f, i, fade) => `<svg viewBox="0 0 60 130" class="${fade ? "fd" : ""}" aria-hidden="true"><defs><clipPath id="bc${i}"><path d="M23 14h14v10c0 7 13 10 13 24v68a9 9 0 0 1-9 9H19a9 9 0 0 1-9-9V48c0-14 13-17 13-24z"/></clipPath></defs><g clip-path="url(#bc${i})"><rect width="60" height="130" fill="var(--trk)"/><rect class="fill" y="${125 - 101 * f}" width="60" height="${101 * f + 5}" fill="var(--k)"/></g><rect x="21" y="4" width="18" height="8" rx="3" fill="var(--k)"/></svg>`;
const water = () => { const w = S.settings.water, oz = S.water[dayKey(Date.now())] || 0, done = Math.floor(oz / w.oz + 1e-6); return { w, oz, done, part: Math.max(0, oz / w.oz - done), goal: w.goal * w.oz }; };
const setWater = (k, oz, msg) => change(() => { const v = Math.max(0, Math.round(oz * 100) / 100); if (v) S.water[k] = v; else delete S.water[k]; }, msg);
function waterCard(part) {
  const c = $("c-water"), W = water(), p = part == null ? W.part : part, oz = (W.done + p) * W.w.oz, n = Math.min(3, Math.max(W.w.goal, 1)), a = Math.max(0, Math.min(W.done, Math.max(W.done - n + 1, 0)));
  txt(c.querySelector(".hd span"), N(one(oz)) + " of " + N(W.goal) + " oz today");
  put(c.querySelector(".bt"), Array.from({ length: n }, (_, i) => a + i).map((i) => bottle(i < W.done ? 1 : i === W.done ? p : 0, i, i > W.done)).join(""));
  const l = c.querySelectorAll(".lb span"); txt(l[0], "Bottle " + (W.done + 1)); txt(l[1], Math.round(p * 100) + "%");
}
SL.water = { min: 0, max: 100, step: 5, get: () => Math.round(water().part * 100), say: (v) => v + " percent", input: (v) => waterCard(v / 100), done: (v) => { const W = water(), oz = (W.done + v / 100) * W.w.oz; if (Math.abs(oz - W.oz) > 0.01) setWater(dayKey(Date.now()), oz, "Water: " + N(one(oz)) + " oz today"); } };
let painV = null, painAt = 0;
function painCard(v) { const l = lastOf("pain", Date.now()), c = $("c-pain"), x = v == null ? SL.pain.get() : v; txt(c.querySelector(".hd span"), l ? "Last " + l.score + ", " + when(l.at) : "0 to 10"); txt(c.querySelector(".rgp b"), String(x)); txt(c.querySelector(".rgp .t"), PAINW(x)); }
SL.pain = { min: 0, max: 10, step: 1, raw: () => painV, get: () => { if (painV != null) return painV; const l = lastOf("pain", Date.now()); return l ? l.score : 0; }, say: (v) => v + ", " + PAINW(v), input: (v) => { painV = v; painAt = Date.now(); painCard(v); } };
function dulcCard(now) {
  const d = S.settings.dulc, n = C.dulcOn(S, dayKey(now)), c = $("c-dulc"), l = lastOf("dulc", now);
  txt(c.querySelector(".hd span"), N(n) + " of " + d.target + " today");
  put(c.querySelector(".pl"), Array.from({ length: Math.max(d.target, Math.ceil(n)) }, (_, i) => `<i class="${n >= i + 1 ? "on" : n > i ? "hf" : ""}"></i>`).join(""));
  txt(c.querySelector(".t"), n > d.target ? "More than the " + d.target + " you set. Ask your surgeon before any more." : (l ? "Last " + when(l.at) + ". " : "") + (d.form || d.strength ? "Empty spots are fine." : "Add the type in Settings."));
}
function also(now) {
  const ago = (t) => { const l = lastOf(t, now); return l ? span(now - l.at) + " ago" : "Not logged yet"; }, o = S.entries.filter((e) => e.med === "other" && e.at <= now).pop(), q = S.questions.filter((x) => !x.done).length;
  put($("also"), [["bm", "Bowel movement", ago("bm")], ["sitz", "Sitz bath", ago("sitz")], ["other", "Other medicine", o ? E(o.name) + ", " + when(o.at) : "Pills, creams"], ["note", "Note", ago("note")], ["ask", "Ask my surgeon", q ? q + (q === 1 ? " question" : " questions") : "Save a question"], ["safety", "When to get help", "911, surgeon, poison"]].map(([a, t, s]) => `<button class="tile" data-a="${a}"><b>${t}</b><small>${s}</small></button>`).join(""));
}
let today = "";
function live() {
  if (today !== dayKey(Date.now())) { const first = !today; today = dayKey(Date.now()); if (!first) return draw(); } /* a new day: every page starts over */
  if (painV != null && Date.now() - painAt > 5 * C.MIN && !drag) painV = null; /* an old, unsaved pain score isn't how it feels now */
  const now = Date.now(), p = C.postop(S.settings.surgery, now);
  txt($("date"), dt(now)); txt($("pod"), (p == null ? "" : p < 0 ? "Before surgery, " : p === 0 ? "Surgery day, " : "Day " + p + " after surgery, ") + tm(now));
  if (ready && tab === "today") {
    const w = C.attention(S, now, when), row = (x) => `<div class="w ${x.level}"><span>${E(x.text)}</span>${x.act ? `<button data-a="${x.act}">${x.label}</button>` : ""}</div>`;
    put($("bad"), w.filter((x) => x.level === "bad").map(row).join("")); put($("att"), w.filter((x) => x.level !== "bad").map(row).join(""));
    for (const k of K) medCard(k, now); timeline(now); dulcCard(now); also(now);
    if (!drag) { waterCard(); painCard(); slAll($("cards")); }
  }
  if (tick) tick(now);
}

/* ---------- history ---------- */
let tab = "today", flt = "all", fday = "";
const F = [["all", "All"], ["verify", "To check"], ["tylenol", "Tylenol"], ["oxycodone", "Oxycodone"], ["advil", "Advil"], ["other", "Other medicines"], ["dulc", "Dulcolax"], ["water", "Water"], ["sym", "Symptoms and notes"]];
const hit = (e, f) => f === "all" || (f === "verify" ? e.verify : f === "sym" ? ["pain", "bm", "sitz", "note"].includes(e.type) : e.type === "med" ? e.med === f : e.type === f);
function byDay(list, water) { const m = {}; for (const e of list) (m[dayKey(e.at)] ||= []).push(e); if (water) for (const k in S.water) m[k] ||= []; return Object.keys(m).sort().reverse().map((k) => [k, m[k]]); }
function sums(k) { const a = []; for (const m of K) { const l = S.entries.filter((e) => e.type === "med" && e.med === m && dayKey(e.at) === k), x = C.dayOf(S, m, k); if (l.length || x.mg) a.push([CLS[m], MEDS[m].name, N(x.mg) + (x.unknown ? "+" : "") + " mg", l.length + (l.length === 1 ? " dose" : " doses") + (x.inside ? ", with oxycodone's" : "")]); } const d = C.dulcOn(S, k), p = C.painOn(S, k); if (d) a.push(["du", "Dulcolax", N(d), (S.settings.dulc.unit === "times" ? "time" : "tablet") + (d === 1 ? "" : "s")]); if (S.water[k]) a.push(["wa", "Water", N(one(S.water[k])) + " oz", "of " + S.settings.water.goal * S.settings.water.oz]); if (p != null) a.push(["pa", "Pain", N(one(p)), "day's average"]); return a; }
const daySum = (k) => sums(k).map((x) => x[1] + " " + x[2] + (/oxycodone's/.test(x[3]) ? " (counting the acetaminophen in the oxycodone)" : "")).join(", ");
function hist() {
  const v = S.entries.filter((e) => e.verify).length, all = byDay(S.entries, true).map(([k]) => k); if (fday && !all.includes(fday)) fday = ""; if (flt === "verify" && !v) flt = "all";
  put($("chips"), F.filter(([f]) => f !== "verify" || v).map(([f, t]) => `<button data-a="flt" data-f="${f}" aria-pressed="${flt === f}">${t}${f === "verify" ? " (" + v + ")" : ""}</button>`).join(""));
  put($("days"), all.length ? `<button data-a="day" data-k="" aria-pressed="${!fday}">All<small>days</small></button>` + all.map((k) => `<button data-a="day" data-k="${k}" aria-pressed="${fday === k}">${dt(keyDate(k), { day: "numeric" })}<small>${dt(keyDate(k), { weekday: "short" })}</small></button>`).join("") : "");
  const sk = flt === "all" && (fday || all[0]); $("sums").hidden = !sk; put($("sums"), !sk || !sums(sk).length ? "" : `<h2 class="day">${sk === dayKey(Date.now()) ? "Today's totals" : dt(keyDate(sk)) + " totals"}</h2>` + sums(sk).map(([c, a, b, s]) => `<div class="tile k ${c}"><small>${a}</small><b>${b}</b><small>${s}</small></div>`).join(""));
  const days = byDay(S.entries.filter((e) => hit(e, flt)), flt === "all" || flt === "water").filter(([k]) => !fday || k === fday);
  put($("hist"), days.map(([k, l]) => { const p = C.postop(S.settings.surgery, keyDate(k));
    return `<div class="dy"><h2 class="day">${dt(keyDate(k), { weekday: "long", month: "short", day: "numeric" })}${p == null || p < 0 ? "" : p ? ", day " + p : ", surgery day"}</h2><div class="list">${l.slice().reverse().map((e) => { const s = sub(e); return `<button class="row ${CLS[e.med] || CLS[e.type] || "ot"}" data-a="edit" data-id="${E(e.id)}"><i></i><time>${e.approx ? "~" : ""}${tm(e.at)}</time><span>${E(label(e))}${e.verify ? `<small class="vf">Needs checking</small>` : ""}${s ? `<small>${E(s)}</small>` : ""}</span></button>`; }).join("")}${(flt === "all" || flt === "water") && S.water[k] ? `<button class="row wa" data-a="waterDay" data-k="${k}"><i></i><time>All day</time><span>Water ${N(one(S.water[k]))} oz</span></button>` : ""}</div></div>`; }).join("") || `<p class="none">Nothing here yet.</p>`);
}

/* ---------- trends ---------- */
let range = 7, tday = "";
function trends() {
  const now = Date.now(), first = S.entries.length ? S.entries[0].at : now, span0 = range || Math.min(30, Math.max(3, Math.round((keyDate(dayKey(now)) - keyDate(dayKey(first))) / D) + 1)), keys = [];
  for (let i = span0 - 1; i >= 0; i--) { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); keys.push(dayKey(+d)); }
  const today = dayKey(now); if (!keys.includes(tday)) tday = today;
  const w = S.settings.water, T = [["Tylenol", "ty", (k) => C.dayOf(S, "tylenol", k).mg, " mg", S.settings.tylenol.limit, "limit"], ["Oxycodone", "ox", (k) => C.dayOf(S, "oxycodone", k).mg, " mg", S.settings.oxycodone.limit, "limit"], ["Advil", "ad", (k) => C.dayOf(S, "advil", k).mg, " mg", S.settings.advil.limit, "limit"], ["Water", "wa", (k) => one(S.water[k] || 0), " oz", w.goal * w.oz, "goal"], ["Dulcolax", "du", (k) => C.dulcOn(S, k), "", 0, ""], ["Pain", "pa", (k) => { const p = C.painOn(S, k); return p == null ? null : one(p); }, "", 0, "average"]];
  const dn = (k) => (k === today ? "Today" : dt(keyDate(k)));
  put($("trends"), `<div class="seg" style="--n:3">${[[3, "3 days"], [7, "7 days"], [0, "All"]].map(([r, t]) => `<button data-a="range" data-r="${r}" aria-pressed="${range === r}">${t}</button>`).join("")}</div>
  <div class="pan"><h2>Pain and doses</h2><p id="pcap">Tap the chart to read an entry.</p><svg id="pc" height="236" role="img" aria-label="Pain scores over time, with each dose marked underneath. The same entries are listed in History."></svg></div>
  <p class="help" style="margin:16px 2px 8px">Totals for each calendar day. Tap a bar to pick a day.</p>
  <div class="grid trg">${T.map(([n, c, f, u, lim, ln]) => { const v = keys.map(f), hi = v.reduce((a, b) => Math.max(a, b || 0), 0), top = Math.max(hi, lim && hi > lim * 0.55 ? lim : 0, n === "Pain" ? 10 : 0) || 1, x = f(tday), md = K.find((m) => CLS[m] === c), pl = (k) => (md && C.dayOf(S, md, k).unknown ? "+" : ""), ins = md === "tylenol" && C.dayOf(S, md, tday).inside; return `<div class="tr ${c}"><h2>${n}</h2><strong>${x == null ? "None" : N(x) + pl(tday) + u}</strong><small>${dn(tday)}${ins ? ", " + N(ins) + " from oxycodone" : ""}</small><div class="bars">${lim && top >= lim ? `<u style="bottom:${(lim / top) * 100}%"></u>` : ""}${keys.map((k, i) => `<button data-a="tday" data-k="${k}" aria-pressed="${k === tday}" aria-label="${dn(k)}: ${v[i] == null ? "none" : N(v[i]) + pl(k) + u}"><i class="${v[i] ? "" : "z"}" style="height:${((v[i] || 0) / top) * 100}%"></i></button>`).join("")}</div><div class="ax"><span>${dt(keyDate(keys[0]), { month: "short", day: "numeric" })}</span><span>Today</span></div>${lim && top >= lim ? `<small>Dashed: ${N(lim)}${u} ${ln}</small>` : ""}</div>`; }).join("")}</div>`);
  painChart(keys);
}
let PTS = [];
function painChart(keys) {
  const sv = $("pc"); if (!sv) return; const W = sv.clientWidth, now = Date.now(), t0 = +new Date(keyDate(keys[0]) - 12 * H), L = 24, X = (t) => L + ((t - t0) / (now - t0)) * (W - L - 8), Y = (v) => 12 + (1 - v / 10) * 118, P = S.entries.filter((e) => e.type === "pain" && e.at >= t0 && e.at <= now); let h = "";
  for (const v of [0, 5, 10]) h += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 7}" y="${Y(v) + 4.5}" text-anchor="end">${v}</text>`;
  if (P.length) h += `<polyline points="${P.map((e) => X(e.at).toFixed(1) + "," + Y(e.score).toFixed(1)).join(" ")}" fill="none" stroke="var(--m-pa)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` + P.map((e) => `<circle cx="${X(e.at).toFixed(1)}" cy="${Y(e.score).toFixed(1)}" r="4.5" fill="var(--m-pa)" stroke="var(--otb)" stroke-width="2"/>`).join("");
  else h += `<text x="${(W + L) / 2}" y="${Y(5) - 8}" text-anchor="middle">Log your pain a few times to see it here.</text>`;
  PTS = P.map((e) => ({ e, x: X(e.at) }));
  K.forEach((k, i) => { const y = 152 + i * 22; h += `<line x1="${L}" x2="${W}" y1="${y + 7}" y2="${y + 7}" stroke="var(--line)"/><circle cx="8" cy="${y + 7}" r="5" fill="var(--m-${CLS[k]})"/>`; for (const e of S.entries) if (e.type === "med" && e.med === k && e.at >= t0 && e.at <= now) { const x = X(e.at); PTS.push({ e, x }); h += `<rect x="${(x - 2).toFixed(1)}" y="${y}" width="4" height="14" rx="2" fill="var(--m-${CLS[k]})"/>`; } });
  h += K.map((k, i) => `<circle cx="${L + 5 + [0, 82, 180][i]}" cy="229" r="4" fill="var(--m-${CLS[k]})"/><text x="${L + 14 + [0, 82, 180][i]}" y="233.500">${MEDS[k].name}</text>`).join("") + `<line id="xh" y1="8" y2="214" stroke="var(--ink)" stroke-width="1.5" visibility="hidden"/>`;
  sv.innerHTML = h; $("trends")._h = "";
}
function pick(e) { const sv = e.target.closest && e.target.closest("#pc"); if (!sv || !PTS.length || (e.type === "pointermove" && !e.buttons && e.pointerType !== "mouse")) return; const x = e.clientX - sv.getBoundingClientRect().left, p = PTS.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)), l = $("xh"); l.setAttribute("x1", p.x); l.setAttribute("x2", p.x); l.setAttribute("visibility", "visible"); txt($("pcap"), dt(p.e.at) + ", " + tm(p.e.at) + ": " + label(p.e)); }
document.addEventListener("pointerdown", pick); document.addEventListener("pointermove", pick);
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { $("tl")._h = ""; draw(); }, 150); });

/* ---------- sheets ---------- */
/* Set when a warning swaps the buttons, so the second half of a double tap can't land on the new one. */
let hold = 0; const pause = () => { hold = Date.now() + 700; };
let after = null, submit = null, cur = null, tick = null, V = {}, L = null;
/* h is the text, or a function that makes it when form parts are inside, so their values start fresh. */
function sheet(h, f, cls) { V = {}; L = null; SL_clear(); $("sheetBody").innerHTML = typeof h === "function" ? h() : h; $("sheetBody").className = cls || ""; submit = f || null; tick = null; if (!$("sheet").open) $("sheet").showModal(); const h2 = $("sheetBody").querySelector("h2"); h2.tabIndex = -1; h2.focus(); $("sheet").scrollTop = 0; slAll($("sheetBody")); }
const SL_clear = () => { for (const k in SL) if (k.startsWith("v:")) delete SL[k]; };
const shut = () => { after = submit = cur = tick = L = null; V = {}; SL_clear(); $("sheetBody").innerHTML = ""; };
const close = () => { $("sheet").open && $("sheet").close(); shut(); };
/* update.js asks this before it switches versions, so an open form or a half-moved slider is never lost. */
window.appBusy = () => !!(submit || after || L || drag);
let tim; function toast(t, u, lab) { const b = $("toast"), x = b.lastElementChild; b.firstElementChild.textContent = t; x.hidden = !u; x.dataset.a = u || ""; x.textContent = lab || ""; b.hidden = false; clearTimeout(tim); tim = setTimeout(() => (b.hidden = true), u ? 9000 : 4500); }
const acts = (l) => `<div class="acts">${l.map(([a, t, c, d]) => `<button data-a="${a}" class="${c || ""}" ${d || ""}>${t}</button>`).join("")}</div>`;
const err = (m) => { const b = $("e-err"); b.textContent = m; b.hidden = false; b.scrollIntoView({ block: "center" }); };
const ERR = `<p id="e-err" class="err" role="alert" hidden></p>`;

/* Form parts. Their values live in V until Save. */
const seg = (id, v, l, n) => { V[id] = v; return `<div class="seg" style="--n:${n || l.length}">${l.map(([x, t, s]) => `<button data-a="seg" data-i="${id}" data-v="${E(x)}" aria-pressed="${String(v) === String(x)}">${t}${s ? `<small>${s}</small>` : ""}</button>`).join("")}</div>`; };
function num(id, name, v, min, max, step, say = N) { max = Math.max(max, v); min = Math.min(min, v); V[id] = v; SL["v:" + id] = { min, max, step, say, get: () => V[id], input: (x) => { V[id] = x; $("o-" + id).textContent = say(x); } }; return `<h3>${name}<b id="o-${id}">${say(v)}</b></h3><div class="num"><button data-a="step" data-i="${id}" data-d="-1" aria-label="Less">−</button>${slider("v:" + id, name)}<button data-a="step" data-i="${id}" data-d="1" aria-label="More">+</button></div>`; }
const stp = (id, name, v, min, max, step, say) => { max = Math.max(max, v); min = Math.min(min, v); V[id] = v; SL["v:" + id] = { min, max, step, say, get: () => V[id], input: (x) => { V[id] = x; $("o-" + id).textContent = say(x); } }; return `<div class="sp"><small>${name}</small><b id="o-${id}">${say(v)}</b><div><button data-a="step" data-i="${id}" data-d="-1" aria-label="${name}, less">−</button><button data-a="step" data-i="${id}" data-d="1" aria-label="${name}, more">+</button></div></div>`; };
const hrs = (x) => x + (x === 1 ? " hour" : " hours"), mgs = (x) => N(x) + " mg";

/* When it happened: a slider for the last two hours, or an exact date and time. The moment is fixed when the sheet
   opens or the slider moves, so a phone that falls asleep on this sheet can't shift it. */
const agoSay = (x) => (x >= 0 ? "Just now" : -x >= 60 ? hrs(Math.floor(-x / 60)) + (-x % 60 ? " " + (-x % 60) + " min" : "") + " ago" : -x + " min ago");
const agoNow = () => { const m = Math.round((Date.now() - V.at) / 6e4); return m < 2 ? 0 : -m; };
const whenPart = (at) => { V.at = V.set = Date.now(); if (at) return `<label for="e-at">Date and time</label><input id="e-at" type="datetime-local" value="${local(at)}" max="${local(Date.now())}">`; SL["v:ago"] = { min: -120, max: 0, step: 5, say: agoSay, raw: () => ({ at: V.at, set: V.set }), get: () => Math.max(-120, agoNow()), input: (x) => { if (x.set) { V.at = x.at; V.set = x.set; } else { V.set = Date.now(); V.at = V.set + x * 6e4; } whenDraw(); if (L) logDraw(); } }; return `<div id="wh"><h3>When was it?<b id="o-ago">Just now</b></h3>${slider("v:ago", "How long ago")}<div class="lb"><button class="link" data-a="exact">Earlier, or an exact time</button><span>Now</span></div></div>`; };
const whenDraw = () => { const o = $("o-ago"); if (!o) return; txt(o, agoSay(agoNow())); const el = $("sheetBody").querySelector('[data-s="v:ago"]'); if (el && (!drag || drag.el !== el)) slShow(el); };
const stale = () => !$("e-at") && Date.now() - V.set > 10 * C.MIN;
const getAt = (old) => { const x = $("e-at"); return !x ? V.at : old && x.value === local(old) ? old : +new Date(x.value); };
const badAt = (at) => (!at ? "Add a date and time." : at > Date.now() + 6e4 ? "That time is in the future. Log it only after it happens." : "");

/* Saving anything new or edited. extra is a second entry saved with it, like pain with a dose. */
function store(e, extra, sure) {
  const old = S.entries.find((x) => x.id === e.id), same = old && old.type === "med" && old.med === e.med && old.mg === e.mg && old.at === e.at && old.name === e.name;
  const go = () => { close(); change(() => { S.entries = S.entries.filter((x) => x.id !== e.id); S.entries.push(e); if (extra) S.entries.push(extra); }, label(e) + (old ? " updated" : " logged, " + when(e.at))); };
  const why = sure || same ? [] : C.checks(S, e, when);
  if (e.type === "dulc" && !old && !sure) { const n = C.dulcOn(S, dayKey(e.at)) + (S.settings.dulc.unit === "times" ? 1 : e.qty); if (n > S.settings.dulc.target) why.push("That makes " + N(n) + " for the day. You set " + S.settings.dulc.target + "."); const l = S.entries.find((x) => x.type === "dulc" && Math.abs(x.at - e.at) < 10 * C.MIN); if (l) why.push("Possible duplicate: one is already logged at " + when(l.at) + "."); }
  if (!why.length) return go();
  pause(); sheet(`<h2>Stop and check</h2><p><b>${E(label(e))}, ${E(when(e.at))}</b></p><ul>${why.map((w) => `<li>${E(w)}</li>`).join("")}</ul><p class="help">If you haven't taken it yet, don't. Check first. If you already did, log it so your totals are right.</p>${acts([["close", "Don't log it", "prim"], ["after", "Already taken, log it"]])}`);
  after = go;
}
const now0 = (o) => ({ id: uid(), at: Date.now(), note: "", ...o });

/* Log a dose: strength, how long ago, pain. The reasons to stop show as you slide. */
function logSheet(k) {
  const q = MEDS[k].quick, l = S.entries.filter((e) => e.type === "med" && e.med === k && e.mg != null).pop(), o = S.settings.oxycodone, mg = l && q.some(([x]) => x === l.mg) ? l.mg : k === "tylenol" ? 1000 : q[0][0], said = (x) => (k === "oxycodone" ? "marks at " + (x === 10 ? o.marks10 : o.marks5).join(" and ") + " h" : q.find(([y]) => y === x)[1]);
  sheet(() => `<h2>Log ${MEDS[k].name.toLowerCase() === "oxycodone" ? "oxycodone" : MEDS[k].name}</h2><p class="help">Only what you've already taken.${k === "oxycodone" ? " 10 mg only if your surgeon approved it." : ""}</p><h3>How much<button class="link" data-a="amount">Another amount</button></h3>${seg("mg", mg, q.map(([x]) => [x, mgs(x), said(x)]), q.length === 6 ? 3 : q.length)}<div id="am"></div>${whenPart()}
    <h3>Pain right now<button class="link" data-a="painSkip" hidden>Skip it</button><b id="o-lp" style="color:var(--pa);margin-left:auto">Skip</b></h3><div class="pa">${slider("v:lp", "Pain right now, 0 to 10", "no")}</div><div id="lchk"></div>${ERR}<div id="lact"></div>`, null, CLS[k]);
  L = { med: k, id: uid(), pain: null }; SL["v:lp"] = { min: 0, max: 10, step: 1, say: (v) => v + ", " + PAINW(v), raw: () => L.pain, get: () => (L && L.pain != null ? L.pain : 0), input: (v) => { L.pain = v; const s = $("sheetBody").querySelector('[data-s="v:lp"]'); s.classList.toggle("no", v == null); $("o-lp").textContent = v == null ? "Skip" : v + " of 10"; $("sheetBody").querySelector('[data-a="painSkip"]').hidden = v == null; if (v == null) slShow(s); } };
  slAll($("sheetBody")); tick = logDraw; logDraw();
}
const logEntry = () => { const x = $("e-mg"), mg = x ? (x.value === "" ? null : +x.value) : +V.mg; return { id: L.id, type: "med", med: L.med, mg, at: getAt(), note: "" }; };
function logDraw() {
  if (!L) return; whenDraw(); const old = stale(), e = logEntry(), bad = !!badAt(e.at) || ($("e-mg") && !(e.mg > 0)), why = bad ? [] : C.checks(S, e, when), t = bad ? 0 : C.projected(S, e.med, e.mg, e.at), un = C.unknownNear(S, e.med, e.at); if (!bad) $("e-err").hidden = true;
  put($("lchk"), (old ? `<div class="chk"><b>This was left open</b><p>Say again when you took it.</p></div>` : "") + (why.length ? `<div class="chk"><b>Stop and check</b><ul>${why.map((w) => `<li>${E(w)}</li>`).join("")}</ul>If you haven't taken it yet, don't. If you already did, log it so your totals are right.</div>` : bad ? "" : `<p class="help" style="margin-top:16px">Makes ${un ? "at least " : ""}${mgs(t)} in 24 hours.${un ? (un === 1 ? " One dose has" : " " + un + " doses have") + " no amount, so it's more." : ""} Your limit is ${mgs(S.settings[e.med].limit)}.</p>`));
  const tt = agoNow() === 0 && !$("e-at") ? "taken now" : bad ? "" : "taken " + when(e.at);
  put($("lact"), old ? acts([["logNow", "I took it just now", "prim"], ["logThen", "I took it " + when(e.at)], ["close", "Don't log it"]]) : why.length ? acts([["close", "Don't log it", "prim"], ["logSave", "Already taken, log it", "", 'data-sure="1"']]) : acts([["logSave", "Log " + (e.mg ? mgs(e.mg) : "it") + (tt ? ", " + tt : ""), "prim"], ["close", "Cancel"]]));
}

const TITLE = { dulc: "Dulcolax", pain: "Pain", bm: "Bowel movement", sitz: "Sitz bath", note: "Note" };
function editor(e, isNew) {
  let f = ""; const t = e.type;
  if (t === "med") f = (e.med === "other" ? `<label for="e-name">Name</label><input id="e-name" maxlength="60" value="${E(e.name)}" autocomplete="off" placeholder="Medicine or cream"><label class="ck"><input type="checkbox" id="e-sed" ${e.sedating ? "checked" : ""}>Can make you drowsy</label>` : "") + `<label for="e-mg">Amount in mg</label><input id="e-mg" type="number" inputmode="decimal" step="any" min="0" value="${e.mg == null ? "" : e.mg}" placeholder="Leave empty if unknown">`;
  const fields = () => (t === "dulc" ? num("qty", S.settings.dulc.unit === "times" ? "How much" : "How many tablets", e.qty, 0.5, 5, 0.5) + `<label for="e-str">Strength</label><input id="e-str" maxlength="40" value="${E(e.strength)}"><label for="e-form">Type</label><input id="e-form" maxlength="60" value="${E(e.form)}">` : t === "pain" ? num("score", "Pain", e.score, 0, 10, 1, (v) => v + ", " + PAINW(v)) : t === "bm" ? `<h3>What was it like?</h3>${seg("kind", e.kind, ["Hard", "Normal", "Soft", "Watery"].map((x) => [x, x]), 2)}<h3>Blood</h3>${seg("blood", e.blood, ["None", "A little", "A lot"].map((x) => [x, x]))}` : "");
  const head = `<h2>${t === "med" ? (e.med === "other" ? "Other medicine" : MEDS[e.med].name) : TITLE[t]}</h2>${t === "med" && isNew ? `<p class="help">Only what you've already taken.</p>` : ""}`;
  sheet(() => head + fields() + f + whenPart(isNew ? 0 : e.at) + (isNew ? "" : `<label class="ck"><input type="checkbox" id="e-ap" ${e.approx ? "checked" : ""}>Time is approximate</label>`) + `<label for="e-note">Note</label><textarea id="e-note" maxlength="500">${E(e.note)}</textarea>${isNew ? "" : `<label class="ck"><input type="checkbox" id="e-vf" ${e.verify ? "checked" : ""}>Still needs checking</label>`}${ERR}<div id="e-chk"></div><div id="e-act">${acts([["submit", "Save", "prim"], ["close", "Cancel"]].concat(isNew ? [] : [["remove", "Delete this entry", "del"]]))}</div>`, () => {
    if (isNew && stale()) { V.set = Date.now(); $("e-chk").innerHTML = `<div class="chk"><b>This was left open</b><p>It says this happened ${E(when(V.at))}. If that's not right, move the slider first.</p></div>`; $("e-chk").scrollIntoView({ block: "center" }); return pause(); }
    const at = getAt(isNew ? 0 : e.at), o = { ...e, at, note: $("e-note").value.trim() }, b = badAt(at); if (b) return err(b);
    if ($("e-ap")) { if ($("e-ap").checked) o.approx = true; else delete o.approx; } if ($("e-vf")) { if ($("e-vf").checked) o.verify = true; else delete o.verify; }
    if (t === "med") { const m = $("e-mg").value; if ($("e-mg").validity.badInput || (m !== "" && !(+m > 0 && +m <= 10000))) return err("Check the amount."); o.mg = m === "" ? null : +m; if (e.med === "other") { o.name = $("e-name").value.trim(); if (!o.name) return err("Add a name."); o.sedating = $("e-sed").checked; } }
    if (t === "dulc") { o.qty = V.qty; o.strength = $("e-str").value.trim(); o.form = $("e-form").value.trim(); }
    if (t === "pain") o.score = V.score; if (t === "bm") { o.kind = V.kind; o.blood = V.blood; }
    if (t === "note" && !o.note) return err("Write something first.");
    /* The reasons to stop show inside the form, so a correction is never thrown away by mistake. */
    const same = !isNew && t === "med" && o.med === e.med && o.mg === e.mg && o.at === e.at && o.name === e.name, why = t !== "med" || same ? [] : C.checks(S, o, when), sig = JSON.stringify([o.mg, o.at, o.name, o.sedating]);
    if (why.length && V.sure !== sig) { V.sure = sig; $("e-chk").innerHTML = `<div class="chk"><b>${isNew ? "Stop and check" : "Check this correction"}</b><ul>${why.map((w) => `<li>${E(w)}</li>`).join("")}</ul>${isNew ? "If you haven't taken it yet, don't. If you already did, log it so your totals are right." : "Save it if this is what really happened."}</div>`; $("e-act").innerHTML = isNew ? acts([["close", "Don't log it", "prim"], ["submit", "Already taken, log it"]]) : acts([["submit", "Save the correction", "prim"], ["close", "Leave it as it was"], ["remove", "Delete this entry", "del"]]); $("e-chk").scrollIntoView({ block: "center" }); return pause(); }
    store(o, null, t === "med"); if (t === "bm" && o.blood === "A lot") sheet(`<h2>Heavy bleeding</h2><p>Call your surgeon now. If it won't stop, or you feel faint, dizzy or weak, call 911.</p>${acts([["close", "OK", "prim"]])}`);
  }, t === "med" ? CLS[e.med] || "ot" : CLS[t] || "ot"); cur = isNew ? null : e; tick = whenDraw;
}
const INFO = {
  tylenol: ["All strengths share one clock and one total.", "Extra Strength labels stop at 3,000 mg in 24 hours. Between 3,000 and 4,000 mg only if a clinician told you to. 4,000 mg is a ceiling, not a target.", "Many cold, flu and sleep products contain acetaminophen. So do some oxycodone tablets. Check labels.", "Ask first if you drink alcohol often or have liver problems.", "Took too much? Call Poison Control right away, even if you feel fine: 1-800-222-1222."],
  oxycodone: ["It's taken only as needed for pain. A passed mark doesn't mean you need it or that it's safe.", "Don't mix it with alcohol, sleep aids, anxiety medicine, muscle relaxers, Seroquel or anything else that makes you drowsy, unless your surgeon or pharmacist OK'd it.", "Skip it if you're already drowsy. Don't drive.", "Both strengths share one clock. Pills taken close together get the longer spacing.", "10 mg is only for when your surgeon has approved that dose.", "It causes constipation. Ask your surgeon about your bowel plan.", "Very sleepy, slow breathing, or blue or gray lips: call 911 and use naloxone if you have it."],
  advil: ["The label says 200 mg every 4 to 6 hours, 400 mg if one isn't enough, and no more than 1,200 mg in 24 hours unless a doctor says so.", "Don't combine it with Aleve, aspirin for pain, Motrin or other NSAIDs.", "It can raise bleeding risk. Make sure your surgeon knows you take it after surgery.", "Ask first if you've had ulcers, stomach bleeding, kidney, heart or liver problems, or take a blood thinner, a steroid or an SSRI.", "Stop and call for black stools, vomiting blood or bad stomach pain."],
  dulc: ["Follow your surgeon's bowel plan. The number here is the one you set, not a prescription.", "\"Dulcolax\" can be a laxative or a stool softener. They work differently, so check the box.", "With the laxative tablets, don't take milk or antacids within an hour, and don't crush or chew them.", "Don't use a laxative with stomach pain, nausea or vomiting unless your surgeon says to.", "Call if you have no bowel movement, watery diarrhea or bad cramps."]
};
const HELP = `<h2>When to get help</h2><h3>Call 911</h3><ul><li>Hard to wake, slow breathing, or blue or gray lips</li><li>Bleeding that won't stop, or fainting</li></ul><h3>Call your surgeon now</h3><ul><li>Fever or chills</li><li>Can't pee, or it's very hard to</li><li>Heavy bleeding or clots</li><li>Pain that keeps getting worse</li><li>Pus, or spreading redness or swelling</li></ul><h3>Took too much medicine</h3><p>Poison Control, any hour: 1-800-222-1222</p>${acts([["close", "Close", "prim"]])}`;
const info = (k) => `<h3>Safety</h3><ul>${INFO[k].map((x) => `<li>${E(x)}</li>`).join("")}</ul><p class="help">This app tracks. It doesn't approve doses.</p>`;

/* Everything about one medicine */
function detail(k) {
  sheet(`<h2>${MEDS[k].name}</h2><p class="help">${MEDS[k].generic[0].toUpperCase() + MEDS[k].generic.slice(1)}</p><div id="dt"></div>${acts([["log", "Log a dose", "prim", `data-m="${k}"`], ["medHist", "See every dose", "", `data-m="${k}"`], ["set", "Change timing or limit", "", `data-m="${k}"`]].concat(k === "oxycodone" ? [["pills", "Count my pills"]] : []))}${info(k)}${acts([["close", "Close"]])}`, null, CLS[k]);
  tick = (now) => {
    const m = C.marks(S, k, now), c = S.settings[k], r = C.rolling(S, k, now), pl = k === "oxycodone" && C.pillsLeft(S, now), box = (a, b, s) => `<div><small>${a}</small><strong>${b}</strong><small>${s}</small></div>`;
    put($("dt"), `<div class="st">${m ? box("Last dose", m.last.mg == null ? "Unknown" : mgs(m.last.mg), dt(m.last.at) + ", " + (m.last.approx ? "about " : "") + tm(m.last.at)) + box("Time since", span(now - m.last.at), "since the last dose") + m.at.map((t, i) => box(m.hours[i] + "-hour mark", t <= now ? "Passed" : left(t - now), (t <= now ? span(now - t) + " ago, " : "") + when(t))).join("") : box("Last dose", "None", "logged yet")}${box("Last 24 hours", mgs(r.mg) + (r.unknown ? "+" : ""), r.count + (r.count === 1 ? " dose" : " doses") + ", limit " + mgs(c.limit))}${pl ? box("Pills left", N(Math.max(0, pl.left)) + (pl.unknown || pl.left < 0 ? "?" : ""), "of 5 mg, by the log") : ""}</div>
    ${k === "tylenol" ? `<p class="help">${r.mg > C.APAP_MAX ? "Over the adult maximum of 4,000 mg." : r.mg > c.limit ? "Over your " + mgs(c.limit) + " limit." : r.mg > C.APAP_OTC ? "Above the 3,000 mg label limit. Only with a clinician's OK." : r.unknown ? "At least this much. A dose has no amount." : "The Extra Strength label stops at 3,000 mg."}${S.settings.oxycodone.apapPer5 > 0 ? " Includes the acetaminophen in your oxycodone." : ""}</p>` : ""}${m && m.last.mg ? `<p class="help">Another ${mgs(m.last.mg)} now would make ${r.unknown ? "at least " : ""}${mgs(r.mg + m.last.mg)}.</p>` : ""}${m ? `<p class="help">A passed mark means time has gone by. It isn't a go-ahead to take more.</p>` : ""}`);
  }; tick(Date.now());
}

/* ---------- settings ---------- */
function more() {
  const s = S.settings, o = s.oxycodone, now = Date.now(), pl = C.pillsLeft(S, now), q = S.questions.filter((x) => !x.done).length, tl = (a, t, b, c = "ot", x = "") => `<button class="tile ${c.startsWith("ot") ? "" : "k "}${c}" data-a="${a}" ${x}><b>${t}</b><small>${E(b)}</small></button>`, h = document.querySelector("script[data-build]");
  put($("more"), `<div class="tiles">${tl("data", "Backup and export", S.backupAt ? "Last backup " + (dayKey(S.backupAt) === dayKey(now) ? "today" : dt(S.backupAt, { month: "short", day: "numeric" })) : "No backup yet")}${tl("look", "Look", { dark: "Dark", light: "Light", auto: "Matches your phone" }[s.theme])}</div><h2 class="sec">Medicines</h2><div class="tiles">${tl("set", "Tylenol", "Every " + s.tylenol.marks[0] + " h, up to " + mgs(s.tylenol.limit), "ty", 'data-m="tylenol"')}${tl("set", "Oxycodone", o.marks5.join("/") + " or " + o.marks10.join("/") + " h, up to " + mgs(o.limit), "ox", 'data-m="oxycodone"')}${tl("set", "Advil", s.advil.marks.join(" and ") + " h, up to " + mgs(s.advil.limit), "ad", 'data-m="advil"')}${tl("pills", "Pill counter", pl ? (pl.left < 0 ? "Doesn't add up. Count again." : N(pl.left) + " oxycodone left by the log") : "Count your oxycodone", "ox")}${tl("set", "Dulcolax", s.dulc.target + (s.dulc.unit === "times" ? " times" : " tablets") + " a day" + (s.dulc.form ? "" : ", type not set"), "du", 'data-m="dulc"')}${tl("set", "Water", s.water.goal + " bottles of " + s.water.oz + " oz", "wa", 'data-m="water"')}</div>
  <h2 class="sec">Recovery</h2><div class="tiles">${tl("surg", "Surgery date", s.surgery ? dt(keyDate(s.surgery), { month: "short", day: "numeric", year: "numeric" }) : "Not set")}${tl("ask", "Ask my surgeon", q ? q + (q === 1 ? " question" : " questions") : "No questions saved")}${tl("safety", "When to get help", "911, surgeon, poison", "ot wide")}</div>
  <p class="help" style="margin:18px 2px 0">Nothing you log leaves this phone unless you share it. This is a log, not medical advice. It can't see your health history.</p><p class="help" style="margin:8px 2px 0">Version ${h ? h.dataset.build : "local copy"}</p>`);
}
const SET = {
  tylenol: [() => { const s = S.settings.tylenol; return num("h", "Hours apart", s.marks[0], 4, 12, 1, hrs) + num("l", "24-hour limit", s.limit, 1000, 4000, 250, mgs) + `<p class="help">Can be lowered. Can't go above 4,000 mg.</p>`; }, (s) => { s.tylenol = { marks: [V.h], limit: V.l }; }],
  oxycodone: [() => { const o = S.settings.oxycodone; return `<h3>Time marks</h3><div class="sps">` + stp("a", "5 mg, first", o.marks5[0], 3, 12, 1, hrs) + stp("b", "5 mg, second", o.marks5[1], 3, 12, 1, hrs) + stp("c", "10 mg, first", o.marks10[0], 3, 12, 1, hrs) + stp("d", "10 mg, second", o.marks10[1], 3, 12, 1, hrs) + `</div>` + num("l", "24-hour limit", o.limit, 5, 60, 5, mgs) + `<h3>Acetaminophen in each 5 mg tablet</h3>` + seg("ap", o.apapPer5 == null ? "" : o.apapPer5, [["", "Not checked"], [0, "None"], [o.apapPer5 > 0 ? o.apapPer5 : 325, mgs(o.apapPer5 > 0 ? o.apapPer5 : 325)]]); }, (s) => { s.oxycodone = { marks5: [V.a, V.b], marks10: [V.c, V.d], limit: V.l, apapPer5: V.ap === "" ? null : +V.ap }; }],
  advil: [() => { const s = S.settings.advil; return `<h3>Time marks</h3><div class="sps">` + stp("a", "First", s.marks[0], 4, 12, 1, hrs) + stp("b", "Second", s.marks[1], 4, 12, 1, hrs) + `</div>` + num("l", "24-hour limit", s.limit, 200, 3200, 200, mgs) + `<p class="help">The label stops at 1,200 mg. Higher only if a doctor told you.</p>`; }, (s) => { s.advil = { marks: [V.a, V.b], limit: V.l }; }],
  dulc: [() => { const d = S.settings.dulc; return num("t", "Target for a day", d.target, 1, 10, 1) + `<h3>Count by</h3>` + seg("u", d.unit, [["tablets", "Tablets"], ["times", "Times taken"]]) + `<label for="i-ds">Strength on the box</label><input id="i-ds" maxlength="40" value="${E(d.strength)}" placeholder="For example, 5 mg"><label for="i-df">Type</label><input id="i-df" maxlength="60" value="${E(d.form)}" placeholder="Laxative tablet, stool softener">`; }, (s) => { s.dulc = { target: V.t, unit: V.u, strength: $("i-ds").value.trim(), form: $("i-df").value.trim() }; }],
  water: [() => { const w = S.settings.water; return num("g", "Bottles a day", w.goal, 1, 12, 1) + num("o", "Bottle size", w.oz, 4, 64, 1, (x) => x + " oz"); }, (s) => { s.water = { goal: V.g, oz: V.o }; }]
};
function setSheet(k) {
  const [parts, save] = SET[k], T = k === "dulc" ? "Dulcolax" : k === "water" ? "Water" : MEDS[k].name;
  sheet(() => `<h2>${T}</h2>${MEDS[k] ? `<p class="help">Match what your surgeon or pharmacist told you.</p>` : ""}${parts()}${ERR}${acts([["submit", "Save", "prim"], ["close", "Cancel"]])}`, () => {
    if ((k === "advil" && V.a > V.b) || (k === "oxycodone" && (V.a > V.b || V.c > V.d))) return err("The second mark can't come before the first."); if (k === "oxycodone" && (V.c < V.a || V.d < V.b)) return err("The marks after 10 mg can't come sooner than after 5 mg.");
    const n = JSON.parse(JSON.stringify(S.settings)); save(n); const c = C.clean({ settings: n }).settings, was = S.settings.oxycodone.apapPer5; close(); change(() => { S.settings = c; }, T + " settings saved"); if (k === "oxycodone" && c.oxycodone.apapPer5 !== was) apapCheck();
  }, CLS[k]);
}
function apapCheck() { if (!(S.settings.oxycodone.apapPer5 > 0)) return; const now = C.rolling(S, "tylenol", Date.now()).mg, top = Math.max(0, ...S.entries.filter((e) => e.type === "med").map((e) => C.rolling(S, "tylenol", e.at).mg)); if (top > C.APAP_MAX) sheet(`<h2>Call Poison Control</h2><p>Counting the acetaminophen in the oxycodone, your log reached ${mgs(top)} in 24 hours. The adult maximum is 4,000 mg. It's ${mgs(now)} now.</p><p><b>Call 1-800-222-1222 now, even if you feel fine.</b> Don't take more Tylenol or oxycodone until they say it's OK.</p>${acts([["close", "OK", "prim"]])}`); }

/* Pill counter: what the log says should be left, against what's in the bottle */
function pillSheet() {
  const p = S.settings.pills, x = C.pillsLeft(S, Date.now()), any = S.entries.some((e) => e.med === "oxycodone"), nu = (k) => k + (k === 1 ? " dose was" : " doses were") + " logged with no amount";
  sheet(`<h2>Pill counter</h2><p class="help">Checks your log against the bottle, so a double entry or a missed one shows up. Counts 5 mg tablets.</p>${x ? `<div class="st"><div><small>Should be left</small><strong>${x.left < 0 ? "None" : N(x.left)}</strong><small>${x.counted ? "since your count " + when(x.counted) : "from a bottle of " + p.filled}</small></div></div>${x.left < 0 ? `<p class="help">The log has ${N(-x.left)} more than the bottle held. Add any refill below, or look for a double entry.</p>` : ""}${x.unknown ? `<p class="help">${nu(x.unknown)}, so this may be off.</p>` : ""}` : ""}
  <label for="p-now">Pills in the bottle now</label><input id="p-now" type="number" inputmode="numeric" min="0" max="1000" placeholder="Count them">${p.count ? `<label for="p-add">Added since then, from a refill</label><input id="p-add" type="number" inputmode="numeric" min="0" max="1000" placeholder="Leave empty if none">` : `<label for="p-fill">How many it came with</label><input id="p-fill" type="number" inputmode="numeric" min="1" max="1000" value="${p.filled ?? ""}" placeholder="On the label, like QTY 20"><p class="help">${any ? "With this, the app can check every dose you've logged." : ""}</p>`}${ERR}${acts([["submit", "Check my log", "prim"], ["close", "Cancel"]])}`, () => {
    const n = $("p-now").value, f = $("p-fill") ? $("p-fill").value : "", a = $("p-add") ? $("p-add").value : "", ok = (v, lo) => /^\d+$/.test(v) && +v >= lo && +v <= 1000;
    if (!ok(n, 0)) return err("Count the pills and enter the number."); if (f !== "" && !ok(f, 1)) return err("Check how many it came with."); if (a !== "" && !ok(a, 0)) return err("Check how many were added.");
    const T = JSON.parse(JSON.stringify(S)); if (f !== "") T.settings.pills.filled = +f; const exp = C.pillsLeft(T, Date.now()); close();
    change(() => { if (f !== "") S.settings.pills.filled = +f; S.settings.pills.count = { n: +n, at: Date.now() }; }, "Count saved: " + n + " left");
    if (!exp) return; const want = exp.left + (+a || 0), d = Math.round((+n - want) * 10) / 10, vf = S.entries.filter((e) => e.med === "oxycodone" && e.verify).length, un = exp.unknown ? `<p>${nu(exp.unknown)}, so this isn't certain.${d < 0 ? " That could be the difference." : ""}</p>` : "", look = ["medHist", "Look at my oxycodone doses", "prim", 'data-m="oxycodone"'];
    sheet(d === 0 && !un ? `<h2>It matches</h2><p>The log says ${N(want)} should be left, and that's what you have.</p>${acts([["close", "Good", "prim"]])}` : d === 0 ? `<h2>The numbers match</h2>${un}${acts([look, ["close", "Later"]])}` : `<h2>${N(Math.abs(d))} ${d > 0 ? "more" : "fewer"} than the log says</h2><p>The log says ${want < 0 ? "none" : N(want)} should be left. You counted ${n}.</p>${un}<p>${d > 0 ? (d > 4 ? "If you got a refill, count again and add it. Otherwise a dose may be logged twice, or logged but not taken." : "A dose may be logged twice, or logged but not taken.") : exp.unknown ? "Or a dose is missing from the log." : "A dose may be missing from the log, or a pill was lost. If someone else could have taken it, call your pharmacist."}${vf && d > 0 ? " Start with " + (vf === 1 ? "the one" : "the " + vf) + " marked \"Needs checking\"." : ""}</p>${acts([look, ["close", "Later"]])}`, null, "ox");
  }, "ox");
}
function askSheet() { sheet(`<h2>Ask my surgeon</h2><p class="help">These go into the text you share with your surgeon.</p>${S.questions.map((q) => `<div class="q ${q.done ? "dn" : ""}"><input type="checkbox" data-q="${E(q.id)}" ${q.done ? "checked" : ""} aria-label="Answered"><span>${E(q.text)}</span><button data-a="qDel" data-id="${E(q.id)}">Delete</button></div>`).join("")}<label for="q-new">New question</label><textarea id="q-new" maxlength="300"></textarea>${acts([["qAdd", "Add question", "prim"], ["askDone", "Done"]])}`); }
function setTheme(t) { S.settings.theme = t; persist(); theme(); draw(); } /* not an entry, so Undo leaves it alone */
function theme() { const t = S.settings.theme, d = t === "auto" ? matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark" : t; document.documentElement.dataset.theme = d; document.querySelector("meta[name=theme-color]").content = d === "dark" ? "#07090b" : "#15191c"; for (const b of document.querySelectorAll(".theme button")) b.setAttribute("aria-pressed", b.dataset.t === d); }

/* ---------- export ---------- */
const stamp = () => dayKey(Date.now()), zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
function text(medsOnly) {
  const L = [medsOnly ? "MEDICATION HISTORY" : "RECOVERY LOG", "Made " + dt(Date.now()) + ", " + tm(Date.now()) + " (" + zone() + ")"];
  if (S.settings.surgery) L.push("Surgery: " + dt(keyDate(S.settings.surgery), { month: "long", day: "numeric", year: "numeric" }));
  L.push("", "LAST 24 HOURS"); for (const k in MEDS) { const r = C.rolling(S, k, Date.now()); L.push(MEDS[k].name + ": " + N(r.mg) + " mg, " + r.count + (r.count === 1 ? " dose" : " doses") + (r.unknown ? ", " + r.unknown + " with no amount" : "") + (k === "tylenol" && S.settings.oxycodone.apapPer5 > 0 ? ", counting the acetaminophen in the oxycodone" : "")); }
  const l = S.entries.filter((e) => !medsOnly || e.type === "med");
  for (const [k, d] of byDay(l, !medsOnly).reverse()) { const p = C.postop(S.settings.surgery, keyDate(k)), s = daySum(k); L.push("", dt(keyDate(k), { weekday: "short", month: "short", day: "numeric", year: "numeric" }) + (p == null || p < 0 ? "" : p ? " (day " + p + ")" : " (surgery day)")); for (const e of d) { const x = sub(e); L.push("  " + (e.approx ? "~" : "") + tm(e.at) + "  " + label(e) + (e.verify ? " [needs checking]" : "") + (x ? " (" + x + ")" : "")); } if (s && !medsOnly) L.push("  Day total: " + s); }
  const Q = S.questions.filter((q) => !q.done); if (Q.length && !medsOnly) L.push("", "QUESTIONS", ...Q.map((q) => "  " + q.text));
  L.push("", "Self-recorded. Entries marked [needs checking] aren't confirmed."); return L.join("\n");
}
function csv() {
  const q = (x) => { x = String(x ?? ""); if (/^[=+\-@\t]/.test(x)) x = "'" + x; return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }, R = [["date", "time", "timestamp_utc", "type", "name", "amount_mg", "quantity", "detail", "time_approximate", "needs_checking", "note"]];
  for (const e of S.entries) R.push([dayKey(e.at), new Date(e.at).toTimeString().slice(0, 5), new Date(e.at).toISOString(), e.type === "med" ? "medicine" : { dulc: "dulcolax", bm: "bowel movement", sitz: "sitz bath" }[e.type] || e.type, e.type === "med" ? (e.med === "other" ? e.name : MEDS[e.med].name) : "", e.mg ?? "", e.type === "dulc" ? e.qty : e.type === "pain" ? e.score : "", e.type === "dulc" ? [e.strength, e.form].filter(Boolean).join(" ") : e.type === "bm" ? [e.kind, e.blood && "blood: " + e.blood].filter(Boolean).join("; ") : "", e.approx ? "yes" : "", e.verify ? "yes" : "", e.note]);
  for (const k of Object.keys(S.water).sort()) R.push([k, "", "", "water", "", "", S.water[k], "oz, day total", "", "", ""]);
  return "\ufeff" + R.map((r) => r.map(q).join(",")).join("\r\n");
}
async function give(name, body, type) {
  const f = new File([body], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === "AbortError") return false; } }
  const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3e4); return true;
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { sheet(`<h2>Copy this</h2><textarea readonly style="min-height:50dvh" id="cp">${E(t)}</textarea>${acts([["close", "Done", "prim"]])}`); $("cp").select(); } }
const EX = "1/5/2030 9:30 AM  Tylenol 500 mg";
function restoreSheet() { sheet(`<h2>Load my history</h2><p>Choose a backup file, or paste a backup or a list of doses.</p>${acts([["pick", "Choose a file", "prim"]])}<label for="r-txt">Or paste it here</label><textarea id="r-txt"></textarea><p class="help">A list has one dose on each line, like:<br>${EX}</p><p id="r-err" class="err" hidden></p>${acts([["paste", "Use pasted text"], ["close", "Cancel"]])}`); }
/* A pasted list: show what was understood before anything is saved. */
function listSheet(p) {
  const have = new Set(S.entries.filter((e) => e.type === "med").map(C.doseKey)), add = p.entries.filter((e) => !have.has(C.doseKey(e))), n = {}, ds = (x) => x + (x === 1 ? " dose" : " doses"), a = p.entries[0], z = p.entries[p.entries.length - 1];
  for (const e of p.entries) { const k = e.med === "other" ? e.name : MEDS[e.med].name; (n[k] ||= [0, 0, CLS[e.med] || "ot"])[0]++; n[k][1] += e.mg || 0; }
  pause(); sheet(`<h2>${ds(p.entries.length)} found</h2><p>${dt(a.at)}, ${tm(a.at)} to ${dt(z.at)}, ${tm(z.at)}.</p><div class="st">${Object.entries(n).map(([k, [c, mg, cl]]) => `<div class="${cl}"><small>${E(k)}</small><strong>${ds(c)}</strong><small>${mg ? mgs(mg) + " in all" : "no amount"}</small></div>`).join("")}</div>
  ${p.bad.length ? `<div class="chk"><b>${p.bad.length === 1 ? "One line" : p.bad.length + " lines"} couldn't be read</b><ul>${p.bad.slice(0, 8).map((x) => `<li>${E(x.slice(0, 120))}</li>`).join("")}${p.bad.length > 8 ? `<li>and ${p.bad.length - 8} more</li>` : ""}</ul>If any of these is a dose, add it by hand after.</div>` : ""}
  ${add.length < p.entries.length ? `<p class="help">${ds(p.entries.length - add.length)} already on this phone, so ${add.length ? "only " + add.length + " will be added" : "there's nothing to add"}.</p>` : ""}${p.same ? `<p class="help">${p.same} repeated in the list, counted once.</p>` : ""}
  ${add.length && !S.settings.surgery ? `<label for="l-surg">Surgery date, to count the days after</label><input type="date" id="l-surg" max="${dayKey(Date.now())}">` : ""}${acts(add.length ? [["submit", "Add " + ds(add.length), "prim"], ["close", "Cancel"]] : [["close", "Close", "prim"]])}`, add.length ? () => { const d = $("l-surg") ? $("l-surg").value : ""; close(); change(() => { S.entries.push(...add); if (d) S.settings.surgery = d; }, ds(add.length) + " added"); } : null);
}
function readBackup(t) {
  let o; try { o = JSON.parse(t.replace(/^\ufeff/, "")); } catch {} const n = o && Array.isArray(o.entries) ? C.clean(o) : null;
  if (!o) { const p = C.parseList(t, Date.now()); if (p.entries.length) return listSheet(p); }
  if (!n || (!n.entries.length && o.entries.length)) { if (!$("r-err")) restoreSheet(); $("r-err").textContent = "Couldn't read that. It needs to be a backup from this app, or a list with one dose on each line, like " + EX + ". Nothing was changed."; $("r-err").hidden = false; return; }
  /* What each side has set, one line per thing, so the choice shows every difference. */
  const lines = (x) => ({ Tylenol: "every " + x.tylenol.marks[0] + " h, up to " + mgs(x.tylenol.limit), Oxycodone: x.oxycodone.marks5.join("/") + " h or " + x.oxycodone.marks10.join("/") + " h, up to " + mgs(x.oxycodone.limit), "Acetaminophen in oxycodone": x.oxycodone.apapPer5 == null ? "not checked" : x.oxycodone.apapPer5 ? mgs(x.oxycodone.apapPer5) + " a tablet" : "none", Advil: x.advil.marks.join("/") + " h, up to " + mgs(x.advil.limit), Dulcolax: x.dulc.target + " a day" + (x.dulc.form || x.dulc.strength ? ", " + [x.dulc.strength, x.dulc.form].filter(Boolean).join(" ") : ""), Water: x.water.goal + " × " + x.water.oz + " oz", "Surgery date": x.surgery || "not set", "Pill count": x.pills.count ? x.pills.count.n + " on " + dt(x.pills.count.at) : x.pills.filled ? "bottle of " + x.pills.filled : "not set" });
  const A1 = lines(n.settings), B1 = lines(S.settings), D0 = lines(C.defaults()), diff = Object.keys(A1).filter((k) => A1[k] !== B1[k]), mine = Object.keys(B1).some((k) => B1[k] !== D0[k]);
  const apply = (merge) => { const theirs = V.set0 ? V.set0 === "backup" : !merge; close(); change(() => {
    if (theirs) { const t = S.settings.theme; S.settings = n.settings; if (merge) S.settings.theme = t; } else { const a = S.settings, b = n.settings; if (!a.surgery) a.surgery = b.surgery; if (a.oxycodone.apapPer5 == null) a.oxycodone.apapPer5 = b.oxycodone.apapPer5; if (!a.pills.count && a.pills.filled == null) a.pills = b.pills; if (!a.dulc.form) a.dulc.form = b.dulc.form; if (!a.dulc.strength) a.dulc.strength = b.dulc.strength; } /* the phone's settings, with only its blanks filled in */
    if (merge) { const m = new Map(S.entries.map((e) => [e.id, e])); for (const e of n.entries) if (!m.has(e.id)) m.set(e.id, e); S.entries = [...m.values()]; S.water = { ...n.water, ...S.water }; const h = new Set(S.questions.map((q) => q.id)); S.questions = S.questions.concat(n.questions.filter((q) => !h.has(q.id))); } else { S.entries = n.entries; S.water = n.water; S.questions = n.questions; } }, n.entries.length + (n.entries.length === 1 ? " entry" : " entries") + " restored"); theme(); };
  if (!S.entries.length && !Object.keys(S.water).length) return apply(false);
  const have = new Set(S.entries.map((e) => e.id)), add = n.entries.filter((e) => !have.has(e.id)).length;
  sheet(() => `<h2>${n.entries.length} ${n.entries.length === 1 ? "entry" : "entries"} found</h2><p>This phone already has ${S.entries.length}.</p>${diff.length ? `<h3>Which settings to use?</h3>${seg("set0", mine ? "phone" : "backup", [["backup", "The backup's"], ["phone", "This phone's"]])}<ul class="help">${diff.map((k) => `<li><b>${k}</b><br>Backup: ${E(A1[k])}<br>This phone: ${E(B1[k])}</li>`).join("")}</ul>` : ""}${acts([["merge", add === 1 ? "Add the missing one" : "Add the " + add + " missing ones", "prim"], ["replace", "Replace all entries with the backup's"], ["close", "Cancel"]])}`); restore = apply;
}
let restore = null;

/* ---------- taps ---------- */
const newDulc = () => now0({ type: "dulc", qty: 1, strength: S.settings.dulc.strength, form: S.settings.dulc.form });
const A = {
  log: (d) => logSheet(d.m), detail: (d) => detail(d.m), logSave: (d) => { if (stale()) return logDraw(); const e = logEntry(), b = badAt(e.at); if (b) return err(b); const x = $("e-mg"); if (x && (x.validity.badInput || !(e.mg > 0 && e.mg <= 10000))) return err("Enter the amount in mg."); if (!d.sure && C.checks(S, e, when).length) return logDraw(); store(e, L.pain == null ? null : { id: uid(), type: "pain", score: L.pain, at: Date.now(), note: "" }, true); },
  logNow: () => { V.at = V.set = Date.now(); logDraw(); pause(); }, logThen: () => { V.set = Date.now(); logDraw(); pause(); }, painSkip: () => SL["v:lp"].input(null),
  amount: () => { $("am").innerHTML = `<label for="e-mg">Amount in mg</label><input id="e-mg" type="number" inputmode="decimal" step="any" min="0" max="10000">`; for (const b of $("sheetBody").querySelectorAll('[data-i="mg"]')) b.setAttribute("aria-pressed", "false"); $("e-mg").oninput = logDraw; $("e-mg").focus(); logDraw(); },
  exact: () => { const t = local(V.at); $("wh").innerHTML = `<label for="e-at">Date and time</label><input id="e-at" type="datetime-local" value="${t}" max="${local(Date.now())}">`; if (L) { $("e-at").oninput = logDraw; logDraw(); } },
  seg: (d, b) => { const i = d.i; V[i] = d.v !== "" && typeof V[i] === "number" ? +d.v : d.v; for (const x of $("sheetBody").querySelectorAll(`[data-i="${i}"]`)) x.setAttribute("aria-pressed", x === b); if (L) { $("am").innerHTML = ""; logDraw(); } if (i === "theme") setTheme(d.v); },
  step: (d) => { const s = SL["v:" + d.i], v = Math.min(s.max, Math.max(s.min, V[d.i] + d.d * s.step)); s.input(v); slAll($("sheetBody")); },
  medHist: (d) => { close(); flt = d.m; fday = ""; show("history"); }, set: (d) => setSheet(d.m), pills: pillSheet,
  other: () => editor(now0({ type: "med", med: "other", name: "", mg: null, sedating: false }), true), dulc: () => store(newDulc()), dulcOther: () => editor(newDulc(), true),
  dulcMore: () => sheet(`<h2>Dulcolax</h2>${acts([["dulcOther", "Log another time or amount", "prim"], ["medHist", "See every one", "", 'data-m="dulc"'], ["set", "Change target or type", "", 'data-m="dulc"']])}${info("dulc")}${acts([["close", "Close"]])}`, null, "du"),
  sitz: () => editor(now0({ type: "sitz" }), true), bm: () => editor(now0({ type: "bm", kind: "", blood: "" }), true), note: () => editor(now0({ type: "note" }), true),
  painSave: () => { const v = SL.pain.get(); painV = null; store(now0({ type: "pain", score: v })); },
  waterDone: () => { const W = water(), o = (W.done + 1) * W.w.oz; setWater(dayKey(Date.now()), o, "Water: " + N(one(o)) + " oz today"); }, waterMore: () => A.waterDay({ k: dayKey(Date.now()) }),
  waterDay: (d) => { const w = S.settings.water, z = (x) => N(one(x)) + " oz"; sheet(() => `<h2>Water, ${d.k === dayKey(Date.now()) ? "today" : dt(keyDate(d.k))}</h2>${num("oz", "Total for the day", S.water[d.k] || 0, 0, Math.max(96, w.goal * w.oz * 2), Math.max(1, w.oz / 4), z)}<p class="help">Each step is a quarter bottle.</p>${acts([["submit", "Save", "prim"], ["set", "Change goal or bottle size", "", 'data-m="water"'], ["close", "Cancel"]])}`, () => { const n = V.oz; close(); setWater(d.k, n, "Water updated"); }, "wa"); },
  safety: () => sheet(HELP), ask: askSheet, qDel: (d) => { change(() => { S.questions = S.questions.filter((q) => q.id !== d.id); }, "", "A question was deleted"); const t = $("q-new").value; askSheet(); $("q-new").value = t; }, qAdd: () => { const t = $("q-new").value.trim(); if (!t) return $("q-new").focus(); change(() => { S.questions.push({ id: uid(), text: t, done: false }); }, "", "A question was added"); askSheet(); }, askDone: () => { const t = $("q-new").value.trim(); if (t) change(() => { S.questions.push({ id: uid(), text: t, done: false }); }, "Question saved"); close(); },
  apap: () => sheet(`<h2>Read the oxycodone bottle</h2><p>Look for "acetaminophen", "APAP" or "5/325". If it's there, each tablet also counts toward your Tylenol total.</p>${acts([["apapSet", "It says oxycodone only", "", 'data-x="0"'], ["apapSet", "It says 5/325, or 325 mg acetaminophen", "", 'data-x="325"'], ["close", "I'll check later"]])}`, null, "ox"),
  apapSet: (d) => { close(); change(() => { S.settings.oxycodone.apapPer5 = +d.x; }, "Saved"); apapCheck(); },
  edit: (d) => { const e = S.entries.find((x) => x.id === d.id); if (e) editor(e); }, remove: () => { const e = cur; close(); if (e) change(() => { S.entries = S.entries.filter((x) => x.id !== e.id); }, label(e) + " deleted"); },
  submit: () => submit && submit(), after: () => { const f = after; after = null; f && f(); }, close, undo: doUndo, redo: doRedo, askUndo,
  flt: (d) => { flt = d.f; hist(); }, day: (d) => { fday = d.k; hist(); }, range: (d) => { range = +d.r; trends(); }, tday: (d) => { tday = d.k; trends(); },
  theme: (d) => setTheme(d.t), look: () => sheet(() => `<h2>Look</h2><h3>Colors</h3>${seg("theme", S.settings.theme, [["dark", "Dark"], ["light", "Light"], ["auto", "Match phone"]])}${acts([["close", "Done", "prim"]])}`),
  surg: () => sheet(`<h2>Surgery date</h2><label for="i-surg">Date</label><input type="date" id="i-surg" value="${E(S.settings.surgery)}">${acts([["submit", "Save", "prim"], ["close", "Cancel"]])}`, () => { const v = $("i-surg").value; close(); change(() => { S.settings.surgery = v; }, "Surgery date saved"); }),
  data: () => sheet(`<h2>Backup and export</h2><p class="help">Your log lives only on this phone. Save a backup now and then, and before deleting the app.</p>${acts([["json", "Save a backup", "prim"], ["restore", "Load a backup or a list"]].concat(kept ? [["useKept", "Look at an older copy (" + kept.entries.length + " entries)"]] : []))}<h3>Share</h3>${acts([["share", "Send to my surgeon as text"], ["copy", "Copy medication history"], ["csv", "Export a spreadsheet (CSV)"]]).replace('"acts"', '"acts" style="margin-top:8px"')}${acts([["erase", "Erase everything", "del"], ["close", "Close"]])}`),
  share: () => give("recovery-log-" + stamp() + ".txt", text(), "text/plain"), copy: () => copy(text(true)), csv: () => give("recovery-log-" + stamp() + ".csv", csv(), "text/csv"),
  json: async () => { if (await give("recovery-backup-" + stamp() + ".json", JSON.stringify(S, null, 1), "application/json")) { S.backupAt = Date.now(); persist(); draw(); } },
  restore: restoreSheet, useKept: () => readBackup(JSON.stringify(kept)), pick: () => $("file").click(), paste: () => readBackup($("r-txt").value), merge: () => restore(true), replace: () => restore(false),
  erase: () => sheet(`<h2>Erase everything?</h2><p>This removes your whole log and settings from this phone. Save a backup first if you might want it.</p>${acts([["close", "Keep my log", "prim"], ["eraseYes", "Erase everything", "del"]])}`),
  eraseYes: () => { close(); kept = null; redo = null; idbDo("readwrite", (s) => s.delete("kept")).catch(() => {}); const r = S.rev; S = C.clean(null); S.rev = r; undo = []; persist(); theme(); draw(); toast("Erased"); },
  hideTip: () => { try { localStorage.setItem("recovery.tip", "1"); } catch {} $("install").hidden = true; draw(); }
};
document.addEventListener("click", (e) => { const t = e.target.closest("[data-tab]"); if (t) return show(t.dataset.tab); if (e.target.closest(".sl")) return; const b = e.target.closest("[data-a]"); if (b && b.dataset.a === "retry") return location.reload(); if (b && b.dataset.a === "anyway") return anyway(); if (Date.now() < hold && e.target.closest("dialog")) return; if (b && ready && A[b.dataset.a]) A[b.dataset.a](b.dataset, b); });
document.addEventListener("change", (e) => { const q = e.target.dataset && e.target.dataset.q; if (q) { change(() => { const x = S.questions.find((y) => y.id === q); if (x) x.done = e.target.checked; }, "", "A question was marked"); e.target.closest(".q").classList.toggle("dn", e.target.checked); } });
$("sheet").addEventListener("click", (e) => { if (e.target === $("sheet") && !submit && !L && ![...$("sheetBody").querySelectorAll("textarea:not([readonly])")].some((t) => t.value.trim())) close(); }); $("sheet").addEventListener("cancel", shut);
/* A fresh file box after each use: update.js counts a used one as unsaved work. */
const fresh = () => { const f = $("file"), n = f.cloneNode(); n.value = ""; f.replaceWith(n); n.addEventListener("change", async () => { const x = n.files[0]; fresh(); if (x) readBackup(await x.text()); }); n.addEventListener("cancel", fresh); };
fresh(); document.addEventListener("input", () => { if ($("e-err")) $("e-err").hidden = true; });

function show(t) { tab = t; for (const s of ["today", "history", "trends", "more"]) $("p-" + s).hidden = s !== t; for (const b of document.querySelectorAll("nav button")) b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); draw(); scrollTo(0, 0); }
function draw() {
  live(); if (!ready) return; if (tab === "history") hist(); if (tab === "trends") trends(); if (tab === "more") more();
  $("empty").hidden = S.entries.length > 0 || !$("install").hidden; if (!S.entries.length) put($("empty"), `<b>Have a backup, or a list of doses?</b><br>Load it to bring in your history.<button data-a="restore">Load my history</button>`);
}
function tip() {
  const app = matchMedia("(display-mode: standalone)").matches || navigator.standalone; let off; try { off = localStorage.getItem("recovery.tip"); } catch {}
  $("install").hidden = !!(app || off); put($("install"), `<b>Add this to your Home Screen first.</b><br>In Safari, tap Share, then Add to Home Screen. Open it from there and log only there. Safari keeps a separate log, and can clear it.<button data-a="hideTip">Got it</button>`);
}
/* Time is always worked out from saved timestamps, so sleep or a closed app can't throw it off. */
setInterval(() => document.hidden || live(), 1000);
for (const [t, ev] of [[document, "visibilitychange"], [window, "pageshow"], [window, "focus"]]) t.addEventListener(ev, () => document.hidden || (tab === "today" ? live() : draw()));
matchMedia("(prefers-color-scheme: light)").addEventListener("change", theme);
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { const n = parse(e.newValue); if (n && n.rev > S.rev) { S = n; undo = readUndo(); redo = null; theme(); draw(); } } });
(async () => {
  shells(); tip(); show("today"); let a = null, b = null; undo = readUndo();
  try { a = parse(localStorage.getItem(KEY)); } catch {}
  if (a) { S = a; theme(); } /* right colors before the second copy is read */
  /* With a first copy, 3 seconds is plenty to look for a newer one. Without it, the second copy may be the only log there is, so wait for it. */
  const tell = (t, l) => { $("warn").hidden = false; $("warn").innerHTML = `${t}${l.map(([x, y]) => `<button data-a="${x}">${y}</button>`).join("")}`; }, second = idbDo("readonly", (s) => s.get("log")).then(parse), go = new Promise((r) => { anyway = r; }); let lost = false;
  const slow = setTimeout(() => tell("Still looking for your log. Don't log anything yet.", []), 2500), slower = setTimeout(() => tell("Your log isn't opening. Close the app and open it again.", [["retry", "Try again"], ["anyway", "Start without it"]]), 15000);
  try { b = await Promise.race([second, a ? new Promise((r) => setTimeout(r, 3000)) : go]); } catch { lost = !a; }
  clearTimeout(slow); clearTimeout(slower); $("warn").hidden = true; if (lost) tell("Couldn't read the log saved on this phone. If you've logged here before, try again before you log anything.", [["retry", "Try again"]]);
  S = a && b ? (b.rev > a.rev ? b : a) : a || b || S; ready = true; theme(); draw();
  idbDo("readonly", (s) => s.get("kept")).then((x) => { kept = x ? parse(x) : null; }).catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
})();
