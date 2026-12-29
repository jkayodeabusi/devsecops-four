// Builds DevSecOps-Four-Platforms-Episode.pptx: the comparison deck PLUS the series format
// (hub diagrams drawn step by step, real code panels, simulated break-it logs).
// Shapes named "aN-..." are animated by add_animations.py (group N fades in on click N).
const pptxgen = require("pptxgenjs");
const path = require("path");
let applyTheme = async () => {};
try { ({ applyTheme } = require(process.env.APPLY_THEME || "./apply_theme.js")); } catch (e) { /* optional */ }

const D = require(path.join(__dirname, "..", "..", "comparison", "comparison.json"));
const PL = D.platforms;

const P = { bg: "E3E4E5", ink: "24262A", crimson: "B5121B", muted: "56595E", rule: "A9ABAF", pale: "EDEEEF", soft: "D5D7DA", mid: "A9ACB0", hl: "F28B82", white: "F4F4F5" };
const THEME = {
  name: "Platinum Graphite", headFontFace: "Arial", bodyFontFace: "Calibri",
  colors: { dk1: P.ink, lt1: "FFFFFF", dk2: P.ink, lt2: P.bg, accent1: P.crimson, accent2: P.hl, accent3: P.muted,
            accent4: P.rule, accent5: P.pale, accent6: P.mid, hlink: P.crimson, folHlink: P.muted },
};

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "Doing DevSecOps Engineering Across Leading CI/CD Workflow";
pres.author = "John Kayode-Abusi";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

pres.defineSlideMaster({
  title: "CMP_DARK",
  background: { color: P.ink },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.55, w: 11.7, h: 1.3, fontSize: 44, bold: true, color: P.soft, align: "left", valign: "top", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.95, w: 11.7, h: 1.2, fontSize: 20, color: P.mid, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CMP_COVER",
  background: { color: P.ink },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.45, w: 11.7, h: 1.9, fontSize: 44, bold: true, color: P.soft, align: "left", valign: "top", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 4.6, w: 11.7, h: 0.9, fontSize: 20, color: P.mid, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CMP_CONTENT",
  background: { color: P.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.62, w: 8.0, h: 0.7, fontSize: 26, bold: true, color: P.ink, align: "left", valign: "middle", margin: 0 }, text: "" } },
    { line: { x: 0.6, y: 6.95, w: 12.13, h: 0, line: { color: P.rule, width: 0.75 } } },
    { text: { text: "@SecureTechWithJKA · DevSecOps engineering across leading CI/CD workflows", options: { x: 0.6, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: P.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.02, w: 0.53, h: 0.3, fontSize: 10, color: P.muted, align: "right" },
});

const STAGES = ["Pre", "Source", "Test", "Package", "Release", "Deploy", "Verify", "Operate"];
const AI_N = D.ai.stages.map((s) => s.n);

