/* Time and safety logic. No screen code here, so it can be tested on its own (tests/run.js). */
(function (g) {
  "use strict";
  const H = 36e5, D = 24 * H, MIN = 6e4;
  const APAP_OTC = 3000, APAP_MAX = 4000;
  const MEDS = {
    tylenol: { name: "Tylenol", generic: "acetaminophen", quick: [[325, "1 × 325"], [500, "1 × 500"], [650, "2 × 325"], [825, "325 + 500"], [975, "3 × 325"], [1000, "2 × 500"]], single: 1000 },
    oxycodone: { name: "Oxycodone", generic: "immediate release", quick: [[5, ""], [10, ""]], single: 10 },
    advil: { name: "Advil", generic: "ibuprofen", quick: [[200, "1 × 200"]], single: 400 }
  };
  const TYPES = ["med", "dulc", "pain", "bm", "sitz", "note"];
  const defaults = () => ({
    theme: "dark", surgery: "",
    tylenol: { marks: [6], limit: 4000 },
    oxycodone: { marks5: [4, 6], marks10: [6, 8], limit: 20, apapPer5: null },
    advil: { marks: [4, 6], limit: 1200 },
    dulc: { target: 3, unit: "tablets", strength: "", form: "" },
    water: { goal: 3, oz: 16 },
    pills: { filled: null, count: null }
  });
  /* Names people type under "Other medicine". Not complete, so the "Can make you drowsy" box still matters. */
  const RX_SEDATING = /seroquel|quetiapine|benadryl|diphenhydramine|zzzquil|unisom|doxylamine|nyquil|trazodone|hydroxyzine|vistaril|atarax|xanax|alprazolam|ativan|lorazepam|klonopin|clonazepam|valium|diazepam|temazepam|restoril|ambien|zolpidem|lunesta|eszopiclone|sonata|zaleplon|gabapentin|neurontin|pregabalin|lyrica|flexeril|cyclobenzaprine|robaxin|methocarbamol|\bsoma\b|carisoprodol|skelaxin|metaxalone|zanaflex|tizanidine|baclofen|tramadol|ultram|ultracet|codeine|hydrocodone|norco|vicodin|lortab|morphine|ms contin|oxycodone|oxycontin|roxicodone|percocet|roxicet|endocet|dilaudid|hydromorphone|fentanyl|methadone|suboxone|buprenorphine|tapentadol|nucynta|demerol|meperidine|butalbital|fioricet|phenobarbital|olanzapine|zyprexa|risperidone|risperdal|amitriptyline|elavil|doxepin|mirtazapine|remeron|promethazine|phenergan|dramamine|dimenhydrinate|meclizine|melatonin|cannabis|marijuana|\bthc\b|edible|kratom|alcohol|\bwine\b|\bbeer\b|liquor|\bpm\b/i;
  const RX_APAP = /percocet|norco|vicodin|lortab|roxicet|endocet|ultracet|fioricet|nyquil|dayquil|theraflu|excedrin|midol|acetaminophen|paracetamol|apap|tylenol|5\/325/i;
  const RX_NSAID = /advil|motrin|ibuprofen|aleve|naproxen|naprosyn|aspirin|ecotrin|alka-?seltzer|bc powder|goody|meloxicam|mobic|toradol|ketorolac|celebrex|celecoxib|diclofenac|voltaren|nabumetone|etodolac|excedrin|indomethacin/i;
  const RX_CARD = /^\s*(extra strength\s+)?(tylenol|acetaminophen|oxycodone|roxicodone|advil|ibuprofen|motrin)\b(?!.*\bpm\b)/i;

  const pad = (n) => String(n).padStart(2, "0");
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const num = (x, lo, hi, d) => { const n = typeof x === "number" ? x : parseFloat(x); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
  const str = (x, n) => (typeof x === "string" ? x.slice(0, n) : "");

  /* Anything loaded or restored goes through here, so a bad file can't break the app. */
  function clean(raw) {
    const s = defaults(), r = raw && typeof raw === "object" ? raw : {}, a = r.settings || {};
    s.theme = ["dark", "light", "auto"].includes(a.theme) ? a.theme : "dark";
    s.surgery = /^\d{4}-\d\d-\d\d$/.test(a.surgery) ? a.surgery : "";
    const pair = (v, d) => { if (!Array.isArray(v) || v.length !== d.length) return d; const o = v.map((x, i) => num(x, 1, 48, d[i])); return o.length === 2 && o[1] < o[0] ? d : o; };
    const T = a.tylenol || {}, O = a.oxycodone || {}, A = a.advil || {}, L = a.dulc || {}, W = a.water || {};
    s.tylenol = { marks: pair(T.marks, [6]), limit: num(T.limit, 325, APAP_MAX, 4000) };
    s.oxycodone = { marks5: pair(O.marks5, [4, 6]), marks10: pair(O.marks10, [6, 8]), limit: num(O.limit, 5, 400, 20), apapPer5: O.apapPer5 === null || O.apapPer5 === undefined ? null : num(O.apapPer5, 0, 500, null) };
    s.advil = { marks: pair(A.marks, [4, 6]), limit: num(A.limit, 200, 3200, 1200) };
    s.dulc = { target: Math.round(num(L.target, 1, 10, 3)), unit: L.unit === "times" ? "times" : "tablets", strength: str(L.strength, 40), form: str(L.form, 60) };
    s.water = { goal: Math.round(num(W.goal, 1, 12, 3)), oz: num(W.oz, 4, 64, 16) };
    const P = a.pills || {}, K = P.count || {}, cn = num(K.n, 0, 1000, null), ca = num(K.at, 1e12, 4e12, 0);
    s.pills = { filled: num(P.filled, 1, 1000, null), count: cn != null && ca ? { n: cn, at: ca } : null };
    const seen = new Set(), entries = [];
    for (const e of Array.isArray(r.entries) ? r.entries : []) {
      if (!e || !TYPES.includes(e.type)) continue;
      const at = num(e.at, 1e12, 4e12, 0); if (!at) continue;
      let id = str(e.id, 60) || "x" + at + entries.length; while (seen.has(id)) id += "_"; seen.add(id);
      const o = { id, type: e.type, at, note: str(e.note, 500) };
      if (e.approx) o.approx = true;
      if (e.verify) o.verify = true;
      if (e.type === "med") {
        o.med = Object.hasOwn(MEDS, e.med) ? e.med : "other";
        o.mg = num(e.mg, 0.01, 10000, null);
        if (o.med === "other") { o.name = str(e.name, 60) || "Other medicine"; o.sedating = !!e.sedating; }
      } else if (e.type === "dulc") { o.qty = num(e.qty, 0.5, 20, 1); o.strength = str(e.strength, 40); o.form = str(e.form, 60); }
      else if (e.type === "pain") o.score = Math.round(num(e.score, 0, 10, 0));
      else if (e.type === "bm") { o.kind = str(e.kind, 20); o.blood = str(e.blood, 20); }
      entries.push(o);
    }
    entries.sort((x, y) => x.at - y.at);
    const water = {};
    for (const k of Object.keys(r.water || {})) if (/^\d{4}-\d\d-\d\d$/.test(k)) { const oz = num(r.water[k], 0, 1000, 0); if (oz) water[k] = oz; }
    const questions = (Array.isArray(r.questions) ? r.questions : []).slice(0, 100).filter((q) => q && str(q.text, 300).trim()).map((q, i) => ({ id: str(q.id, 60) || "q" + i, text: str(q.text, 300), done: !!q.done }));
    return { v: 1, rev: num(r.rev, 0, 1e15, 0), settings: s, entries, water, questions, backupAt: num(r.backupAt, 1e12, 4e12, 0) };
  }

  /* A plain list, one dose per line: "1/5/2030 9:30 AM  Tylenol 500 mg (note)". Reads only what it's sure of.
     Lines it can't read come back in bad, so the screen can show them instead of dropping them. */
  function parseList(text, now) {
    const entries = [], bad = [], seen = new Set(); let same = 0;
    for (const line of String(text).split(/\r?\n/).map((l) => l.replace(/[\u00a0\u202f]/g, " ").trim()).filter(Boolean)) {
      const m = line.match(/^[•*–-]?\s*(~?)\s*(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2}),?\s+(~?)(\d{1,2}):(\d{2})\s*([ap])\.?m\.?[\s,:–-]+(.+)$/i);
      if (!m) { bad.push(line); continue; }
      const y = +m[4] < 100 ? 2000 + +m[4] : +m[4], h = +m[6], d = new Date(y, m[2] - 1, +m[3], (h % 12) + (/p/i.test(m[8]) ? 12 : 0), +m[7]), at = +d;
      if (h < 1 || h > 12 || +m[7] > 59 || d.getMonth() !== m[2] - 1 || d.getDate() !== +m[3] || at < 1e12 || at > now + MIN) { bad.push(line); continue; }
      let rest = m[9], note = ""; const verify = /\[needs checking\]/i.test(rest); rest = rest.replace(/\s*\[needs checking\]/i, "");
      const p = rest.indexOf("("), q = rest.lastIndexOf(")"); if (p > 0 && q > p) { note = rest.slice(p + 1, q).trim(); rest = (rest.slice(0, p) + " " + rest.slice(q + 1)).trim(); }
      const a = rest.match(/^(.*?[a-z].*?)[\s,:]+(\d[\d,]*(?:\.\d+)?)\s*mg\b[.,;]?\s*(.*)$/i), name = (a ? a[1] : rest).trim().slice(0, 60), mg = a ? +a[2].replace(/,/g, "") : null;
      if (!/[a-z]/i.test(name) || (!a && /\d/.test(rest)) || (a && !(mg > 0 && mg <= 10000))) { bad.push(line); continue; }
      if (a && a[3]) note = [note, a[3]].filter(Boolean).join(". ");
      const med = /^(tylenol|acetaminophen)$/i.test(name) ? "tylenol" : /^(oxycodone|roxicodone)( ir)?$/i.test(name) ? "oxycodone" : /^(advil|ibuprofen|motrin)$/i.test(name) ? "advil" : "other";
      const e = { type: "med", med, mg, at, note: note.slice(0, 500) }; if (med === "other") { e.name = name; e.sedating = RX_SEDATING.test(name); }
      if (m[1] || m[5]) e.approx = true; if (verify || /hard to read|not sure|unsure|read as|verify/i.test(note)) e.verify = true;
      const k = doseKey(e); if (seen.has(k)) { same++; continue; } seen.add(k); e.id = "l-" + k; entries.push(e);
    }
    return { entries: entries.sort((x, y) => x.at - y.at), bad, same };
  }
  /* The same medicine, amount and minute is the same dose, however it got here. */
  const doseKey = (e) => (e.med === "other" ? "other-" + e.name.toLowerCase() : e.med) + "-" + (e.mg == null ? "x" : e.mg) + "-" + Math.floor(e.at / MIN);

  const doses = (S, med, skip) => S.entries.filter((e) => e.type === "med" && e.med === med && e.id !== skip);

  /* How far apart: oxycodone follows the strength. Pills taken close together count as one bigger dose,
     so two 5 mg pills an hour apart get the 10 mg spacing. An unknown amount gets the longer spacing. */
  function hoursFor(S, list, d) {
    const c = S.settings[d.med];
    if (d.med !== "oxycodone") return { hours: c.marks, combined: false };
    let sum = 0, unknown = false;
    for (const x of list) if (x.at <= d.at && x.at > d.at - c.marks5[0] * H) { if (x.mg == null) unknown = true; else sum += x.mg; }
    const big = unknown || sum > 5;
    return { hours: big ? c.marks10 : c.marks5, combined: big && d.mg != null && d.mg <= 5 };
  }
  /* The latest mark set by any dose in the past two days wins, so a smaller dose can't shorten the wait after a bigger one. */
  function marks(S, med, now, skip) {
    const list = doses(S, med, skip).filter((e) => e.at <= now), last = list[list.length - 1];
    if (!last) return null;
    const own = hoursFor(S, list, last), at = own.hours.map((h) => last.at + h * H);
    for (const d of list) if (d.at > last.at - 2 * D) hoursFor(S, list, d).hours.forEach((h, i) => { if (d.at + h * H > at[i]) at[i] = d.at + h * H; });
    return { last, hours: own.hours, combined: own.combined, at };
  }

  function amounts(S, med, skip) {
    const l = doses(S, med, skip).map((e) => ({ at: e.at, mg: e.mg }));
    const per = S.settings.oxycodone.apapPer5;
    if (med === "tylenol" && per > 0) for (const e of doses(S, "oxycodone", skip)) l.push({ at: e.at, mg: e.mg == null ? null : (e.mg / 5) * per, from: "oxycodone" });
    return l;
  }
  /* count is this medicine's own doses. mg can also hold acetaminophen that came inside oxycodone. */
  function rolling(S, med, t, skip) {
    let mg = 0, count = 0, unknown = 0;
    for (const e of amounts(S, med, skip)) if (e.at > t - D && e.at <= t) { if (!e.from) count++; if (e.mg == null) unknown++; else mg += e.mg; }
    return { mg, count, unknown };
  }
  /* Highest 24-hour total this dose would be part of, including doses logged after it. */
  function projected(S, med, mg, at, skip) {
    let top = rolling(S, med, at, skip).mg;
    for (const e of amounts(S, med, skip)) if (e.at > at && e.at < at + D) top = Math.max(top, rolling(S, med, e.at, skip).mg);
    return top + mg;
  }
  /* Doses with no amount within 24 hours of a time: any total there is a minimum. */
  const unknownNear = (S, med, at, skip) => amounts(S, med, skip).filter((e) => e.mg == null && Math.abs(e.at - at) < D).length;
  /* If mg now would pass the limit, when enough has rolled off. null means it fits now. */
  function fitsAt(S, med, mg, now) {
    const lim = S.settings[med].limit;
    if (rolling(S, med, now).mg + mg <= lim) return null;
    if (mg > lim) return Infinity;
    for (const t of amounts(S, med).map((e) => e.at + D).filter((t) => t > now).sort((a, b) => a - b)) if (rolling(S, med, t).mg + mg <= lim) return t;
    return Infinity;
  }
  const N = (x) => Number(x).toLocaleString("en-US");

  function sedatives(S, from, to, skip) { return S.entries.filter((e) => e.type === "med" && e.med === "other" && e.id !== skip && e.at > from && e.at <= to && (e.sedating || RX_SEDATING.test(e.name))); }
  function nsaids(S, from, to, skip) { return S.entries.filter((e) => e.type === "med" && e.med === "other" && e.id !== skip && e.at > from && e.at <= to && RX_NSAID.test(e.name)); }

  /* Reasons to stop and look before saving. Empty means save right away. */
  function checks(S, e, when) {
    const out = [], skip = e.id;
    if (e.type !== "med") return out;
    if (e.med === "other") {
      if (RX_CARD.test(e.name)) out.push("This medicine has its own card on Today. Log it there, or its timing and 24-hour total will be wrong.");
      if ((e.sedating || RX_SEDATING.test(e.name)) && doses(S, "oxycodone").some((o) => Math.abs(o.at - e.at) < D)) out.push(e.name + " can cause drowsiness, and there's oxycodone within 24 hours of it. Together they can slow breathing. Check with your surgeon or a pharmacist.");
      if (RX_APAP.test(e.name)) out.push(e.name + " may contain acetaminophen. This app won't add it to your Tylenol total, so check the label.");
      if (RX_NSAID.test(e.name) && doses(S, "advil").some((o) => Math.abs(o.at - e.at) < D)) out.push(e.name + " is in the same family as Advil. Don't combine them unless your clinician said to.");
      return out;
    }
    const M = MEDS[e.med], lim = S.settings[e.med].limit, list = doses(S, e.med, skip);
    const dup = list.find((o) => Math.abs(o.at - e.at) < 10 * MIN);
    if (dup) out.push("Possible duplicate: " + M.name + (dup.mg == null ? "" : " " + N(dup.mg) + " mg") + " is already logged at " + when(dup.at) + ".");
    const m = marks(S, e.med, e.at, skip);
    if (m && e.at < m.at[0]) out.push("The last " + M.name + " was at " + when(m.last.at) + ". The earliest mark is " + when(m.at[0]) + ".");
    const withNew = list.concat([e]).sort((a, b) => a.at - b.at), h = hoursFor(S, withNew, e).hours[0];
    const nx = list.find((o) => o.at > e.at && o.at < e.at + h * H);
    if (nx && nx !== dup) out.push("There's another " + M.name + " at " + when(nx.at) + ", less than " + h + " hours after this one.");
    if (e.mg == null) { out.push("There's no amount, so it won't count in your 24-hour total."); }
    else {
      if (e.mg > M.single) out.push(N(e.mg) + " mg is more than the largest single dose here (" + N(M.single) + " mg).");
      const p = projected(S, e.med, e.mg, e.at, skip);
      if (e.med === "tylenol" && p > APAP_MAX) out.push("This makes " + N(p) + " mg of acetaminophen in 24 hours, over the 4,000 mg adult maximum. If it's already been taken, call Poison Control: 1-800-222-1222.");
      else if (p > lim) out.push("This makes " + N(p) + " mg in 24 hours, over your " + N(lim) + " mg limit.");
      if (e.med === "oxycodone") {
        const per = S.settings.oxycodone.apapPer5;
        if (per > 0) { const q = projected(S, "tylenol", (e.mg / 5) * per, e.at, skip); if (q > S.settings.tylenol.limit) out.push("With the acetaminophen in this tablet, that's " + N(q) + " mg in 24 hours, over your " + N(S.settings.tylenol.limit) + " mg limit."); }
      }
    }
    if (e.med === "oxycodone") for (const x of sedatives(S, e.at - D, e.at + D)) { out.push(x.name + " was logged at " + when(x.at) + ". With oxycodone it can slow breathing. Check with your surgeon or a pharmacist."); break; }
    if (e.med === "advil") for (const x of nsaids(S, e.at - D, e.at + D)) { out.push(x.name + " was logged at " + when(x.at) + ". It's in the same family as Advil."); break; }
    return out;
  }
  /* Oxycodone pills that should be in the bottle, from the last count, or from a full bottle and every logged dose. */
  function pillsLeft(S, now) {
    const p = S.settings.pills, from = p.count ? p.count.n : p.filled; if (from == null) return null;
    let used = 0, unknown = 0;
    for (const e of doses(S, "oxycodone")) if (e.at <= now && (!p.count || e.at > p.count.at)) { if (e.mg == null) unknown++; else used += e.mg / 5; }
    return { left: from - used, unknown, counted: p.count ? p.count.at : 0 };
  }
  /* What needs saying right now, worst first. act is a button the screen can offer. */
  function attention(S, now, when) {
    const bad = [], warn = [], c = S.settings, add = (l, text, act, label) => l.push({ level: l === bad ? "bad" : "warn", text, act, label });
    const ty = rolling(S, "tylenol", now);
    if (ty.mg > APAP_MAX) add(bad, N(ty.mg) + " mg of acetaminophen in 24 hours, over the 4,000 mg maximum. Take no more, and call Poison Control now, even if you feel fine: 1-800-222-1222.");
    else if (ty.mg > c.tylenol.limit) add(bad, "Tylenol: " + N(ty.mg) + " mg in 24 hours, over your " + N(c.tylenol.limit) + " mg limit. Ask your surgeon or a pharmacist before any more.");
    for (const k of ["oxycodone", "advil"]) { const r = rolling(S, k, now); if (r.mg > c[k].limit) add(bad, MEDS[k].name + ": " + N(r.mg) + " mg in 24 hours, over your " + N(c[k].limit) + " mg limit. Ask your surgeon or a pharmacist before any more."); }
    const x = sedatives(S, now - D, now).pop(); if (x) add(bad, x.name + " at " + when(x.at) + ". With oxycodone it can slow your breathing. Ask your surgeon or a pharmacist before taking both.");
    const o = marks(S, "oxycodone", now); if (o && o.combined && now < o.at[1]) add(warn, "Your last oxycodone pills were close together, so they count as one bigger dose with the longer spacing.");
    if (o && c.oxycodone.apapPer5 == null) add(warn, "Does the oxycodone bottle say acetaminophen, APAP or 5/325? It changes your Tylenol total.", "apap", "Answer");
    const n = nsaids(S, now - D, now).pop(); if (n) add(warn, n.name + " at " + when(n.at) + " is in the same family as Advil. Don't combine them.");
    for (const k of Object.keys(MEDS)) { const u = rolling(S, k, now).unknown; if (u && k !== "tylenol" || u && doses(S, "tylenol").some((e) => e.mg == null && e.at > now - D && e.at <= now)) add(warn, MEDS[k].name + " has a dose with no amount, so the real 24-hour total is higher."); }
    const b = S.entries.filter((e) => e.type === "bm" && e.at <= now).pop(); if (b && now - b.at > 3 * D) add(warn, "No bowel movement logged in 3 days. If that's right, call your surgeon's office.");
    if (S.entries.some((e) => e.at > now + MIN)) add(warn, "An entry is in the future. Check this phone's clock.");
    return bad.concat(warn);
  }
  /* One calendar day of a medicine. inside is acetaminophen that came with oxycodone, already part of mg. */
  function dayOf(S, med, key) { const o = { mg: 0, count: 0, unknown: 0, inside: 0 }; for (const e of amounts(S, med)) if (dayKey(e.at) === key) { if (!e.from) o.count++; if (e.mg == null) o.unknown++; else { o.mg += e.mg; if (e.from) o.inside += e.mg; } } return o; }
  const painOn = (S, key) => { const l = S.entries.filter((e) => e.type === "pain" && dayKey(e.at) === key); return l.length ? l.reduce((n, e) => n + e.score, 0) / l.length : null; };
  const dulcOn = (S, key) => S.entries.filter((e) => e.type === "dulc" && dayKey(e.at) === key).reduce((n, e) => n + (S.settings.dulc.unit === "times" ? 1 : e.qty), 0);
  const postop = (surgery, now) => { if (!surgery) return null; const [y, m, d] = surgery.split("-").map(Number), n = new Date(now); return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(y, m - 1, d)) / D); };

  g.Core = { H, D, MIN, APAP_OTC, APAP_MAX, MEDS, defaults, clean, parseList, doseKey, dayKey, marks, rolling, projected, fitsAt, checks, sedatives, nsaids, pillsLeft, attention, dayOf, unknownNear, painOn, dulcOn, postop, N, RX_SEDATING };
  if (typeof module !== "undefined") module.exports = g.Core;
})(typeof self !== "undefined" ? self : globalThis);
