(function () {
  "use strict";
  var FORMS = window.FORMS, $ = function (id) { return document.getElementById(id); };

  // ---------------------------------------------------------------- helpers
  function h(tag, attrs) {
    var el = document.createElement(tag), i, k;
    for (k in attrs || {}) {
      if (k === "text") el.textContent = attrs[k];
      else if (k === "class") el.className = attrs[k];
      else if (attrs[k] !== false && attrs[k] != null) el.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return el;
  }
  function store(kind, key, val) {            // kind: localStorage / sessionStorage; never throws
    try {
      var s = window[kind];
      if (val === undefined) return s.getItem(key);
      if (val === null) s.removeItem(key); else s.setItem(key, val);
    } catch (e) { /* storage unavailable */ }
    if (kind === "localStorage") touch(key);
    return null;
  }
  function sha256(str) {
    var K = sha256.K;
    if (!K) {
      K = sha256.K = [];
      for (var n = 2; K.length < 64; n++) {
        var prime = true;
        for (var d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
        if (prime) K.push(((Math.cbrt(n) % 1) * 4294967296) >>> 0);
      }
    }
    var bytes = new TextEncoder().encode(str), l = bytes.length, nb = ((l + 8) >> 6) + 1;
    var m = new Uint8Array(nb * 64), dv = new DataView(m.buffer), w = new Uint32Array(64);
    m.set(bytes); m[l] = 0x80; dv.setUint32(nb * 64 - 4, l * 8);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var i = 0; i < nb; i++) {
      var t;
      for (t = 0; t < 16; t++) w[t] = dv.getUint32(i * 64 + t * 4);
      for (t = 16; t < 64; t++) {
        var s0 = rr(w[t - 15], 7) ^ rr(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = rr(w[t - 2], 17) ^ rr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], dd = H[3], e = H[4], f = H[5], g = H[6], hh = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
        hh = g; g = f; f = e; e = (dd + t1) >>> 0; dd = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + dd) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + hh) >>> 0;
    }
    return H.map(function (x) { return ("00000000" + x.toString(16)).slice(-8); }).join("");
  }
  function pwSteps(pass, salt, n) {
    var x = sha256(salt + ":" + pass);
    for (var i = 0; i < n; i++) x = sha256(x + salt);
    return x;
  }
  function pwHash(pass, salt) { return pwSteps(pass, salt, 3000); }
  function newSalt() {
    var a = new Uint8Array(12);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 12; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }
  window.__maTest = { sha256: sha256, pwHash: pwHash };

  // one drawn icon set for every condition: navy line work with a single red accent, so the tiles match on every device
  var ICONS = (function () {
    var R = ' fill="var(--brand)" stroke="none"', RS = ' stroke="var(--brand)"';
    var DROP = "c2.2 3 3.5 4.6 3.5 6.5a3.5 3.5 0 0 1-7 0c0-1.9 1.3-3.5 3.5-6.5z", FLAME = "c3 3 4.2 5 4.2 7.2a4.2 4.2 0 0 1-8.4 0c0-1.6.8-2.7 1.9-3.7.2 1.2.8 1.9 1.5 1.9.3-1.6-.4-3.4.8-5.4z";
    var dots = function (pts, r, attr) { return pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (r || 1.5) + '"' + (attr || R) + '/>'; }).join(""); };
    var face = '<circle cx="16" cy="16" r="11.5"/><path d="M11.5 13.2v.3M20.5 13.2v.3"/>';
    var eye = '<path d="M3 16c3.6-5.6 8-8.4 13-8.4S25.400 10.400 29 16c-3.6 5.600-8 8.400-13 8.400S6.600 21.600 3 16z"/>';
    var I = {
      "Allergies": [0, 72, 144, 216, 288].map(function (d) { var a = (d - 90) * Math.PI / 180; return '<circle cx="' + (15 + 5.2 * Math.cos(a)).toFixed(1) + '" cy="' + (13 + 5.2 * Math.sin(a)).toFixed(1) + '" r="3.300"/>'; }).join("") + '<circle cx="15" cy="13" r="2.4"' + R + '/><path d="M15 21.500V29"/>' + dots([[26, 6], [28.500, 14], [25, 22]], 1.300),
      "Oral Thrush": '<path d="M4 13c3.500-3.500 7.500-5 12-5s8.500 1.500 12 5c-2 7-6 11-12 11S6 20 4 13z"/><path d="M10 15.500c0 4.500 2.500 7 6 7s6-2.500 6-7z"' + R + '/>' + dots([[13.500, 17.500], [17.500, 19.500], [18.500, 16.800]], 1, ' fill="var(--surface)" stroke="none"'),
      "Eye Infections": eye + '<circle cx="16" cy="16" r="4.600"' + R + '/><circle cx="16" cy="16" r="1.600" fill="var(--surface)" stroke="none"/>',
      "Dry Eye": '<path d="M3 13c3.500-5 7.800-7.400 13-7.400S25.500 8 29 13c-3.500 5-7.800 7.400-13 7.400S6.500 18 3 13z"/><circle cx="16" cy="13" r="3.600"/><path d="M16 22.500' + DROP + '"' + R + '/>',
      "Hemorrhoids": '<ellipse cx="16" cy="17" rx="12.500" ry="8"/><ellipse cx="16" cy="16" rx="4.600" ry="2.600"' + RS + '/><path d="M5.500 21.500c3 3.500 18 3.500 21 0"/>',
      "Jock Itch": '<path d="M6 7h20l2 18h-9l-3-10-3 10H4z"/><path d="M6.300 11h19.400"/>' + dots([[13.500, 15], [18.500, 15], [16, 12.800]], 1.300),
      "Impetigo": face + '<path d="M12 20.500c2.400 1.600 5.600 1.600 8 0"/>' + dots([[20.500, 22.500], [23, 20], [22.800, 23.800], [19, 24.800]], 1.500),
      "Cold Sores": '<path d="M4 16c4-5.500 7.500-6.500 10-4.500 1.200 1 2.800 1 4 0 2.500-2 6-1 10 4.500-4 5.500-8 8-12 8S8 21.500 4 16z"/><path d="M4 16c6 2.200 18 2.200 24 0"/><circle cx="25.500" cy="10.500" r="2.800"' + R + '/>',
      "Canker Sores": '<ellipse cx="16" cy="16" rx="11.500" ry="10.500"/><ellipse cx="16" cy="15.500" rx="6" ry="5"/><circle cx="22" cy="22" r="2.300"' + R + '/><circle cx="22" cy="22" r="4.300"' + RS + ' stroke-dasharray="1.500 2.200"/>',
      "Diaper Rash": '<path d="M4 9h24v5c0 7.500-5 12.500-12 12.500S4 21.500 4 14z"/><path d="M4 14c3 0 5.500 2.500 6 6M28 14c-3 0-5.500 2.500-6 6"/>' + dots([[14, 14], [18.500, 15.500], [15.500, 19]], 1.400),
      "Dandruff": '<circle cx="16" cy="10.500" r="6"/><path d="M4.500 28.500c0-6 5-9.500 11.500-9.500s11.500 3.500 11.500 9.500"/>' + dots([[6.500, 9], [25.500, 8], [5, 16], [27, 15.500], [9, 4.500], [23, 3.800]], 1.200),
      "Head Lice": '<rect x="4" y="6" width="24" height="7.500" rx="2.500"/><path d="M7 13.500V26M10.600 13.500V26M14.200 13.500V26M17.800 13.500V26M21.400 13.500V26M25 13.500V26"/><ellipse cx="12.400" cy="20" rx="1.700" ry="2.300"' + R + '/><ellipse cx="19.600" cy="23" rx="1.700" ry="2.300"' + R + '/>',
      "Acne": face + '<path d="M12.500 21c2 1.300 5 1.300 7 0"/>' + dots([[9.500, 17.500], [22.500, 17], [16, 8.800], [21.500, 9.800], [8.800, 11.500]], 1.400),
      "Urinary Tract Infections": '<path d="M10 3.500c0 3 .5 5 2 6.500M22 3.500c0 3-.5 5-2 6.500"/><path d="M16 9c5.500 0 9.500 3.500 9.500 8.500S21.500 26 16 26s-9.500-3.500-9.500-8.500S10.500 9 16 9z"/><path d="M16 26v3.500"/><path d="M16 12.800' + FLAME + '"' + R + '/>',
      "Ringworm": '<rect x="4" y="4" width="24" height="24" rx="7"/><circle cx="16" cy="16" r="6.500"' + RS + ' stroke-width="3"/>',
      "Warts": '<path d="M11 28V9.500a4.500 4.500 0 0 1 9 0V28"/><path d="M13 7.500h5M11 17h2.500M11 20h2.500"/><circle cx="21.500" cy="16" r="3.200"' + R + '/>',
      "Tick Bites": '<path d="M10.500 15l-5-3.500M10 18.500H4M10.500 22l-5 3.500M21.500 15l5-3.500M22 18.500h6M21.500 22l5 3.500M13.500 11.500l-2-4M18.500 11.500l2-4"/><ellipse cx="16" cy="19" rx="6" ry="7"' + R + '/><circle cx="16" cy="10.500" r="2.300"/>',
      "Calluses & Corns": '<path d="M16 11c4 0 6.500 3 6.500 7.500 0 3-1 4.500-1.500 7-.4 2-1.800 3.500-4 3.500s-3.600-1.500-4.200-3.500c-.8-2.600-3.300-4-3.300-7.500 0-4 2.500-7 6.500-7z"/>' + dots([[9.500, 7.500], [13, 5], [17, 4.200], [20.800, 5.300], [23.800, 8]], 1.600, "") + '<circle cx="15.500" cy="16.500" r="2.600"' + R + '/>',
      "Mild Headache": '<circle cx="15" cy="18.500" r="9.500"/><path d="M11 17v.3M19 17v.3M11.500 23c2-1.200 5-1.200 7 0"/><path d="M24.500 2.500l-3 4.500h3.500l-3 4.500M7 2.500l2 3.500H6.500l2 3.500"' + RS + '/>',
      "Nasal Congestion": '<path d="M17.500 3c.5 6.500-6.500 11.500-6.500 16.500 0 3 2.800 4.300 5 3.200 1.800 1.600 6 1.300 6-2.200 0-2-1.500-3.500-1.500-5.500"/><path d="M13.500 25c1.300 1.700 2.100 2.700 2.100 3.800a2.100 2.100 0 0 1-4.200 0c0-1.100.8-2.100 2.100-3.800z"' + R + '/>',
      "Yeast Infection": '<circle cx="16" cy="11.500" r="7.500"/><path d="M16 19v10M11.500 24.500h9"/><circle cx="16" cy="11.500" r="3"' + R + '/>',
      "Insect Bites & Hives": '<ellipse cx="11.500" cy="10" rx="4" ry="5.500" transform="rotate(-25 11.500 10)"/><ellipse cx="19.500" cy="10" rx="4" ry="5.500" transform="rotate(25 19.500 10)"/><ellipse cx="15.500" cy="20" rx="8" ry="6"/><path d="M12.500 14.800v10.400M18 14.500v11"/><path d="M23.200 18.500l5.800 1.500-5.800 1.500z"' + R + '/>',
      "Threadworms / Pinworms": '<path d="M4 12c4-7 7 7 11 0s7 7 11 0"/><path d="M5 22c4-7 7 7 11 0s7 7 11 0"' + RS + ' stroke-width="3"/><circle cx="27.500" cy="21.200" r=".8" fill="var(--surface)" stroke="none"/>',
      "Nausea in Pregnancy": '<circle cx="12" cy="6.500" r="3.500"/><path d="M10 12.500v16.500h6"/><path d="M12.500 12c7 0 12 3.500 12 9s-4 8-8.500 8"/><path d="M17 17.500c1-1.500 3.200-.800 3.200 1 0 1.800-3.200 3.800-3.200 3.800s-3.200-2-3.200-3.800c0-1.800 2.200-2.500 3.200-1z"' + R + '/>',
      "Menstrual Cramps": '<rect x="4.500" y="6.500" width="23" height="21" rx="3.500"/><path d="M4.500 12.500h23M10.500 4v5M21.500 4v5"/><path d="M16 15.500' + DROP + '"' + R + '/>',
      "Skin Irritations (Dermatitis)": '<path d="M3 20c0-6 4-9 9-9h17v13H10c-4 0-7-1.500-7-4z"/><path d="M29 11v13"/><circle cx="14" cy="17.500" r="3"' + R + '/><circle cx="18.500" cy="16" r="2.300"' + R + '/><circle cx="17.500" cy="19.800" r="1.800"' + R + '/><circle cx="22.800" cy="18.800" r="1.200"' + R + '/>',
      "Strains & Sprains": '<path d="M12 3v15l-2.500 5.500c-.9 2 .5 4.500 3 4.500h13c1.700 0 3-1.300 3-3 0-2-1.800-3.300-4-3.800L20 20V3"/><path d="M12 13.500l8 4M12 17.500l8-4M10.300 21.500l9.700-3.500"' + RS + ' stroke-width="2.200"/>',
      "Acid Reflux, Heartburn": '<path d="M12 3v8c0 2-1.500 3.200-3 4.700C7.200 17.500 6 19.500 6 22c0 4 3.500 6.500 8.500 6.500 7 0 11.500-4 11.500-10 0-3.200-2-5.500-5-5.500-2.500 0-3.800 1.500-5.500 2"/><path d="M15 16' + FLAME + '"' + R + '/>',
      "Flu (Oseltamivir)": '<path d="M13.500 19V6.500a2.500 2.500 0 0 1 5 0V19"/><circle cx="16" cy="23.500" r="5"' + R + '/><path d="M16 21V11"' + RS + ' stroke-width="2.200"/><path d="M22 8h3M22 12h3M22 16h3"/>'
    }, out = {};
    Object.keys(I).forEach(function (k) {
      out[k] = '<svg viewBox="0 0 32 32" width="36" height="36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">' + I[k] + '</svg>';
    });
    return out;
  })();
  FORMS.tiles.forEach(function (t) { if (ICONS[t.label]) t.icon = ICONS[t.label]; });
  function setIcon(el, icon) { if (String(icon).indexOf("<svg") === 0) el.innerHTML = icon; else el.textContent = icon; return el; }

  // every condition's rationale has an "Other" line with a blank; forms whose template has none get one here.
  // It prints in the assessment notes and the doctor letter, since the template page has no line for it.
  FORMS.tiles.forEach(function (t) {
    if (t.own) return;
    var bs = t.blocks, start = -1, end = -1, i, inRat = false, first = -1;
    for (i = 0; i < bs.length; i++) {
      if (bs[i].k === "bar") { inRat = /rationale/i.test(bs[i].t); if (inRat && first < 0) first = i; continue; }
      if (inRat && bs[i].k === "sub" && /presents with/i.test(bs[i].t)) { start = i; break; }
    }
    if (start < 0) start = first;
    if (start < 0) return;
    for (i = start + 1; i < bs.length && bs[i].k !== "sub" && bs[i].k !== "bar" && bs[i].k !== "gap"; i++) end = i;
    if (end < 0) end = start;
    var has = false;
    for (i = start + 1; i <= end; i++) {
      var its = bs[i].k === "cols" ? [].concat.apply([], bs[i].c) : [bs[i]];
      its.forEach(function (it) { if (/^other\b/i.test(it.t || "")) has = true; });
    }
    if (!has) bs.splice(end + 1, 0, { k: "item", t: "Other: {b:fill}", n: "x_other_sym", l: 0, b: 0, x: 1 });
  });

  // non-prescription treatment lines fill the medication order too: each ticked line becomes a row, worked out from the form's own wording
  var AGE_PRE = /^(?:adults?|children|child|infants?|sustained-release|[\u2265\u2264<>]\s*\d)[^:]*:\s*/i;
  function otcEntry(it, parent) {
    var t = String(it.t).replace(/\s+/g, " ").trim(), name = "", dir = "", qty = "", blank = "", m;
    if (/^other\b/i.test(t) || /:$/.test(t)) return null;
    if ((m = /^(.*?)\s*\{b(?::\w+)?\}\s*(g\.?)?\s*(.+)$/.exec(t))) { name = m[1]; qty = "{b}" + (m[2] ? " g" : ""); dir = m[3]; blank = it.n + "_b"; }
    else if (it.l && parent) {
      name = parent.replace(/:$/, "").trim(); dir = t;
      if (AGE_PRE.test(dir)) dir = dir.replace(AGE_PRE, "");
      else if ((m = /^([^:]{3,60}):\s+(.+)$/.exec(dir))) { name = m[1]; dir = m[2]; }
      if (dir.toLowerCase().indexOf(name.toLowerCase() + " ") === 0) dir = dir.slice(name.length + 1);
    }
    else if ((m = /^(.*?):\s+(.+)$/.exec(t))) { name = m[1]; dir = m[2].replace(AGE_PRE, ""); }
    else if ((m = /^(.*?)\s+(?=(?:\d|Apply\b|Insert\b|Use\b))(.+)$/.exec(t))) { name = m[1]; dir = m[2]; }
    else return null;
    name = name.trim(); dir = dir.trim();
    if (!name || !dir) return null;
    return [name, "", dir.charAt(0).toUpperCase() + dir.slice(1), qty, blank];
  }
  FORMS.tiles.forEach(function (t) {
    if (t.own) return;
    var bar = "", sub = "", parent = "", bs = t.blocks;
    t.blur = t.blur || {};
    bs.forEach(function (b, i) {
      if (b.k === "bar") { bar = b.t; sub = ""; parent = ""; return; }
      if (b.k === "sub") { sub = b.t; parent = ""; return; }
      if (b.k !== "item" || !b.n) return;
      if (!b.l) parent = bs[i + 1] && bs[i + 1].k === "item" && bs[i + 1].l ? b.t : "";
      if (!(/\botc\b/i.test(bar) || /^otc\b/i.test(sub)) || t.meds[b.n]) return;
      if (!b.l && parent) return;                 // a heading for the lines under it
      var e = otcEntry(b, b.l ? parent : "");
      if (e) { t.meds[b.n] = e; if (e[4]) t.blur[e[4]] = b.n; }
    });
  });

  // ---------------------------------------------------------------- version and what changed
  var VERSION = "2.4", VERSION_DATE = "30 Dec 2026";
  var CHANGES = [
    "Sign-ins are now checked online. The administrator creates temporary (7 days unless changed) or permanent accounts on the Users screen and can switch one off at any moment; those accounts cannot create accounts.",
    "Everything the pharmacy shares is the same on every computer: pharmacy details, the pharmacist list, saved doctors, follow-up reminders and the Activity counts. Patient details are still never sent or saved.",
    "Each account is tied to one pharmacy. Its name, address, phone and fax are set by the administrator and cannot be changed by the account.",
    "The pharmacy's details are printed at the top of the form pages and at the foot of every page of every document.",
    "The assessment and prescription pages have a cleaner look: tinted headings, a pharmacy letterhead, filled tick boxes and answers in ink blue.","Quick check: confirm the patient qualifies before filling in the form.",
    "The outcome follows from the form: a prescription, self-care only, or a referral, each with its own paperwork.",
    "Referral note for the patient to take to a doctor, clinic or emergency department.",
    "Allergies now need an answer on every form, and a prescription that may clash with an allergy is flagged.",
    "A progress bar shows what is still missing before you download.",
    "A half-filled form survives an interruption for up to an hour, in this tab only.",
    "Search on the home screen.",
    "Pharmacy setup, an activity dashboard with no patient details, follow-up reminders and a quick guide.",
    "The pharmacy's name, address, phone and fax head every letter and patient sheet, and patient directions are written out in plain words."];

  // ---------------------------------------------------------------- lists kept on this device (never patient records)
  function loadList(key) { var l; try { l = JSON.parse(store("localStorage", key) || "[]"); } catch (e) { l = []; } return Array.isArray(l) ? l : []; }
  function saveList(key, l) { store("localStorage", key, JSON.stringify(l)); }
  function addDays(iso, n) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso), d = new Date(+m[1], m[2] - 1, +m[3] + n);
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function weekStart(iso) {                    // the Monday of that week
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return "";
    var d = new Date(+m[1], m[2] - 1, +m[3]); return addDays(iso, -((d.getDay() + 6) % 7));
  }
  function niceDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return iso || "";
    return new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  }
  async function copyText(text, btn) {
    var done = function (ok) { if (btn) { var t = btn.textContent; btn.textContent = ok ? "Copied" : "Could not copy"; setTimeout(function () { btn.textContent = t; }, 1600); } };
    try { await navigator.clipboard.writeText(text); done(true); } catch (e) { done(false); }
  }

  // ---- this pharmacy: its address, numbers and pharmacists, entered once on the setup screen and kept on this device
  var SEED = { name: "Costco Pharmacy", named: true, address: "55 New Huntington Road", phone: "(289) 459-0931", fax: "(416) 572-5896",
    staff: [] };
  var site = { name: "", address: "", phone: "", fax: "", staff: [] }, STAFF = [];
  function loadSite() {
    var st = null, had = false, i;
    try { st = JSON.parse(store("localStorage", "ma_site") || "null"); } catch (e) { st = null; }
    if (!st) {                                 // a device already in use at the first pharmacy keeps its details
      try { for (i = 0; i < window.localStorage.length; i++) if (/^ma_(profile_|doctors|usual_|prescriber)/.test(window.localStorage.key(i))) had = true; } catch (e) { had = false; }
      if (had) { st = JSON.parse(JSON.stringify(SEED)); store("localStorage", "ma_site", JSON.stringify(st)); }
    }
    if (!st || typeof st !== "object") st = { name: "", address: "", phone: "", fax: "", staff: [] };
    if (!Array.isArray(st.staff)) st.staff = [];
    if (!st.named && !trim(st.name) && /^55 new huntington/i.test(trim(st.address))) { st.name = "Costco Pharmacy"; st.named = true; store("localStorage", "ma_site", JSON.stringify(st)); }
    return st;
  }
  function refreshSite() {
    site = loadSite(); if (acct) site.locked = true;   // an issued account cannot edit its pharmacy's details
    STAFF = site.staff.filter(function (x) { return x && trim(x.name); }).map(function (x) { return [trim(x.name), trim(x.ocp)]; });
  }
  function siteReady() { return !!(trim(site.address) || trim(site.phone)); }

  // ---------------------------------------------------------------- capabilities
  var use = function (name) { return window.claude && window.claude.use ? window.claude.use(name).catch(function () { return null; }) : Promise.resolve(null); };
  var dlP = use("downloads");
  function within(p, ms) {
    return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(null); }, ms); })]);
  }

  // ---------------------------------------------------------------- sign-in
  var OLD_ADMIN = "sa";                      // the earlier administrator name: its saved details carry over, its open sessions end
  var user = null, acct = null, token = null, me = null;   // acct: the signed-in account when it is not the administrator
  var adminMode = false;                     // set from the database at sign-in, never from the username
  function isAdmin() { return adminMode; }
  function userId(name) { return name.trim().toLowerCase(); }
  var NAME_OK = /^[a-z0-9_.-]{2,24}$/;

  // ---- the site's database: sign-ins and what a pharmacy shares between its computers. No patient details are ever sent to it.
  var SB = { url: "https://kqceomlbbuttguxwsytj.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtxY2VvbWxiYnV0dGd1eHdzeXRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1NzExMDAsImV4cCI6MjExNDE0NzEwMH0.fscnHxhJqr7xDhPeKjVmQOWlvdBNPqUdjLX5GVqncts" };
  async function api(fn, args) {               // { data } or { err }: offline, server, or a reason the database gave (signed_out, off, ended, not_admin)
    var ctl = typeof AbortController === "function" ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    try {
      var r = await fetch(SB.url + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: SB.key, Authorization: "Bearer " + SB.key, "Content-Type": "application/json" },
        body: JSON.stringify(args || {}), signal: ctl ? ctl.signal : undefined });
      var j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (!r.ok) { var m = /ma:(\w+)/.exec((j && j.message) || ""); return { err: m ? m[1] : "server" }; }
      return { data: j };
    } catch (e) { return { err: "offline" }; }
    finally { clearTimeout(t); }
  }
  // the password itself never leaves the browser: what is sent is a one-way scramble of it
  function secretFor(name, pass) { return pwHash(pass, sha256("ma-forms:" + userId(name)).slice(0, 24)); }
  function fullDate(ms) { return new Date(ms).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" }); }
  function daysLeft(a) { return Math.max(0, Math.floor((a.exp - Date.now()) / 864e5)); }
  var WHY = { off: "This account has been switched off by the administrator.", signed_out: "You were signed out. Sign in again.", not_admin: "You were signed out. Sign in again." };
  function whyMsg(code, exp) { return code === "ended" ? "This temporary access " + (exp ? "ended on " + fullDate(exp) : "has ended") + ". Ask the administrator for a new one." : WHY[code] || ""; }
  function setMe(m) {
    me = m; user = m.username; adminMode = m.role === "admin";
    acct = m.role === "admin" ? null : { u: m.username, ph: m.pharmacy || {}, exp: m.exp || 0 };
    store("sessionStorage", "ma_user", user); store("sessionStorage", "ma_me", JSON.stringify(m)); store("sessionStorage", "ma_token", token);
  }

  async function signIn(name, pass) {
    name = name.trim();
    if (!name || !pass) return "Enter your username and password.";
    if (!NAME_OK.test(userId(name))) return "Wrong username or password.";
    var r = await api("ma_sign_in", { p_username: name, p_secret: secretFor(name, pass) }), d = r.data;
    if (r.err || !d) {
      // no connection: an administrator who has signed in on this computer before can still work on it alone
      var off = obj(rawGet("ma_offline"));
      if (off.u === userId(name) && off.s && pwHash(pass, off.s) === off.h) {
        user = name; adminMode = true; acct = null; token = null; me = null; store("sessionStorage", "ma_user", user); store("sessionStorage", "ma_offadmin", "1"); return "";
      }
      return "The sign-in service can't be reached. Check the internet connection and try again.";
    }
    if (d.error) return d.error === "locked" ? "Too many wrong tries. Wait 15 minutes and try again." : whyMsg(d.error, d.exp) || "Wrong username or password.";
    token = d.token; setMe(d.me); store("sessionStorage", "ma_offadmin", null);
    if (adminMode) keepOffline(name, pass);
    return "";
  }
  function keepOffline(name, pass) { var sl = newSalt(); rawSet("ma_offline", JSON.stringify({ u: userId(name), s: sl, h: pwHash(pass, sl) })); }
  function signOut(msg) {
    if (token) api("ma_sign_out", { p_token: token });
    clearDraft(); clearTimeout(pushT); user = null; adminMode = false; acct = null; token = null; me = null; store("sessionStorage", "ma_offadmin", null); synced = {}; dirty = {}; tile = null; values = {};
    store("sessionStorage", "ma_user", null); store("sessionStorage", "ma_me", null); store("sessionStorage", "ma_token", null); refreshSite();
    $("loginErr").textContent = msg || ""; show("login");
  }
  function stillAllowed() {                    // a temporary account stops on its end date even in an open tab
    if (!user) return false;
    if (acct && acct.exp && Date.now() > acct.exp) { signOut(whyMsg("ended", acct.exp)); return false; }
    return true;
  }
  function authFail(err) { if (WHY[err] || err === "ended") { signOut(whyMsg(err, acct && acct.exp)); return true; } return false; }

  // ---- sharing between computers. The lists below live in this browser as before; every saved change is sent on, and each
  // sign-in, return to the home screen or return to the tab brings in what other computers changed.
  var LISTS = { ma_doctors: "doctors", ma_followups: "followups", ma_log: "activity" };
  var synced = {}, dirty = {}, pushT = null, pushing = Promise.resolve(), lastPull = 0;
  function rawGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function rawSet(k, v) { try { if (v == null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function arr(json) { var a; try { a = JSON.parse(json || "[]"); } catch (e) { a = []; } return Array.isArray(a) ? a : []; }
  function obj(json) { var o; try { o = JSON.parse(json || "null"); } catch (e) { o = null; } return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
  function canon(v) {                          // the same text for the same item whatever order its fields come back in
    if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + canon(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function quick(str) {                        // a short fingerprint of an item (not for security)
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, i, c;
    for (i = 0; i < str.length; i++) { c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return ("0000000" + (h2 >>> 0).toString(16)).slice(-8) + ("0000000" + (h1 >>> 0).toString(16)).slice(-8) + str.length.toString(16);
  }
  function idsOf(list) { var seen = {}; return list.map(function (it) { var f = quick(canon(it)); seen[f] = (seen[f] || 0) + 1; return f + "-" + seen[f]; }); }
  function listDiff(oldL, newL) {
    var oi = idsOf(oldL), ni = idsOf(newL), os = {}, ns = {};
    oi.forEach(function (i) { os[i] = 1; }); ni.forEach(function (i) { ns[i] = 1; });
    return { adds: newL.map(function (v, k) { return { id: ni[k], value: v }; }).filter(function (x) { return !os[x.id]; }), removes: oi.filter(function (i) { return !ns[i]; }) };
  }
  function union(base, extra) { var have = {}; idsOf(base).forEach(function (i) { have[i] = 1; }); var ei = idsOf(extra); return base.concat(extra.filter(function (v, k) { return !have[ei[k]]; })); }
  function kvKeys() { var u = userId(user || ""); var m = {}; m["ma_usual_" + u] = "usual"; m["ma_profile_" + u] = "profile"; m["ma_usual_off_" + u] = "usual_off"; return m; }
  function shared(key) { return key === "ma_site" || !!LISTS[key] || !!kvKeys()[key]; }
  function touch(key) {
    if (!token || !shared(key)) return;
    dirty[key] = 1; clearTimeout(pushT); pushT = setTimeout(flush, 600);
  }
  function flush() { pushing = pushing.then(doFlush, doFlush); return pushing; }
  async function doFlush() {
    var keys = Object.keys(dirty), i;
    for (i = 0; i < keys.length && token; i++) {
      delete dirty[keys[i]];
      var err = await pushKey(keys[i]);
      if (err && authFail(err)) return;
      if (err) dirty[keys[i]] = 1;              // no connection: kept, and sent with the next change or refresh
    }
  }
  async function listPush(kind, oldL, newL) {
    var d = listDiff(oldL, newL); if (!d.adds.length && !d.removes.length) return "";
    for (var i = 0; i < d.adds.length || i === 0; i += 400) {   // in batches, so a long history goes up in pieces
      var r = await api("ma_list_change", { p_token: token, p_kind: kind, p_adds: d.adds.slice(i, i + 400), p_removes: i === 0 ? d.removes : [] });
      if (r.err) return r.err;
    }
    return "";
  }
  async function pushKey(key) {
    var cur = rawGet(key), prev = synced[key] === undefined ? null : synced[key], err = "", r;
    if (cur === prev) return "";
    if (key === "ma_site") {
      var c = obj(cur), p = obj(prev);
      err = await listPush("staff", Array.isArray(p.staff) ? p.staff : [], Array.isArray(c.staff) ? c.staff : []); if (err) return err;
      if (isAdmin() && trim(c.name) && trim(c.address) && ["name", "address", "phone", "fax"].some(function (f) { return trim(c[f]) !== trim(p[f]); })) {
        r = await api("ma_admin_set_pharmacy", { p_token: token, p_pharmacy_id: null, p_pharmacy: { name: c.name, address: c.address, phone: c.phone, fax: c.fax } });
        if (r.err) return r.err;
      }
    } else if (LISTS[key]) {
      err = await listPush(LISTS[key], arr(prev), arr(cur)); if (err) return err;
    } else {
      var val = null; try { val = cur == null ? null : JSON.parse(cur); } catch (e) { val = cur; }
      r = await api("ma_kv_set", { p_token: token, p_key: kvKeys()[key], p_value: val }); if (r.err) return r.err;
    }
    synced[key] = cur; return "";
  }
  async function pull() {
    if (!token) return false;
    await flush();
    if (!token) return false;
    var r = await api("ma_pull", { p_token: token }), d = r.data;
    if (r.err || !d || !d.me) { if (r.err) authFail(r.err); return false; }
    lastPull = Date.now(); setMe(d.me);
    var ph = d.me.pharmacy || {}, lists = d.lists || {}, kv = d.kv || {}, flag = "ma_joined_" + ph.id, first = !rawGet(flag), local = obj(rawGet("ma_site"));
    // the first time a computer joins: what it already holds for this same pharmacy is added to the shared copy, not thrown away
    var mine = first && trim(local.address) && normAddr(local.address) === normAddr(ph.address), k, key;
    var siteNow = { named: true, name: ph.name || "", address: ph.address || "", phone: ph.phone || "", fax: ph.fax || "", staff: lists.staff || [] };
    function take(key, serverJson, mergedJson) {
      if (first && !mine && rawGet(key) != null && rawGet("ma_before_" + key) == null) rawSet("ma_before_" + key, rawGet(key));   // another pharmacy's data was here: set aside, not lost
      synced[key] = serverJson;
      if (mine && mergedJson !== serverJson) { rawSet(key, mergedJson); dirty[key] = 1; } else rawSet(key, serverJson);
    }
    var siteJson = JSON.stringify(siteNow), siteMerged = siteJson;
    if (mine) {
      var keep = isAdmin() ? local : siteNow;    // the administrator's own setup on this computer stands; others take the shared details
      siteMerged = JSON.stringify({ named: true, name: trim(keep.name) || siteNow.name, address: trim(keep.address) || siteNow.address, phone: trim(keep.phone) || siteNow.phone, fax: trim(keep.fax) || siteNow.fax,
        staff: union(siteNow.staff, Array.isArray(local.staff) ? local.staff.filter(function (x) { return x && trim(x.name); }) : []) });
    }
    take("ma_site", siteJson, siteMerged);
    for (key in LISTS) { var sv = lists[LISTS[key]] || []; take(key, JSON.stringify(sv), JSON.stringify(mine ? union(sv, arr(rawGet(key))) : sv)); }
    var kk = kvKeys();
    for (key in kk) {
      k = kk[key];
      if (kv[k] !== undefined) { var js = typeof kv[k] === "string" ? kv[k] : JSON.stringify(kv[k]); synced[key] = js; rawSet(key, js); }
      else if (rawGet(key) != null && first) { synced[key] = null; dirty[key] = 1; }      // this sign-in's own saved details go up once
      else { synced[key] = null; rawSet(key, null); }
    }
    rawSet(flag, "1");
    if (Object.keys(dirty).length) { clearTimeout(pushT); pushT = setTimeout(flush, 50); }
    refreshSite();
    return true;
  }
  function freshen() {                         // bring in other computers' changes, at most twice a minute, without disturbing an open form
    if (!token || Date.now() - lastPull < 30000) return;
    lastPull = Date.now();
    pull().then(function (ok) { if (ok && user && !$("view-home").hidden) { renderFollowups(); $("offBar").hidden = !!token; } });
  }

  // ---------------------------------------------------------------- form state
  var tile = null, values = {};
  var PRESCRIBER = ["prescriber_first_name", "prescriber_last_name", "prescriber_license_no", "prescriber_phone", "prescriber_fax",
                    "prescriber_address", "pharmacist_name", "ocp_number"];
  var GROUPS = [["gender_M", "gender_F"], ["other_pharmacy_yes", "other_pharmacy_no"], ["preg_bf_yes", "preg_bf_no", "preg_bf_na"],
                ["liver_yes", "liver_no", "liver_unknown"], ["renal_yes", "renal_no", "renal_unknown"]];
  var AILMENT_FIELDS = [];
  for (var ai = 1; ai <= 28; ai++) AILMENT_FIELDS.push("ailment_" + ("0" + ai).slice(-2));

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function trim(v) { return String(v == null ? "" : v).trim(); }
  function fmtPhone(v) {
    var m = trim(v).match(/^(.*?)(\s*(?:x|ext\.?)\s*\d+)?$/i), d = m[1].replace(/\D/g, "");
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) + (m[2] ? " " + trim(m[2]) : "") : trim(v);
  }
  function fmtHcn(v) {
    var m = trim(v).replace(/[\s-]/g, "").match(/^(\d{4})(\d{3})(\d{3})([A-Za-z]{0,2})$/);
    return m ? m[1] + "-" + m[2] + "-" + m[3] + (m[4] ? "-" + m[4].toUpperCase() : "") : trim(v);
  }
  // a health number typed as digits picks up its dashes on the way
  function hcnTyping(v) {
    var m = String(v).toUpperCase().replace(/[^0-9A-Z]/g, "").match(/^(\d{0,4})(\d{0,3})(\d{0,3})([A-Z]{0,2})/);
    return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join("-") : v;
  }
  // Ontario health numbers carry a check digit (mod 10): "" while incomplete, true or false once all ten digits are in
  function hcnOk(v) {
    var d = String(v).replace(/\D/g, ""); if (d.length !== 10) return "";
    for (var i = 0, sum = 0; i < 10; i++) { var n = +d[i]; if (i % 2 === 0) { n *= 2; if (n > 9) n -= 9; } sum += n; }
    return sum % 10 === 0;
  }
  // a date of birth typed as eight digits becomes YYYY-MM-DD
  function dobTyping(v) {
    var d = String(v).replace(/\D/g, "").slice(0, 8);
    return d.length > 6 ? d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6) : d.length > 4 ? d.slice(0, 4) + "-" + d.slice(4) : d;
  }
  function dobValid(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return false;
    var t = new Date(+m[1], m[2] - 1, +m[3]);
    return t.getFullYear() === +m[1] && t.getMonth() === m[2] - 1 && t.getDate() === +m[3] && t <= new Date() && +m[1] > 1900;
  }
  var PHONES = ["patient_phone", "prescriber_phone", "prescriber_fax", "__ph_phone", "__ph_fax"];
  function ageText(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return "";
    var n = new Date(), y = n.getFullYear() - m[1], mo = n.getMonth() + 1 - m[2];
    if (mo < 0 || (mo === 0 && n.getDate() < +m[3])) { y--; mo += 12; }
    if (n.getDate() < +m[3]) mo--;
    if (y < 0 || y > 125) return "";
    return y >= 2 ? "Age " + y : "Age " + (y * 12 + ((mo % 12) + 12) % 12) + " months";
  }
  function updAge() {
    var a = $("dobAge"), v = trim(values.patient_dob); if (!a) return;
    var bad = v.length === 10 && !dobValid(v);
    a.textContent = bad ? "Check this date (year, month, day)" : dobValid(v) ? ageText(v) : "";
    a.className = "age" + (bad ? " bad" : "");
  }
  function updHcn() {
    var a = $("hcnNote"), ok = hcnOk(values.patient_health_card_no); if (!a) return;
    a.textContent = ok === false ? "Check this number: the digits don't add up for an Ontario health card" : "";
    a.className = "age" + (ok === false ? " bad" : "");
  }

  // ---- my details: the signed-in pharmacist and the pharmacies they work at, kept on this device per username
  var profile = null;
  function profKey() { return "ma_profile_" + userId(user || ""); }
  function loadProfile() {
    var p = null, old = null;
    try { p = JSON.parse(store("localStorage", profKey()) || "null"); } catch (e) { p = null; }
    if (!p && isAdmin()) {                       // saved under the administrator's earlier name
      try { p = JSON.parse(store("localStorage", "ma_profile_" + OLD_ADMIN) || "null"); } catch (e) { p = null; }
      if (p) store("localStorage", profKey(), JSON.stringify(p));
    }
    if (!p) {                                    // carry over details saved by the earlier version
      try { old = JSON.parse(store("localStorage", "ma_prescriber") || "null"); } catch (e) { old = null; }
      if (old) {
        p = { first: old.prescriber_first_name, last: old.prescriber_last_name, license: old.prescriber_license_no,
              pharmacist: old.pharmacist_name, ocp: old.ocp_number, pharmacies: [], sel: 0 };
        if (old.prescriber_address || old.prescriber_phone || old.prescriber_fax)
          p.pharmacies.push({ address: old.prescriber_address || "", phone: old.prescriber_phone || "", fax: old.prescriber_fax || "" });
        store("localStorage", profKey(), JSON.stringify(p)); store("localStorage", "ma_prescriber", null);
      }
    }
    if (p && !Array.isArray(p.pharmacies)) p.pharmacies = [];
    return p;
  }
  function saveProfile() { if (profile) store("localStorage", profKey(), JSON.stringify(profile)); }
  function normAddr(a) { return trim(a).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function pharmLabel(ph) { var a = trim(ph.address).split(",")[0] || ph.phone || "Pharmacy"; return a.length > 30 ? a.slice(0, 29) + "…" : a; }
  // the pharmacist's own name and OCP number, and the pharmacies they work at (used on the doctor letter and patient sheet)
  function rememberFromForm() {
    var p = profile || { pharmacies: [], sel: 0 };
    p.pharmacist = trim(values.pharmacist_name); p.ocp = trim(values.ocp_number);
    delete p.first; delete p.last; delete p.license;
    var a = trim(values.__ph_address), ph = trim(values.__ph_phone), fx = trim(values.__ph_fax), i, hit = -1;
    if (a || ph) {
      for (i = 0; i < p.pharmacies.length; i++) if (a ? normAddr(p.pharmacies[i].address) === normAddr(a) : (!p.pharmacies[i].address && p.pharmacies[i].phone === ph)) hit = i;
      if (hit < 0) { p.pharmacies.push({}); hit = p.pharmacies.length - 1; }
      p.pharmacies[hit] = { name: trim(values.__ph_name), address: a, phone: ph, fax: fx }; p.sel = hit;
    }
    profile = p; saveProfile();
  }
  function renderChips() {
    var box = $("pharmChips"); if (!box) return;
    box.textContent = "";
    var list = profile ? profile.pharmacies : [];
    $("btnForget").hidden = !profile;
    box.hidden = !list.length; if (!list.length) return;
    box.appendChild(h("span", { class: "cl", text: "Pharmacy today:" }));
    list.forEach(function (ph, i) {
      var on = normAddr(ph.address) === normAddr(values.__ph_address) && trim(ph.phone) === trim(values.__ph_phone);
      var b = h("button", { type: "button", class: "chip" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", text: pharmLabel(ph) });
      b.addEventListener("click", function () {
        setField("__ph_address", ph.address); setField("__ph_phone", ph.phone); setField("__ph_fax", ph.fax);
        setField("__ph_name", ph.name || (trim(site.address) && normAddr(ph.address) === normAddr(site.address) ? site.name : "") || "");
        profile.sel = i; saveProfile(); renderChips();
      });
      var x = h("button", { type: "button", class: "chip x", "aria-label": "Remove " + pharmLabel(ph) + " from saved pharmacies", text: "×" });
      x.addEventListener("click", function () { profile.pharmacies.splice(i, 1); profile.sel = 0; saveProfile(); renderChips(); });
      box.appendChild(h("span", { class: "chipset" }, b, x));
    });
  }

  // ---- saved doctors for the Prescriber section (business contact details only), kept on this device for everyone who signs in here
  var DOC = ["first", "last", "license", "phone", "fax", "address"];
  function loadDoctors() {
    var d; try { d = JSON.parse(store("localStorage", "ma_doctors") || "[]"); } catch (e) { d = []; }
    if (!Array.isArray(d)) d = [];
    return d.map(function (o) {
      if (o && o.name && !o.last) {              // entries saved by the earlier version held one name field
        var n = trim(o.name).replace(/^dr\.?\s+/i, ""), c = n.split(","), w = n.split(" ");
        return c.length > 1 ? { first: trim(c.slice(1).join(" ")), last: trim(c[0]), license: o.cpso || "", phone: o.phone || "", fax: o.fax || "", address: "" }
                            : { first: w.slice(0, -1).join(" "), last: w[w.length - 1] || "", license: o.cpso || "", phone: o.phone || "", fax: o.fax || "", address: "" };
      }
      return o || {};
    }).filter(function (o) { return trim(o.last) || trim(o.first); });
  }
  function docKey(d) { return (trim(d.last) + "|" + trim(d.first)).toLowerCase(); }
  function docLabel(d) { return [trim(d.last), trim(d.first)].filter(Boolean).join(", ") + (trim(d.license) ? " (" + trim(d.license) + ")" : ""); }
  function formDoctor() { var d = {}; DOC.forEach(function (k) { d[k] = trim(values["prescriber_" + (k === "first" ? "first_name" : k === "last" ? "last_name" : k === "license" ? "license_no" : k)]); }); return d; }
  function renderDoctors() {
    var dl = $("docList"); if (!dl) return;
    dl.textContent = "";
    var list = loadDoctors();
    list.forEach(function (d) { dl.appendChild(h("option", { value: docLabel(d) })); });
    var cur = docKey(formDoctor()), saved = list.some(function (d) { return docKey(d) === cur; });
    if ($("btnDocRemove")) $("btnDocRemove").hidden = !saved;
  }
  function docPick() {
    var want = trim(values.prescriber_last_name).toLowerCase(); if (!want || want.indexOf(",") < 0) return;
    loadDoctors().forEach(function (d) {
      if (docLabel(d).toLowerCase() !== want) return;
      setField("prescriber_first_name", d.first); setField("prescriber_last_name", d.last); setField("prescriber_license_no", d.license);
      setField("prescriber_phone", d.phone); setField("prescriber_fax", d.fax); setField("prescriber_address", d.address);
      renderDoctors(); note("Filled in " + docLabel(d) + ".");
    });
  }
  function rememberDoctor() {
    var d = formDoctor(); if (!d.last && !d.first) return;
    var list = loadDoctors().filter(function (o) { return docKey(o) !== docKey(d); });
    list.push(d); list.sort(function (a, b) { return docLabel(a).localeCompare(docLabel(b)); });
    store("localStorage", "ma_doctors", JSON.stringify(list));
  }

  // ---- usual prescriptions: whole medication rows saved per ailment, kept on this device per username
  var USUAL_MAX = 6, MEDP = ["name", "strength", "quantity", "direction"];
  function usualKey() { return "ma_usual_" + userId(user || ""); }
  function loadUsual() {
    var u, raw = store("localStorage", usualKey());
    if (!raw && isAdmin()) { raw = store("localStorage", "ma_usual_" + OLD_ADMIN); if (raw) store("localStorage", usualKey(), raw); }
    try { u = JSON.parse(raw || "{}"); } catch (e) { u = {}; }
    return u && typeof u === "object" && !Array.isArray(u) ? u : {};
  }
  // most used first, then most recent
  function usualList() {
    var l = loadUsual()[tile.title]; l = Array.isArray(l) ? l.slice() : [];
    return l.sort(function (a, b) { return (b.n || 1) - (a.n || 1) || (b.at || 0) - (a.at || 0); });
  }
  // every prescription on a downloaded form counts once; the one you write most often opens with the form next time
  function usualLearn() {
    var all = loadUsual(), list = usualList(), i, changed = false;
    for (i = 1; i <= ROWS; i++) {
      var m = { src: values["med" + i + "_src"] || "" };
      MEDP.forEach(function (p) { m[p] = trim(values["med" + i + "_" + p]); });
      if (!m.name) continue;
      if (m.src && !(tile.meds[m.src] && tile.meds[m.src][0] === m.name)) m.src = "";
      var hit = list.filter(function (o) { return usualSame(o, m); })[0];
      if (hit) { hit.n = (hit.n || 1) + 1; hit.at = Date.now(); if (m.src) hit.src = m.src; }
      else { m.n = 1; m.at = Date.now(); list.push(m); }
      changed = true;
    }
    if (!changed) return;
    list.sort(function (a, b) { return (b.n || 1) - (a.n || 1) || (b.at || 0) - (a.at || 0); });
    all[tile.title] = list.slice(0, USUAL_MAX);
    store("localStorage", usualKey(), JSON.stringify(all));
  }
  function usualOff() { return store("localStorage", "ma_usual_off_" + userId(user || "")) === "1"; }
  // a new form opens with the most used prescription for this condition already in row 1
  function usualPreload() {
    values.__preloaded = "";
    return;                                       // new forms open with an empty order; the usual prescriptions are one tap away
    var m = usualList()[0]; if (!m || !trim(m.name)) return;
    MEDP.forEach(function (p) { values["med1_" + p] = m[p] || ""; });
    values.med1_src = m.src && tile.meds[m.src] ? m.src : "";
    if (values.med1_src) values[m.src] = true;
    values.__preloaded = usualLabel(m);
  }
  function usualClearRow() {
    if (values.med1_src) setField(values.med1_src, false);
    MEDP.forEach(function (p) { setField("med1_" + p, ""); });
    values.med1_src = ""; values.__preloaded = "";
    renderPre(); syncAll(); applyCond(); autoNotes();
  }
  function renderPre() {
    var box = $("preNote"); if (!box) return;
    box.textContent = ""; box.hidden = !values.__preloaded && !usualOff();
    if (values.__preloaded) {
      var rm = h("button", { type: "button", class: "ghost small", text: "Not this time" });
      rm.addEventListener("click", usualClearRow);
      var off = h("button", { type: "button", class: "ghost small", text: "Stop pre-filling" });
      off.addEventListener("click", function () { store("localStorage", "ma_usual_off_" + userId(user || ""), "1"); usualClearRow(); });
      box.appendChild(h("span", { class: "cl", text: "Row 1 is your usual: " + values.__preloaded + ". Check it suits this patient." })); box.appendChild(rm); box.appendChild(off);
    } else if (usualOff()) {
      var on = h("button", { type: "button", class: "ghost small", text: "Pre-fill my usual prescription on new forms" });
      on.addEventListener("click", function () { store("localStorage", "ma_usual_off_" + userId(user || ""), null); renderPre(); note("New forms will open with your usual prescription."); });
      box.appendChild(on);
    }
  }
  function usualSame(x, y) { return MEDP.every(function (p) { return trim(x[p]).toLowerCase() === trim(y[p]).toLowerCase(); }); }
  function usualLabel(m) {
    var s = trim(m.name) + (trim(m.strength) ? " " + trim(m.strength) : "") + (trim(m.quantity) ? ", qty " + trim(m.quantity) : "");
    return s.length > 44 ? s.slice(0, 43) + "…" : s;
  }
  function usualApply(m) {
    var i, row = 0;
    for (i = 1; i <= ROWS; i++) if (usualSame(m, { name: values["med" + i + "_name"], strength: values["med" + i + "_strength"], quantity: values["med" + i + "_quantity"], direction: values["med" + i + "_direction"] })) { note("That prescription is already in row " + i + "."); return; }
    if (m.src && tile.meds[m.src]) row = medRow(m.src) || 0;              // its tick already filled a row: complete that one
    for (i = 1; !row && i <= ROWS; i++) if (!values["med" + i + "_name"]) row = i;
    if (!row) { note("All " + ROWS + " medication order rows are full. Clear a row to add this one.", true); return; }
    MEDP.forEach(function (p) { setField("med" + row + "_" + p, m[p] || ""); });
    values["med" + row + "_src"] = m.src && tile.meds[m.src] ? m.src : "";
    if (m.src && tile.meds[m.src]) { setField(m.src, true); syncAll(); }
    autoQty(row); syncMode(); applyCond(); autoNotes(); note("Filled row " + row + " with " + usualLabel(m) + ".");
  }
  function renderUsual() {
    var box = $("usualChips"); if (!box) return;
    box.textContent = "";
    var list = usualList();
    box.hidden = !list.length; if (!list.length) return;
    box.appendChild(h("span", { class: "cl", text: "Usual prescriptions:" }));
    list.forEach(function (m, i) {
      var b = h("button", { type: "button", class: "chip", title: trim(m.direction), text: usualLabel(m) });
      b.addEventListener("click", function () { usualApply(m); });
      var x = h("button", { type: "button", class: "chip x", "aria-label": "Remove " + usualLabel(m) + " from usual prescriptions", text: "×" });
      x.addEventListener("click", function () {
        var all = loadUsual(), l = usualList(); l.splice(i, 1); all[tile.title] = l;
        store("localStorage", usualKey(), JSON.stringify(all)); renderUsual();
      });
      box.appendChild(h("span", { class: "chipset" }, b, x));
    });
  }

  // ---- notes written from the ticks: the rationale under Assessment and the follow-up line; each stops updating once edited by hand
  function lc(t) { t = trim(t).replace(/[.;:]+$/, ""); return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  function blockText(b) {
    var v = trim(values[b.n + "_b"]);
    return lc(b.t.replace(/\{b(?::\w+)?\}/, v || "").replace(/\s*:\s*$/, "").replace(/\s+OR$/, ""));
  }
  function rationaleText() {
    var out = [], sub = "", bar = "", sym = [], crit = [], critAll = 0, cond = tile.p1 ? tile.title : tile.label, i;
    tile.blocks.forEach(function (b) {
      if (b.k === "bar") { bar = b.t; sub = ""; return; }
      if (b.k === "sub") { sub = b.t; return; }
      var items = b.k === "cols" ? [].concat.apply([], b.c) : b.k === "item" && b.n ? [b] : [];
      items.forEach(function (it) {
        if (it.x || (/presents with/i.test(sub) && /symptom/i.test(sub))) { if (values[it.n]) sym.push(blockText(it)); }
        else if (/meets the following criteria/i.test(sub)) { critAll++; if (values[it.n]) crit.push(it); }
      });
    });
    if (sym.length) out.push("Presents with " + sym.join(", ") + ", consistent with " + (tile.own ? "influenza" : cond) + ".");
    if (critAll && crit.length === critAll) out.push("Meets all criteria for minor ailment prescribing.");
    else if (crit.length) out.push("Meets " + crit.length + " of " + critAll + " listed criteria for minor ailment prescribing.");
    if (values.elig_no_red_flags || values.flu_rf_yes) out.push("No red flags.");
    var bits = [];
    if (trim(values.assess_allergies_text)) bits.push("Allergies: " + trim(values.assess_allergies_text)); else if (values.allergies_nka) bits.push("NKA");
    if (trim(values.assess_interactions_text)) bits.push("Interactions: " + trim(values.assess_interactions_text)); else if (values.interactions_none) bits.push("no drug interactions");
    if (values.liver_no && values.renal_no) bits.push("no liver or renal impairment");
    if (values.preg_bf_yes) bits.push(tile.own ? "pregnant" : "pregnant or breastfeeding");
    if (bits.length) { var j = bits.join("; "); out.push(j.charAt(0).toUpperCase() + j.slice(1) + "."); }
    var rx = [];
    for (i = 1; i <= ROWS; i++) if (trim(values["med" + i + "_name"])) rx.push(trim(values["med" + i + "_name"]) + (trim(values["med" + i + "_strength"]) ? " " + trim(values["med" + i + "_strength"]) : ""));
    if (rx.length) out.push("Prescribed " + rx.join(" and ") + ".");
    else {
      var np = [];
      if (values.refer_md_np_other) np.push("referred to MD/NP");
      if (values.recommend_otc) np.push("OTC treatment recommended");
      if (values.recommend_non_pharm) np.push("non-drug measures recommended");
      if (np.length) out.push("No prescription issued: " + np.join(", ") + ".");
    }
    return out.join(" ");
  }
  function followText() {
    var info = (window.HANDOUTS && window.HANDOUTS.byLabel && window.HANDOUTS.byLabel[tile.label]) || null, hit = "";
    ((info && info.see) || []).forEach(function (t) { if (!hit && /^No improvement/.test(t)) hit = t; });
    return "Return to the pharmacy, or see a doctor or nurse practitioner, if symptoms get worse or " + (hit ? "there is " + lc(hit) : "do not improve as expected") + ".";
  }
  // the care plan note the form asks for when no prescription is issued
  function carePlanText() {
    if (tile.own || values.__mode === "rx") return "";
    if (values.__mode === "refer") {
      var to = trim(values.__ref_to) || "a physician or nurse practitioner", urg = trim(values.__ref_urgency), why = trim(values.__ref_reason);
      return "No prescription issued. Referred to " + lc(to) + (urg ? ", to be seen " + lc(urg) : "") + "." + (why ? " Reason: " + why.replace(/\.$/, "") + "." : "");
    }
    return "No prescription needed today. Non-prescription treatment and self-care advice given.";
  }
  var AUTO = [["assessment_notes", rationaleText, "__auto_rat"], ["monitoring_next_steps", followText, "__auto_fu"], ["care_plan_notes", carePlanText, "__auto_cp"]];
  function autoNotes(force) {
    if (!tile) return;
    AUTO.forEach(function (a) {
      if (!$("f_" + a[0])) return;
      var cur = String(values[a[0]] || ""), last = String(values[a[2]] || "");
      if (!force && cur !== last) return;         // edited by hand: leave it alone
      var t = a[1](); values[a[2]] = t;
      if (t !== cur) setField(a[0], t);
    });
    var b = $("btnRewrite"); if (b) b.hidden = String(values.assessment_notes || "") === String(values.__auto_rat || "");
    if (!tile.own && values.__mode !== "rx" && $("f_rationale_in_notes")) setField("rationale_in_notes", !!trim(values.care_plan_notes));
    updAllergy(); updDose(); updProgress();
  }
  // "No primary care provider": nobody to notify, so the doctor section folds away and the letter is left out
  function applyNoPcp(fromUser) {
    var on = !!values.no_pcp, top = $("noPcpTop"), wrap = $("docFields");
    if (top) top.checked = on;
    if (wrap) wrap.hidden = on;
    if (!fromUser) return;
    if (on) { ["pcp_notified", "pcp_fax", "pcp_phone"].forEach(function (n) { setField(n, false); }); setField("pcp_notified_date", ""); }
    else { if (!tile.own) setField("pcp_notified", true); setField("pcp_fax", true); setField("pcp_notified_date", today()); }
  }

  // ---- sections that stay folded until they are needed
  function more(key, label, names) {
    var open = values["__open_" + key];
    if (open == null) open = (names || []).some(function (n) { return values[n] && values[n] !== ""; });
    var body = h("div", { class: "stack", id: "more_" + key, hidden: !open });
    var btn = h("button", { type: "button", class: "ghost small morebtn", id: "morebtn_" + key, "aria-expanded": open ? "true" : "false", text: (open ? "Hide " : "Show ") + label });
    btn._label = label;
    btn.addEventListener("click", function () { openMore(key, body.hidden); });
    for (var i = 3; i < arguments.length; i++) if (arguments[i]) body.appendChild(arguments[i]);
    return h("div", { class: "more" }, btn, body);
  }
  function openMore(key, on) {
    var body = $("more_" + key), btn = $("morebtn_" + key); if (!body) return;
    values["__open_" + key] = !!on; body.hidden = !on;
    btn.textContent = (on ? "Hide " : "Show ") + btn._label; btn.setAttribute("aria-expanded", on ? "true" : "false");
  }
  function wrapOf(name, sel) { var e = $("f_" + name); return e ? e.closest(sel) : null; }
  function isStaff(n) { n = trim(n).toLowerCase(); return STAFF.some(function (s) { return s[0].toLowerCase() === n; }); }
  // boxes that only matter in some cases appear when their case comes up
  function applyCond() {
    var sdm = !values.consent_individual || values.consent_sdm || trim(values.sdm_name) || trim(values.sdm_relation);
    [wrapOf("consent_sdm", ".chk"), wrapOf("sdm_name", ".grid,.q")].forEach(function (w) { if (w) w.hidden = !sdm; });
    var labs = values.renal_yes || ["scr_value", "scr_date", "egfr_value", "egfr_date"].some(function (n) { return trim(values[n]); });
    ["scr_value", "egfr_value"].forEach(function (n) { var w = wrapOf(n, ".grid,.q"); if (w) w.hidden = !labs; });
    var man = $("pharmManual"), pick = $("pharmPick");
    if (man) man.hidden = !((pick && pick.value === "other") || (trim(values.pharmacist_name) && !isStaff(values.pharmacist_name)));
    // medication rows 2 and 3 appear once the row before them is in use
    for (var r = 2; r <= ROWS; r++) {
      var mr = $("medRow" + r);
      if (mr) mr.hidden = !(trim(values["med" + (r - 1) + "_name"]) || MEDP.some(function (p) { return trim(values["med" + r + "_" + p]); }));
    }
    if ($("fuRefWrap")) $("fuRefWrap").hidden = !values.__fu_list;
    var sum = $("extraSum");
    if (sum) {
      var parts = [values.__inc_letter && !values.no_pcp ? "primary care provider notification" : "", values.__mode === "refer" && values.__inc_referral ? "referral letter" : "", values.__inc_handout ? "patient information sheet" : ""].filter(Boolean);
      sum.textContent = (parts.length ? "Included with the assessment form: " + parts.join(", ") + "." : "The assessment form only; no additional documents.") + (trim(values.__ph_address) || trim(values.__ph_name) ? " Pharmacy details come from Pharmacy setup: " + [trim(values.__ph_name), trim(values.__ph_address)].filter(Boolean).join(", ") + "." : " No pharmacy details yet: add them under Pharmacy setup so they print on every document.");
    }
  }
  // ---- age: weight box for children, and criteria that are only an age tick themselves
  function ageMonths(iso) {
    if (!dobValid(iso)) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso), n = new Date();
    return (n.getFullYear() - m[1]) * 12 + (n.getMonth() + 1 - m[2]) - (n.getDate() < +m[3] ? 1 : 0);
  }
  var AGE_RE = /^(?:patient is\s+)?(?:age\s+)?>\s*(\d+)\s*(year|month)s?(?:\s+(?:old|of age))?$/i;
  var AGE_ANY = /^(?:patient is\s+)?(?:age\s+)?(?:>|over)\s*(\d+)(?:\s*(year|month)s?)?/i;
  function ageFail() {                              // the date of birth is under a minimum age the form sets
    var mo = ageMonths(trim(values.patient_dob));
    return mo != null && ageCriteria().some(function (c) { return mo <= c.months; });
  }
  function ageCriteria() {
    var out = [], sub = "";
    tile.blocks.forEach(function (b) {
      if (b.k === "sub" || b.k === "bar") { sub = b.t; return; }
      // a minimum age at the start of a criterion, alone ("> 2 years of age") or with more after it ("Age > 12, not pregnant or breastfeeding")
      var m = b.k === "item" && b.n && /criteria/i.test(sub) ? AGE_ANY.exec(trim(b.t)) : null;
      if (m) out.push({ n: b.n, months: m[1] * (/month/i.test(m[2] || "") ? 1 : 12), t: trim(b.t), pure: /^\s*(?:yo|y\.o\.|old|of age)?\s*$/i.test(trim(b.t).slice(m[0].length)) });
    });
    return out;
  }
  function applyAge() {
    var mo = ageMonths(trim(values.patient_dob));
    if (mo != null && mo < 144 && !values.__wt_shown) { values.__wt_shown = true; values.__open_pt = true; openMore("pt", true); }
    ageCriteria().forEach(function (c) {
      var el = $("f_" + c.n), w = $("agew_" + c.n), box;
      if (!w && (box = wrapOf(c.n, ".chk"))) { w = h("span", { class: "age", id: "agew_" + c.n }); box.appendChild(w); }
      if (mo == null) { if (el) el.disabled = false; if (w) w.textContent = ""; return; }
      var ok = mo > c.months;                       // the form's wording: older than
      // an age-only line is ticked for you; one with more in it (pregnancy, symptoms) still needs your tick
      if (ok && c.pure && !values[c.n]) { setField(c.n, true); values["__agea_" + c.n] = true; }
      // under the age: the line cannot be ticked, by hand or by Tick all
      if (!ok && values[c.n]) { setField(c.n, false); values["__agea_" + c.n] = false; }
      if (el) el.disabled = !ok;
      if (!w) return;
      w.textContent = ok ? "" : ageText(values.patient_dob).replace(/^Age /, "Patient is ") + ": under the age limit, so this cannot be ticked";
      w.className = "age" + (ok ? "" : " bad");
    });
    syncAll();
  }
  // ---- quantity worked out from the directions, only when they give one fixed dose equal to the strength, how often, and for how long
  function qtyFrom(strength, dir) {
    var st = trim(strength).toLowerCase().replace(/\s+/g, " "), d = trim(dir).toLowerCase().replace(/\s+/g, " ");
    if (!st || d.indexOf(st) !== 0) return "";
    if (/prn|loading|as required|as needed|maximum|minimum|\bor\b|\d\s*-\s*\d|[a-z]-[a-z]|tablets?|drops?|sprays?|apply|____/.test(d.slice(st.length))) return "";
    var r = d.slice(st.length), f = 0, m;
    if ((m = /\b(\d+) times (?:daily|a day)\b/.exec(r))) f = +m[1];
    else if (/\bevery other day\b/.test(r)) f = 0.5;
    else if (/\b(bid|twice daily|twice a day|q12h)\b/.test(r)) f = 2;
    else if (/\b(tid|three times daily|q8h)\b/.test(r)) f = 3;
    else if (/\b(qid|four times daily|q6h)\b/.test(r)) f = 4;
    else if (/\b(od|qd|once daily|once a day|daily|q24h|qhs)\b/.test(r)) f = 1;
    var t = /\b(?:x|for)\s*(\d+)\s*(day|week)s?\b/.exec(r);
    if (!f || !t) return "";
    var q = f * t[1] * (t[2] === "week" ? 7 : 1);
    return q > 0 && q === Math.round(q) && q <= 200 ? String(q) : "";
  }
  function autoQty(i) {
    var cur = trim(values["med" + i + "_quantity"]), last = values["med" + i + "_qauto"] || "";
    if (cur && cur !== last) return;                // typed by hand
    var q = trim(values["med" + i + "_name"]) ? qtyFrom(values["med" + i + "_strength"], values["med" + i + "_direction"]) : "";
    if (q !== cur) setField("med" + i + "_quantity", q);
    values["med" + i + "_qauto"] = q;
  }
  // ---- prescribing today, or not: only the half of the care plan that applies stays on screen
  var FOLD_RX = /^otc treatment$/i, FOLD_NO = /^prescription treatment$/i;
  function applyMode() {
    if (tile.own) return;
    var no = values.__mode !== "rx", ref = values.__mode === "refer";
    [["modeRx", "rx"], ["modeOtc", "otc"], ["modeRef", "refer"]].forEach(function (p) {
      var mb = $(p[0]); if (!mb) return;
      var on = values.__mode === p[1]; mb.className = "chip seg" + (on ? " on" : ""); mb.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if ($("refCard")) $("refCard").hidden = !ref;
    if ($("incRefWrap")) $("incRefWrap").hidden = !ref;
    var anyMed = false, mi; for (mi = 1; mi <= ROWS; mi++) if (trim(values["med" + mi + "_name"])) anyMed = true;
    if ($("cpNotesLbl")) $("cpNotesLbl").textContent = no ? "Why no prescription was issued" : "Notes";
    Array.prototype.forEach.call(document.querySelectorAll("#formBody section[data-bar]"), function (c) {
      // a condition treated only with non-prescription products keeps that list open
      var fold = false, btn = c.previousSibling;
      var used = Array.prototype.some.call(c.querySelectorAll("input[type=checkbox]"), function (x) { return x.checked; });
      var open = !fold || used || values["__open_bar_" + c.getAttribute("data-i")];
      c.hidden = !open;
      if (btn && btn._fold) { btn.hidden = !fold || used; btn.textContent = (open ? "Hide " : "Show ") + btn._label; }
    });
  }
  // the outcome is read from the form: a medication on the order means prescribed, otherwise the care plan ticks decide
  function syncMode() {
    if (!tile || tile.own) return;
    var any = false, i;
    for (i = 1; i <= ROWS; i++) if (trim(values["med" + i + "_name"])) any = true;
    var mode = any ? "rx" : values.refer_md_np_other ? "refer" : (values.recommend_otc || values.recommend_non_pharm || values.not_issued_other) ? "otc" : "rx";
    if (mode === values.__mode) return;
    var virt = !!(values.issued_virtual || values.not_issued_virtual);
    values.__mode = mode;
    ["issued_in_person", "issued_virtual", "not_issued_in_person", "not_issued_virtual"].forEach(function (n) { setField(n, false); });
    if (mode !== "rx") {
      setField(virt ? "not_issued_virtual" : "not_issued_in_person", true);
      ["pcp_notified", "pcp_fax", "pcp_phone"].forEach(function (n) { setField(n, false); }); setField("pcp_notified_date", "");
      setField("__inc_letter", false); setField("__inc_referral", mode === "refer");
    } else {
      setField(virt ? "issued_virtual" : "issued_in_person", true);
      ["refer_md_np_other", "recommend_otc", "recommend_non_pharm", "not_issued_other", "rationale_in_notes", "__inc_referral"].forEach(function (n) { setField(n, false); });
      if (!values.no_pcp) { setField("pcp_notified", true); setField("pcp_fax", true); setField("pcp_notified_date", today()); }
      setField("__inc_letter", true);
    }
    applyMode(); syncAll();
  }

  // ---- the criteria the form says a patient must meet, used by the quick check, the progress bar and Tick all
  var RF = /red flag/i;
  function crit() {
    var items = [], all = false, on = false, blocks = [];
    tile.blocks.forEach(function (b) {
      if (b.k === "bar" || b.k === "gap") { on = false; return; }
      if (b.k === "sub") { on = /meets the following criteria/i.test(b.t); if (on) { blocks.push(b); if (/must check all/i.test(b.i || "")) all = true; } return; }
      if (!on) return;
      blocks.push(b);
      if (b.k === "item" && b.n) items.push(b);
      if (b.k === "cols") b.c.forEach(function (col) { col.forEach(function (it) { items.push(it); }); });
    });
    return { items: items, all: all, blocks: blocks };
  }
  function critOk() {
    var c = crit(), n = c.items.filter(function (it) { return values[it.n]; }).length;
    return (c.all ? n === c.items.length : (n > 0 || !c.items.length)) && !!values.elig_no_red_flags && !ageFail();
  }
  function markRf(root) {
    Array.prototype.forEach.call(root.querySelectorAll(".chk"), function (c) { if (RF.test(c.textContent)) c.classList.add("rf"); });
  }
  function updCheck() {
    var go = $("checkGo"), st = $("checkStatus"); if (!go) return;
    var c = crit(), n = c.items.filter(function (it) { return values[it.n]; }).length, ok = critOk();
    go.disabled = !ok;
    st.textContent = ok ? "Qualifies. Continue to the form." : ageFail() ? ageText(values.patient_dob).replace(/^Age /, "Patient is ") + ", which is under the age limit for prescribing for this condition. Choose Does not qualify to refer." : c.all ? n + " of " + c.items.length + " criteria confirmed" + (values.elig_no_red_flags ? "." : ", and the red flag line is not ticked yet.")
                        : (n ? "" : "Tick the criteria that apply. ") + (values.elig_no_red_flags ? "" : "The red flag line is not ticked yet.");
    st.className = "note" + (ok ? " good" : "");
  }
  function leaveCheck(mode) {
    var c = crit(), miss = c.items.filter(function (it) { return !values[it.n]; }).map(function (it) { return blockText(it); });
    values.__stage = "form";
    renderForm();
    if (mode !== "rx") {
      if (mode === "refer" && miss.length && c.all) values.__ref_reason = "Does not meet the criteria for pharmacist prescribing: " + miss.join("; ") + ".";
      if (mode === "refer") setField("refer_md_np_other", true); else { setField("recommend_otc", true); setField("recommend_non_pharm", true); }
      syncMode(); applyCond();
      if ($("f___ref_reason")) $("f___ref_reason").value = values.__ref_reason || "";
      autoNotes();
    }
    updProgress(); saveDraft();
    var first = $("f_patient_first_name"); if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
    window.scrollTo(0, 0);
  }
  function renderCheck(root) {
    var c = crit();
    $("formSub").textContent = "Quick check first. Confirm the patient qualifies before you fill in anything else: someone who doesn't qualify goes straight to a referral.";
    var dobFld = input("patient_dob", "Date of birth (it checks any age criteria for you)", { mode: "numeric", ph: "YYYYMMDD" });
    dobFld.appendChild(h("span", { id: "dobAge", class: "age" }));
    var box = h("section", { class: "card", id: "checkCard" }, h("h2", { text: "Does this patient qualify?" }), h("div", { class: "grid" }, dobFld));
    ailmentCards(c.blocks).forEach(function (cd) { while (cd.firstChild) box.appendChild(cd.firstChild); });
    box.appendChild(h("h3", { text: "Red flags" }));
    box.appendChild(check("elig_no_red_flags", "Patient qualifies for minor ailment and presents no red flags that would automatically be referred to another care provider"));
    var go = h("button", { type: "button", id: "checkGo", text: "Qualifies: continue to the form" });
    var ref = h("button", { type: "button", class: "ghost", id: "checkRef", text: "Does not qualify" });
    go.addEventListener("click", function () { leaveCheck("rx"); });
    ref.addEventListener("click", function () { leaveCheck("refer"); });
    box.appendChild(h("p", { class: "note", id: "checkStatus", role: "status" }));
    box.appendChild(h("div", { class: "row" }, go, ref));
    root.appendChild(box);
    ageCriteria().forEach(function (a) { var w = wrapOf(a.n, ".chk"); if (w) w.appendChild(h("span", { class: "age", id: "agew_" + a.n })); });
    markRf(root); syncAll(); updAge(); applyAge(); updCheck();
  }

  // ---- allergies: the answer is required, and a prescription that may clash with what was typed is flagged
  var ALLERGY = [[/sulfa|sulpha|sulfonamide|sulfamethoxazole|septra|bactrim|cotrimoxazole/i, /sulfamethoxazole|celecoxib/i, "a sulfonamide"],
    [/trimethoprim/i, /trimethoprim/i, "trimethoprim"],
    [/nsaid|anti-?inflammator|\basa\b|aspirin|ibuprofen|advil|motrin|naproxen|aleve|diclofenac|celecoxib|ketorolac/i, /ibuprofen|naproxen|diclofenac|celecoxib|ketoprofen|mefenamic/i, "an NSAID"],
    [/macrolide|erythromycin|azithromycin|clarithromycin/i, /erythromycin/i, "a macrolide"],
    [/tetracycline|doxycycline|minocycline/i, /doxycycline/i, "a tetracycline"],
    [/aminoglycoside|tobramycin|gentamicin|neomycin/i, /tobramycin/i, "an aminoglycoside"],
    [/azole|clotrimazole|miconazole|ketoconazole|fluconazole|terconazole/i, /clotrimazole|miconazole|ketoconazole|terconazole/i, "an azole antifungal"],
    [/nitrofurantoin|macrobid|macrodantin/i, /nitrofurantoin/i, "nitrofurantoin"],
    [/clindamycin|lincomycin/i, /clindamycin/i, "clindamycin"],
    [/acyclovir|valacyclovir|famciclovir|valtrex|zovirax/i, /acyclovir|famciclovir/i, "an antiviral in the same family"],
    [/benzoyl/i, /benzoyl/i, "benzoyl peroxide"], [/fusidic|fucidin/i, /fusidic|fucidin/i, "fusidic acid"], [/mupirocin|bactroban/i, /mupirocin/i, "mupirocin"],
    [/steroid|cortisone|hydrocortisone|betamethasone|prednis/i, /cortisone|betamethasone|desonide|clobetasone|fluocinolone|triamcinolone|prednicarbate|mometasone|fluticasone|budesonide|beclomethasone|ciclesonide|anusol hc|proctosedyl/i, "a corticosteroid"],
    [/antihistamine|cetirizine|loratadine|diphenhydramine|benadryl/i, /cetirizine|loratadine|desloratadine|fexofenadine|bilastine|rupatadine|diphenhydramine|dimenhydrinate|doxylamine|promethazine/i, "an antihistamine"],
    [/ppi|prazole/i, /prazole/i, "a proton pump inhibitor"], [/penicillin|amoxicillin|cephalosporin|cephalexin/i, /amoxicillin|cephalexin|penicillin/i, "a beta-lactam"]];
  function allergyHits() {
    var a = trim(values.assess_allergies_text), out = [], i;
    if (!a) return out;
    var words = a.toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length >= 5; });
    for (i = 1; i <= ROWS; i++) {
      var nm = trim(values["med" + i + "_name"]); if (!nm) continue;
      var why = "";
      ALLERGY.forEach(function (r) { if (!why && r[0].test(a) && r[1].test(nm)) why = r[2]; });
      if (!why && words.some(function (w) { return nm.toLowerCase().indexOf(w) >= 0; })) why = "the same drug";
      if (why) out.push(nm + " (row " + i + ") may be " + why + ", and the allergy box says: " + a);
    }
    return out;
  }
  function updAllergy() {
    var w = $("allergyWarn"); if (!w) return;
    var hits = allergyHits();
    w.hidden = !hits.length; w.textContent = hits.length ? "Possible allergy conflict. " + hits.join(". ") + ". Check before you prescribe." : "";
  }
  // ---- dose by weight: only where the form's own directions give mg/kg, using the weight typed in the Patient section
  function kgOf(v) {
    var m = /(\d+(?:\.\d+)?)\s*(kg|kilo|lb|lbs|pound)?/i.exec(trim(v)); if (!m) return 0;
    var n = +m[1]; return /lb|pound/i.test(m[2] || "") ? n / 2.2046 : n;
  }
  function updDose() {
    for (var i = 1; i <= ROWS; i++) {
      var el = $("dose" + i); if (!el) continue;
      var dir = trim(values["med" + i + "_direction"]).replace(/[\u2013\u2014]/g, "-"), m = /(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*mg\/kg(?:\/(day|dose))?/i.exec(dir), t = "";
      if (m && trim(values["med" + i + "_name"])) {
        var kg = kgOf(values.patient_weight), mx = /max(?:imum)?(?:\s+dose)?(?:\s+of)?:?\s*(\d+(?:\.\d+)?)\s*(mg|g)\b/i.exec(dir);
        if (!kg) { t = "This dose is by weight. Enter the patient's weight in the Patient section to work it out."; if (!values.__wt_dose) { values.__wt_dose = true; values.__open_pt = true; openMore("pt", true); } }
        else {
          var r1 = Math.round(m[1] * kg * 10) / 10, r2 = m[2] ? Math.round(m[2] * kg * 10) / 10 : 0, cap = mx ? +mx[1] * (mx[2].toLowerCase() === "g" ? 1000 : 1) : 0, hi = r2 || r1;
          var per = (m[3] || "").toLowerCase() === "day" ? " per day in total, divided as the directions say" : (m[3] || "").toLowerCase() === "dose" ? " per dose" : "";
          t = "At " + (Math.round(kg * 10) / 10) + " kg, " + m[1] + (m[2] ? " to " + m[2] : "") + " mg/kg works out to " + r1 + (r2 ? " to " + r2 : "") + " mg" + per +
            (cap ? (hi > cap ? ", which is over the form's maximum of " + cap + " mg" : " (the form's maximum is " + cap + " mg)") : "") + ". Check it before you prescribe.";
        }
      }
      el.textContent = t; el.hidden = !t;
    }
  }

  // ---- what is still missing before the form is complete
  function progress() {
    var out = [], own = tile.own, rx = values.__mode === "rx";
    var add = function (label, ok, id) { out.push({ label: label, ok: !!ok, id: id }); };
    add("patient name", trim(values.patient_first_name) && trim(values.patient_last_name), trim(values.patient_first_name) ? "f_patient_last_name" : "f_patient_first_name");
    add("date of birth", dobValid(trim(values.patient_dob)), "f_patient_dob");
    add("health card number", trim(values.patient_health_card_no) && hcnOk(values.patient_health_card_no) !== false, "f_patient_health_card_no");
    if (!own) {
      add("consent", values.consent_individual || values.consent_sdm, "f_consent_individual");
      add("allergies", values.allergies_nka || trim(values.assess_allergies_text), "f_assess_allergies_text");
      if (rx) add("criteria and red flags", critOk(), "f_elig_no_red_flags");
    }
    if (rx || own) {
      if (!own) add("prescription", trim(values.med1_name) && trim(values.med1_direction) && trim(values.med1_quantity), !trim(values.med1_name) ? "f_med1_name" : !trim(values.med1_quantity) ? "f_med1_quantity" : "f_med1_direction");
      add("doctor, or no primary care provider", values.no_pcp || (trim(values.prescriber_last_name) && trim(values.prescriber_fax)), trim(values.prescriber_last_name) ? "f_prescriber_fax" : "f_prescriber_last_name");
    } else {
      add("reason no prescription was issued", trim(values.care_plan_notes), "f_care_plan_notes");
      if (values.__mode === "refer") add("how soon the patient should be seen", trim(values.__ref_urgency), "refUrg");
    }
    add("pharmacist and OCP number", trim(values.pharmacist_name) && trim(values.ocp_number), "pharmPick");
    return out;
  }
  function updProgress() {
    var fill = $("progFill"); if (!fill || !tile) return;
    var list = progress(), done = list.filter(function (x) { return x.ok; }).length, miss = $("progMiss");
    fill.style.width = Math.round(100 * done / list.length) + "%";
    $("progText").textContent = done === list.length ? "Complete. Ready to download." : done + " of " + list.length + " done. Still needed:";
    miss.textContent = "";
    list.filter(function (x) { return !x.ok; }).forEach(function (x) {
      var b = h("button", { type: "button", class: "chip solo miss", text: x.label });
      b.addEventListener("click", function () {
        var el = $(x.id); if (!el) return;
        var fold = el.closest("[hidden]"); if (fold && fold.id && fold.id.indexOf("more_") === 0) openMore(fold.id.slice(5), true);
        try { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      });
      miss.appendChild(b);
    });
  }

  // ---- a half-filled form is held in this tab for up to an hour, so an interruption does not lose it
  var DRAFT_MS = 60 * 60 * 1000, draftT = null;
  function saveDraft() {
    if (!tile || !user) return;
    clearTimeout(draftT);
    draftT = setTimeout(function () { if (tile && user) store("sessionStorage", "ma_draft", JSON.stringify({ user: user, label: tile.label, values: values, at: Date.now() })); }, 300);
  }
  function clearDraft() { clearTimeout(draftT); store("sessionStorage", "ma_draft", null); }
  function loadDraft() {
    var d; try { d = JSON.parse(store("sessionStorage", "ma_draft") || "null"); } catch (e) { d = null; }
    if (!d || !d.values || d.user !== user || Date.now() - d.at > DRAFT_MS) { if (d) store("sessionStorage", "ma_draft", null); return null; }
    return d;
  }
  function resumeForm(d) {
    var t = FORMS.tiles.filter(function (x) { return x.label === d.label; })[0]; if (!t) return false;
    startForm(t); values = d.values;
    if (values.__mode === "norx" || !values.__mode) values.__mode = values.refer_md_np_other ? "refer" : values.not_issued_in_person || values.not_issued_virtual ? "otc" : "rx";
    if (!values.__stage) values.__stage = "form";
    if (trim(values.assess_history_text)) {      // a form begun when history had its own box: fold it into the notes
      values.assessment_notes = trim(values.assess_history_text) + (trim(values.assessment_notes) ? "\n" + values.assessment_notes : ""); values.assess_history_text = "";
    }
    renderForm(); autoNotes();
    return true;
  }

  function startForm(t) {
    tile = t; values = {};
    profile = loadProfile();
    values.__remember = true; values.__inc_letter = true; values.__inc_handout = true;
    if (profile) {
      values.pharmacist_name = profile.pharmacist || [profile.first, profile.last].map(trim).filter(Boolean).join(" ");
      values.ocp_number = profile.ocp || profile.license || "";
      var ph = profile.pharmacies[profile.sel] || profile.pharmacies[0];
      if (ph) { values.__ph_address = ph.address || ""; values.__ph_phone = ph.phone || ""; values.__ph_fax = ph.fax || ""; values.__ph_name = ph.name || ""; }
    }
    // this pharmacy's own details from the setup screen, until the pharmacist has a saved pharmacy of their own
    if (!trim(values.__ph_address) && !trim(values.__ph_phone)) { values.__ph_address = site.address || ""; values.__ph_phone = site.phone || ""; values.__ph_fax = site.fax || ""; values.__ph_name = site.name || ""; }
    // the pharmacy on every document is the one entered on the Pharmacy setup screen
    values.__ph_name = site.name || ""; values.__ph_address = site.address || ""; values.__ph_phone = site.phone || ""; values.__ph_fax = site.fax || "";
    if (trim(site.address) && normAddr(values.__ph_address) === normAddr(site.address) && !trim(values.__ph_fax)) values.__ph_fax = site.fax || "";
    if (t.own) { /* its own form: no minor ailment list to tick */ } else if (t.p1) values[t.p1] = true; else { values.ailment_other = true; values.ailment_other_text = t.label; }
    // usual answers, ticked for a new form; the pharmacist changes the exceptions
    ["consent_individual", "interactions_none", "liver_no", "renal_no", "other_pharmacy_no"].concat(t.own ? [] : ["elig_valid_health_number", "elig_not_precluded", "issued_in_person"])
      .forEach(function (n) { values[n] = true; });
    values.sign_date = today(); values.__mode = "rx";
    values.__stage = t.own || !crit().items.length ? "form" : "check";
    // the doctor is told by fax on the day of the visit unless the form says otherwise
    values.pcp_fax = true; values.pcp_notified_date = today(); if (!t.own) values.pcp_notified = true;
    usualPreload();
    if (values.med1_name) values.med1_qauto = "";
    renderForm(); show("form");
    if (values.med1_name) autoQty(1);
    autoNotes(true);
    var first = $(values.__stage === "check" ? "f_patient_dob" : "f_patient_first_name"); if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
  }
  function setField(name, val) {
    values[name] = val;
    var el = $("f_" + name);
    if (!el) return;
    if (el.type === "checkbox") el.checked = !!val; else el.value = val || "";
  }

  // medication order auto-fill (same behaviour as the fillable PDFs)
  var ROWS = 3;
  function medRow(cb) { for (var i = 1; i <= ROWS; i++) if (values["med" + i + "_src"] === cb) return i; return 0; }
  function medApply(cb, i) {
    var m = tile.meds[cb], b = m[4] ? String(values[m[4]] || "").trim() : "";
    setField("med" + i + "_name", m[0]); setField("med" + i + "_strength", m[1]);
    setField("med" + i + "_direction", m[2].replace("{b}", b || "____"));
    if (m[3]) {
      if (m[3].indexOf("{b}") < 0) setField("med" + i + "_quantity", m[3]);
      else if (b) setField("med" + i + "_quantity", m[3].replace("{b}", b));
    }
    autoQty(i);
  }
  function medToggle(cb) {
    var m = tile.meds[cb], i = medRow(cb), has = i && values["med" + i + "_name"];
    if (values[cb]) {
      if (has) return;
      for (i = 1; i <= ROWS; i++) if (!values["med" + i + "_name"]) { values["med" + i + "_src"] = cb; medApply(cb, i); return; }
      note("All " + ROWS + " medication order rows are full. Clear a row to add this one.", true);
    } else if (has && values["med" + i + "_name"] === m[0]) {
      ["name", "strength", "quantity", "direction"].forEach(function (p) { setField("med" + i + "_" + p, ""); });
      values["med" + i + "_src"] = ""; values["med" + i + "_qauto"] = "";
    }
  }
  function onChange(el) {
    var name = el.getAttribute("data-n");
    if (!name) return;
    if (el.type === "checkbox") {
      values[name] = el.checked;
      if (el.checked) GROUPS.concat((tile && tile.groups) || []).forEach(function (g) {
        if (g.indexOf(name) >= 0) g.forEach(function (o) { if (o !== name) setField(o, false); });
      });
      if (tile && tile.meds[name]) medToggle(name);
      if (name === "no_pcp") applyNoPcp(true);
      if (name === "gender_M" || name === "gender_F") {       // "pregnant or breastfeeding" answers itself for a male patient
        var pregSet = values.preg_bf_yes || values.preg_bf_no || values.preg_bf_na;
        if (values.gender_M && !pregSet) { setField("preg_bf_na", true); values.__preg_auto = true; }
        else if (!values.gender_M && values.__preg_auto && values.preg_bf_na) { setField("preg_bf_na", false); values.__preg_auto = false; }
      }
      if (/^preg_bf_/.test(name)) values.__preg_auto = false;
    } else {
      values[name] = el.value;
      var ob = /^(.+)_b$/.exec(name);              // typing in an "Other: ____" blank ticks its box
      if (ob && trim(el.value) && !values[ob[1]] && $("f_" + ob[1]) && $("f_" + ob[1]).type === "checkbox") setField(ob[1], true);
      if (name === "patient_dob") { updAge(); applyAge(); }
      var mq = /^med(\d)_(direction|strength|name)$/.exec(name); if (mq) autoQty(+mq[1]);
      if (name === "care_plan_notes" && values.__mode !== "rx") setField("rationale_in_notes", !!trim(el.value));
      if (name === "assess_allergies_text" && trim(el.value) && values.allergies_nka) setField("allergies_nka", false);
      if (name === "patient_health_card_no") updHcn();
      if (name === "prescriber_last_name") docPick();
      if (name === "med1_name" && values.__preloaded) { values.__preloaded = ""; renderPre(); }
      var cbName = tile && tile.blur[name];
      if (cbName && values[cbName]) { var i = medRow(cbName); if (i && values["med" + i + "_name"] === tile.meds[cbName][0]) medApply(cbName, i); }
    }
    if (name === values.med1_src && !values[name] && values.__preloaded) { values.__preloaded = ""; renderPre(); }
    if (name === "allergies_nka" && el.checked && trim(values.assess_allergies_text)) setField("assess_allergies_text", "");
    syncMode();
    if (name === "__fu_list" && el.checked && !trim(values.__fu_ref)) setField("__fu_ref", (trim(values.patient_first_name).charAt(0) + trim(values.patient_last_name).charAt(0)).toUpperCase());
    applyCond(); if (el.type === "checkbox") applyMode();
    autoNotes();
    if (values.__stage === "check") updCheck();
    saveDraft();
  }

  // ---------------------------------------------------------------- form rendering
  function input(name, label, opt) {
    opt = opt || {};
    var el = opt.area ? h("textarea", { id: "f_" + name, "data-n": name, rows: opt.rows || 3 })
                      : h("input", { id: "f_" + name, "data-n": name, type: opt.type || "text", autocomplete: "off",
                                     inputmode: opt.mode, placeholder: opt.ph });
    el.value = values[name] || "";
    if (!label) { el.setAttribute("aria-label", opt.aria || name); return el; }
    return h("label", { class: "fld" + (opt.wide ? " wide" : ""), for: "f_" + name }, h("span", { text: label }), el);
  }
  function check(name, label, cls) {
    var box = h("input", { id: "f_" + name, "data-n": name, type: "checkbox" });
    box.checked = !!values[name];
    return h("label", { class: "chk " + (cls || ""), for: "f_" + name }, box, h("span", { text: label }));
  }
  function card(title, note2) {
    var c = h("section", { class: "card" }, h("h2", { text: title }));
    if (note2) c.appendChild(h("p", { class: "hint", text: note2 }));
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) c.appendChild(arguments[i]);
    return c;
  }
  function grid() { var g = h("div", { class: "grid" }); for (var i = 0; i < arguments.length; i++) g.appendChild(arguments[i]); return g; }
  function row() { var g = h("div", { class: "row" }); for (var i = 0; i < arguments.length; i++) if (arguments[i]) g.appendChild(arguments[i]); return g; }
  function q(label) { var g = h("div", { class: "q" }, h("span", { class: "ql", text: label })); for (var i = 1; i < arguments.length; i++) g.appendChild(arguments[i]); return g; }

  // the pharmacist list comes from the pharmacy setup screen (STAFF, filled by refreshSite)
  function pharmPick() {
    var sel = h("select", { id: "pharmPick" });
    sel.appendChild(h("option", { value: "", text: "Choose a pharmacist…" }));
    STAFF.forEach(function (s, i) { sel.appendChild(h("option", { value: String(i), text: s[0] + " (OCP " + s[1] + ")" })); });
    sel.appendChild(h("option", { value: "other", text: "Someone else (type below)" }));
    STAFF.forEach(function (s, i) { if (trim(values.pharmacist_name).toLowerCase() === s[0].toLowerCase()) sel.value = String(i); });
    sel.addEventListener("change", function () {
      var s = STAFF[sel.value];
      if (s) { setField("pharmacist_name", s[0]); setField("ocp_number", s[1]); }
      applyCond();
      if (!s && sel.value === "other") { setField("pharmacist_name", ""); setField("ocp_number", ""); $("f_pharmacist_name").focus(); }
    });
    return h("label", { class: "fld", for: "pharmPick" }, h("span", { text: "Pharmacist" }), sel);
  }
  function rewriteBtn() {
    var b = h("button", { type: "button", class: "ghost small", id: "btnRewrite", text: "Rewrite the notes from my ticks", hidden: true });
    b.addEventListener("click", function () { autoNotes(true); });
    return h("div", {}, b);
  }
  function syncAll() {
    Array.prototype.forEach.call(document.querySelectorAll("#formBody button.all"), function (b) {
      b.textContent = b._names.every(function (n) { return values[n]; }) ? "Untick all" : b._rf ? "Tick all except red flags" : "Tick all";
    });
  }
  function ailmentCards(blocks) {
    var out = [], cur = null, BL = /(\{b(?::\w+)?\})/, src = blocks || tile.blocks;
    src.forEach(function (b) {
      if (b.k === "sig") return;                    // signature line: print only
      if (b.k === "gap") { cur = null; return; }
      if (b.k === "bar" || !cur) {
        cur = h("section", { class: "card" }); out.push(cur);
        if (b.k === "bar") {
          cur.appendChild(h("h2", {}, b.t, b.i ? h("em", { text: " " + b.i }) : null));
          if (!tile.own && (FOLD_RX.test(b.t) || FOLD_NO.test(b.t))) { cur.setAttribute("data-bar", b.t); cur.setAttribute("data-i", String(out.length)); }
          return;
        }
      }
      if (b.k === "sub") {
        var h3 = h("h3", { class: b.g ? "band" : "" }, b.t, b.i ? h("em", { text: " " + b.i }) : null);
        if (/must check all/i.test(b.i || "")) {       // one tap for the whole list; untick whatever does not apply
          var names = [], rfs = 0, bs = src, k = bs.indexOf(b) + 1;
          for (; k < bs.length && bs[k].k !== "sub" && bs[k].k !== "bar" && bs[k].k !== "gap"; k++) {
            if (bs[k].k === "item" && bs[k].n) { if (RF.test(bs[k].t)) rfs++; else names.push(bs[k].n); }
            if (bs[k].k === "cols") bs[k].c.forEach(function (col) { col.forEach(function (it) { if (RF.test(it.t)) rfs++; else names.push(it.n); }); });
          }
          var all = h("button", { type: "button", class: "ghost small all" });
          all._names = names; all._rf = rfs;
          all.addEventListener("click", function () {
            var on = !names.every(function (n) { return values[n]; });
            names.forEach(function (n) { setField(n, on); });
            applyAge(); autoNotes(); if (values.__stage === "check") updCheck(); saveDraft();
          });
          h3.appendChild(all);
        }
        cur.appendChild(h3);
      }
      else if (b.k === "notes") cur.appendChild(input(b.n, b.t, { area: true, rows: 5, wide: true }));
      else if (b.k === "cols") {
        var wrap = h("div", { class: "cols" });
        b.c.forEach(function (col, i) {
          var g = h("div", {}, b.h[i] ? h("h4", { text: b.h[i] }) : null);
          col.forEach(function (it) { g.appendChild(check(it.n, it.t)); });
          wrap.appendChild(g);
        });
        cur.appendChild(wrap);
      } else if (b.k === "item") {
        var cls = "lvl" + b.l;
        if (!b.n) { cur.appendChild(h("p", { class: "plain " + cls + (b.b ? " strong" : ""), text: b.t })); return; }
        var parts = b.t.split(BL);
        if (parts.length === 1) { cur.appendChild(check(b.n, b.t, cls)); return; }
        var box = h("input", { id: "f_" + b.n, "data-n": b.n, type: "checkbox" }); box.checked = !!values[b.n];
        var line = h("span", { class: "inl" });
        parts.forEach(function (p) {
          if (!p) return;
          if (BL.test(p)) {
            var inp = input(b.n + "_b", null, { aria: b.t.replace(BL, "").slice(0, 60) });
            inp.className = p.indexOf("fill") > 0 ? "blank fill" : p.indexOf("date") > 0 ? "blank date" : "blank";
            if (p.indexOf("date") > 0) inp.type = "date";
            line.appendChild(inp);
          } else line.appendChild(h("label", { for: "f_" + b.n, text: p }));
        });
        cur.appendChild(h("div", { class: "chk " + cls }, box, line));
      } else if (b.k === "row") {                   // one line of the form: text, tick boxes and short fields side by side
        var rw = h("div", { class: "q" + (b.l ? " lvl" + b.l : "") });
        b.p.forEach(function (p, pi) {
          if (p[0] === "x") {                       // a second question on the same printed line gets its own line here
            var nx = b.p[pi + 1];
            if (rw.childNodes.length && nx && nx[0] !== "c") { cur.appendChild(rw); rw = h("div", { class: "q" + (b.l ? " lvl" + b.l : "") }); }
            return;
          }
          if (p[0] === "t") rw.appendChild(h("span", { class: "ql" + (p[2] ? " strong" : ""), text: p[1] }));
          else if (p[0] === "c") rw.appendChild(check(p[1], p[2].replace(/:$/, "")));
          else if (p[0] === "f") rw.appendChild(input(p[1], p[2] || null, { aria: p[1].replace(/_/g, " "), type: /_date$/.test(p[1]) ? "date" : "text", mode: /_value$|_total$/.test(p[1]) ? "decimal" : null }));
        });
        cur.appendChild(rw);
      }
    });
    return out;
  }

  function renderForm() {
    var root = $("formBody"); root.textContent = "";
    $("formTitle").textContent = tile.label;
    setIcon($("formIco"), tile.icon);
    $("actions").hidden = values.__stage === "check"; $("reportBox").hidden = true;
    if (values.__stage === "check") { renderCheck(root); note(""); return; }
    $("formSub").textContent = tile.own ? tile.doc + ". Its own two-page form, with the same doctor letter and patient sheet."
                             : tile.generic ? "General assessment form. No condition-specific checklist has been added for this ailment yet, so the second page is free-text notes."
                                            : "Assessment and prescription form with the " + tile.title + " checklist.";
    $("formSub").textContent += " Your usual answers are already ticked: change any that do not apply. Allergies always need your own answer.";
    setTimeout(syncAll, 0);
    var add = function (el) { root.appendChild(el); };
    if (!tile.own) {
      var back = h("button", { type: "button", class: "ghost small", text: "Back to the quick check" });
      back.addEventListener("click", function () { values.__stage = "check"; renderForm(); saveDraft(); window.scrollTo(0, 0); });
      if (crit().items.length) add(h("div", { class: "chips modebar" }, back));
    }
    var dobFld = input("patient_dob", "Date of birth", { mode: "numeric", ph: "YYYYMMDD" });
    dobFld.appendChild(h("span", { id: "dobAge", class: "age" }));
    var hcnFld = input("patient_health_card_no", "Health card no.", { ph: "1234-567-890-AB" });
    hcnFld.appendChild(h("span", { id: "hcnNote", class: "age" }));
    add(card("Patient", null,
      grid(
      input("patient_first_name", "First name"), input("patient_last_name", "Last name"),
      dobFld, hcnFld,
      input("patient_address", "Address", { wide: true })),
      more("pt", "phone, gender, height and weight", ["patient_phone", "gender_M", "gender_F", "gender_other", "patient_height", "patient_weight"], grid(
      input("patient_phone", "Phone no.", { mode: "tel" }),
      h("div", { class: "fld" }, h("span", { text: "Gender" }), row(check("gender_M", "M"), check("gender_F", "F"), input("gender_other", null, { aria: "Other gender", ph: "Other" }))),
      input("patient_height", "Height"), input("patient_weight", "Weight")))));
    setTimeout(function () { updAge(); updHcn(); applyAge(); updProgress(); }, 0);
    var forget = h("button", { type: "button", class: "ghost small", id: "btnForget", text: "Forget my saved name and OCP number", hidden: !profile });
    forget.addEventListener("click", function () {
      store("localStorage", profKey(), null); profile = null; setField("__remember", false); renderChips();
      forget.hidden = true; note("Your saved name and OCP number were removed from this device.");
    });
    var lastFld = input("prescriber_last_name", "Last name", { ph: "Type to find a saved doctor" });
    lastFld.querySelector("input").setAttribute("list", "docList");
    var noPcp = h("input", { id: "noPcpTop", type: "checkbox" });
    noPcp.addEventListener("change", function () { setField("no_pcp", noPcp.checked); applyNoPcp(true); autoNotes(); });
    var docRm = h("button", { type: "button", class: "ghost small", id: "btnDocRemove", text: "Remove this doctor from the saved list" });
    docRm.addEventListener("click", function () {
      var k = docKey(formDoctor());
      store("localStorage", "ma_doctors", JSON.stringify(loadDoctors().filter(function (o) { return docKey(o) !== k; }))); renderDoctors();
    });
    add(card("Prescriber (the patient's doctor)", "The patient's family doctor or nurse practitioner. A new doctor is saved for this pharmacy when you download; next time, start typing the last name and pick them to fill in the rest.",
      h("label", { class: "chk", for: "noPcpTop" }, noPcp, h("span", { text: "No primary care provider (nobody to notify, no doctor letter)" })),
      h("div", { id: "docFields", class: "stack" }, h("datalist", { id: "docList" }),
      grid(lastFld, input("prescriber_first_name", "First name"), input("prescriber_fax", "Fax no.", { mode: "tel" })),
      more("doc", "phone, CPSO number and address", [], grid(
      input("prescriber_phone", "Phone no.", { mode: "tel" }), input("prescriber_license_no", "License no. (CPSO)"),
      input("prescriber_address", "Address", { wide: true })),
      h("div", { class: "row" }, h("a", { class: "lk", href: "https://register.cpso.on.ca/", target: "_blank", rel: "noopener", text: "Look up on the CPSO register" }), docRm)))));
    if (!tile.own) {
    add(card("Informed consent to provide prescribing services", null,
      check("consent_individual", "Verbal consent received from the eligible individual"),
      check("consent_sdm", "Verbal consent received from the eligible individual's substitute decision maker"),
      grid(input("sdm_name", "Substitute decision maker name"), input("sdm_relation", "Relation"))));
    add(card("Eligibility", "Must meet criteria to proceed with assessment for minor ailment.",
      check("elig_valid_health_number", "Has a valid Ontario health care number"),
      check("elig_not_precluded", "Is not precluded from receiving minor ailment services based on the claim maximums listed in Table 1 in the EO notice"),
      h("p", { class: "plain" }, "Presents with: ", h("strong", { text: tile.p1 ? tile.title : tile.label }), tile.p1 ? " (ticked on the form)" : " (written under Other on the form)"),
      check("elig_no_red_flags", "Patient qualifies for minor ailment and presents no red flags that would automatically be referred to another care provider")));
    }
    ailmentCards().forEach(function (c) {
      if (c.getAttribute("data-bar")) {
        var fb = h("button", { type: "button", class: "ghost small morebtn foldbtn" });
        fb._fold = true; fb._label = FOLD_RX.test(c.getAttribute("data-bar")) ? "non-prescription treatment options" : "prescription treatment options";
        fb.addEventListener("click", function () { values["__open_bar_" + c.getAttribute("data-i")] = c.hidden; applyMode(); });
        add(fb);
      }
      add(c);
    });
    ageCriteria().forEach(function (c) { var w = wrapOf(c.n, ".chk"); if (w) w.appendChild(h("span", { class: "age", id: "agew_" + c.n })); });
    var yn = function (p, third, thirdLabel) { return [check(p + "_yes", "Yes"), check(p + "_no", "No")].concat(third ? [check(p + "_" + third, thirdLabel)] : []); };
    if (!tile.own) {
    add(card("Assessment", null,
      input("assess_conditions_text", "Medical conditions", { area: true, rows: 2, wide: true }),
      check("assess_med_list_attached", "Current medication, herbal and OTC list attached"),
      q.apply(null, ["Taking medications from another pharmacy?"].concat(yn("other_pharmacy"))),
      row(input("assess_interactions_text", "Drug interactions"), check("interactions_none", "None")),
      row(input("assess_allergies_text", "Allergies"), check("allergies_nka", "NKA")),
      q.apply(null, ["Pregnant or breastfeeding?"].concat(yn("preg_bf", "na", "N/A"))),
      q.apply(null, ["Existing liver impairment?"].concat(yn("liver", "unknown", "Unknown"))),
      q.apply(null, ["Existing renal impairment?"].concat(yn("renal", "unknown", "Unknown"))),
      grid(input("scr_value", "SCr (umol/L)", { mode: "decimal" }), input("scr_date", "SCr date", { type: "date" }),
           input("egfr_value", "eGFR (mL/min)", { mode: "decimal" }), input("egfr_date", "eGFR date", { type: "date" })),
      input("assessment_notes", "History of presenting complaint and notes", { area: true, rows: 4, wide: true }), rewriteBtn()));
    var cpNotes = input("care_plan_notes", "Notes", { area: true, wide: true });
    cpNotes.querySelector("span").id = "cpNotesLbl";
    add(card("Care plan", null,
      h("div", { class: "stack", id: "cpNot" },
      h("h3", { text: "Prescription not issued by the pharmacist" }),
      h("p", { class: "hint", style: "margin:0", text: "Tick one of these when you are not prescribing. A referral opens the referral note below; the doctor letter is left out." }),
      row(check("not_issued_in_person", "In-person care"), check("not_issued_virtual", "Virtual care/telephone")),
      row(check("refer_md_np_other", "Refer to MD/NP/Other"), check("recommend_otc", "Recommend OTC"), check("recommend_non_pharm", "Recommend non-pharm")),
      row(check("not_issued_other", "Other"), input("not_issued_other_text", null, { aria: "Other care plan" })),
      check("rationale_in_notes", "Rationale provided in the notes below")),
      h("div", { class: "stack", id: "cpIss" },
      h("h3", { text: "Prescription issued by the pharmacist" }),
      row(check("issued_in_person", "In-person care"), check("issued_virtual", "Virtual care/telephone")),
      row(check("pcp_notified", "Primary care provider notified"), check("pcp_phone", "Phone"), check("pcp_fax", "Fax"), check("no_pcp", "No primary care provider")),
      grid(input("pcp_notified_date", "Date notified", { type: "date" }))),
      cpNotes));
    var urg = h("div", { class: "chips", id: "refUrg", tabindex: "-1" }, h("span", { class: "cl", text: "To be seen:" }));
    ["In the emergency department now", "Within 24 hours", "Within a few days", "At the next routine visit"].forEach(function (u) {
      var ub = h("button", { type: "button", class: "chip solo" + (values.__ref_urgency === u ? " on" : ""), "aria-pressed": values.__ref_urgency === u ? "true" : "false", text: u });
      ub.addEventListener("click", function () {
        values.__ref_urgency = u;
        Array.prototype.forEach.call(urg.querySelectorAll("button"), function (o) { var on = o === ub; o.className = "chip solo" + (on ? " on" : ""); o.setAttribute("aria-pressed", on ? "true" : "false"); });
        autoNotes(); saveDraft();
      });
      urg.appendChild(ub);
    });
    var toChips = h("div", { class: "chips" }, h("span", { class: "cl", text: "Refer to:" }));
    ["Family doctor or nurse practitioner", "Walk-in or urgent care clinic", "Emergency department"].forEach(function (w) {
      var wb = h("button", { type: "button", class: "chip solo", text: w });
      wb.addEventListener("click", function () { setField("__ref_to", w); autoNotes(); saveDraft(); });
      toChips.appendChild(wb);
    });
    var refCard = card("Referral", "Prints as a one-page note for the patient to take with them. It says why you are referring and how soon they should be seen.",
      urg, toChips, grid(input("__ref_to", "Refer to", { wide: true })),
      input("__ref_reason", "Reason for referral", { area: true, rows: 3, wide: true }));
    refCard.id = "refCard"; refCard.hidden = true; add(refCard);
    }
    var meds = h("div", { class: "meds" });
    for (var i = 1; i <= ROWS; i++) meds.appendChild(h("div", { class: "med", id: "medRow" + i }, h("span", { class: "num", text: String(i) }),
      input("med" + i + "_name", "Name"), input("med" + i + "_strength", "Strength"), input("med" + i + "_quantity", "Quantity"),
      input("med" + i + "_direction", "Direction (dose, frequency, route)", { area: true, rows: 2, wide: true }),
      h("p", { class: "dose wide", id: "dose" + i, hidden: true })));
    meds.insertBefore(h("div", { class: "chips", id: "usualChips" }), meds.firstChild);
    setTimeout(function () { renderUsual(); renderPre(); }, 0);
    var medCard = card(tile.own ? "Prescription details for the doctor letter and patient sheet" : "Medication order",
      tile.own ? "Ticking a dose in the medication order above fills the next empty row. These rows print on the doctor letter and the patient sheet, not on the form itself. Add the strength and quantity, and edit anything before you download."
               : tile.generic ? null : "Ticking a prescription or non-prescription treatment above fills the next empty row. What you prescribe is remembered on this device when you download and offered as a one-tap usual prescription next time. The quantity fills itself when the directions give a fixed dose and length of treatment. Edit anything before you download.", meds);
    medCard.insertBefore(h("p", { class: "warn", id: "allergyWarn", role: "alert", hidden: true }), meds);
    medCard.id = "medCard"; add(medCard);
    var fuChips = h("div", { class: "chips" }, h("span", { class: "cl", text: "Follow up in:" }));
    [[3, "3 days"], [7, "1 week"], [14, "2 weeks"]].forEach(function (f) {
      var fb2 = h("button", { type: "button", class: "chip solo", text: f[1] });
      fb2.addEventListener("click", function () { setField("__fu_due", addDays(trim(values.sign_date) || today(), f[0])); saveDraft(); });
      fuChips.appendChild(fb2);
    });
    add(card("Sign-off and follow-up", "The signature line is left blank for signing the printed form.",
      grid(pharmPick(), input("sign_date", "Date", { type: "date" })),
      h("div", { id: "pharmManual" }, grid(input("pharmacist_name", "Pharmacist name"), input("ocp_number", "OCP number"))),
      tile.own ? null : input("monitoring_next_steps", "Monitoring parameters / next steps", { area: true, rows: 2, wide: true }),
      fuChips, grid(input("__fu_due", "Planned follow-up date (printed on the patient sheet)", { type: "date" })),
      check("__fu_list", "Add this follow-up to the pharmacy's reminder list"),
      h("div", { id: "fuRefWrap" }, grid(input("__fu_ref", "Reminder label (initials only, no full names)"))),
      tile.own ? null : more("fu", "follow-up completed (filled in after you check in with the patient)", ["followup_notes", "followup_date", "followup_phone", "followup_in_person"],
        input("followup_notes", "Follow-up with patient completed (safety, efficacy)", { wide: true }),
        row(input("followup_date", "Follow-up date", { type: "date" }), check("followup_phone", "Phone"), check("followup_in_person", "In-person")))));
    add(card("Documents", null, h("p", { class: "plain", id: "extraSum" }), more("extra", "document options", [],
      h("p", { class: "hint", text: "Each document prints after the assessment form, starting on its own page." }),
      check("__inc_letter", "Primary care provider notification: a one-page letter with the prescription issued and the clinical rationale"),
      h("p", { class: "hint", text: tile.own ? "Addressed to the provider in the Prescriber section. Untick it if the patient has no primary care provider."
                                             : "Addressed to the provider in the Prescriber section, and omitted when \u201cNo primary care provider\u201d is ticked." }),
      h("div", { id: "incRefWrap", hidden: true }, check("__inc_referral", "Referral letter: one page for the patient to give to the provider they are referred to")),
      check("__inc_handout", "Patient information sheet: the prescription, self-care measures, non-prescription options and when to seek medical attention for " + (tile.p1 ? tile.title : tile.label)),
      input("handout_extra", "Additional instructions for the patient (optional; printed on the patient information sheet)", { area: true, rows: 2, wide: true }),
      h("div", {}, forget))));
    renderChips();
    renderDoctors();
    applyNoPcp(false);
    // short sections sit side by side on a wide screen
    [["Patient", "Prescriber (the patient's doctor)"], ["Informed consent to provide prescribing services", "Eligibility"], ["Sign-off and follow-up", "Documents"]].forEach(function (pr) {
      var cards = Array.prototype.filter.call(root.children, function (c) { return c.tagName === "SECTION" && c.firstChild && pr.indexOf(c.firstChild.textContent) >= 0; });
      if (cards.length !== 2 || cards[0].nextSibling !== cards[1]) return;
      var duo = h("div", { class: "duo" }); root.insertBefore(duo, cards[0]); duo.appendChild(cards[0]); duo.appendChild(cards[1]);
    });
    markRf(root);
    applyMode(); applyCond(); applyAge(); updAllergy(); updDose(); updProgress();
    note("");
  }

  // the PDF ticks the label boxes next to typed answers so the printed form reads as complete
  function exportValues() {
    var v = Object.assign({}, values);
    // the pharmacy on every page is the one from Pharmacy setup (for an issued account, the one the administrator set)
    if (site.locked || siteReady()) { v.__ph_name = site.name || ""; v.__ph_address = site.address || ""; v.__ph_phone = site.phone || ""; v.__ph_fax = site.fax || ""; }
    // history and notes are one box on screen: it prints in the form's notes area, and the history line points to it
    if (!tile.own && trim(v.assessment_notes) && !trim(v.assess_history_text)) v.assess_history_text = "See notes";
    [["assess_history", "assess_history_text"], ["assess_conditions", "assess_conditions_text"], ["assess_interactions", "assess_interactions_text"],
     ["assess_allergies", "assess_allergies_text"], ["scr_available", "scr_value"], ["egfr_available", "egfr_value"]]
      .forEach(function (p) { if (String(v[p[1]] || "").trim()) v[p[0]] = true; });
    return v;
  }
  function note(msg, bad) { var n = $("formNote"); n.textContent = msg; n.className = "note" + (bad ? " bad" : msg ? " good" : ""); }

  function saveFile(name, bytes) {
    var url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), a = h("a", { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  async function download() {
    if (!stillAllowed()) return;
    var btn = $("btnDownload"); btn.disabled = true; note("Building the PDF…");
    try {
      if (values.__remember) { rememberFromForm(); if (!values.no_pcp) rememberDoctor(); usualLearn(); renderChips(); renderDoctors(); renderUsual(); }
      var letter = !!values.__inc_letter && !values.no_pcp, handout = !!values.__inc_handout, referral = !tile.own && values.__mode === "refer" && !!values.__inc_referral;
      var bytes = await window.buildPdf(window.PDFLib, FORMS, tile, exportValues(), { letter: letter, handout: handout, referral: referral, handouts: window.HANDOUTS });
      var last = String(values.patient_last_name || "").replace(/[^A-Za-z0-9 _-]/g, "").trim();
      var name = (tile.file ? [tile.file] : ["Minor Ailment", tile.short.replace(/[^A-Za-z0-9 _-]/g, "")]).concat([last, values.sign_date || today()]).filter(Boolean).join(" - ") + ".pdf";
      var dl = await within(dlP, 8000);
      if (!dl && !window.claude) saveFile(name, bytes);          // hosted on its own site: an ordinary browser download
      else if (!dl) { note("This view can't save files. Open the page in a browser on a computer and try again.", true); return; }
      else await dl.save({ filename: name, data: bytes });
      logVisit(); clearDraft();
      var missing = progress().filter(function (x) { return !x.ok; }).map(function (x) { return x.label; });
      note("Saved " + name + (letter || handout || referral ? " with the " + [letter ? "doctor letter" : "", referral ? "referral note" : "", handout ? "patient sheet" : ""].filter(Boolean).join(" and ") : "") + "." +
        (missing.length ? " Still blank on the form: " + missing.join(", ") + "." : "") + (allergyHits().length ? " Check the allergy warning." : "") +
        (letter && !trim(values.prescriber_last_name) ? " The doctor letter has no doctor name on it yet." : "") +
        (values.__inc_letter && values.no_pcp ? " No doctor letter, because \u201cNo primary care provider\u201d is ticked." : "") +
        (hcnOk(values.patient_health_card_no) === false ? " Check the health card number." : "") +
        "");
    } catch (e) {
      var code = e && e.code;
      note(code === "declined" ? "Download cancelled. Your form is still here."
         : code === "host_unavailable" || code === "unavailable" ? "This app can't save files. Open the page in a browser on a computer to download."
         : code === "rate_limited" ? "A save prompt is already open. Answer it, then try again."
         : "The PDF could not be created. Check the form and try again.", true);
    } finally { btn.disabled = false; }
  }

  // each download adds one line to the activity log on this device: date, condition, outcome, pharmacist. Nothing about the patient.
  function logVisit() {
    if (values.__logged === values.sign_date + "|" + values.__mode) return;      // downloading the same form again counts once
    values.__logged = values.sign_date + "|" + values.__mode;
    var log = loadList("ma_log");
    log.push({ d: trim(values.sign_date) || today(), c: tile.label, o: tile.own ? "rx" : values.__mode, by: trim(values.pharmacist_name), u: user, v: VERSION });
    saveList("ma_log", log.slice(-5000));
    if (values.__fu_list && trim(values.__fu_due)) {
      var fu = loadList("ma_followups");
      fu.push({ due: trim(values.__fu_due), c: tile.label, ref: trim(values.__fu_ref).slice(0, 12), by: trim(values.pharmacist_name), at: Date.now() });
      saveList("ma_followups", fu.slice(-300));
    }
  }

  // ---------------------------------------------------------------- views
  var VIEWS = ["login", "home", "form", "users", "setup", "activity", "help"];
  function show(view) {
    VIEWS.forEach(function (v) { $("view-" + v).hidden = v !== view; });
    $("topbar").hidden = view === "login";
    $("who").textContent = (user || "") + (acct && site.name ? " \u00b7 " + site.name : "");
    $("btnUsers").hidden = !isAdmin();
    $("btnHome").hidden = view === "home" || view === "login";
    window.scrollTo(0, 0);
  }
  function goHome() { if (!stillAllowed()) return; renderHome(); show("home"); freshen(); }

  // ---- home: search, most used, a form to resume, follow-ups due
  var ALIAS = { "Allergies": "hay fever seasonal sneezing", "Oral Thrush": "candida mouth yeast", "Eye Infections": "pink eye pinkeye", "Hemorrhoids": "piles",
    "Jock Itch": "fungal groin tinea", "Impetigo": "skin infection sores", "Cold Sores": "herpes labialis fever blister", "Canker Sores": "mouth ulcer",
    "Diaper Rash": "nappy", "Dandruff": "scalp flakes", "Head Lice": "nits", "Acne": "pimples", "Urinary Tract Infections": "uti bladder cystitis",
    "Ringworm": "fungal tinea", "Warts": "verruca plantar", "Tick Bites": "lyme", "Calluses & Corns": "feet foot", "Mild Headache": "migraine tension",
    "Nasal Congestion": "cold stuffy blocked nose", "Yeast Infection": "vaginal thrush", "Insect Bites & Hives": "mosquito bee sting urticaria",
    "Threadworms / Pinworms": "worms", "Nausea in Pregnancy": "morning sickness nvp vomiting", "Menstrual Cramps": "period pain",
    "Skin Irritations (Dermatitis)": "eczema rash atopic contact", "Strains & Sprains": "msk muscle back ankle injury", "Acid Reflux, Heartburn": "gerd indigestion",
    "Flu (Oseltamivir)": "influenza tamiflu" };
  function tileMatches(t, q) {
    var hay = [t.label, t.title, t.short, ALIAS[t.label] || ""].join(" ").toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function tileButton(t, i, small) {
    var b = h("button", { type: "button", class: "tile" + (small ? " mini" : "") + (t.generic ? " generic" : ""), id: (small ? "recent-" : "tile-") + i },
      setIcon(h("span", { class: "ico", "aria-hidden": "true" }), t.icon), h("span", { class: "lbl", text: t.label }),
      t.generic && !small ? h("span", { class: "tag", text: "Notes only" }) : null);
    b.addEventListener("click", function () { startForm(t); });
    return b;
  }
  function renderTiles() {
    var g = $("tiles"), q = trim($("tileSearch").value).toLowerCase(), n = 0; g.textContent = "";
    FORMS.tiles.forEach(function (t, i) { if (!q || tileMatches(t, q)) { g.appendChild(tileButton(t, i)); n++; } });
    $("noTiles").hidden = n > 0;
    if (!n) $("noTiles").textContent = "No condition matches \u201c" + trim($("tileSearch").value) + "\u201d. Try another word, or clear the search to see them all.";
    $("recentWrap").hidden = !!q || !$("recents").childNodes.length;
  }
  function renderHome() {
    var hr = new Date().getHours();
    $("today").textContent = (hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening") + " \u00b7 " + new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
    $("recents").textContent = "";
    $("tileSearch").value = ""; renderTiles();
    // a form left half-filled in this tab
    var d = loadDraft(), bar = $("draftBar"); bar.hidden = !d; bar.textContent = "";
    if (d) {
      var mins = Math.max(1, Math.round((Date.now() - d.at) / 60000)), res = h("button", { type: "button", class: "small", text: "Resume" }), drop = h("button", { type: "button", class: "ghost small", text: "Discard" });
      res.addEventListener("click", function () { if (resumeForm(d)) show("form"); });
      drop.addEventListener("click", function () { clearDraft(); bar.hidden = true; });
      bar.appendChild(h("span", { text: "You left a " + d.label + " form unfinished " + mins + " min ago. It is cleared after an hour." })); bar.appendChild(res); bar.appendChild(drop);
    }
    $("setupBar").hidden = siteReady() || !isAdmin();
    $("offBar").hidden = !!token;
    var tb = $("trialBar"); tb.hidden = !(acct && acct.exp);
    if (acct && acct.exp) { var dl = daysLeft(acct); tb.firstChild.textContent = "Temporary access for " + (site.name || "this pharmacy") + ": ends " + fullDate(acct.exp) + " (" + (dl < 1 ? "last day" : dl === 1 ? "1 day left" : dl + " days left") + ")."; }
    renderFollowups();
    var seen = store("localStorage", "ma_seen_version"), nw = $("newBar"); nw.hidden = seen === VERSION;
    $("verLine").textContent = "Version " + VERSION + " \u00b7 " + VERSION_DATE + " \u00b7 Form wording follows the Ontario templates supplied in December 2026; it has not had an independent clinical review.";
  }
  function renderFollowups() {
    var list = loadList("ma_followups").sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; }), box = $("fuPanel"), ul = $("fuList");
    box.hidden = !list.length; ul.textContent = "";
    list.forEach(function (f) {
      var late = f.due < today(), due = f.due === today();
      var done = h("button", { type: "button", class: "ghost small", text: "Done" });
      done.addEventListener("click", function () { saveList("ma_followups", loadList("ma_followups").filter(function (o) { return o.at !== f.at; })); renderFollowups(); });
      ul.appendChild(h("li", {}, h("span", {}, h("strong", { text: niceDate(f.due) + (late ? " (overdue)" : due ? " (today)" : "") }), " \u00b7 " + f.c + (f.ref ? " \u00b7 " + f.ref : "") + (f.by ? " \u00b7 " + f.by : "")), done));
    });
  }

  // ---- pharmacy setup
  function setupRow(x) {
    var nm = h("input", { type: "text", class: "st-name", "aria-label": "Pharmacist name", placeholder: "Full name" }), oc = h("input", { type: "text", class: "st-ocp", "aria-label": "OCP number", placeholder: "OCP number", inputmode: "numeric" });
    nm.value = (x && x.name) || ""; oc.value = (x && x.ocp) || "";
    var rm = h("button", { type: "button", class: "ghost small", text: "Remove" }), li = h("li", {}, nm, oc, rm);
    rm.addEventListener("click", function () { li.remove(); });
    return li;
  }
  function renderSetup() {
    refreshSite();
    $("siteName").value = site.name || ""; $("siteAddress").value = site.address || ""; $("sitePhone").value = site.phone || ""; $("siteFax").value = site.fax || "";
    ["siteName", "siteAddress", "sitePhone", "siteFax"].forEach(function (id) { $(id).disabled = !!site.locked; });
    $("setupHint").hidden = !!site.locked; $("setupLock").hidden = !site.locked;
    var ul = $("staffList"); ul.textContent = "";
    site.staff.forEach(function (x) { ul.appendChild(setupRow(x)); });
    if (!site.staff.length) ul.appendChild(setupRow());
    $("setupNote").textContent = ""; $("setupNote").className = "note";
  }
  function saveSetup(ev) {
    ev.preventDefault();
    var st = { named: true, name: trim($("siteName").value), address: trim($("siteAddress").value), phone: fmtPhone($("sitePhone").value), fax: fmtPhone($("siteFax").value), staff: [] };
    Array.prototype.forEach.call($("staffList").children, function (li) {
      var n = trim(li.querySelector(".st-name").value), o = trim(li.querySelector(".st-ocp").value);
      if (n) st.staff.push({ name: n, ocp: o });
    });
    if (site.locked) { st.name = site.name; st.address = site.address; st.phone = site.phone; st.fax = site.fax; }   // an issued account saves its pharmacist list only
    store("localStorage", "ma_site", JSON.stringify(st)); refreshSite(); renderSetup();
    var ok = store("localStorage", "ma_site") != null;
    $("setupNote").textContent = ok ? (token ? "Saved. Every computer signed in for this pharmacy gets these details." : "Saved on this device. New forms use these details.") : "This browser would not save the details. They will last until the tab is closed.";
    $("setupNote").className = "note " + (ok ? "good" : "bad");
  }

  // ---- activity: counts only, from the log on this device
  function tally(list, key) {
    var m = {}; list.forEach(function (e) { var k = key(e) || "Not recorded"; m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); });
  }
  function barCard(title, rows, keepOrder) {
    var c = h("section", { class: "card" }, h("h2", { text: title })), max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    if (!rows.length) c.appendChild(h("p", { class: "hint", text: "Nothing yet." }));
    rows.forEach(function (r) {
      var bar = h("span", { class: "bar" }, h("i", {})); bar.firstChild.style.width = Math.round(100 * r[1] / max) + "%";
      c.appendChild(h("div", { class: "brow" }, h("span", { class: "bl", text: r[0] }), bar, h("span", { class: "bn", text: String(r[1]) })));
    });
    return c;
  }
  var OUTCOME = { rx: "Prescribed", otc: "Self-care only", refer: "Referred", norx: "Self-care only" };
  function renderActivity() {
    var log = loadList("ma_log"), box = $("actBody"), t = today(), wk = weekStart(t), mo = t.slice(0, 7); box.textContent = "";
    var stat = function (n, label) { return h("div", { class: "stat" }, h("strong", { text: String(n) }), h("span", { text: label })); };
    box.appendChild(h("div", { class: "stats" }, stat(log.filter(function (e) { return e.d >= wk; }).length, "this week"),
      stat(log.filter(function (e) { return e.d.slice(0, 7) === mo; }).length, "this month"), stat(log.length, "in total")));
    var weeks = [], i; for (i = 7; i >= 0; i--) weeks.push(addDays(wk, -7 * i));
    box.appendChild(barCard("Assessments by week", weeks.map(function (w) { return ["Week of " + niceDate(w), log.filter(function (e) { return weekStart(e.d) === w; }).length]; }), true));
    var duo = h("div", { class: "duo" }, barCard("By outcome", tally(log, function (e) { return OUTCOME[e.o] || e.o; })), barCard("By pharmacist", tally(log, function (e) { return e.by; })));
    box.appendChild(duo);
    box.appendChild(barCard("By condition", tally(log, function (e) { return e.c; })));
    $("btnCsv").hidden = !log.length; $("btnLogClear").hidden = !log.length; $("logAsk").hidden = true;
    var reps = loadList("ma_reports"), rl = $("repList"); rl.textContent = ""; $("repCard").hidden = !reps.length;
    reps.slice().reverse().forEach(function (r) {
      var rm = h("button", { type: "button", class: "ghost small", text: "Remove" });
      rm.addEventListener("click", function () { saveList("ma_reports", loadList("ma_reports").filter(function (o) { return o.at !== r.at; })); renderActivity(); });
      rl.appendChild(h("li", {}, h("span", {}, h("strong", { text: r.c + " \u00b7 " + niceDate(r.d) + (r.u ? " \u00b7 " + r.u : "") }), h("br", {}), r.text), rm));
    });
  }
  function logCsv() {
    var esc = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return ["date,condition,outcome,pharmacist,sign_in,version"].concat(loadList("ma_log").map(function (e) {
      return [e.d, e.c, OUTCOME[e.o] || e.o, e.by, e.u, e.v].map(esc).join(",");
    })).join("\n");
  }
  // ---------------------------------------------------------------- user management (administrator only)
  function usersNote(msg, bad) { var n = $("usersNote"); n.textContent = msg; n.className = "note" + (bad ? " bad" : msg ? " good" : ""); }
  function fillAcctPharmacy() {
    var own = loadSite();
    $("accPhName").value = own.name || ""; $("accPhAddress").value = own.address || ""; $("accPhPhone").value = own.phone || ""; $("accPhFax").value = own.fax || "";
  }
  async function loadUsers() {
    var list = $("userList"); list.textContent = "";
    $("userForm").hidden = !token; $("myForm").hidden = !token;
    if (!token) { $("listNote").textContent = "This computer is not connected to the sign-in service, so accounts can't be shown or changed. Check the internet connection, then sign out and in again."; return; }
    $("listNote").textContent = "Loading\u2026";
    var r = await api("ma_admin_accounts", { p_token: token });
    if (r.err) { if (!authFail(r.err)) $("listNote").textContent = "The account list could not be loaded. Check the internet connection and reopen this screen."; return; }
    $("listNote").textContent = "A temporary account stops working on its end date by itself. Switching an account off signs it out everywhere at once.";
    (r.data || []).forEach(function (a) {
      var ph = a.pharmacy || {}, ended = a.exp && Date.now() > a.exp, admin = a.role === "admin";
      var label = admin ? "Administrator" : a.disabled ? "Switched off" : ended ? "Ended " + fullDate(a.exp) : a.exp ? "Temporary \u00b7 ends " + fullDate(a.exp) : "Permanent";
      var acts = h("span", { class: "acts" }, h("span", { class: "tag" + (!admin && (a.disabled || ended) ? " off" : ""), text: label }));
      if (!admin) {
        var tg = h("button", { type: "button", class: "ghost small", text: a.disabled ? "Switch on" : "Switch off" }), rm = h("button", { type: "button", class: "ghost small", text: "Remove" });
        var act = async function (btn, action, done) {
          btn.disabled = true;
          var x = await api("ma_admin_update_account", { p_token: token, p_id: a.id, p_action: action });
          if (x.err || (x.data && x.data.error)) { btn.disabled = false; if (!authFail(x.err)) usersNote("That change could not be saved. Check the internet connection and try again.", true); return; }
          usersNote(done); loadUsers();
        };
        tg.addEventListener("click", function () { act(tg, a.disabled ? "on" : "off", a.disabled ? a.username + " can sign in again." : a.username + " is switched off and signed out everywhere."); });
        rm.addEventListener("click", function () {
          if (rm.dataset.sure) return act(rm, "delete", "Removed " + a.username + ".");
          rm.dataset.sure = "1"; rm.textContent = "Remove for good?"; setTimeout(function () { delete rm.dataset.sure; rm.textContent = "Remove"; }, 4000);
        });
        acts.appendChild(tg); acts.appendChild(rm);
      }
      list.appendChild(h("li", {}, h("span", { class: "acc" }, h("strong", { text: a.username }),
        h("small", { text: [trim(ph.name), trim(ph.address)].filter(Boolean).join(", ") + (a.last_login ? " \u00b7 last signed in " + fullDate(a.last_login) : admin ? "" : " \u00b7 not signed in yet") })), acts));
    });
  }
  async function changeSignIn(ev) {
    ev.preventDefault();
    if (!isAdmin() || !token) return;
    var name = trim($("myUser").value), cur = $("myCur").value, np = $("myNew").value, note = $("myNote"), btn = $("btnMy");
    function say(m, bad) { note.textContent = m; note.className = "note" + (bad ? " bad" : m ? " good" : ""); }
    if (!NAME_OK.test(userId(name))) return say("Usernames are 2 to 24 letters, numbers, dots, dashes or underscores.", true);
    if (!cur) return say("Enter your current password.", true);
    if (np.length < 8) return say("Use a new password of at least 8 characters.", true);
    btn.disabled = true; say("Changing\u2026");
    await flush();
    var r = await api("ma_change_sign_in", { p_token: token, p_current: secretFor(user, cur), p_username: name, p_secret: secretFor(name, np) }), d = r.data || {};
    btn.disabled = false;
    if (r.err) { if (!authFail(r.err)) say("The change could not be saved. Check the internet connection and try again.", true); return; }
    if (d.error) return say(d.error === "wrong" ? "The current password is not right." : d.error === "taken" ? "That username is taken." : d.error === "locked" ? "Too many wrong tries. Wait 15 minutes and try again." : "The change could not be saved (" + d.error + ").", true);
    setMe(d.me); keepOffline(name, np); $("myCur").value = ""; $("myNew").value = "";
    await pull(); show("users"); loadUsers();
    say("Changed. From now on sign in as " + d.me.username + " with the new password. Other computers signed in as the administrator were signed out.");
  }
  async function addUser(ev) {
    ev.preventDefault();
    if (!isAdmin() || !token) return;
    var name = $("newUser").value.trim(), pass = $("newPass").value, id = userId(name), temp = $("typeTemp").checked, days = Math.round(+$("newDays").value);
    var ph = { name: trim($("accPhName").value), address: trim($("accPhAddress").value), phone: fmtPhone($("accPhPhone").value), fax: fmtPhone($("accPhFax").value) };
    if (!NAME_OK.test(id)) return usersNote("Usernames are 2 to 24 letters, numbers, dots, dashes or underscores.", true);
    if (pass.length < 6) return usersNote("Use a password of at least 6 characters.", true);
    if (temp && !(days >= 1 && days <= 90)) return usersNote("A temporary account lasts 1 to 90 days.", true);
    if (!ph.name || !ph.address) return usersNote("Enter the name and address of the pharmacy this account is for.", true);
    var btn = $("btnCreate"); btn.disabled = true; usersNote("Creating\u2026");
    var r = await api("ma_admin_create_account", { p_token: token, p_username: name, p_secret: secretFor(name, pass), p_days: temp ? days : null, p_pharmacy: ph }), d = r.data || {};
    btn.disabled = false;
    if (r.err) { if (!authFail(r.err)) usersNote("The account could not be created. Check the internet connection and try again.", true); return; }
    if (d.error === "same_address") {
      var o = d.pharmacy || {};
      return usersNote("That address already belongs to " + (o.name || "another pharmacy") + " (" + [o.address, o.phone, o.fax].filter(Boolean).join(", ") + "). For a different pharmacy, enter its own address. To add this person to that pharmacy, press \"Use my pharmacy's details\" or enter its details exactly.", true);
    }
    if (d.error) return usersNote(d.error === "taken" ? "That username is taken." : d.error === "pharmacy" ? "Enter the name and address of the pharmacy this account is for." : "The account could not be created (" + d.error + ").", true);
    $("newUser").value = ""; $("newPass").value = "";
    ["accPhName", "accPhAddress", "accPhPhone", "accPhFax"].forEach(function (i) { $(i).value = ""; });
    var np = d.pharmacy || ph;
    usersNote("Created " + name + " for " + np.name + ", " + np.address + (d.exp ? ". It ends " + fullDate(d.exp) : "") + ". Give them the username and password; it works on any computer.");
    loadUsers();
  }

  // ---------------------------------------------------------------- wiring
  $("loginForm").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var btn = $("btnLogin"), err = $("loginErr");
    btn.disabled = true; err.textContent = "Checking…";
    var msg = await signIn($("loginUser").value, $("loginPass").value);
    btn.disabled = false; err.textContent = msg;
    if (!msg) { $("loginPass").value = ""; if (token) { lastPull = Date.now(); await pull(); } if (user) { refreshSite(); goHome(); } }
  });
  window.__maTest.qtyFrom = qtyFrom; window.__maTest.hcnOk = hcnOk; window.__maTest.dobTyping = dobTyping; window.__maTest.hcnTyping = hcnTyping;
  window.__maTest.fmtPhone = fmtPhone; window.__maTest.fmtHcn = fmtHcn; window.__maTest.ageText = ageText;
  $("btnOut").addEventListener("click", function () { signOut(""); });
  $("btnAccMine").addEventListener("click", fillAcctPharmacy);
  $("typeTemp").addEventListener("change", function () { $("daysFld").hidden = false; });
  $("typePerm").addEventListener("change", function () { $("daysFld").hidden = true; });
  window.addEventListener("focus", freshen);
  $("btnHome").addEventListener("click", goHome);
  $("btnSetup").addEventListener("click", function () { renderSetup(); show("setup"); });
  $("btnSetupNow").addEventListener("click", function () { renderSetup(); show("setup"); });
  $("btnActivity").addEventListener("click", function () { renderActivity(); show("activity"); });
  $("btnHelp").addEventListener("click", function () { show("help"); });
  $("btnNew").addEventListener("click", function () { store("localStorage", "ma_seen_version", VERSION); $("newBar").hidden = true; show("help"); var w = $("whatsNew"); if (w) w.scrollIntoView(); });
  $("btnNewOk").addEventListener("click", function () { store("localStorage", "ma_seen_version", VERSION); $("newBar").hidden = true; });
  (function () { var ul = $("newList"); CHANGES.forEach(function (c) { ul.appendChild(h("li", { text: c })); }); $("helpVer").textContent = "What's new in version " + VERSION + " (" + VERSION_DATE + ")"; })();
  $("tileSearch").addEventListener("input", renderTiles);
  $("tileSearch").addEventListener("keydown", function (ev) { if (ev.key === "Enter") { var f = $("tiles").querySelector("button.tile"); if (f && trim($("tileSearch").value)) f.click(); } });
  $("setupForm").addEventListener("submit", saveSetup);
  $("btnStaffAdd").addEventListener("click", function () { var li = setupRow(); $("staffList").appendChild(li); li.querySelector("input").focus(); });
  $("btnCsv").addEventListener("click", function () { copyText(logCsv(), $("btnCsv")); });
  $("btnLogClear").addEventListener("click", function () { $("logAsk").hidden = false; });
  $("btnLogNo").addEventListener("click", function () { $("logAsk").hidden = true; });
  $("btnLogYes").addEventListener("click", function () { saveList("ma_log", []); renderActivity(); });
  $("btnRepCopy").addEventListener("click", function () {
    copyText(loadList("ma_reports").map(function (r) { return r.d + " | " + r.c + " | " + (r.u || "") + " | v" + (r.v || "") + "\n" + r.text; }).join("\n\n"), $("btnRepCopy"));
  });
  $("btnReport").addEventListener("click", function () { $("reportBox").hidden = !$("reportBox").hidden; if (!$("reportBox").hidden) $("reportText").focus(); });
  $("btnReportNo").addEventListener("click", function () { $("reportBox").hidden = true; });
  $("btnReportSave").addEventListener("click", function () {
    var txt = trim($("reportText").value); if (!txt) { $("reportText").focus(); return; }
    var reps = loadList("ma_reports"); reps.push({ at: Date.now(), d: today(), c: tile ? tile.label : "", u: user, v: VERSION, text: txt.slice(0, 1000) });
    saveList("ma_reports", reps.slice(-100)); $("reportText").value = ""; $("reportBox").hidden = true;
    note("Saved your report. It is listed on the Activity screen, ready to copy and send to whoever looks after the forms.");
  });
  $("myForm").addEventListener("submit", changeSignIn);
  $("btnUsers").addEventListener("click", function () { if (isAdmin()) { usersNote(""); $("myUser").value = user || ""; $("myNote").textContent = ""; show("users"); loadUsers(); } });
  $("userForm").addEventListener("submit", addUser);
  $("btnDownload").addEventListener("click", download);
  $("btnClear").addEventListener("click", function () { $("clearAsk").hidden = false; });
  $("btnClearNo").addEventListener("click", function () { $("clearAsk").hidden = true; });
  $("btnClearYes").addEventListener("click", function () { $("clearAsk").hidden = true; clearDraft(); startForm(tile); });
  $("formBody").addEventListener("input", function (ev) {
    var el = ev.target, n = el.getAttribute("data-n");
    if (el.type === "checkbox") return;
    if ((n === "patient_dob" || n === "patient_health_card_no") && el.selectionStart === el.value.length && ev.inputType !== "deleteContentBackward")
      el.value = n === "patient_dob" ? dobTyping(el.value) : hcnTyping(el.value);
    onChange(el);
  });
  // Enter steps to the next box (Shift+Enter or a notes box keeps its own Enter); Ctrl+Enter downloads from anywhere on the form
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" || $("view-form").hidden) return;
    if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); if (!$("btnDownload").disabled) download(); return; }
    var el = ev.target;
    if (!el || el.tagName !== "INPUT" || el.type === "checkbox" || el.getAttribute("list") || ev.shiftKey || !$("formBody").contains(el)) return;
    ev.preventDefault();
    var all = Array.prototype.filter.call($("formBody").querySelectorAll("input:not([type=checkbox]),textarea,select"), function (x) { return x.offsetParent !== null; });
    var nx = all[all.indexOf(el) + 1]; if (nx) nx.focus();
  });
  $("formBody").addEventListener("change", function (ev) {
    var el = ev.target, n = el.getAttribute("data-n");
    if (n && el.type !== "checkbox") {
      if (PHONES.indexOf(n) >= 0) el.value = fmtPhone(el.value);
      else if (n === "patient_health_card_no") el.value = fmtHcn(el.value);
      else if (n === "patient_dob") el.value = dobTyping(el.value);
    }
    onChange(el);
    if (el.type === "checkbox") syncAll();
    if (n && n.indexOf("__ph_") === 0) renderChips();
    if (n && n.indexOf("prescriber_") === 0) renderDoctors();
    if (n && /^med\d_/.test(n)) autoNotes();
    if (n === "__ref_to" || n === "__ref_reason") autoNotes();
  });

  // a page update reloads the tab: carry a half-filled form across it (held for this tab only, never saved or sent)
  var hot = window.claude && window.claude.hot, booted = false;
  if (hot && hot.snapshot) { try { hot.snapshot(function () { return tile && !$("view-form").hidden ? { label: tile.label, values: values } : {}; }); } catch (e) { /* no hot reload here */ } }
  function boot(d) {
    if (booted) return; booted = true;
    var back = store("sessionStorage", "ma_user"), tk = store("sessionStorage", "ma_token"), cached = null;
    try { cached = JSON.parse(store("sessionStorage", "ma_me") || "null"); } catch (e) { cached = null; }
    if (!back || userId(back) === OLD_ADMIN) { store("sessionStorage", "ma_user", null); show("login"); return; }
    if (tk && cached && cached.username) { token = tk; setMe(cached); }      // a tab reloaded while signed in: carry on, and check with the database behind it
    else if (store("sessionStorage", "ma_offadmin") === "1") { user = back; adminMode = true; }   // the administrator working without a connection
    else { signOut(""); return; }
    if (!stillAllowed()) return;
    refreshSite(); goHome();
    if (d && d.label && d.values && resumeForm(d)) show("form");
  }
  if (hot && hot.ready) { try { hot.ready(boot); } catch (e) { boot({}); } setTimeout(function () { boot({}); }, 1500); }
  else boot((hot && hot.data) || {});
})();