function kicker(s, text, dark = false) {
  s.addText(text.toUpperCase().replace("@SECURETECHWITHJKA", "@SecureTechWithJKA"), { x: dark ? 0.8 : 0.6, y: dark ? 2.1 : 0.32, w: 8, h: 0.3, fontSize: 12, bold: true, charSpacing: 3,
    color: dark ? P.hl : P.crimson, margin: 0, objectName: "kicker", isTextBox: true });
}
// Stage tracker = the picture-in-picture inset motif, top right.
function tracker(s, cur, ai = false) {
  const x0 = 8.75, y0 = 0.36, w = 0.48, g = 0.04;
  STAGES.forEach((st, i) => {
    const n = i + 1, isCur = n === cur, done = cur === 99 || n < cur, off = ai && !AI_N.includes(n);
    s.addText([{ text: String(n), options: { bold: true, fontSize: 10, breakLine: true } }, { text: st, options: { fontSize: 7 } }], {
      shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.05, x: x0 + i * (w + g), y: y0, w, h: 0.5,
      fill: { color: isCur ? (ai ? P.hl : P.ink) : P.pale },
      line: { color: isCur || done ? P.ink : P.rule, width: isCur ? 1.5 : 0.75, dashType: off ? "dash" : "solid" },
      color: isCur ? (ai ? P.ink : P.soft) : done ? P.ink : off ? P.rule : P.muted,
      align: "center", valign: "middle", margin: 0, objectName: `trk-${n}`, isTextBox: true,
    });
  });
}
function content(title, section, kick, notes) {
  const s = pres.addSlide({ masterName: "CMP_CONTENT", sectionTitle: section });
  kicker(s, kick);
  s.addText(title, { placeholder: "title" });
  if (notes) s.addNotes(notes);
  return s;
}
function dark(section, kick, title, sub, notes, master = "CMP_DARK") {
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  kicker(s, kick, true);
  s.addText(title, { placeholder: "title" });
  s.addText(sub, { placeholder: "body" });
  if (notes) s.addNotes(notes);
  return s;
}
function sameBar(s, ids, text, name = "a1-same") {
  s.addText([{ text: "SAME ON ALL FOUR   ", options: { fontSize: 10, bold: true, charSpacing: 2, color: P.mid } },
             { text: ids + "   ", options: { fontSize: 14, bold: true, color: P.hl } },
             { text, options: { fontSize: 14, bold: true, color: P.soft } }],
    { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 0.6, y: 1.45, w: 12.13, h: 0.55, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
      valign: "middle", margin: [16, 16, 0, 0], objectName: name, isTextBox: true });
}
// One column per platform: name, how-lines, and the "only here" callout.
function platformColumns(s, stage, startGroup) {
  const W = 2.88, G = 0.2, y = 2.2;
  PL.forEach((p, i) => {
    const c = stage.p[p.id], x = 0.6 + i * (W + G), g = `a${startGroup + i}`;
    const runs = [{ text: p.name, options: { bold: true, fontSize: 16, color: P.ink, breakLine: true } }];
    c.how.forEach((h, j) => runs.push({ text: h, options: { fontSize: 12, color: P.muted, breakLine: j < c.how.length - 1, paraSpaceBefore: j === 0 ? 8 : 4 } }));
    s.addText(runs, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y, w: W, h: 2.25, fill: { color: P.pale }, line: { color: P.rule, width: 1 },
      valign: "top", margin: [12, 12, 10, 10], objectName: `${g}-how-${p.id}`, isTextBox: true });
    const lbl = [{ text: `ONLY ON ${p.short.toUpperCase()}`, options: { fontSize: 9.5, bold: true, charSpacing: 2, color: P.hl } }];
    if (c.tier) lbl.push({ text: `   ${c.tier}`, options: { fontSize: 9.5, bold: true, color: P.mid } });
    lbl[lbl.length - 1].options.breakLine = true;
    lbl.push({ text: c.only, options: { fontSize: 13, bold: true, color: P.soft, paraSpaceBefore: 6 } });
    s.addText(lbl, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y: y + 2.4, w: W, h: 2.1, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
      valign: "top", margin: [14, 12, 10, 12], objectName: `${g}-only-${p.id}`, isTextBox: true });
  });
}
function stageSlide(stage, section, ai) {
  const lane = ai ? "AI lane" : "Classic";
  const notes = `${stage.caption}\n\n` + PL.map((p) => `${p.name}: ${stage.p[p.id].only}${stage.p[p.id].tier ? ` (${stage.p[p.id].tier})` : ""}`).join("\n");
  const pre = ai ? "AI · " : "";
  const s = content(`${pre}Stage ${stage.n} · ${stage.name}: what differs`, section, `${lane} · ${stage.controls}`, notes);
  tracker(s, stage.n, ai);
  sameBar(s, stage.controls, ai ? AI_SAME[stage.n] : stage.same);
  platformColumns(s, stage, 2);
}


