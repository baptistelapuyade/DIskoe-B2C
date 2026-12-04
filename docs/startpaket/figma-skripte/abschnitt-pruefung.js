// Prüfskript für Figma (läuft in use_figma). Vor der Übergabe nach jeder Figma-Änderung ausführen.
// Setze FRAME_IDS (Frames) und/oder SECTION_IDS (alle Frames direkt in den Sections). Nur lesend, außer einem temporären Textknoten.
// Gemeldet wird:
//  - clipped:  sichtbarer Knoten ragt über seinen Eltern-Knoten, der beschneidet (Text, Feld, Button abgeschnitten)
//  - overflow: ragt über den Eltern-Knoten, der nicht beschneidet (Überlappung, Überlauf)
//  - text-cut: Text mit fester Größe oder Auslassung, dessen Text höher wäre als sein Kasten
//  - shadow-clipped: Schlagschatten (z. B. an Buttons) wird von einem beschneidenden Eltern-Rahmen abgeschnitten
//  - stroke-clipped: Außenrand (Stroke OUTSIDE, z. B. Outline-Buttons) wird von einem Eltern-Rahmen mit „Inhalt beschneiden“ abgeschnitten; der Messrahmen enthält Ränder nicht, daher eigene Prüfung
// Erwartete Ausnahmen (nicht beheben): Icon-Rahmen bis 9 px (zählen als Rauschen), Galerie-Reihen und
// „Seitenausschnitt (läuft weiter)“ (bewusst beschnitten), Texte mit gewollter Auslassung (maxLines).
const FRAME_IDS = [];
const SECTION_IDS = [];
const fontCache = new Set();
async function lf(f) { const k = f.family + "|" + f.style; if (fontCache.has(k)) return; try { await figma.loadFontAsync(f); } catch (e) {} fontCache.add(k); }
let cur = null, tmp = null;
async function pageOf(n) { let q = n; while (q && q.type !== "PAGE") q = q.parent; if (q !== cur) { if (tmp) tmp.remove(); cur = q; await figma.setCurrentPageAsync(q); tmp = figma.createText(); q.appendChild(tmp); tmp.x = -99999; tmp.y = -99999; } }
async function wrappedHeight(t) {
  if (typeof t.fontName !== "object" || t.fontName === figma.mixed || !t.fontName.family || t.fontSize === figma.mixed) return null;
  await lf(t.fontName);
  tmp.textAutoResize = "NONE"; tmp.fontName = t.fontName; tmp.fontSize = t.fontSize; tmp.characters = t.characters;
  if (typeof t.letterSpacing === "object") tmp.letterSpacing = t.letterSpacing;
  if (typeof t.lineHeight === "object") tmp.lineHeight = t.lineHeight;
  tmp.textTruncation = "DISABLED"; tmp.resize(Math.max(1, t.width), 20); tmp.textAutoResize = "HEIGHT";
  return tmp.height;
}
function strokeExt(n) { if (!("strokes" in n) || !n.strokes || !n.strokes.some(x => x.visible !== false) || n.strokeAlign !== "OUTSIDE") return 0; const w = n.strokeWeight; return typeof w === "number" ? w : Math.max(n.strokeTopWeight || 0, n.strokeBottomWeight || 0, n.strokeLeftWeight || 0, n.strokeRightWeight || 0); }
const frames = [];
for (const id of FRAME_IDS) frames.push(await figma.getNodeByIdAsync(id));
for (const id of SECTION_IDS) { const s = await figma.getNodeByIdAsync(id); for (const c of s.children) if (["FRAME", "COMPONENT", "INSTANCE"].includes(c.type)) frames.push(c); }
const res = []; let nodes = 0, noise = 0;
for (const F of frames) {
  await pageOf(F);
  const iss = [];
  for (const n of F.findAll(() => true)) {
    nodes++;
    if (n.visible === false) continue;
    const P = n.parent, nb = n.absoluteBoundingBox; if (!nb || !P || !P.absoluteBoundingBox) continue;
    if (P.type !== "GROUP" && P.type !== "SECTION") {
      const pb = P.absoluteBoundingBox;
      const over = Math.max(nb.x + nb.width - (pb.x + pb.width), pb.x - nb.x, nb.y + nb.height - (pb.y + pb.height), pb.y - nb.y);
      if (over > 1.5 && !n.isMask && !["VECTOR", "BOOLEAN_OPERATION", "ELLIPSE", "LINE"].includes(n.type)) {
        if (n.name.startsWith("Icon /") && over <= 9) noise++;
        else iss.push([P.clipsContent ? "clipped" : "overflow", n.type, n.name.slice(0, 26), n.type === "TEXT" ? n.characters.slice(0, 24) : "", Math.round(over), P.name.slice(0, 20)]);
      }
    }
    const ext = strokeExt(n);
    if (ext) { for (let a = n.parent; a && a !== F; a = a.parent) { if (a.clipsContent === true && a.absoluteBoundingBox) { const ab = a.absoluteBoundingBox; if (nb.x - ext < ab.x - 0.5 || nb.y - ext < ab.y - 0.5 || nb.x + nb.width + ext > ab.x + ab.width + 0.5 || nb.y + nb.height + ext > ab.y + ab.height + 0.5) { iss.push(["stroke-clipped", n.type, n.name.slice(0, 26), "", ext, a.name.slice(0, 20)]); break; } } } }
    if ("effects" in n) { const sh = n.effects.filter(e => e.visible !== false && e.type === "DROP_SHADOW"); if (sh.length) { let l = 0, r = 0, t = 0, b = 0; for (const e of sh) { const sp = e.spread || 0, rad = e.radius || 0; l = Math.max(l, rad + sp - e.offset.x); r = Math.max(r, rad + sp + e.offset.x); t = Math.max(t, rad + sp - e.offset.y); b = Math.max(b, rad + sp + e.offset.y); } for (let a = n.parent; a && a !== F; a = a.parent) { if (a.clipsContent === true && a.absoluteBoundingBox) { const ab = a.absoluteBoundingBox; if (Math.max(ab.x - (nb.x - l), (nb.x + nb.width + r) - (ab.x + ab.width), ab.y - (nb.y - t), (nb.y + nb.height + b) - (ab.y + ab.height)) > 1.5) { iss.push(["shadow-clipped", n.type, n.name.slice(0, 26), "", 0, a.name.slice(0, 20)]); break; } } } } }
    if (n.type === "TEXT" && n.textAutoResize !== "WIDTH_AND_HEIGHT" && (n.textAutoResize === "NONE" || n.textTruncation === "ENDING")) {
      const h = await wrappedHeight(n); if (h !== null && h > n.height + 2) iss.push(["text-cut", "TEXT", n.name.slice(0, 20), n.characters.slice(0, 24), Math.round(h - n.height), n.textTruncation]);
    }
  }
  if (iss.length) res.push({ f: F.name.slice(0, 40), id: F.id, iss: iss.slice(0, 6) });
}
// Überlappung zwischen Frames derselben Section
const overlaps = [];
for (const id of SECTION_IDS) {
  const s = await figma.getNodeByIdAsync(id); const k = s.children.filter(c => "width" in c);
  for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = k[i], b = k[j]; if (a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5) overlaps.push([a.name.slice(0, 26), b.name.slice(0, 26)]); }
}
if (tmp) tmp.remove();
return { frames: frames.length, nodes, noise, flagged: res.length, res, overlaps };
