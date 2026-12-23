import { read, write, showFrame } from './frame.js?v=3';

export function initGM(OBR, buildShape, root, buildImage) {
  const qKey = 'dcam-queue:' + OBR.room.id, hKey = 'dcam-hide:' + OBR.room.id;
  document.body.classList.add('gm');
  OBR.action.setWidth(420); OBR.action.setHeight(640);
  root.innerHTML = `<button id="hide"></button><label><input type="checkbox" id="stealth" style="width:auto" checked> ซ่อน prop ไว้ก่อน</label><small id="status" role="status"></small><div id="queue"></div><div id="paste" tabindex="0"></div>
    <div id="editor" hidden><div class="row"><button id="paint" aria-pressed="true">ระบายดำ</button>
    <button id="crop" aria-pressed="false">ครอป</button><button id="reset">เริ่มใหม่</button></div>
    <canvas id="edit"></canvas><canvas id="out"></canvas><button id="save">บันทึกเป็น prop</button></div>`;
  const $ = id => document.getElementById(id);
  const edit = $('edit'), out = $('out');
  let active = null, original = null, src = null, mode = 'paint', drag = null;

  const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const button = (text, fn) => Object.assign(el('button', text), { onclick: fn });
  const clear = () => { original = src = drag = null; $('editor').hidden = true; };

  function render() {
    const q = read(qKey, []);
    const still = q.find(p => p.id === active?.id);
    if (!still) clear();
    active = still || q[0] || null;
    $('queue').replaceChildren(...q.map(p => {
      const card = el('div', '', p.id === active.id ? 'card on' : 'card');
      card.style.borderColor = p.color;
      card.append(el('div', `${p.by}: ${p.note || 'ขอถ่ายภาพ'}`), button('ดูมุมนี้', () => look(p)), button('ปิดคำขอ', () => close(p)));
      if (p.saved) card.append(button('วางลงฉาก', () => place(p)));
      return card;
    }));
    if (!q.length) $('queue').textContent = 'ยังไม่มีคำขอถ่าย';
    $('paste').textContent = active ? `คลิกตรงนี้ แล้วกด Ctrl+V (รูปของ ${active.by})` : 'รอคำขอถ่ายก่อน';
    $('hide').textContent = read(hKey, false) ? 'แสดงกรอบ' : 'ซ่อนกรอบก่อนแคป';
  }

  async function look(p) {
    if (active?.id !== p.id) clear();
    active = p; render();
    if (!await OBR.scene.isReady()) return;
    if (!(await OBR.scene.local.getItems([p.id])).length) await showFrame(OBR, buildShape, p, read(hKey, false));
    const w = p.z.x - p.a.x, h = p.z.y - p.a.y;
    const min = { x: p.a.x - w*.35, y: p.a.y - h*.35 }, max = { x: p.z.x + w*.35, y: p.z.y + h*.35 };
    await OBR.viewport.animateToBounds({ min, max, width: w*1.7, height: h*1.7, center: { x: p.a.x + w/2, y: p.a.y + h/2 } });
  }

  async function close(p) {
    write(qKey, read(qKey, []).filter(x => x.id !== p.id)); render();
    await OBR.broadcast.sendMessage('dcam/close', p.id, { destination:'ALL' });
  }

  $('hide').onclick = async () => {
    const hidden = !read(hKey, false);
    write(hKey, hidden); render();
    if (await OBR.scene.isReady()) await OBR.scene.local.updateItems(read(qKey, []).map(p => p.id),
      items => { for (const i of items) i.visible = !hidden; });
  };

  document.addEventListener('paste', async e => {
    if (!active || document.activeElement !== $('paste')) return;
    const file = [...e.clipboardData.items].find(i => i.type.startsWith('image/'))?.getAsFile();
    if (!file) { $('paste').textContent = 'คลิปบอร์ดไม่มีรูป ลองแคปใหม่'; return; }
    e.preventDefault();
    original = await createImageBitmap(file);
    reset(true);
  });

  function canvas(w, h) { return Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) }); }
  function reset(fresh) {
    if (!original) return;
    const k = Math.min(1, 1600 / Math.max(original.width, original.height));
    src = canvas(Math.round(original.width*k), Math.round(original.height*k));
    src.getContext('2d').drawImage(original, 0, 0, src.width, src.height);
    $('editor').hidden = false; show(); if (fresh === true) develop(); else polaroid();
  }
  function show(a, b) {
    edit.width = src.width; edit.height = src.height;
    const c = edit.getContext('2d');
    c.drawImage(src, 0, 0);
    if (a) { c.strokeStyle = '#fff'; c.lineWidth = src.width / 150; c.strokeRect(a.x, a.y, b.x-a.x, b.y-a.y); }
  }
  const point = e => ({
    x: Math.max(0, Math.min(src.width, e.offsetX * src.width / edit.clientWidth)),
    y: Math.max(0, Math.min(src.height, e.offsetY * src.height / edit.clientHeight)) });
  function paint(a, b) {
    const c = src.getContext('2d');
    c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineWidth = Math.max(src.width, src.height) * .04;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x + .01, b.y); c.stroke(); show();
  }
  edit.onpointerdown = e => { edit.setPointerCapture(e.pointerId); drag = point(e); if (mode === 'paint') paint(drag, drag); };
  edit.onpointermove = e => {
    if (!drag) return;
    const p = point(e);
    if (mode === 'paint') { paint(drag, p); drag = p; } else show(drag, p);
  };
  edit.onpointerup = e => {
    if (!drag) return;
    if (mode === 'crop') {
      const p = point(e), w = Math.round(Math.abs(p.x-drag.x)), h = Math.round(Math.abs(p.y-drag.y));
      if (w > 20 && h > 20) {
        const cut = canvas(w, h);
        cut.getContext('2d').drawImage(src, Math.min(p.x, drag.x), Math.min(p.y, drag.y), w, h, 0, 0, w, h);
        src = cut;
      }
    }
    drag = null; show(); polaroid();
  };
  for (const id of ['paint', 'crop']) $(id).onclick = () => {
    mode = id;
    for (const other of ['paint', 'crop']) $(other).setAttribute('aria-pressed', other === id);
  };
  $('reset').onclick = reset;

  let turn = 0;
  // ล้างรูป: รูปเริ่มมืดซีดแล้วค่อย ๆ ชัดใน 3.5 วินาที
  async function develop() {
    await polaroid();
    if (!src) return;
    const done = canvas(out.width, out.height);
    done.getContext('2d').drawImage(out, 0, 0);
    const c = out.getContext('2d'), pad = (out.width - src.width) / 2, w = src.width, h = src.height;
    const run = ++turn, start = performance.now();
    const step = () => {
      if (run !== turn) return;
      const left = Math.max(0, 1 - (performance.now() - start) / 3500);
      c.drawImage(done, 0, 0);
      c.globalAlpha = left * .96; c.fillStyle = '#4a4336'; c.fillRect(pad, pad, w, h); c.globalAlpha = 1;
      if (left) requestAnimationFrame(step);
    };
    step();
  }
  async function polaroid() {
    turn++;
    await document.fonts.load('40px Sriracha', 'กA');
    if (!src || !active) return;
    const u = Math.max(src.width, src.height) / 100, pad = 4*u;
    out.width = src.width + 2*pad; out.height = src.height + pad + 24*u;
    const c = out.getContext('2d');
    c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, out.width, out.height);
    c.drawImage(src, pad, pad);
    c.globalCompositeOperation = 'color'; c.globalAlpha = .35; c.fillStyle = '#8a6a45';
    c.fillRect(pad, pad, src.width, src.height);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = '#3a2a18'; c.font = `${4.5*u}px Sriracha`;
    const lines = [active.by];
    let line = '';
    for (const { segment } of new Intl.Segmenter('th', { granularity:'word' }).segment(active.note || '')) {
      if (line && lines.length < 2 && c.measureText(line + segment).width > src.width) { lines.push(line); line = ''; }
      line += segment;
    }
    if (line) lines.push(line);
    lines.forEach((t, i) => c.fillText(t, pad, pad + src.height + (7 + i*6.5)*u, src.width));
  }

  const status = text => { $('status').textContent = text; };
  const textStyle = { padding:8, fontFamily:'Roboto', fontSize:24, fontWeight:400, textAlign:'CENTER',
    textAlignVertical:'BOTTOM', fillColor:'white', fillOpacity:1, strokeColor:'white', strokeOpacity:1, strokeWidth:0, lineHeight:1.5 };

  $('save').onclick = async () => {
    if (!src || !active) return;
    const p = active;
    await polaroid();
    const blob = await new Promise(done => out.toBlob(done, 'image/webp', .92));
    const name = `ภาพถ่าย ${p.by} ${String(Date.now()).slice(-6)}`;
    const upload = {
      file: new File([blob], name + (blob.type === 'image/webp' ? '.webp' : '.png'), { type: blob.type }), name,
      grid: { dpi: Math.max(out.width, out.height) / 3, offset: { x: out.width/2, y: out.height/2 } },
      rotation: 0, scale: { x:1, y:1 }, locked: false, visible: true, textItemType: 'LABEL',
      text: { type:'PLAIN', plainText:'', richText:[{ type:'paragraph', children:[{ text:'' }] }], width:'AUTO', height:'AUTO', style: textStyle } };
    write(qKey, read(qKey, []).map(x => x.id === p.id ? { ...x, saved: name } : x)); render();
    status('เลือกโฟลเดอร์ในหน้าที่เปิดขึ้น รออัปโหลดเสร็จ แล้วกด "วางลงฉาก" ที่คำขอ');
    try { await OBR.assets.uploadImages([upload], 'PROP'); }
    catch (err) { status('ถ้าหน้าอัปโหลดไม่ขึ้นหรือรูปไม่เข้า ให้กดบันทึกอีกครั้ง (' + (err?.message || JSON.stringify(err)) + ')'); }
  };

  async function place(p) {
    if (!await OBR.scene.isReady()) return status('ยังไม่มีฉาก');
    try {
      const [picked] = await OBR.assets.downloadImages(false, p.saved, 'PROP');
      if (!picked) return status('ยังไม่ได้เลือกรูป');
      const { width, height } = picked.image;
      const item = buildImage(picked.image, { offset: { x: width/2, y: height/2 }, dpi: Math.max(width, height) / 3 })
        .position({ x: (p.a.x + p.z.x) / 2, y: (p.a.y + p.z.y) / 2 }).layer('PROP')
        .visible(!$('stealth').checked).name(p.saved)
        .metadata({ 'detective-camera/photo': { v:1, by:p.by, byId:p.byId, at:p.at, note:p.note, shape:p.shape } })
        .build();
      await OBR.scene.items.addItems([item]);
      status('วางลงฉากแล้ว');
    } catch (err) { status('วางไม่สำเร็จ: ' + (err?.message || JSON.stringify(err))); }
  }

  addEventListener('storage', render);
  render();
}