// ---------------- series format: hub diagram, code panels, logs ----------------
const GEO = require(path.join(__dirname, "..", "hub_unified.json"));
const SN = require(path.join(__dirname, "..", "snippets.json"));
const px = (v) => v / 144;
const SPLIT = 660;
function hubSlide(ver, section) {
  const V = GEO.versions[ver];
  const s = pres.addSlide({ sectionTitle: section });
  s.background = { color: P.bg };
  s.addNotes(`One ${V.name.toLowerCase()} for all four platforms. Click once per numbered step; where the platforms differ, the strip under the caption shows each one.\n\n` + V.steps.map((st, i) => `${i + 1}. ${st[3]}` + (V.diffs[i] ? "\n   " + GEO.platforms.map(([k, n]) => `${n}: ${V.diffs[i][k]}`).join(" | ") : " (same on all four)")).join("\n"));
  s.addText(V.kicker.toUpperCase(), { x: px(56), y: px(14), w: px(1200), h: px(30), fontSize: 11, bold: true, charSpacing: 3, color: P.crimson, margin: 0, objectName: "kicker", isTextBox: true });
  s.addText("How DevSecOps Works", { x: px(56), y: px(40), w: px(780), h: px(56), fontFace: "Arial", fontSize: 30, bold: true, color: P.ink, margin: 0, valign: "middle", objectName: "title", isTextBox: true });
  s.addText(V.sub, { x: px(836), y: px(44), w: px(560), h: px(50), fontFace: "Arial", fontSize: 15, bold: true, color: P.muted, margin: 0, valign: "middle", objectName: "subtitle", isTextBox: true });
  const [dx, dy, dw, dh] = GEO.zones.delivery, [gx, gy, gw, gh] = GEO.zones.gates;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(dx), y: px(dy), w: px(dw), h: px(dh), rectRadius: 0.12, fill: { color: P.pale }, line: { color: P.rule, width: 1 }, objectName: "zone-delivery" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(gx), y: px(gy), w: px(gw), h: px(gh), rectRadius: 0.12, fill: { color: P.ink }, line: { color: P.ink, width: 0 }, objectName: "zone-gates" });
  s.addText(V.zone.join("\n"), { x: px(gx + 24), y: px(gy + gh - 150), w: px(420), h: px(140), fontFace: "Arial", fontSize: 27, bold: true, color: P.mid, margin: 0, valign: "bottom", objectName: "zone-label", isTextBox: true });
  for (const [key, n] of Object.entries(GEO.nodes)) {
    const ai = V.aiNodes.includes(key), dk = n.x > SPLIT;
    if (n.kind === "server") {
      for (let i = 0; i < 3; i++) {
        const yy = n.y - 66 + i * 46;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 78), y: px(yy), w: px(156), h: px(38), rectRadius: 0.05, fill: { color: ai ? P.ink : n.color }, line: { color: ai ? P.hl : n.color, width: ai ? 1.5 : 0 }, objectName: `${key}-u${i}` });
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 60), y: px(yy + 14), w: px(58), h: px(10), rectRadius: 0.03, fill: { color: ai ? P.soft : n.color === P.muted ? P.pale : P.ink }, line: { color: P.pale, width: 0, transparency: 100 }, objectName: `${key}-b${i}` });
        s.addShape(pres.shapes.OVAL, { x: px(n.x + 38), y: px(yy + 13), w: px(12), h: px(12), fill: { color: P.hl }, line: { color: P.hl, width: 0 }, objectName: `${key}-r${i}` });
        s.addShape(pres.shapes.OVAL, { x: px(n.x + 54), y: px(yy + 13), w: px(12), h: px(12), fill: { color: P.pale }, line: { color: P.pale, width: 0 }, objectName: `${key}-g${i}` });
      }
    } else if (n.kind === "laptop") {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 120), y: px(n.y - 92), w: px(240), h: px(150), rectRadius: 0.08, fill: { color: P.pale }, line: { color: P.ink, width: 3.5 }, objectName: "dev-screen" });
      s.addShape(pres.shapes.DONUT, { x: px(n.x - 48), y: px(n.y - 65), w: px(96), h: px(96), fill: { color: P.muted }, line: { color: P.muted, width: 0 }, objectName: "dev-ring" });
      s.addShape(pres.shapes.OVAL, { x: px(n.x - 16), y: px(n.y - 33), w: px(32), h: px(32), fill: { color: P.ink }, line: { color: P.ink, width: 0 }, objectName: "dev-dot" });
      s.addShape(pres.shapes.TRAPEZOID, { x: px(n.x - 152), y: px(n.y + 62), w: px(304), h: px(22), fill: { color: P.ink }, line: { color: P.ink, width: 0 }, flipV: true, objectName: "dev-base" });
    } else if (n.kind === "cloud") {
      s.addText("✓", { shape: pres.shapes.CLOUD, x: px(n.x - 118), y: px(n.y - 70), w: px(236), h: px(140), fill: { color: P.rule }, line: { color: P.rule, width: 0 }, fontFace: "Arial", fontSize: 40, bold: true, color: P.ink, align: "center", valign: "middle", margin: 0, objectName: "cluster-cloud", isTextBox: true });
    } else {
      s.addText(V.hub.filter(Boolean).join("\n"), { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(n.x - 140), y: px(n.y - 70), w: px(280), h: px(140), rectRadius: 0.12, fill: { color: P.pale }, line: { color: P.pale, width: 0 }, fontFace: "Arial", fontSize: 20, bold: true, color: P.ink, align: "center", valign: "middle", margin: 0, objectName: "hub-box", isTextBox: true });
    }
    if (n.kind !== "hub") {
      const [a, b] = V.labels[key];
      let x, y, w = px(420), align;
      if (n.label === "above") { x = px(n.x) - w / 2; y = px(n.y - 156); align = "center"; }
      else if (n.label === "below") { x = px(n.x) - w / 2; y = px(n.y + (key === "right" ? 106 : 74)); align = "center"; }
      else if (n.label === "belowleft") { x = px(n.x - 26) - w; y = px(n.y + 108); align = "right"; }
      else { x = px(n.x + 100); y = px(n.y - 36); align = "left"; }
      const runs = [{ text: a, options: { fontSize: 16, bold: true, color: dk ? P.soft : P.ink, breakLine: !!b } }];
      if (b) runs.push({ text: b, options: { fontSize: 12, bold: true, color: dk ? P.mid : P.muted } });
      s.addText(runs, { x, y, w, h: px(80), fontFace: "Arial", align, valign: "top", margin: 0, objectName: `${key}-label`, isTextBox: true });
    }
  }
  V.steps.forEach((st, i) => {
    s.addText([{ text: `${i + 1}`, options: { bold: true, color: P.muted } }, { text: `   ${st[2]}`, options: { bold: true, color: P.muted } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(140 + i * 62), w: px(330), h: px(54), rectRadius: 0.05, fill: { color: P.pale }, line: { color: P.rule, width: 1 }, fontFace: "Arial", fontSize: 11, margin: [12, 8, 0, 0], valign: "middle", objectName: `row-${i}`, isTextBox: true });
  });
  // Caption + annotation strip. Each step adds an opaque caption and strip on top of the last one.
  const capBox = (text, name) => s.addText(text, { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(40), y: px(940), w: px(1440), h: px(56), rectRadius: 0.1, fill: { color: P.ink }, line: { color: P.ink, width: 0 }, fontFace: "Arial", fontSize: 15, bold: true, color: P.soft, align: "center", valign: "middle", margin: 0, objectName: name, isTextBox: true });
  const strip = (df, g) => {
    if (!df) {
      s.addText([{ text: "SAME ON ALL FOUR PLATFORMS   ", options: { fontSize: 8, bold: true, charSpacing: 2, color: P.muted } }, { text: g === "base" ? "Annotated below wherever GitHub Actions, GitLab CI/CD, Azure DevOps or Jenkins differ" : "No platform-specific difference at this step", options: { fontSize: 11, bold: true, color: P.ink } }],
        { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(40), y: px(1004), w: px(1440), h: px(66), rectRadius: 0.08, fill: { color: P.bg }, line: { color: P.rule, width: 1 }, valign: "middle", align: "center", margin: 0, objectName: `${g}-same`, isTextBox: true });
      return;
    }
    GEO.platforms.forEach(([k, n], j) => s.addText([{ text: n.toUpperCase(), options: { fontSize: 7.5, bold: true, charSpacing: 1.5, color: P.muted, breakLine: true } }, { text: df[k], options: { fontSize: 9.5, bold: true, color: P.ink } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(40 + j * 362), y: px(1004), w: px(354), h: px(66), rectRadius: 0.08, fill: { color: P.pale }, line: { color: P.ink, width: 1 }, valign: "middle", margin: [8, 6, 0, 0], objectName: `${g}-d${j}`, isTextBox: true }));
  };
  capBox(V.name === "AI workload" ? "Same pipeline, now it secures the AI too" : "One pipeline on four platforms: every step is a gate", "caption");
  strip(null, "base");
  s.addText("@SecureTechWithJKA", { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(968), w: px(330), h: px(64), rectRadius: 0.06, fill: { color: P.ink }, line: { color: P.ink, width: 0 }, fontFace: "Arial", fontSize: 12, bold: true, color: P.soft, align: "center", valign: "middle", margin: 0, objectName: "handle", isTextBox: true });
  const seg = (g, k, x1, y1, x2, y2, color, last) => s.addShape(pres.shapes.LINE, {
    x: px(Math.min(x1, x2)), y: px(Math.min(y1, y2)), w: px(Math.abs(x2 - x1)), h: px(Math.abs(y2 - y1)), flipH: x2 < x1, flipV: y2 < y1,
    line: Object.assign({ color, width: 3, dashType: "dash" }, last ? { endArrowType: "triangle" } : {}), objectName: `${g}-seg${k}` });
  V.steps.forEach(([a, b, short], i) => {
    const lane = GEO.lanes[`${a}>${b}`], ai = V.aiNodes.includes(a) || V.aiNodes.includes(b), g = `a${i + 1}`;
    let k = 0;
    for (let j = 0; j < lane.pts.length - 1; j++) {
      const [x1, y1] = lane.pts[j], [x2, y2] = lane.pts[j + 1], last = j === lane.pts.length - 2;
      const colorAt = (x) => ai ? P.hl : x > SPLIT ? P.soft : P.ink;
      if (y1 === y2 && (x1 - SPLIT) * (x2 - SPLIT) < 0 && !ai) {
        seg(g, k++, x1, y1, SPLIT, y2, colorAt(x1), false);
        seg(g, k++, SPLIT, y1, x2, y2, colorAt(x2), last);
      } else seg(g, k++, x1, y1, x2, y2, colorAt((x1 + x2) / 2), last);
    }
    const dk = lane.badge[0] > SPLIT;
    s.addText(String(i + 1), { shape: pres.shapes.OVAL, x: px(lane.badge[0] - 30), y: px(lane.badge[1] - 30), w: px(60), h: px(60), fill: { color: dk ? P.soft : P.pale }, line: { color: dk ? P.ink : P.rule, width: 1.5 }, fontFace: "Arial", fontSize: 16, bold: true, color: P.ink, align: "center", valign: "middle", margin: 0, objectName: `${g}-badge`, isTextBox: true });
    s.addText([{ text: `${i + 1}`, options: { bold: true, color: P.hl } }, { text: `   ${short}`, options: { bold: true, color: P.soft } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(140 + i * 62), w: px(330), h: px(54), rectRadius: 0.05, fill: { color: P.ink }, line: { color: P.ink, width: 1 }, fontFace: "Arial", fontSize: 11, margin: [12, 8, 0, 0], valign: "middle", objectName: `${g}-row`, isTextBox: true });
    capBox(`${i + 1}. ${V.steps[i][3]}`, `${g}-cap`);
    strip(V.diffs[i], g);
  });
}
// Graphite code panel: comments mid grey, platform-only lines light red + bold.
function codePanel(s, { x, y, w, h, head, file, lines, name, size = 9.5 }) {
  const runs = [{ text: head, options: { bold: true, fontSize: 12, color: P.soft, fontFace: "Arial" } },
                { text: `   ${file}`, options: { fontSize: 9, color: P.mid, fontFace: "Arial", breakLine: true } }];
  lines.forEach((raw, i) => {
    const hl = raw.startsWith("!"), l = hl ? raw.slice(1) : raw, t = l.trim();
    const com = t.startsWith("#") || t.startsWith("//");
    runs.push({ text: l || " ", options: { color: hl ? P.hl : com ? P.mid : P.soft, bold: hl, italic: com && !hl, fontSize: size,
      paraSpaceBefore: i === 0 ? 6 : 0, breakLine: i < lines.length - 1 } });
  });
  s.addText(runs, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x, y, w, h, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
    fontFace: "Courier New", valign: "top", margin: [12, 10, 8, 10], objectName: name, isTextBox: true });
}
const AI_SAME = {
  2: "Data tests, modelscan, model signature verified before any test runs",
  3: "promptfoo eval and PR red team, plus agent, RAG and guardrail suites",
  4: "CycloneDX AIBOM shipped with the image as signed evidence",
  5: "One approval that includes the AI risk owner",
  7: "garak and a full promptfoo red team against staging, every night",
};
const SHORT = { gh: "GitHub", gl: "GitLab", ado: "Azure DevOps", jk: "Jenkins" };
function codeSlide(lane, stage, section) {
  const ai = lane === "ai";
  const notes = PL.map((p) => `${p.name}: ${SN[`${lane}-${stage.n}-${p.id}`].title}`).join("\n") + "\n\nLight-red lines are the platform-only parts. Every panel is cut from the real pipeline file.";
  const s = content(`${ai ? "AI · " : ""}Stage ${stage.n} · ${stage.name}: the code`, section, `${ai ? "AI lane" : "Classic"} · ${stage.controls} · real pipeline code`, notes);
  tracker(s, stage.n, ai);
  const W = 5.97, H = 2.62, G = 0.19;
  PL.forEach((p, i) => {
    const sn = SN[`${lane}-${stage.n}-${p.id}`];
    codePanel(s, { x: 0.6 + (i % 2) * (W + G), y: 1.45 + Math.floor(i / 2) * (H + 0.16), w: W, h: H,
      head: `${p.name} · ${sn.title}`, file: `${sn.file}:${sn.start}`, lines: sn.lines, name: `a${i + 1}-code-${p.id}` });
  });
}
function breakSlide(section) {
  const s = content("Break it: commit a canary AWS key", section, "Break it · Stage 2 · DSO-02",
    "A canary key is committed on every platform. gitleaks fails the Source stage everywhere; only the way each platform reports it differs. Logs are simulated for the demo.");
  tracker(s, 2);
  const W = 5.97, H = 2.62, G = 0.19;
  PL.forEach((p, i) => {
    const sn = SN[`break-${p.id}`];
    const lines = ["# SIMULATED RUN LOG", ...sn.log.map((l) => (/error|ERROR|FAILURE|WRN/.test(l) ? "!" : "") + l)];
    codePanel(s, { x: 0.6 + (i % 2) * (W + G), y: 1.45 + Math.floor(i / 2) * (H + 0.16), w: W, h: H,
      head: `${p.name} · blocked at Source`, file: sn.file, lines, name: `a${i + 1}-log-${p.id}`, size: 10 });
  });
}
// =====================================================================
pres.addSection({ title: "Overview" });
dark("Overview", "@SecureTechWithJKA · John Kayode-Abusi", "Doing DevSecOps Engineering Across Leading CI/CD Workflow", "GitHub Actions · GitLab CI/CD · Azure DevOps · Jenkins, with classic and AI workload pipelines",
  "One DevSecOps model on four CI/CD platforms. The stages, control IDs and scanners stay the same, so what each platform does differently stands out.", "CMP_COVER");
{
  const s = content("Who controls the pipeline?", "Overview", "Overview · the one-line difference",
    "GitHub: the workflow author, inside org policy. GitLab: the project, plus security policies it cannot remove. Azure DevOps: the security team's template, enforced by checks on resources. Jenkins: you, for everything.");
  tracker(s, 0);
  const take = {
    gh: "Workflow author, inside org rulesets. Strongest built-in supply chain: SHA pinning policy, keyless signing, attestations.",
    gl: "Project plus a security policy project developers cannot edit (Ultimate): enforced jobs and approvals.",
    ado: "Security team's extends template; gates live on environments and service connections, outside the YAML.",
    jk: "You: controller, plugins, library, identity provider and signer. Full control, full responsibility.",
  };
  PL.forEach((p, i) => {
    const y = 1.5 + i * 1.32;
    s.addText(p.name, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: 0.6, y, w: 2.9, h: 1.12, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
      fontSize: 18, bold: true, color: P.soft, valign: "middle", margin: [14, 10, 0, 0], objectName: `a${i + 1}-n${i}`, isTextBox: true });
    s.addText(take[p.id],
      { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: 3.7, y, w: 9.03, h: 1.12, fill: { color: P.pale }, line: { color: P.rule, width: 1 },
        fontSize: 16, bold: true, color: P.ink, valign: "middle", margin: [16, 14, 0, 0], objectName: `a${i + 1}-t${i}`, isTextBox: true });
  });
}

