/* Draws the filled form as a flat PDF from the recorded layout in FORMS. */
async function buildPdf(PDFLib, FORMS, tile, values, opts) {
  opts = opts || {};
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle((tile.doc || "ON Minor Ailment Assessment and Prescription") + " - " + tile.title);
  const fonts = [await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold),
                 await doc.embedFont(StandardFonts.HelveticaOblique), await doc.embedFont(StandardFonts.TimesRomanBold)];
  const FILL = 1;               // what the pharmacist filled in: bold, in ink blue, so it stands apart from the form's own print
  const sym = await doc.embedFont(StandardFonts.Symbol);
  const ok = new Set(fonts[0].getCharacterSet());
  const SYM = "≥≤→";
  const COL = [rgb(0, 0, 0), rgb(0.3, 0.3, 0.3), rgb(0.91, 0.91, 0.91), rgb(0.04, 0.27, 0.30), rgb(0.94, 0.40, 0.25), rgb(0.88, 0.94, 0.94)];
  const TEAL = COL[3], ACCENT = COL[4], TINT = COL[5], WHITE = rgb(1, 1, 1);
  const RULE = rgb(0.40, 0.50, 0.52), INKC = rgb(0.05, 0.12, 0.40);   // box outlines; the colour of filled-in answers
  const clean = s => Array.from(String(s)).map(ch => ok.has(ch.codePointAt(0)) ? ch : (/\s/.test(ch) ? " " : "?")).join("");
  const wOf = (t, size, fi) => { let w = 0; for (const ch of String(t)) w += fonts[fi || 0].widthOfTextAtSize(ch, size); return w; };   // per glyph, as the text is drawn (no kerning)

  function drawText(page, x, y, text, size, fi, col) {
    let cur = "";
    const flush = () => {
      if (!cur) return;
      const t = clean(cur);
      page.drawText(t, { x, y, size, font: fonts[fi], color: typeof col === "number" ? COL[col] : col });
      x += wOf(t, size, fi); cur = "";
    };
    for (const ch of text) {
      if (SYM.includes(ch)) {
        flush();
        page.drawText(ch, { x, y, size, font: sym, color: typeof col === "number" ? COL[col] : col });
        x += sym.widthOfTextAtSize(ch, size);
      } else cur += ch;
    }
    flush();
  }
  function wrap(text, size, width, fi) {
    const wOf0 = wOf, out = [];
    const wOfF = (t, sz) => wOf0(t, sz, fi || 0);
    for (const para of String(text).split(/\r?\n/)) {
      let line = "";
      for (let word of clean(para).split(" ")) {
        while (wOfF(word, size) > width && word.length > 1) {      // break a very long word
          let n = word.length;
          while (n > 1 && wOfF(word.slice(0, n), size) > width) n--;
          if (line) { out.push(line); line = ""; }
          out.push(word.slice(0, n)); word = word.slice(n);
        }
        const tryLine = line ? line + " " + word : word;
        if (wOfF(tryLine, size) <= width) line = tryLine;
        else { out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  }
  function drawField(page, op) {
    const [, name, x, y, w, h, multi, fs, ul] = op;
    const val = values[name] == null ? "" : String(values[name]).trim().replace(/\u2265/g, ">=").replace(/\u2264/g, "<=").replace(/\u2192/g, "->");
    if (ul) page.drawLine({ start: { x, y: y + 0.5 }, end: { x: x + w, y: y + 0.5 }, thickness: 0.4, color: RULE });
    if (!val) return;
    if (multi) {
      let size = fs, lines;
      for (;;) {
        lines = wrap(val, size, w - 5, FILL);
        if (lines.length * size * 1.18 <= h - 2 || size <= 4.5) break;
        size -= 0.25;
      }
      const max = Math.max(1, Math.floor((h - 2) / (size * 1.18)));
      if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/.{0,3}$/, "…"); }
      lines.forEach((ln, i) => page.drawText(ln, { x: x + 2.5, y: y + h - 1.5 - size * (0.85 + 1.18 * i), size, font: fonts[FILL], color: INKC }));
    } else {
      let t = clean(val), size = fs;
      while (size > 5 && wOf(t, size, FILL) > w - 4) size -= 0.25;
      while (t.length > 1 && wOf(t, size, FILL) > w - 4) t = t.slice(0, -2) + "…";
      page.drawText(t, { x: x + 2, y: y + (h - size * 0.72) / 2, size, font: fonts[FILL], color: INKC });
    }
  }
  function drawCheck(page, op) {
    const [, name, x, y, s] = op;
    const on = !!values[name];               // a ticked box is filled in, so it reads at a glance and survives a photocopy
    page.drawRectangle({ x, y, width: s, height: s, borderWidth: 0.75, borderColor: on ? INKC : RULE, color: on ? INKC : WHITE });
    if (!on) return;
    const p = (a, b) => ({ x: x + s * a, y: y + s * b });
    page.drawLine({ start: p(0.22, 0.52), end: p(0.43, 0.29), thickness: 1.3, color: WHITE });
    page.drawLine({ start: p(0.43, 0.29), end: p(0.8, 0.76), thickness: 1.3, color: WHITE });
  }
  // the pharmacy these forms were issued to: named at the head of the form pages and at the foot of every page
  const phv = k => (values[k] == null ? "" : String(values[k]).trim());
  const PH = { name: phv("__ph_name"), address: phv("__ph_address"), phone: phv("__ph_phone"), fax: phv("__ph_fax") };
  const phContact = [PH.address, PH.phone ? "Tel " + PH.phone : "", PH.fax ? "Fax " + PH.fax : ""].filter(Boolean).join("   |   ");
  const phFoot = PH.name || PH.address ? "For use only at " + [PH.name, PH.address].filter(Boolean).join(", ") + (PH.phone ? "   |   Tel " + PH.phone : "") + (PH.fax ? "   |   Fax " + PH.fax : "") : "";
  function footPharmacy(page, y, x0, x1) {    // centred between x0 and x1, made smaller and then cut short to fit
    if (!phFoot) return;
    let t = clean(phFoot), size = 6.5;
    while (size > 5.5 && wOf(t, size) > x1 - x0) size -= 0.25;
    while (t.length > 8 && wOf(t, size) > x1 - x0) t = t.slice(0, -2) + "\u2026";
    page.drawText(t, { x: (x0 + x1 - wOf(t, size)) / 2, y, size, font: fonts[0], color: COL[1] });
  }
  // a heading row is a bold label closed in above and below by the form's own rules: it gets a tinted band
  function headBands(ops) {
    const rects = ops.filter(o => o[0] === "r"), lines = ops.filter(o => o[0] === "l" && o[2] === o[4]), out = [];
    for (const o of ops) {
      if (o[0] !== "t" || o[5] !== 1 || o[4] >= 12) continue;
      const x = o[1] + 1, y = o[2] + 2;
      const box = rects.filter(r => x >= r[1] && x <= r[1] + r[3] && y >= r[2] && y <= r[2] + r[4]).sort((a, b) => a[3] * a[4] - b[3] * b[4])[0];
      if (!box) continue;
      const ys = [box[2], box[2] + box[4]].concat(lines.filter(l => Math.min(l[1], l[3]) <= x && Math.max(l[1], l[3]) >= x && l[2] > box[2] && l[2] < box[2] + box[4]).map(l => l[2]));
      const below = Math.max.apply(null, ys.filter(v => v <= o[2] - 1.5).concat([-1])), above = Math.min.apply(null, ys.filter(v => v >= o[2] + o[4] * 0.7).concat([9999]));
      if (o[2] - below <= 8 && above - o[2] <= 17) out.push([box[1], below, box[3], above - below]);
    }
    return out;
  }
  const pages = tile.own ? tile.pages : [FORMS.page1].concat(tile.pages);   // a form with its own first page brings all of its pages
  pages.forEach((ops, i) => {
    const page = doc.addPage([612, 792]);
    // letterhead strip
    if (PH.name || phContact) {
      if (PH.name) page.drawText(clean(PH.name), { x: 36, y: 775, size: 9.5, font: fonts[1], color: TEAL });
      let c = clean(phContact), cs = 7.5; const room = 540 - (PH.name ? wOf(clean(PH.name), 9.5, 1) + 18 : 0);
      while (cs > 6 && wOf(c, cs) > room) cs -= 0.25;
      while (c.length > 8 && wOf(c, cs) > room) c = c.slice(0, -2) + "\u2026";
      if (c) page.drawText(c, { x: 576 - wOf(c, cs), y: 775.5, size: cs, font: fonts[0], color: COL[1] });
    }
    page.drawRectangle({ x: 36, y: 768, width: 540, height: 1.6, color: TEAL });
    page.drawRectangle({ x: 36, y: 768, width: 64, height: 1.6, color: ACCENT });
    for (const b of headBands(ops)) page.drawRectangle({ x: b[0], y: b[1], width: b[2], height: b[3], color: TINT });
    for (const op of ops) {
      if (op[0] === "t") drawText(page, op[1], op[2], op[3], op[4], op[5], op[5] === 1 && op[6] === 0 ? TEAL : op[6]);
      else if (op[0] === "l") page.drawLine({ start: { x: op[1], y: op[2] }, end: { x: op[3], y: op[4] }, thickness: 0.6, color: RULE });
      else if (op[0] === "r") page.drawRectangle({ x: op[1], y: op[2], width: op[3], height: op[4],
        borderWidth: op[5] ? 0.6 : 0, borderColor: op[5] ? RULE : undefined, color: op[6] ? TINT : undefined });
      else if (op[0] === "c") drawCheck(page, op);
      else if (op[0] === "f") drawField(page, op);
    }
    const fl = tile.foot || "Minor Ailment - " + tile.short, pn = "Page " + (i + 1) + " of " + pages.length;
    drawText(page, 36, 22, fl, 6.5, 0, 1);
    drawText(page, 576 - wOf(pn, 6.5), 22, pn, 6.5, 0, 1);
    footPharmacy(page, 22, 36 + wOf(clean(fl), 6.5) + 14, 576 - wOf(pn, 6.5) - 14);
  });

  // ------------------------------------------------------------------ extra sheets: doctor notification, patient take-home
  const V = k => (values[k] == null ? "" : String(values[k]).trim());
  const plain = t => String(t == null ? "" : t).replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/→/g, "->").replace(/[–—]/g, "-").replace(/½/g, "1/2");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const longDate = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? +m[3] + " " + MONTHS[m[2] - 1] + " " + m[1] : (iso || ""); };
  const ageOn = (dob, on) => {
    const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob || ""), b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(on || ""); if (!a || !b) return "";
    let y = b[1] - a[1]; if (b[2] < a[2] || (b[2] === a[2] && b[3] < a[3])) y--;
    if (y >= 2) return y + " years";
    let mo = (b[1] - a[1]) * 12 + (b[2] - a[2]) - (b[3] < a[3] ? 1 : 0); return mo >= 0 ? mo + " months" : "";
  };
  const BL = /\{b(?::\w+)?\}/;
  const itemText = b => plain(b.t.replace(BL, longDate(V(b.n + "_b")) || "____")).replace(/\s*:\s*____$/, "").replace(/\s+OR$/, "").trim();
  const visitDate = V("sign_date"), ptName = [V("patient_first_name"), V("patient_last_name")].filter(Boolean).join(" ");
  const rxName = V("pharmacist_name"), docName = [V("prescriber_first_name"), V("prescriber_last_name")].filter(Boolean).join(" ");
  const phPhone = V("__ph_phone"), phFax = V("__ph_fax"), phAddr = V("__ph_address"), phName = V("__ph_name");
  const histText = V("assess_history_text") === "See notes" ? "" : V("assess_history_text");
  // directions as a patient reads them: the abbreviations written out
  const SIG = [[/\bPO or PR\b/g, "by mouth or rectally"], [/\bPO\b/g, "by mouth"], [/\bPR\b/g, "rectally"],
    [/\bQ24H\b/gi, "once daily"], [/\bQ1H\b/gi, "every hour"], [/\bQ(\d+)\s*-\s*(\d+)\s*H\b/gi, "every $1 to $2 hours"], [/\bQ(\d+)\s*H\b/gi, "every $1 hours"],
    [/\b(?:OD|QD|once daily|daily)\s*-\s*BID\b/gi, "once or twice daily"], [/\bBID\s*-\s*TID\b/gi, "2 to 3 times daily"], [/\bBID\s*-\s*QID\b/gi, "2 to 4 times daily"], [/\bTID\s*-\s*QID\b/gi, "3 to 4 times daily"],
    [/\bBID\b/gi, "twice daily"], [/\bTID\b/gi, "three times daily"], [/\bQID\b/gi, "four times daily"], [/\b(?:OD|QD)\b/g, "once daily"],
    [/\bQHS\b/gi, "at bedtime"], [/\bQAM\b/gi, "every morning"], [/\bQPM\b/gi, "every evening"], [/\bPC\b/g, "after meals"], [/\bAC\b/g, "before meals"], [/\bPRN\b/gi, "as needed"],
    [/\b(refills?)\s+x\s*(\d+)/gi, "$1: $2"], [/(^|\s)x\s*(\d+)\s*d\b/gi, "$1for $2 days"], [/(^|\s)x\s*([\d_])/g, "$1for $2"], [/\bmax\b/g, "maximum"]];
  const friendly = d => SIG.reduce((t, r) => t.replace(r[0], r[1]), String(d || "").replace(/[\u2013\u2014]/g, "-"));
  const fuDate = V("__fu_due") || V("followup_date");
  const meds = [1, 2, 3].map(i => ({ name: V("med" + i + "_name"), strength: V("med" + i + "_strength"), qty: V("med" + i + "_quantity"), dir: V("med" + i + "_direction") })).filter(m => m.name);
  // ticked checklist lines, grouped under the form's own section and sub-section headings
  const inOrder = new Set([1, 2, 3].map(i => values["med" + i + "_src"]).filter(Boolean));   // lines already written on the medication order
  function ticked(want) {
    const groups = []; let bar = "", sub = "", cur = null;
    for (const b of tile.blocks || []) {
      if (b.k === "bar") { bar = b.t; sub = ""; cur = null; continue; }
      if (b.k === "sub") { sub = b.t; cur = null; continue; }
      if (!want(bar)) continue;
      if (b.k === "notes") { if (V(b.n)) groups.push({ head: b.t, lines: [], text: plain(V(b.n)) }); continue; }
      const items = b.k === "cols" ? [].concat.apply([], b.c).map(it => ({ t: it.t, n: it.n })) : b.k === "item" && b.n ? [b] : [];
      for (const it of items) {
        if (!values[it.n]) continue;
        if (want === isOtc && inOrder.has(it.n)) continue;
        if (!cur) { cur = { head: sub || bar, lines: [] }; groups.push(cur); }
        cur.lines.push(itemText(it));
      }
    }
    return groups;
  }
  const isRationale = bar => /rationale|eligibility/i.test(bar), isOtc = bar => /otc|non-?prescription/i.test(bar);

  function Sheet(footLabel) {
    const L = 48, R = 564, W = R - L, own = []; let page = null, y = 0;
    const np = () => { page = doc.addPage([612, 792]); own.push(page); y = 748; };
    const need = h => { if (!page || y - h < 58) np(); };
    const line = (t, x, size, fi, col) => page.drawText(clean(plain(t)), { x, y: y - size * 0.8, size, font: fonts[fi || 0], color: COL[col || 0] });
    const api = {
      get y() { return y; }, L, R, W,
      // the pharmacy at the head of the page
      letterhead() {
        const contact = [phAddr, phPhone ? "Phone " + phPhone : "", phFax ? "Fax " + phFax : ""].filter(Boolean).join("   |   ");
        if (!phName && !contact) return;
        need(60);
        if (phName) { line(phName, L, 13, 1, 3); y -= 16; }
        if (contact) wrap(plain(contact), 8.5, W, 0).forEach(ln => { line(ln, L, 8.5, 0, 1); y -= 11; });
        y -= 2; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 2, color: COL[4] }); y -= 16;
      },
      space(h) { y -= h; },
      title(t, sub) {
        need(60);
        wrap(plain(t), 15, W, 1).forEach(ln => { line(ln, L, 15, 1, 3); y -= 18; });
        if (sub) wrap(plain(sub), 8.5, W, 0).forEach(ln => { line(ln, L, 8.5, 0, 1); y -= 11; });
        y -= 3; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 1, color: COL[3] }); y -= 10;
      },
      head(t) {
        need(34); y -= 4;
        page.drawRectangle({ x: L, y: y - 14, width: W, height: 14, color: COL[5] });
        page.drawRectangle({ x: L, y: y - 14, width: 3, height: 14, color: COL[3] });
        page.drawText(clean(plain(t)), { x: L + 8, y: y - 10.3, size: 9.5, font: fonts[1], color: COL[3] }); y -= 19;
      },
      text(t, o) {
        o = o || {}; const size = o.size || 9.5, fi = o.bold ? 1 : o.italic ? 2 : 0, ind = o.indent || 0;
        wrap(plain(t), size, W - ind, fi).forEach(ln => { need(size * 1.3); line(ln, L + ind, size, fi, o.muted ? 1 : 0); y -= size * 1.3; });
        y -= o.gap == null ? 3 : o.gap;
      },
      bullets(list, o) {
        o = o || {}; const size = o.size || 9.5;
        list.forEach(t => {
          const strong = /^Call 911/.test(t), lines = wrap(plain(t), size, W - 14, strong ? 1 : 0);
          need(size * 1.3 * Math.min(lines.length, 2));
          page.drawCircle({ x: L + 5, y: y - size * 0.48, size: 1.5, color: COL[0] });
          lines.forEach(ln => { need(size * 1.3); line(ln, L + 14, size, strong ? 1 : 0); y -= size * 1.3; });
          y -= 1.5;
        });
        y -= 3;
      },
      // label/value pairs laid out in columns; each cell = [label, value]
      pairs(cells, cols) {
        cols = cols || 2; const cw = W / cols;
        for (let i = 0; i < cells.length; i += cols) {
          const rowCells = cells.slice(i, i + cols), wrapped = rowCells.map(c => wrap(plain(c[1] || ""), 9.5, cw - 8, 0));
          const h = 9 + Math.max.apply(null, wrapped.map(w => Math.max(1, w.length))) * 12;
          need(h);
          rowCells.forEach((c, k) => {
            page.drawText(clean(c[0]), { x: L + k * cw, y: y - 6.5, size: 7, font: fonts[0], color: COL[1] });
            wrapped[k].forEach((ln, n) => page.drawText(ln, { x: L + k * cw, y: y - 17.5 - n * 12, size: 9.5, font: fonts[0], color: COL[0] }));
            if (!c[1]) page.drawLine({ start: { x: L + k * cw, y: y - 19 }, end: { x: L + (k + 1) * cw - 10, y: y - 19 }, thickness: 0.3, color: COL[1] });
          });
          y -= h + 1;
        }
        y -= 2;
      },
      table(heads, rows, fr) {
        const tot = fr.reduce((a, b) => a + b, 0), xs = [L]; fr.forEach(f => xs.push(xs[xs.length - 1] + W * f / tot));
        need(40);
        heads.forEach((hd, k) => page.drawText(hd, { x: xs[k] + 3, y: y - 8, size: 7.5, font: fonts[1], color: COL[1] }));
        y -= 12; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.6, color: COL[0] });
        rows.forEach(r => {
          const wr = r.map((c, k) => wrap(plain(c || ""), 9.5, xs[k + 1] - xs[k] - 6, k === 0 ? 1 : 0)), h = Math.max.apply(null, wr.map(w => w.length)) * 12 + 5;
          need(h);
          wr.forEach((ls, k) => ls.forEach((ln, n) => page.drawText(ln, { x: xs[k] + 3, y: y - 11 - n * 12, size: 9.5, font: fonts[k === 0 ? 1 : 0], color: COL[0] })));
          y -= h; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.3, color: COL[1] });
        });
        y -= 7;
      },
      rule() { need(10); page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.5, color: COL[1] }); y -= 8; },
      sign(label) {
        need(52); y -= 20;
        page.drawLine({ start: { x: L, y }, end: { x: L + 230, y }, thickness: 0.6, color: COL[0] });
        page.drawText(clean(label), { x: L, y: y - 9, size: 7.5, font: fonts[0], color: COL[1] }); y -= 16;
      },
      finish() {
        own.forEach((p, i) => {
          drawText(p, 48, 30, footLabel, 6.5, 0, 1);
          const pn = "Page " + (i + 1) + " of " + own.length; drawText(p, 564 - wOf(pn, 6.5), 30, pn, 6.5, 0, 1);
          footPharmacy(p, 20, 48, 564);
        });
      }
    };
    return api;
  }

  if (opts.letter) {
    const s = Sheet("Notification to primary care provider" + (ptName ? " - " + ptName : "")), issued = meds.length > 0;
    const virtual = values.issued_virtual || values.not_issued_virtual || values.flu_pax_virtual, LT = tile.letter || {};
    s.letterhead();
    s.title(LT.title || "Pharmacist Prescribing Notification: Minor Ailment",
      LT.sub || "Sent to the patient's primary care provider as required when an Ontario pharmacist prescribes for a minor ailment (O. Reg. 256/24 under the Pharmacy Act, 1991).");
    s.head("To: primary care provider");
    s.pairs([["Name", docName], ["CPSO / registration no.", V("prescriber_license_no")], ["Fax", V("prescriber_fax")], ["Phone", V("prescriber_phone")]], 4);
    if (V("prescriber_address")) s.pairs([["Address", V("prescriber_address")]], 1);
    s.head("From: prescribing pharmacist");
    s.pairs([["Pharmacist", rxName], ["OCP registration no.", V("ocp_number")], ["Pharmacy phone", phPhone], ["Pharmacy fax", phFax]], 4);
    s.pairs([["Pharmacy address", phAddr], ["Date of assessment", longDate(visitDate) + (virtual ? " (virtual / telephone)" : values.issued_in_person || values.not_issued_in_person || values.flu_pax_in_person ? " (in person)" : "")]], 2);
    s.head("Patient");
    s.pairs([["Name", ptName], ["Date of birth", longDate(V("patient_dob")) + (ageOn(V("patient_dob"), visitDate) ? "  (" + ageOn(V("patient_dob"), visitDate) + ")" : "")],
             ["Sex / gender", values.gender_M ? "M" : values.gender_F ? "F" : V("gender_other")], ["Health card no.", V("patient_health_card_no")]], 4);
    s.pairs([["Address", V("patient_address")], ["Phone", V("patient_phone")]], 2);
    s.space(2);
    const cond = tile.p1 ? tile.title : tile.label;
    s.text("I assessed your patient on " + (longDate(visitDate) || "the date above") + " " + (LT.what || "for " + cond + " under the Ontario minor ailments program") +
      (issued ? " and issued the prescription below." : ". No prescription was issued.") + " This notice is for your records; no action is needed unless you have concerns.", { gap: 4 });
    if (issued) {
      s.head("Prescription issued");
      s.table(["DRUG", "STRENGTH", "QUANTITY", "DIRECTIONS"], meds.map(m => [m.name, m.strength, m.qty, m.dir]), [2.2, 1.2, 1.1, 3.6]);
    }
    s.head("Basis for the decision");
    const groups = ticked(isRationale);
    groups.forEach(g => { s.text(g.head.replace(/\s*\(.*?\)\s*$/, "") + ":", { bold: true, gap: 1 }); if (g.text) s.text(g.text, { indent: 8 }); else s.text(g.lines.join("; ") + ".", { indent: 8 }); });
    if (!groups.length) s.text("See details below.", { muted: true });
    const yn = (p, third, thirdLabel) => values[p + "_yes"] ? "Yes" : values[p + "_no"] ? "No" : third && values[p + "_" + third] ? thirdLabel : "";
    const facts = [["History of presenting complaint", histText], ["Medical conditions", V("assess_conditions_text")],
      ["Allergies", V("assess_allergies_text") || (values.allergies_nka ? "No known allergies" : "")], ["Drug interactions", V("assess_interactions_text") || (values.interactions_none ? "None identified" : "")],
      ["Current medications", values.assess_med_list_attached ? "List reviewed (on file at the pharmacy)" : ""],
      [tile.own ? "Pregnant" : "Pregnant or breastfeeding", yn("preg_bf", "na", "Not applicable")], ["Liver impairment", yn("liver", "unknown", "Unknown")], ["Renal impairment", yn("renal", "unknown", "Unknown")],
      ["Serum creatinine", V("scr_value") ? V("scr_value") + " umol/L" + (V("scr_date") ? " (" + longDate(V("scr_date")) + ")" : "") : ""],
      ["eGFR", V("egfr_value") ? V("egfr_value") + " mL/min" + (V("egfr_date") ? " (" + longDate(V("egfr_date")) + ")" : "") : ""],
      [histText ? "Assessment notes" : "History and assessment notes", V("assessment_notes")]].filter(f => f[1]);
    const LONG = ["History of presenting complaint", "Medical conditions", "Assessment notes", "History and assessment notes"];
    const longF = facts.filter(f => LONG.indexOf(f[0]) >= 0), shortF = facts.filter(f => LONG.indexOf(f[0]) < 0);
    if (facts.length) s.space(2);
    longF.forEach(f => s.text(f[0] + ": " + f[1], { gap: 1.5 }));
    if (shortF.length) s.text(shortF.map(f => f[0] + ": " + f[1]).join(".  ") + ".", { gap: 2 });
    s.head("Care plan and follow-up");
    const plan = [];
    const otcTicked = ticked(isOtc).reduce((a, g) => a.concat(g.lines), []);
    if (!issued && values.refer_md_np_other) plan.push("Patient was referred to a physician, nurse practitioner or other provider for further assessment.");
    if (values.recommend_otc || otcTicked.length) plan.push("Non-prescription treatment recommended" + (otcTicked.length ? ": " + otcTicked.join("; ") : "") + ".");
    if (values.recommend_non_pharm) plan.push("Non-drug measures and self-care advice were given.");
    if (values.not_issued_other && V("not_issued_other_text")) plan.push(V("not_issued_other_text"));
    const cpn = V("care_plan_notes").split("\n").filter(l => l.indexOf("PCP: ") !== 0).join(" ").trim();
    if (cpn) plan.push(cpn);
    if (V("monitoring_next_steps")) plan.push("Monitoring and next steps: " + V("monitoring_next_steps"));
    if (fuDate) plan.push("Pharmacist follow-up planned for " + longDate(fuDate) + (values.followup_phone ? " by phone" : values.followup_in_person ? " in person" : "") + ".");
    plan.push("The patient was given written information on self-care and on when to seek further medical attention.");
    s.bullets(plan);
    s.text("Please contact me" + (phPhone ? " at " + phPhone : "") + " if you have questions or wish to discuss this patient's care.", { gap: 2 });
    s.sign((rxName || "Pharmacist") + (V("ocp_number") ? ", OCP no. " + V("ocp_number") : "") + "  -  signature");
    s.rule();
    s.text("Confidential: this document contains personal health information intended only for the provider named above. If you received it in error, please notify the pharmacy and destroy all copies.", { size: 7.5, muted: true });
    s.finish();
  }

  if (opts.referral) {
    const cond = tile.p1 ? tile.title : tile.label, urg = V("__ref_urgency"), to = V("__ref_to");
    const s = Sheet("Pharmacist referral" + (ptName ? " - " + ptName : ""));
    s.letterhead();
    s.title("Referral from your pharmacist", "Please take this note with you" + (to ? " to: " + to : " to the doctor, nurse practitioner or clinic you see") + ".");
    if (urg) {
      s.head("How soon to be seen");
      s.text(urg, { bold: true, size: 12, gap: 4 });
      s.text("If symptoms become severe or get worse quickly before then, call 911 or go to the nearest emergency department.", { gap: 4 });
    }
    s.head("Patient");
    s.pairs([["Name", ptName], ["Date of birth", longDate(V("patient_dob")) + (ageOn(V("patient_dob"), visitDate) ? "  (" + ageOn(V("patient_dob"), visitDate) + ")" : "")],
             ["Health card no.", V("patient_health_card_no")], ["Phone", V("patient_phone")]], 4);
    s.head("Reason for referral");
    s.text("This patient was assessed at the pharmacy on " + (longDate(visitDate) || "the date below") + " for " + cond + " under the Ontario minor ailments program. A pharmacist prescription was not appropriate, and assessment by a physician, nurse practitioner or other provider is recommended.", { gap: 4 });
    if (V("__ref_reason")) s.text(V("__ref_reason"), { bold: true, gap: 5 });
    const sx = ticked(isRationale).filter(g => /presents with|symptom/i.test(g.head)).reduce((a, g) => a.concat(g.lines), []);
    if (sx.length) s.text("Symptoms reported: " + sx.join("; ") + ".", { gap: 3 });
    const rf = [["History of presenting complaint", histText], ["Medical conditions", V("assess_conditions_text")],
      ["Allergies", V("assess_allergies_text") || (values.allergies_nka ? "No known allergies" : "")],
      ["Current medications", values.assess_med_list_attached ? "List reviewed (on file at the pharmacy)" : ""],
      ["Pregnant or breastfeeding", values.preg_bf_yes ? "Yes" : ""]].filter(f => f[1]);
    rf.forEach(f => s.text(f[0] + ": " + f[1], { gap: 1.5 }));
    const given = ticked(isOtc).reduce((a, g) => a.concat(g.lines), []);
    if (given.length) { s.space(3); s.text("Recommended in the meantime: " + given.join("; ") + ".", { gap: 3 }); }
    s.head("From");
    s.pairs([["Pharmacist", rxName], ["OCP registration no.", V("ocp_number")], ["Pharmacy phone", phPhone], ["Pharmacy fax", phFax]], 4);
    s.pairs([["Pharmacy address", phAddr], ["Date of assessment", longDate(visitDate)]], 2);
    s.text("Please contact me" + (phPhone ? " at " + phPhone : "") + " if you have questions about this referral.", { gap: 2 });
    s.sign((rxName || "Pharmacist") + (V("ocp_number") ? ", OCP no. " + V("ocp_number") : "") + "  -  signature");
    s.rule();
    s.text("Confidential: this document contains personal health information. It is given to the patient to share with the provider of their choice.", { size: 7.5, muted: true });
    s.finish();
  }

  if (opts.handout) {
    const HD = opts.handouts || {}, info = (HD.byLabel && HD.byLabel[tile.label]) || HD.generic || { home: [], otc: [], see: [] };
    const cond = info.name || (tile.p1 ? tile.title : tile.label);
    const s = Sheet("Patient information - " + cond);
    s.letterhead();
    s.title("Your pharmacy visit: " + cond,
      ["Prepared" + (ptName ? " for " + ptName : ""), visitDate ? "on " + longDate(visitDate) : "", rxName ? "by " + rxName + ", pharmacist" : ""].filter(Boolean).join(" ") + "." +
      "");
    if (info.about) s.text(info.about, { gap: 5 });
    s.head(meds.length ? "Your prescription" : "Today's plan");
    if (meds.length) {
      meds.forEach(m => { s.text([m.name, m.strength].filter(Boolean).join(" ") + (m.qty ? "   (quantity: " + m.qty + ")" : ""), { bold: true, gap: 1 }); if (m.dir) s.text("How to use it: " + friendly(m.dir), { indent: 8, gap: 4 }); });
      s.text("You can have this prescription filled at this pharmacy or at any pharmacy you choose.", { italic: true, gap: 4 });
    } else {
      s.text("No prescription was issued today." + (values.refer_md_np_other ? " Your pharmacist recommends that you see " + (V("__ref_to") ? "a provider (" + V("__ref_to").toLowerCase() + ")" : "a doctor or nurse practitioner") + " about this" + (V("__ref_urgency") ? ", " + V("__ref_urgency").charAt(0).toLowerCase() + V("__ref_urgency").slice(1) : "") + "." : ""), { gap: 4 });
    }
    const rec = ticked(isOtc).reduce((a, g) => a.concat(g.lines), []);
    if (V("gen_treatment")) rec.push(plain(V("gen_treatment")));
    if (rec.length) { s.text("Your pharmacist also recommended:", { bold: true, gap: 2 }); s.bullets(rec); }
    if (V("handout_extra")) { s.text("Notes from your pharmacist:", { bold: true, gap: 2 }); s.text(V("handout_extra"), { indent: 8, gap: 5 }); }
    if (info.home && info.home.length) { s.head("What you can do at home"); s.bullets(info.home); }
    if (info.otc && info.otc.length) { s.head("Non-prescription products that can help"); s.bullets(info.otc); s.text(HD.ask || "", { size: 8.5, muted: true, gap: 4 }); }
    if (info.see && info.see.length) { s.head("See a doctor or nurse practitioner if"); s.bullets(info.see); }
    s.head("Follow-up");
    const fu = [];
    if (fuDate) fu.push("Your pharmacist plans to check in with you on " + longDate(fuDate) + (values.followup_phone ? " by phone" : values.followup_in_person ? " in person" : "") + ".");
    if (V("monitoring_next_steps")) fu.push(V("monitoring_next_steps"));
    if (meds.length && !values.no_pcp) fu.push("Your family doctor or nurse practitioner will be told about today's prescription so your records stay complete.");
    fu.push("Call the pharmacy" + (phPhone ? " at " + phPhone : "") + " if you have questions, side effects, or are not getting better as expected.");
    s.bullets(fu);
    s.rule();
    s.text("This sheet gives general information and does not replace advice from your pharmacist, doctor or nurse practitioner. For free health advice at any time, call Health811 (dial 811). In an emergency, call 911.", { size: 7.5, muted: true });
    s.finish();
  }
  return doc.save();
}
if (typeof module !== "undefined") module.exports = { buildPdf };
