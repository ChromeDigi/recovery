(() => {
"use strict";
const C = Core, { H, D, MEDS, N, dayKey } = C, $ = (i) => document.getElementById(i);
const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const KEY = "recovery.log.v1", UKEY = "recovery.undo.v1", CLS = { tylenol: "ty", oxycodone: "ox", advil: "ad", dulc: "du", water: "wa" };

/* ---------- saving ----------
   Every change is written to localStorage at once (so closing the app can't lose it) and copied to IndexedDB as a second copy. On launch the newer one wins. */
let S = C.clean(null), undo = [], ready = false;
const idb = () => new Promise((ok, no) => { const r = indexedDB.open("recovery", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function idbDo(mode, f) { const d = await idb(); try { return await new Promise((ok, no) => { const t = d.transaction("kv", mode), q = f(t.objectStore("kv")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } }
function persist() {
  S.rev++; const j = JSON.stringify(S); let a = false;
  try { localStorage.setItem(KEY, j); a = true; } catch {}
  try { localStorage.setItem(UKEY, JSON.stringify(undo)); } catch {}
  const warn = (b) => { $("warn").hidden = !b; if (b) $("warn").textContent = "This phone isn't saving. Go to Settings, Data, and save a backup now."; };
  idbDo("readwrite", (s) => s.put(j, "log")).then(() => warn(false), () => warn(!a));
}
const parse = (j) => { try { const o = JSON.parse(j); return o && typeof o === "object" ? C.clean(o) : null; } catch { return null; } };
function mark() { undo.push(JSON.stringify(S)); if (undo.length > 8) undo.shift(); }
function change(f, msg) { mark(); f(); S.entries.sort((a, b) => a.at - b.at); persist(); draw(); if (msg) toast(msg, true); }
function doUndo() { const j = undo.pop(); if (!j) return toast("Nothing to undo"); const rev = S.rev; S = C.clean(JSON.parse(j)); S.rev = rev; persist(); draw(); toast("Undone"); }

/* ---------- words ---------- */
const tm = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dt = (t, o) => new Date(t).toLocaleDateString("en-US", o || { weekday: "short", month: "short", day: "numeric" });
const when = (t) => (dayKey(t) === dayKey(Date.now()) ? "" : dt(t, { weekday: "short" }) + " ") + tm(t);
const span = (ms) => { const m = Math.floor(ms / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24); return d > 1 ? d + " days" : h ? h + "h " + (m % 60) + "m" : m + "m"; };
const left = (ms) => (ms < 6e4 ? Math.ceil(ms / 1e3) + "s" : span(Math.ceil(ms / 6e4) * 6e4));
const local = (t) => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const keyDate = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const mgText = (e) => (e.mg == null ? "amount not recorded" : N(e.mg) + " mg");
function label(e) {
  if (e.type === "med") return e.med === "other" ? e.name + (e.mg == null ? "" : " " + N(e.mg) + " mg") : MEDS[e.med].name + (e.mg == null ? ", amount not recorded" : " " + N(e.mg) + " mg");
  if (e.type === "dulc") return "Dulcolax × " + N(e.qty);
  if (e.type === "pain") return "Pain " + e.score + " of 10";
  if (e.type === "bm") return "Bowel movement" + (e.kind ? ", " + e.kind.toLowerCase() : "");
  return e.type === "sitz" ? "Sitz bath" : "Note";
}
const sub = (e) => [e.type === "dulc" ? [e.strength, e.form].filter(Boolean).join(" ") : "", e.type === "bm" && e.blood ? "Blood: " + e.blood.toLowerCase() : "", e.approx ? "Time is approximate" : "", e.note].filter(Boolean).join(". ");

/* ---------- today ---------- */
function shells() {
  $("meds").innerHTML = Object.keys(MEDS).map((k) => { const m = MEDS[k], n = m.quick.length;
    return `<article class="card ${CLS[k]}" id="c-${k}"><h2>${m.name}<small>${m.generic}</small></h2><div data-live="${k}"></div>
    <div class="go ${n === 2 ? "two" : n === 1 ? "one" : ""}">${m.quick.map(([mg, s]) => `<button data-a="dose" data-m="${k}" data-mg="${mg}" aria-label="Log ${m.name} ${mg} mg taken now">${N(mg)} mg${s ? `<small>${s}</small>` : k === "oxycodone" ? `<small>${mg === 10 ? "only if approved" : "took it now"}</small>` : ""}</button>`).join("")}</div>
    <div class="foot"><button data-a="newMed" data-m="${k}">Other time or amount</button><button data-a="info" data-m="${k}">Safety</button></div></article>`; }).join("");
  $("also").innerHTML = [["pain", "Pain"], ["bm", "Bowel movement"], ["sitz", "Sitz bath"], ["other", "Other medicine"], ["note", "Note"]].map(([a, t]) => `<button data-a="${a}">${t}</button>`).join("");
}
const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
function medLive(k, now) {
  const m = C.marks(S, k, now), c = S.settings[k], r = C.rolling(S, k, now); let h = "";
  if (!m) h = `<p class="last">Nothing logged yet.</p>`;
  else {
    h = `<p class="last"><b>${E(mgText(m.last))}</b>, ${m.last.approx ? "about " : ""}${dt(m.last.at)}, ${tm(m.last.at)}<br>${span(now - m.last.at)} ago</p><div class="marks ${m.at.length === 1 ? "solo" : ""}">` +
      m.at.map((t, i) => { const p = t <= now; return `<div class="mk ${p ? "done" : ""}"><small>${m.hours[i]}-hour mark</small><strong>${p ? "Passed" : left(t - now)}</strong><span>${when(t)}${p ? ", " + span(now - t) + " ago" : ""}</span></div>`; }).join("") + "</div>";
    if (m.combined) h += `<p class="al">Your last pills were close together, so they count as one bigger dose and get the longer spacing.</p>`;
  }
  const ty = k === "tylenol", top = ty ? Math.max(C.APAP_MAX, r.mg) : Math.max(c.limit, r.mg);
  h += `<div class="bar"><i style="width:${(r.mg / top) * 100}%"></i>${ty ? `<b style="left:${(C.APAP_OTC / top) * 100}%"></b>` : ""}</div><p class="roll"><b>${N(r.mg)} mg</b> in the last 24 hours${k === "oxycodone" ? `, ${r.count} ${r.count === 1 ? "dose" : "doses"}` : ""}`;
  h += `<small>${ty ? (r.mg > C.APAP_MAX ? "Over the adult maximum" : r.mg > C.APAP_OTC ? "Above the 3,000 mg label limit. Only with a clinician's OK." : "Within the 3,000 mg Extra Strength label limit") + (c.limit < C.APAP_MAX ? ". Your limit: " + N(c.limit) + " mg" : "") : "Your saved limit: " + N(c.limit) + " mg"}</small></p>`;
  if (r.unknown) h += `<p class="al">${r.unknown} ${r.unknown === 1 ? "dose has" : "doses have"} no amount, so the real total is higher.</p>`;
  if (ty && r.mg > C.APAP_MAX) h += `<p class="al bad">Over 4,000 mg in 24 hours. Take no more, and call Poison Control now, even if you feel fine: 1-800-222-1222.</p>`;
  else if (r.mg > c.limit) h += `<p class="al bad">Over your ${N(c.limit)} mg limit. Call your surgeon or a pharmacist before any more.</p>`;
  else if (m && m.last.mg) { const f = C.fitsAt(S, k, m.last.mg, now); if (f) h += `<p class="al">Another ${N(m.last.mg)} mg now would make ${N(r.mg + m.last.mg)} mg, over your limit${f === Infinity ? "" : " until " + when(f)}.</p>`; else if (ty && r.mg) h += r.mg + m.last.mg > C.APAP_OTC ? `<p class="al">Another ${N(m.last.mg)} mg now would make ${N(r.mg + m.last.mg)} mg. That's above the label limit, so only with a clinician's OK.</p>` : `<p class="roll"><small>Another ${N(m.last.mg)} mg now would make ${N(r.mg + m.last.mg)} mg.</small></p>`; }
  if (k === "oxycodone") {
    const x = C.sedatives(S, now - D, now).pop(); if (x) h += `<p class="al bad">${E(x.name)} at ${when(x.at)}. Together they can slow breathing. Ask your surgeon or a pharmacist first.</p>`;
    h += `<p class="roll"><small>As needed. Not with alcohol, sleep aids or sedatives.</small></p>`;
    if (S.settings.oxycodone.apapPer5 == null && m) h += `<p class="al">Does the bottle say acetaminophen or APAP? <button class="sm" data-a="apap" style="margin-top:6px;width:100%">Answer this once</button></p>`;
  }
  if (k === "advil") { const x = C.nsaids(S, now - D, now).pop(); if (x) h += `<p class="al">${E(x.name)} at ${when(x.at)} is in the same family. Don't combine them.</p>`; }
  if (S.entries.some((e) => e.at > now + 6e4)) h += `<p class="al">An entry is in the future. Check this phone's clock.</p>`;
  return h;
}
const bottle = (f, i) => `<svg viewBox="0 0 60 130" data-b="${i}" aria-hidden="true"><defs><clipPath id="bc${i}"><path d="M23 14h14v10c0 7 13 10 13 24v68a9 9 0 0 1-9 9H19a9 9 0 0 1-9-9V48c0-14 13-17 13-24z"/></clipPath></defs><g clip-path="url(#bc${i})"><rect width="60" height="130" fill="var(--lift)"/><rect class="fill" y="${125 - 101 * f}" width="60" height="${101 * f + 5}" fill="var(--wa)"/></g><path d="M23 14h14v10c0 7 13 10 13 24v68a9 9 0 0 1-9 9H19a9 9 0 0 1-9-9V48c0-14 13-17 13-24z" fill="none" stroke="var(--wa)" stroke-width="2"/><rect x="21" y="4" width="18" height="9" rx="3" fill="var(--wa)"/></svg>`;
let drag = null;
function daily(now) {
  const k = dayKey(now), d = S.settings.dulc, n = C.dulcOn(S, k), w = S.settings.water, oz = S.water[k] || 0;
  const last = S.entries.filter((e) => e.type === "dulc" && e.at <= now).pop();
  put($("dulc"), `<article class="card du"><h2>Dulcolax<small>${N(n)}/${d.target} ${d.unit === "times" ? "times" : "tablets"} today</small></h2>
   <p class="last">${last ? "Last: " + dt(last.at) + ", " + tm(last.at) : "Nothing logged yet."}</p>
   <div class="pills" role="img" aria-label="${N(n)} of ${d.target} logged today">${Array.from({ length: Math.max(d.target, Math.ceil(n)) }, (_, i) => `<i class="${n >= i + 1 ? "on" : n > i ? "half" : ""}"></i>`).join("")}</div>
   ${n > d.target ? `<p class="al">That's more than the ${d.target} you set for a day. Check with your surgeon before any more.</p>` : ""}
   <p class="roll"><small>${d.strength || d.form ? E([d.strength, d.form].filter(Boolean).join(" ")) : "Strength and type not set yet. Add them in Settings."} Empty spots are fine. Follow your surgeon's plan.</small></p>
   <div class="go one"><button data-a="dulc">Log 1 taken now</button></div><div class="foot"><button data-a="dulcOther">Other time or amount</button><button data-a="info" data-m="dulc">Safety</button></div></article>`);
  if (drag) return;
  const done = Math.floor(oz / w.oz + 1e-6), part = Math.max(0, oz / w.oz - done), goal = w.goal * w.oz, cnt = Math.max(w.goal, done + 1);
  put($("water"), `<article class="card wa"><h2>Water<small>${N(+oz.toFixed(1))} of ${goal} oz, ${Math.round((oz / goal) * 100)}%</small></h2>
   <div class="bots" id="bots">${Array.from({ length: cnt }, (_, i) => { const f = i < done ? 1 : i === done ? part : 0, a = i === done; return `<div class="bot ${a ? "act" : i > done ? "fade" : ""}" ${a ? `role="slider" tabindex="0" aria-label="Current bottle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(f * 100)}"` : ""}>${bottle(f, i)}<span>${Math.round(f * 100)}%</span></div>`; }).join("")}</div>
   <p class="roll">${done} ${done === 1 ? "bottle" : "bottles"} finished<small>${oz >= goal ? "Daily minimum reached." : N(+(goal - oz).toFixed(1)) + " oz to your daily minimum."} Slide the lit bottle, or tap below.</small></p>
   <div class="go">${[[-0.25, "−25%"], [0.25, "+25%"], [0.5, "+50%"]].map(([x, t]) => `<button data-a="water" data-x="${x}" ${x < 0 && !oz ? "disabled" : ""}>${t}</button>`).join("")}</div><div class="go one" style="margin-top:8px"><button data-a="waterDone">Finished this bottle</button></div></article>`);
  const b = $("bots"), a = b && b.querySelector(".act"); if (a && done > 2 && b.scrollWidth > b.clientWidth) b.scrollLeft = a.offsetLeft - b.offsetLeft - 80;
}
const setWater = (k, oz, msg) => change(() => { const v = Math.max(0, Math.round(oz * 100) / 100); if (v) S.water[k] = v; else delete S.water[k]; }, msg);
function glance(now) {
  const t = Object.keys(MEDS).map((k) => { const m = C.marks(S, k, now), i = m ? m.at.findIndex((x) => x > now) : -1; return [k, MEDS[k].name, !m ? "None yet" : i < 0 ? "Passed" : left(m.at[i] - now), !m ? "" : i < 0 ? span(now - m.at[m.at.length - 1]) + " ago" : m.hours[i] + "h mark, " + tm(m.at[i])]; });
  const k = dayKey(now), w = S.settings.water, oz = S.water[k] || 0;
  t.push(["dulc", "Dulcolax", N(C.dulcOn(S, k)) + "/" + S.settings.dulc.target, "today"], ["water", "Water", N(+oz.toFixed(1)) + " oz", "of " + w.goal * w.oz]);
  put($("glance"), t.map(([k, n, a, b]) => `<button class="${CLS[k]}" data-a="jump" data-m="${k}"><small>${n}</small><b>${a}</b><small class="s">${b}</small></button>`).join(""));
}
function live() {
  const now = Date.now(), p = C.postop(S.settings.surgery, now);
  $("pod").textContent = p == null ? "Recovery" : p < 0 ? "Before surgery" : p === 0 ? "Surgery day" : "Day " + p + " after surgery";
  $("date").textContent = dt(now); $("clock").textContent = tm(now);
  if (tab === "today") { for (const el of document.querySelectorAll("[data-live]")) put(el, medLive(el.dataset.live, now)); daily(now); glance(now); }
}

/* ---------- history ---------- */
let tab = "today", flt = "all", fday = "";
const F = [["all", "All"], ["verify", "To check"], ["tylenol", "Tylenol"], ["oxycodone", "Oxycodone"], ["advil", "Advil"], ["other", "Other medicines"], ["dulc", "Dulcolax"], ["water", "Water"], ["sym", "Symptoms and notes"]];
const hit = (e, f) => f === "all" || (f === "verify" ? e.verify : f === "sym" ? ["pain", "bm", "sitz", "note"].includes(e.type) : e.type === "med" ? e.med === f : e.type === f);
function byDay(list, water) { const m = {}; for (const e of list) (m[dayKey(e.at)] ||= []).push(e); if (water) for (const k in S.water) m[k] ||= []; return Object.keys(m).sort().reverse().map((k) => [k, m[k]]); }
function daySum(k) { const a = []; for (const m in MEDS) { const l = S.entries.filter((e) => e.type === "med" && e.med === m && dayKey(e.at) === k); if (l.length) a.push(MEDS[m].name + " " + N(l.reduce((n, e) => n + (e.mg || 0), 0)) + " mg" + (l.some((e) => e.mg == null) ? " or more" : "")); } const d = C.dulcOn(S, k); if (d) a.push("Dulcolax " + N(d)); if (S.water[k]) a.push("Water " + N(S.water[k]) + " oz"); return a.join(", "); }
function hist() {
  const v = S.entries.filter((e) => e.verify).length;
  $("chips").innerHTML = F.filter(([f]) => f !== "verify" || v).map(([f, t]) => `<button data-a="flt" data-f="${f}" aria-pressed="${flt === f}">${t}${f === "verify" ? " (" + v + ")" : ""}</button>`).join("");
  const days = byDay(S.entries.filter((e) => hit(e, flt)), flt === "all" || flt === "water").filter(([k]) => !fday || k === fday);
  $("hist").innerHTML = days.map(([k, l]) => { const p = C.postop(S.settings.surgery, keyDate(k)), sm = daySum(k);
    return `<h2 class="day">${dt(keyDate(k), { weekday: "long", month: "long", day: "numeric" })}${p == null || p < 0 ? "" : p ? ", day " + p : ", surgery day"}</h2>${sm && flt === "all" ? `<p class="dsum">Calendar day: ${sm}</p>` : ""}<div class="list">${l.slice().reverse().map((e) => { const s = sub(e); return `<button class="row ${CLS[e.med] || CLS[e.type] || ""}" data-a="edit" data-id="${E(e.id)}"><i></i><time>${e.approx ? "~" : ""}${tm(e.at)}</time><span>${E(label(e))}${e.verify ? `<small class="vf">Needs checking</small>` : ""}${s ? `<small>${E(s)}</small>` : ""}</span></button>`; }).join("")}${(flt === "all" || flt === "water") && S.water[k] ? `<button class="row wa" data-a="waterDay" data-k="${k}"><i></i><time>All day</time><span>Water ${N(S.water[k])} oz</span></button>` : ""}</div>`; }).join("") || `<p class="hint" style="padding-top:16px">Nothing here yet.</p>`;
}

/* ---------- settings ---------- */
const nf = (id, t, v, x = "") => `<div><label for="${id}">${t}</label><input id="${id}" inputmode="decimal" type="number" step="any" value="${E(v)}" ${x}></div>`;
function more() {
  const s = S.settings, o = s.oxycodone, open = [...document.querySelectorAll("#more details[open]")].map((d) => d.id), sel = (id, v, l) => `<select id="${id}">${l.map(([a, t]) => `<option value="${a}" ${String(v) === String(a) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  $("more").innerHTML = `<div class="card" style="padding-block:4px">
<details id="s-data"><summary>Data: export, backup, restore</summary><div class="in stack"><p class="help">Your log lives only on this phone. Save a backup now and then, and before deleting the app.</p>
<button class="prim" data-a="share">Share with my surgeon</button><button data-a="copy">Copy medication history</button><button data-a="csv">Export spreadsheet (CSV)</button><button data-a="json">Save a backup (JSON)</button><button data-a="restore">Restore from a backup</button><button class="del" data-a="erase">Erase everything</button></div></details>
<details id="s-look"><summary>Look and surgery date</summary><div class="in"><label for="i-theme">Theme</label>${sel("i-theme", s.theme, [["dark", "Dark"], ["light", "Light"], ["auto", "Match phone"]])}<label for="i-surg">Surgery date</label><input type="date" id="i-surg" value="${E(s.surgery)}"></div></details>
<details id="s-meds"><summary>Medicine timing and limits</summary><div class="in"><p class="help">Change these only to match what your surgeon or pharmacist told you.</p>
<h3 style="color:var(--ty);margin-top:14px">Tylenol</h3><div class="g2">${nf("i-tyh", "Hours apart", s.tylenol.marks[0])}${nf("i-tyl", "24-hour limit, mg", s.tylenol.limit, 'max="4000"')}</div><p class="help">Can be lowered. Can't go above 4,000.</p>
<h3 style="color:var(--ox);margin-top:18px">Oxycodone</h3><div class="g2">${nf("i-o5a", "5 mg, first mark", o.marks5[0])}${nf("i-o5b", "5 mg, second mark", o.marks5[1])}${nf("i-o1a", "10 mg, first mark", o.marks10[0])}${nf("i-o1b", "10 mg, second mark", o.marks10[1])}</div>${nf("i-ol", "24-hour limit, mg", o.limit)}<label for="i-apap">Acetaminophen in each 5 mg tablet</label>${sel("i-apap", o.apapPer5 == null ? "" : o.apapPer5, [["", "Not checked yet"], [0, "None, oxycodone only"], [325, "325 mg (5/325)"]].concat(o.apapPer5 > 0 && o.apapPer5 !== 325 ? [[o.apapPer5, o.apapPer5 + " mg"]] : []))}<p class="help">If there is some, it's added to your Tylenol total.</p>
<h3 style="color:var(--ad);margin-top:18px">Advil</h3><div class="g2">${nf("i-ada", "First mark, hours", s.advil.marks[0])}${nf("i-adb", "Second mark, hours", s.advil.marks[1])}</div>${nf("i-adl", "24-hour limit, mg", s.advil.limit)}</div></details>
<details id="s-day"><summary>Dulcolax and water</summary><div class="in"><label for="i-dt">Dulcolax a day</label><input id="i-dt" type="number" inputmode="numeric" min="1" max="10" value="${s.dulc.target}"><label for="i-du">Count by</label>${sel("i-du", s.dulc.unit, [["tablets", "Tablets"], ["times", "Times taken"]])}<label for="i-ds">Strength on the box</label><input id="i-ds" maxlength="40" value="${E(s.dulc.strength)}" placeholder="For example, 5 mg"><label for="i-df">Type</label><input id="i-df" maxlength="60" value="${E(s.dulc.form)}" placeholder="Laxative tablet, stool softener, suppository">
<p class="help">"Dulcolax" is several different products, so copy this from the box.</p><div class="g2">${nf("i-wg", "Bottles a day", s.water.goal)}${nf("i-wo", "Ounces per bottle", s.water.oz)}</div></div></details>
</div><button class="prim wide" data-a="saveSet">Save settings</button><p class="hint" style="padding-top:14px">Nothing you log leaves this phone unless you share it. This is a log, not medical advice. It can't see your health history.</p><p class="hint">Version <span data-app-build>local copy</span></p>`;
  const b = document.querySelector("script[data-build]"); if (b) $("more").querySelector("[data-app-build]").textContent = b.dataset.build;
  for (const id of open) if ($(id)) $(id).open = true;
}
function saveSet() {
  const v = (i) => $(i).value, s = S.settings, raw = { ...S, settings: { theme: v("i-theme"), surgery: v("i-surg"), tylenol: { marks: [v("i-tyh")], limit: v("i-tyl") }, oxycodone: { marks5: [v("i-o5a"), v("i-o5b")], marks10: [v("i-o1a"), v("i-o1b")], limit: v("i-ol"), apapPer5: v("i-apap") === "" ? null : v("i-apap") }, advil: { marks: [v("i-ada"), v("i-adb")], limit: v("i-adl") }, dulc: { target: v("i-dt"), unit: v("i-du"), strength: v("i-ds").trim(), form: v("i-df").trim() }, water: { goal: v("i-wg"), oz: v("i-wo") } } };
  const n = C.clean(raw).settings, bad = [["i-tyh", n.tylenol.marks[0]], ["i-tyl", n.tylenol.limit], ["i-o5a", n.oxycodone.marks5[0]], ["i-o5b", n.oxycodone.marks5[1]], ["i-o1a", n.oxycodone.marks10[0]], ["i-o1b", n.oxycodone.marks10[1]], ["i-ol", n.oxycodone.limit], ["i-ada", n.advil.marks[0]], ["i-adb", n.advil.marks[1]], ["i-adl", n.advil.limit], ["i-dt", n.dulc.target], ["i-wg", n.water.goal], ["i-wo", n.water.oz]].filter(([i, x]) => parseFloat(v(i)) !== x);
  if (bad.length) { const f = $(bad[0][0]); f.closest("details").open = true; f.focus(); return toast("Check \"" + f.closest("div").querySelector(`label[for=${f.id}]`).textContent + "\". Nothing was saved."); }
  change(() => { S.settings = n; }, "Settings saved"); theme();
}
function theme() { const t = S.settings.theme, d = t === "auto" ? matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark" : t; document.documentElement.dataset.theme = d; document.querySelector("meta[name=theme-color]").content = d === "dark" ? "#000000" : "#f3f2ee"; }

/* ---------- sheets ---------- */
let after = null, submit = null, cur = null;
function sheet(h, f) { $("sheetBody").innerHTML = h; submit = f || null; if (!$("sheet").open) $("sheet").showModal(); const h2 = $("sheetBody").querySelector("h2"); h2.tabIndex = -1; h2.focus(); $("sheet").scrollTop = 0; }
const shut = () => { after = submit = cur = null; $("sheetBody").innerHTML = ""; };
const close = () => { $("sheet").open && $("sheet").close(); shut(); };
/* update.js asks this before it switches versions, so an open form or a half-slid bottle is never lost. */
window.appBusy = () => !!(submit || after || drag);
let tim; function toast(t, u) { const b = $("toast"); b.firstElementChild.textContent = t; b.lastElementChild.hidden = !u; b.hidden = false; clearTimeout(tim); tim = setTimeout(() => (b.hidden = true), u ? 9000 : 4500); }

function store(e, skipCheck) {
  const old = S.entries.find((x) => x.id === e.id), same = old && old.type === "med" && old.med === e.med && old.mg === e.mg && old.at === e.at && old.name === e.name;
  const go = () => { close(); change(() => { S.entries = S.entries.filter((x) => x.id !== e.id); S.entries.push(e); }, label(e) + (old ? " updated" : " logged, " + when(e.at))); };
  const why = skipCheck || same ? [] : C.checks(S, e, when);
  if (e.type === "dulc" && !old) { const k = dayKey(e.at), n = C.dulcOn(S, k) + (S.settings.dulc.unit === "times" ? 1 : e.qty); if (n > S.settings.dulc.target) why.push("That makes " + N(n) + " for the day. You set " + S.settings.dulc.target + "."); const l = S.entries.filter((x) => x.type === "dulc" && Math.abs(x.at - e.at) < 10 * C.MIN)[0]; if (l) why.push("Possible duplicate: one is already logged at " + when(l.at) + "."); }
  if (!why.length) return go();
  sheet(`<h2>Stop and check</h2><p><b>${E(label(e))}, ${E(when(e.at))}</b></p><ul>${why.map((w) => `<li>${E(w)}</li>`).join("")}</ul><p class="help">If you haven't taken it yet, don't. Check first. If you already did, log it so your totals are right.</p><div class="acts"><button class="prim" data-a="close">Don't log it</button><button data-a="after">Already taken, log it</button></div>`);
  after = go;
}
const timeField = (e) => `<label for="e-at">Date and time</label><input id="e-at" type="datetime-local" value="${local(e.at)}" max="${local(Date.now())}"><label class="ck"><input type="checkbox" id="e-ap" ${e.approx ? "checked" : ""}>Time is approximate</label>`;
function editor(e, isNew) {
  let f = ""; const t = e.type;
  if (t === "med") f = (e.med === "other" ? `<label for="e-name">Name</label><input id="e-name" maxlength="60" value="${E(e.name)}" autocomplete="off" placeholder="Medicine or cream"><label class="ck"><input type="checkbox" id="e-sed" ${e.sedating ? "checked" : ""}>Can make you drowsy</label>` : "") + `<label for="e-mg">Amount in mg</label><input id="e-mg" type="number" inputmode="decimal" step="any" min="0" value="${e.mg == null ? "" : e.mg}" placeholder="Leave empty if unknown">`;
  if (t === "dulc") f = `<label for="e-qty">How many</label><input id="e-qty" type="number" inputmode="decimal" step="0.5" min="0.5" max="20" value="${e.qty}"><label for="e-str">Strength</label><input id="e-str" maxlength="40" value="${E(e.strength)}"><label for="e-form">Type</label><input id="e-form" maxlength="60" value="${E(e.form)}">`;
  if (t === "pain") f = `<label for="e-score">Pain, 0 to 10</label><input id="e-score" type="number" inputmode="numeric" min="0" max="10" value="${e.score}">`;
  if (t === "bm") f = `<label for="e-kind">What was it like?</label><select id="e-kind">${["", "Hard", "Normal", "Soft", "Watery"].map((x) => `<option ${x === e.kind ? "selected" : ""} value="${x}">${x || "Skip"}</option>`).join("")}</select><label for="e-blood">Blood</label><select id="e-blood">${["", "None", "A little", "A lot"].map((x) => `<option ${x === e.blood ? "selected" : ""} value="${x}">${x || "Skip"}</option>`).join("")}</select>`;
  const title = t === "med" ? (e.med === "other" ? "Other medicine" : MEDS[e.med].name) : t === "dulc" ? "Dulcolax" : t === "pain" ? "Pain" : t === "bm" ? "Bowel movement" : t === "sitz" ? "Sitz bath" : "Note";
  sheet(`<h2>${title}</h2>${t === "med" && isNew ? `<p class="help">Log only what you've already taken.</p>` : ""}${f}${timeField(e)}<label for="e-note">Note</label><textarea id="e-note" maxlength="500">${E(e.note)}</textarea>${isNew ? "" : `<label class="ck"><input type="checkbox" id="e-vf" ${e.verify ? "checked" : ""}>Still needs checking</label>`}<p id="e-err" class="al" role="alert" hidden></p><div class="acts"><button class="prim" data-a="submit">Save</button><button data-a="close">Cancel</button>${isNew ? "" : `<button class="del" data-a="remove">Delete this entry</button>`}</div>`, () => {
    const bad = (m) => { $("e-err").textContent = m; $("e-err").hidden = false; $("e-err").scrollIntoView({ block: "center" }); };
    const v = $("e-at").value, at = v === local(e.at) ? e.at : +new Date(v), o = { ...e, at, note: $("e-note").value.trim() };
    if (!at) return bad("Add a date and time."); if (at > Date.now() + 6e4) return bad("That time is in the future. Log a dose only after you take it.");
    if ($("e-ap").checked) o.approx = true; else delete o.approx; if ($("e-vf")) { if ($("e-vf").checked) o.verify = true; else delete o.verify; }
    if (t === "med") { const m = $("e-mg").value; if ($("e-mg").validity.badInput || (m !== "" && !(+m > 0 && +m <= 10000))) return bad("Check the amount."); o.mg = m === "" ? null : +m; if (e.med === "other") { o.name = $("e-name").value.trim(); if (!o.name) return bad("Add a name."); o.sedating = $("e-sed").checked; } }
    if (t === "dulc") { o.qty = +$("e-qty").value; if (!(o.qty >= 0.5 && o.qty <= 20)) return bad("Check how many."); o.strength = $("e-str").value.trim(); o.form = $("e-form").value.trim(); }
    if (t === "pain") { o.score = +$("e-score").value; if ($("e-score").value === "" || !(o.score >= 0 && o.score <= 10 && Number.isInteger(o.score))) return bad("Use a whole number, 0 to 10."); }
    if (t === "bm") { o.kind = $("e-kind").value; o.blood = $("e-blood").value; }
    if (t === "note" && !o.note) return bad("Write something first.");
    store(o); if (t === "bm" && o.blood === "A lot") sheet(`<h2>Heavy bleeding</h2><p>Call your surgeon now. If it won't stop, or you feel faint, dizzy or weak, call 911.</p><div class="acts"><button class="prim" data-a="close">OK</button></div>`);
  }); cur = isNew ? null : e;
}
const now0 = (o) => ({ id: uid(), at: Date.now(), note: "", ...o });
const INFO = {
  tylenol: ["Tylenol", ["All strengths share one clock and one total.", "Extra Strength labels stop at 3,000 mg in 24 hours. Between 3,000 and 4,000 mg only if a clinician told you to. 4,000 mg is a ceiling, not a target.", "Many cold, flu and sleep products contain acetaminophen. So do some oxycodone tablets. Check labels.", "Ask first if you drink alcohol often or have liver problems.", "Took too much? Call Poison Control right away, even if you feel fine: 1-800-222-1222."]],
  oxycodone: ["Oxycodone", ["It's taken only as needed for pain. A passed mark doesn't mean you need it or that it's safe.", "Don't mix it with alcohol, sleep aids, anxiety medicine, muscle relaxers, Seroquel or anything else that makes you drowsy, unless your surgeon or pharmacist OK'd it.", "Skip it if you're already drowsy. Don't drive.", "Both strengths share one clock. Pills taken close together get the longer spacing.", "The 10 mg button is for when your surgeon has approved that dose.", "It causes constipation. Ask your surgeon about your bowel plan.", "Very sleepy, slow breathing, or blue or gray lips: call 911 and use naloxone if you have it."]],
  advil: ["Advil", ["The label says 200 mg every 4 to 6 hours, 400 mg if one isn't enough, and no more than 1,200 mg in 24 hours unless a doctor says so.", "Don't combine it with Aleve, aspirin for pain, Motrin or other NSAIDs.", "It can raise bleeding risk. Make sure your surgeon knows you take it after surgery.", "Ask first if you've had ulcers, stomach bleeding, kidney, heart or liver problems, or take a blood thinner, a steroid or an SSRI.", "Stop and call for black stools, vomiting blood or bad stomach pain."]],
  dulc: ["Dulcolax", ["Follow your surgeon's bowel plan. The number here is the one you set, not a prescription.", "\"Dulcolax\" can be a laxative or a stool softener. They work differently, so check the box.", "With the laxative tablets, don't take milk or antacids within an hour, and don't crush or chew them.", "Don't use a laxative with stomach pain, nausea or vomiting unless your surgeon says to.", "Call if you have no bowel movement, watery diarrhea or bad cramps."]]
};
const HELP = `<h2>When to get help</h2><p><b>Call 911</b></p><ul><li>Hard to wake, slow breathing, or blue or gray lips</li><li>Bleeding that won't stop, or fainting</li></ul><p><b>Call your surgeon now</b></p><ul><li>Fever or chills</li><li>Can't pee, or it's very hard to</li><li>Heavy bleeding or clots</li><li>Pain that keeps getting worse</li><li>Pus, or spreading redness or swelling</li></ul><p><b>Took too much medicine</b></p><p>Poison Control, any hour: 1-800-222-1222</p><div class="acts"><button class="prim" data-a="close">Close</button></div>`;

/* ---------- export ---------- */
const stamp = () => dayKey(Date.now()), zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
function text(medsOnly) {
  const L = [medsOnly ? "MEDICATION HISTORY" : "RECOVERY LOG", "Made " + dt(Date.now()) + ", " + tm(Date.now()) + " (" + zone() + ")"];
  if (S.settings.surgery) L.push("Surgery: " + dt(keyDate(S.settings.surgery), { month: "long", day: "numeric", year: "numeric" }));
  L.push("", "LAST 24 HOURS"); for (const k in MEDS) { const r = C.rolling(S, k, Date.now()); L.push(MEDS[k].name + ": " + N(r.mg) + " mg, " + r.count + (r.count === 1 ? " dose" : " doses") + (r.unknown ? ", " + r.unknown + " with no amount" : "")); }
  const l = S.entries.filter((e) => !medsOnly || e.type === "med");
  for (const [k, d] of byDay(l, !medsOnly).reverse()) { const p = C.postop(S.settings.surgery, keyDate(k)), s = daySum(k); L.push("", dt(keyDate(k), { weekday: "short", month: "short", day: "numeric", year: "numeric" }) + (p == null || p < 0 ? "" : p ? " (day " + p + ")" : " (surgery day)")); for (const e of d) { const x = sub(e); L.push("  " + (e.approx ? "~" : "") + tm(e.at) + "  " + label(e) + (e.verify ? " [needs checking]" : "") + (x ? " (" + x + ")" : "")); } if (s && !medsOnly) L.push("  Day total: " + s); }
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
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3e4);
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { sheet(`<h2>Copy this</h2><textarea readonly style="min-height:50dvh" id="cp">${E(t)}</textarea><div class="acts"><button class="prim" data-a="close">Done</button></div>`); $("cp").select(); } }
function restoreSheet() { sheet(`<h2>Restore from a backup</h2><p>Choose the backup file, or paste its text.</p><div class="acts"><button class="prim" data-a="pick">Choose a file</button></div><label for="r-txt">Or paste it here</label><textarea id="r-txt"></textarea><p id="r-err" class="al" hidden></p><div class="acts"><button data-a="paste">Use pasted text</button><button data-a="close">Cancel</button></div>`); }
function readBackup(t) {
  let o; try { o = JSON.parse(t.replace(/^\ufeff/, "")); } catch {} const n = o && Array.isArray(o.entries) ? C.clean(o) : null;
  if (!n || (!n.entries.length && o.entries.length)) { if (!$("r-err")) restoreSheet(); $("r-err").textContent = "That isn't a backup from this app. Nothing was changed."; $("r-err").hidden = false; return; }
  const apply = (merge) => { close(); change(() => { if (merge) { const m = new Map(S.entries.map((e) => [e.id, e])); for (const e of n.entries) if (!m.has(e.id)) m.set(e.id, e); S.entries = [...m.values()]; S.water = { ...n.water, ...S.water }; } else { S.entries = n.entries; S.water = n.water; S.settings = n.settings; } }, n.entries.length + " entries restored"); theme(); };
  if (!S.entries.length && !Object.keys(S.water).length) return apply(false);
  const have = new Set(S.entries.map((e) => e.id)), add = n.entries.filter((e) => !have.has(e.id)).length;
  sheet(`<h2>${n.entries.length} entries found</h2><p>This phone already has ${S.entries.length}.</p><div class="acts"><button class="prim" data-a="merge">Add the ${add} missing ones</button><button data-a="replace">Replace everything on this phone</button><button data-a="close">Cancel</button></div>`); restore = apply;
}
let restore = null;

/* ---------- taps ---------- */
const A = {
  jump: (d) => ($("c-" + d.m) || $(d.m)).scrollIntoView({ block: "start" }),
  dose: (d) => store(now0({ type: "med", med: d.m, mg: +d.mg })), newMed: (d) => { const l = S.entries.filter((e) => e.med === d.m).pop(); editor(now0({ type: "med", med: d.m, mg: l ? l.mg : MEDS[d.m].quick[0][0] }), true); },
  other: () => editor(now0({ type: "med", med: "other", name: "", mg: null, sedating: false }), true),
  dulc: () => store(now0({ type: "dulc", qty: 1, strength: S.settings.dulc.strength, form: S.settings.dulc.form })), dulcOther: () => editor(now0({ type: "dulc", qty: 1, strength: S.settings.dulc.strength, form: S.settings.dulc.form }), true),
  sitz: () => store(now0({ type: "sitz" })), bm: () => editor(now0({ type: "bm", kind: "", blood: "" }), true), note: () => editor(now0({ type: "note" }), true),
  pain: () => sheet(`<h2>Pain right now</h2><p class="help">0 is none. 10 is the worst you can imagine.</p><div class="pain">${Array.from({ length: 11 }, (_, i) => `<button data-a="painN" data-n="${i}">${i}</button>`).join("")}</div><div class="acts"><button data-a="close">Cancel</button></div>`), painN: (d) => store(now0({ type: "pain", score: +d.n })),
  water: (d) => { const k = stamp(), w = S.settings.water.oz, o = S.water[k] || 0; setWater(k, o + d.x * w, "Water: " + N(+Math.max(0, o + d.x * w).toFixed(1)) + " oz today"); },
  waterDone: () => { const k = stamp(), w = S.settings.water.oz, o = (Math.floor((S.water[k] || 0) / w + 1e-6) + 1) * w; setWater(k, o, "Water: " + N(o) + " oz today"); },
  waterDay: (d) => { sheet(`<h2>Water, ${dt(keyDate(d.k))}</h2><label for="w-oz">Total ounces that day</label><input id="w-oz" type="number" inputmode="decimal" step="any" min="0" max="1000" value="${S.water[d.k]}"><div class="acts"><button class="prim" data-a="submit">Save</button><button data-a="close">Cancel</button></div>`, () => { const n = +$("w-oz").value; if (!(n >= 0 && n <= 1000)) return; close(); setWater(d.k, n, "Water updated"); }); },
  info: (d) => { const [t, l] = INFO[d.m]; sheet(`<h2>${t}</h2><ul>${l.map((x) => `<li>${E(x)}</li>`).join("")}</ul><p class="help">This app tracks. It doesn't approve doses.</p><div class="acts"><button class="prim" data-a="close">Close</button></div>`); }, safety: () => sheet(HELP),
  apap: () => sheet(`<h2>Read the oxycodone bottle</h2><p>Look for "acetaminophen", "APAP" or "5/325". If it's there, each tablet also counts toward your Tylenol total.</p><div class="acts"><button data-a="apapSet" data-x="0">It says oxycodone only</button><button data-a="apapSet" data-x="325">It says 5/325, or 325 mg acetaminophen</button><button data-a="close">I'll check later</button></div>`),
  apapSet: (d) => { close(); change(() => { S.settings.oxycodone.apapPer5 = +d.x; }, "Saved"); const r = C.rolling(S, "tylenol", Date.now()).mg, worst = Math.max(0, ...S.entries.filter((e) => e.type === "med").map((e) => C.rolling(S, "tylenol", e.at).mg)); if (+d.x && worst > C.APAP_MAX) sheet(`<h2>Call Poison Control</h2><p>Counting the acetaminophen in the oxycodone, your log reached ${N(worst)} mg in 24 hours. The adult maximum is 4,000 mg. It's ${N(r)} mg now.</p><p><b>Call 1-800-222-1222 now, even if you feel fine.</b> Don't take more Tylenol or oxycodone until they say it's OK.</p><div class="acts"><button class="prim" data-a="close">OK</button></div>`); },
  edit: (d) => { const e = S.entries.find((x) => x.id === d.id); if (e) editor(e); }, remove: () => { const e = cur; close(); if (e) change(() => { S.entries = S.entries.filter((x) => x.id !== e.id); }, label(e) + " deleted"); },
  submit: () => submit && submit(), after: () => { const f = after; after = null; f && f(); }, close, undo: doUndo,
  flt: (d) => { flt = d.f; hist(); }, allDays: () => { fday = $("fday").value = ""; hist(); }, saveSet,
  share: () => give("recovery-log-" + stamp() + ".txt", text(), "text/plain"), copy: () => copy(text(true)), csv: () => give("recovery-log-" + stamp() + ".csv", csv(), "text/csv"), json: () => give("recovery-backup-" + stamp() + ".json", JSON.stringify(S, null, 1), "application/json"),
  restore: restoreSheet, pick: () => $("file").click(), paste: () => readBackup($("r-txt").value), merge: () => restore(true), replace: () => restore(false),
  erase: () => sheet(`<h2>Erase everything?</h2><p>This removes your whole log and settings from this phone. Save a backup first if you might want it.</p><div class="acts"><button class="prim" data-a="close">Keep my log</button><button class="del" data-a="eraseYes">Erase everything</button></div>`),
  eraseYes: () => { close(); const r = S.rev; S = C.clean(null); S.rev = r; undo = []; persist(); theme(); draw(); toast("Erased"); },
  hideTip: () => { try { localStorage.setItem("recovery.tip", "1"); } catch {} $("install").hidden = true; draw(); }
};
document.addEventListener("click", (e) => { const t = e.target.closest("[data-tab]"); if (t) return show(t.dataset.tab); const b = e.target.closest("[data-a]"); if (b && ready && A[b.dataset.a]) A[b.dataset.a](b.dataset); });
$("sheet").addEventListener("click", (e) => { if (e.target === $("sheet")) close(); }); $("sheet").addEventListener("cancel", shut);
document.addEventListener("change", (e) => { if (e.target.id !== "fday") return; fday = e.target.value; const n = e.target.cloneNode(); n.value = fday; e.target.replaceWith(n); hist(); }); /* a fresh copy, so a chosen day doesn't count as half-typed text */
$("file").addEventListener("change", async (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) readBackup(await f.text()); });

/* slide the lit bottle */
const lvl = (y) => { const r = drag.svg.getBoundingClientRect(), p = ((y - r.top) / r.height) * 130; return Math.min(1, Math.max(0, Math.round(((125 - p) / 101) * 20) / 20)); };
$("water").addEventListener("pointerdown", (e) => { const b = e.target.closest(".act"); if (!b || !e.target.closest("svg") || !ready) return; drag = { b, svg: b.querySelector("svg"), k: stamp(), f: null }; b.setPointerCapture(e.pointerId); move(e); });
function move(e) { if (!drag) return; const f = (drag.f = lvl(e.clientY)), r = drag.svg.querySelector(".fill"); r.setAttribute("y", 125 - 101 * f); r.setAttribute("height", 101 * f + 5); drag.b.querySelector("span").textContent = Math.round(f * 100) + "%"; }
$("water").addEventListener("pointermove", move);
$("water").addEventListener("pointerup", () => { if (!drag) return; const { k, f } = drag, w = S.settings.water.oz, d = Math.floor((S.water[k] || 0) / w + 1e-6); drag = null; $("water")._h = ""; const v = (d + f) * w; if (Math.abs(v - (S.water[k] || 0)) > 0.01) setWater(k, v, "Water: " + N(+v.toFixed(1)) + " oz today"); else live(); });
$("water").addEventListener("pointercancel", () => { drag = null; $("water")._h = ""; live(); });
$("water").addEventListener("keydown", (e) => { const x = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key]; if (x && e.target.closest(".act")) { e.preventDefault(); A.water({ x }); $("water").querySelector(".act").focus(); } });

function show(t) { if (tab === "more" && t !== "more") $("more").innerHTML = ""; tab = t; for (const s of ["today", "history", "more"]) $("p-" + s).hidden = s !== t; for (const b of document.querySelectorAll("nav button")) b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); draw(); scrollTo(0, 0); }
function draw() {
  live(); if (tab === "history") hist(); if (tab === "more") more();
  $("empty").hidden = !ready || S.entries.length > 0 || !$("install").hidden; if (!S.entries.length) put($("empty"), `<b>Have a backup file?</b><br>Load it to bring in your history.<button data-a="restore">Load my history</button>`);
}
function tip() {
  const app = matchMedia("(display-mode: standalone)").matches || navigator.standalone; let off; try { off = localStorage.getItem("recovery.tip"); } catch {}
  $("install").hidden = !!(app || off); put($("install"), `<b>Add this to your Home Screen first.</b><br>In Safari, tap Share, then Add to Home Screen. Open it from there and log only there. Safari keeps a separate log, and can clear it.<button data-a="hideTip">Got it</button>`);
}
/* Time is always worked out from saved timestamps, so sleep or a closed app can't throw it off. */
setInterval(() => document.hidden || live(), 1000);
for (const [t, ev] of [[document, "visibilitychange"], [window, "pageshow"], [window, "focus"]]) t.addEventListener(ev, () => document.hidden || live());
matchMedia("(prefers-color-scheme: light)").addEventListener("change", theme);
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { const n = parse(e.newValue); if (n && n.rev > S.rev) { S = n; try { undo = JSON.parse(localStorage.getItem(UKEY)) || []; } catch {} draw(); } } });
(async () => {
  shells(); tip(); show("today"); let a = null, b = null;
  try { a = parse(localStorage.getItem(KEY)); undo = JSON.parse(localStorage.getItem(UKEY)) || []; if (!Array.isArray(undo)) undo = []; } catch {}
  try { b = parse(await Promise.race([idbDo("readonly", (s) => s.get("log")), new Promise((r) => setTimeout(r, 3000))])); } catch {}
  S = a && b ? (b.rev > a.rev ? b : a) : a || b || S; ready = true; theme(); draw();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
})();