// =====================================================================
pres.addSection({ title: "Classic" });
dark("Classic", "Part A", "The classic pipeline", "A Java + Maven service through all eight stages, platform by platform",
  "Each stage slide: the bar says what is the same on all four; each column shows how one platform does it and what only it can do.");
hubSlide("classic", "Classic");
D.stages.forEach((st) => {
  stageSlide(st, "Classic", false);
  codeSlide("classic", st, "Classic");
  if (st.n === 2) breakSlide("Classic");
});
{
  const s = content("Signing: why the four platforms split", "Classic", "Stage 4 deep dive · DSO-10..11",
    "Keyless signing needs a public signer that trusts the CI system's tokens. Public Sigstore trusts GitHub Actions and GitLab.com; Azure DevOps and self-hosted Jenkins are not on its list, so they sign with a managed key.");
  tracker(s, 4);
  const hdr = { bold: true, color: P.soft, fill: { color: P.ink }, fontSize: 12 };
  const c = (t, b = false) => ({ text: t, options: { color: P.ink, fontSize: 11, bold: b, fill: { color: b ? P.pale : "FFFFFF" } } });
  s.addTable([
    [{ text: "Platform", options: hdr }, { text: "Image signing", options: hdr }, { text: "Model signing", options: hdr }, { text: "Verify at deploy", options: hdr }],
    [c("GitHub Actions", true), c("Keyless Cosign + attest-build-provenance"), c("model_signing sigstore, identity = workflow"), c("cosign verify + gh attestation verify")],
    [c("GitLab CI/CD", true), c("Keyless Cosign with id_tokens (GitLab.com; self-managed needs own Sigstore)"), c("model_signing sigstore"), c("cosign verify, project + branch identity")],
    [c("Azure DevOps", true), c("Notation@0, key in Azure Key Vault; BOMs attached with ORAS"), c("model_signing key, public key from Key Vault"), c("Notation@0 verify + trustpolicy.json")],
    [c("Jenkins", true), c("Cosign with a cloud KMS key (awskms, azurekms, gcpkms, hashivault)"), c("model_signing key, public key in shared library"), c("cosign verify --key <kms uri>")],
  ], { x: 0.6, y: 1.5, w: 12.13, colW: [1.9, 4.0, 3.2, 3.03], rowH: 0.78, border: { type: "solid", color: P.rule, pt: 0.75 }, valign: "middle", margin: [4, 8, 4, 8], objectName: "signing" });
  s.addText("Public Sigstore trusts a fixed list of identity providers. OCI has no Cosign KMS URI: use Vault transit or another cloud's KMS.",
    { x: 0.6, y: 5.9, w: 12.13, h: 0.6, fontSize: 13, bold: true, color: P.ink, margin: 0, objectName: "a1-note", isTextBox: true });
}
{
  const s = content("Cloud login without stored keys", "Classic", "Stage 6 deep dive · DSO-13 · all four clouds",
    "Every cell is a short-lived credential from an OIDC token. The difference is who issues the token and what its subject names.");
  tracker(s, 6);
  const hdr = { bold: true, color: P.soft, fill: { color: P.ink }, fontSize: 12 };
  const c = (t, b = false) => ({ text: t, options: { color: P.ink, fontSize: 10.5, bold: b, fill: { color: b ? P.pale : "FFFFFF" } } });
  s.addTable([
    [{ text: "Platform", options: hdr }, { text: "AWS · EKS", options: hdr }, { text: "Azure · AKS", options: hdr }, { text: "GCP · GKE", options: hdr }, { text: "OCI · OKE", options: hdr }],
    [c("GitHub Actions", true), c("configure-aws-credentials; trust repo:…:environment:production"), c("azure/login federated credential"), c("google-github-actions/auth + WIF"), c("OCI IAM token exchange")],
    [c("GitLab CI/CD", true), c("id_tokens → assume-role-with-web-identity"), c("az login --federated-token"), c("WIF provider on the GitLab issuer"), c("OCI IAM token exchange")],
    [c("Azure DevOps", true), c("AWS Toolkit 1.15+ connection with use OIDC"), c("Workload identity federation connection"), c("idToken from AzureCLI@2 → WIF"), c("idToken → OCI IAM token exchange")],
    [c("Jenkins", true), c("OIDC Provider plugin: token file + AWS_ROLE_ARN"), c("az login --federated-token"), c("external_account credential file"), c("OCI IAM token exchange")],
  ], { x: 0.6, y: 1.5, w: 12.13, colW: [1.9, 2.75, 2.5, 2.5, 2.48], rowH: 0.82, border: { type: "solid", color: P.rule, pt: 0.75 }, valign: "middle", margin: [4, 8, 4, 8], objectName: "clouds" });
}

