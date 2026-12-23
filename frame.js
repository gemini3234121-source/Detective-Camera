export const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export async function showFrame(OBR, buildShape, p, hidden) {
  const scale = await OBR.viewport.getScale();
  await OBR.scene.local.addItems([buildShape().id(p.id).shapeType('RECTANGLE').position(p.a)
    .width(p.z.x-p.a.x).height(p.z.y-p.a.y).fillOpacity(0).strokeColor(p.color).strokeWidth(4/scale)
    .layer('POINTER').disableHit(true).locked(true).visible(!hidden).build()]);
}