// =====================================================================
pres.addSection({ title: "AI lane" });
dark("AI lane", "Part B", "The AI workload lane", "Data, models, prompts and agents get their own checks inside the same pipeline",
  "Same AI controls everywhere. What changes: identity for signing, where the model runs during tests, and where the evidence lives.");
hubSlide("ai", "AI lane");
D.ai.stages.forEach((st) => { stageSlide(st, "AI lane", true); codeSlide("ai", st, "AI lane"); });

// =====================================================================
pres.addSection({ title: "Break it" });
{
  const s = content("Break it: the platform-only twist", "Break it", "Break it · one demo per platform",
    "Same two demos everywhere first: a canary AWS key and an unauthorized agent tool. Then one twist per platform that only works because of that platform's own control.");
  tracker(s, 99);
  const tw = {
    gh: ["Change one action from a SHA to a tag (@v4)", "The org SHA-pinning policy fails the run before any step executes"],
    gl: ["Delete the gitleaks job from .gitlab-ci.yml", "policy:gitleaks still runs: the pipeline execution policy injects it"],
    ado: ["Remove extends: from the pipeline", "The Required template check stops the deploy stage"],
    jk: ["Request @Library('devsecops-lib@main')", "Refused: version override is off in JCasC"],
  };
  const W = 2.88, G = 0.2;
  PL.forEach((p, i) => {
    const x = 0.6 + i * (W + G);
    s.addText([{ text: p.name, options: { bold: true, fontSize: 16, color: P.ink, breakLine: true } }, { text: tw[p.id][0], options: { fontSize: 13, color: P.muted, paraSpaceBefore: 8 } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y: 1.5, w: W, h: 2.3, fill: { color: P.pale }, line: { color: P.rule, width: 1 }, valign: "top", margin: [12, 12, 10, 10], objectName: `a${i + 1}-try-${p.id}`, isTextBox: true });
    s.addText([{ text: "RESULT", options: { fontSize: 9.5, bold: true, charSpacing: 2, color: P.hl, breakLine: true } }, { text: tw[p.id][1], options: { fontSize: 14, bold: true, color: P.soft, paraSpaceBefore: 6 } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y: 4.0, w: W, h: 2.5, fill: { color: P.ink }, line: { color: P.ink, width: 0 }, valign: "top", margin: [14, 12, 10, 12], objectName: `a${i + 1}-res-${p.id}`, isTextBox: true });
  });
}

// =====================================================================
pres.addSection({ title: "Recap" });
{
  const s = content("Recap: what only each platform does", "Recap", "Recap · one row per stage",
    "One row per stage; each cell is the thing only that platform does at that stage. Use it as the closing summary.");
  tracker(s, 99);
  const hdr = { bold: true, color: P.soft, fill: { color: P.ink }, fontSize: 11 };
  const rows = [[{ text: "Stage", options: hdr }, ...PL.map((p) => ({ text: p.short, options: hdr }))]];
  D.stages.forEach((st) => rows.push([{ text: `${st.n} ${st.name}`, options: { bold: true, color: P.ink, fontSize: 10, fill: { color: P.pale } } },
    ...PL.map((p) => ({ text: st.p[p.id].only, options: { color: P.ink, fontSize: 8.5, fill: { color: "FFFFFF" } } }))]));
  s.addTable(rows, { x: 0.6, y: 1.45, w: 12.13, colW: [1.33, 2.7, 2.7, 2.7, 2.7], rowH: 0.56, border: { type: "solid", color: P.rule, pt: 0.75 },
    valign: "middle", margin: [3, 6, 3, 6], objectName: "matrix" });
}
dark("Recap", "Closing", "Pick the engine your teams already run", "The controls do not change. Who enforces them does. Next: cloud-native pipelines on AWS, Azure, GCP and OCI.",
  "Recap: same eight gates and AI checks on all four. GitHub leads on built-in supply chain; GitLab on central policy; Azure DevOps on resource checks outside the YAML; Jenkins on control and air-gapped AI testing, at the cost of owning everything.");

(async () => {
  const out = path.join(__dirname, "DevSecOps-Four-Platforms-Episode.pptx");
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log("deck written");
})();
