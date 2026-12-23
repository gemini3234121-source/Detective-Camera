// กรอบโพลารอยด์บางแบบกระดาษเก่า: ขอบสึก คราบ รอยพับ และเงา
export function drawPolaroid(out, src, seedValue) {
  const u = Math.max(src.width, src.height) / 100;
  const side = 3*u, foot = 7*u, m = 5*u;
  const W = src.width + side*2, H = src.height + side + foot;
  out.width = Math.round(W + m*2); out.height = Math.round(H + m*2);
  const c = out.getContext('2d');
  let seed = (seedValue % 2147483646) + 1;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const L = m, T = m, R = m + W, B = m + H, r = 1.6*u;

  const paper = new Path2D();
  const edge = (x1, y1, x2, y2) => {
    for (let i = 1; i <= 28; i++) {
      const t = i/28, j = i < 28 ? (rnd() - .5) * .55*u : 0;
      paper.lineTo(x1 + (x2-x1)*t + (x1 === x2 ? j : 0), y1 + (y2-y1)*t + (y1 === y2 ? j : 0));
    }
  };
  paper.moveTo(L+r, T);
  edge(L+r, T, R-r, T); paper.quadraticCurveTo(R, T, R, T+r);
  edge(R, T+r, R, B-r); paper.quadraticCurveTo(R, B, R-r, B);
  edge(R-r, B, L+r, B); paper.quadraticCurveTo(L, B, L, B-r);
  edge(L, B-r, L, T+r); paper.quadraticCurveTo(L, T, L+r, T);

  // เงาใต้มุมล่างที่งอนขึ้น (วาดรูปนอกจอแล้วเลื่อนเฉพาะเงากลับมา)
  c.save();
  c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 2.5*u; c.shadowOffsetX = 20000; c.shadowOffsetY = 1.2*u;
  c.translate(-20000, 0);
  c.beginPath(); c.moveTo(L+5*u, B-8*u); c.lineTo(R-5*u, B-8*u); c.lineTo(R-u, B+u);
  c.quadraticCurveTo(L+W/2, B-3*u, L+u, B+u); c.fill();
  c.restore();

  c.save();
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 2*u; c.shadowOffsetX = .6*u; c.shadowOffsetY = u;
  c.fillStyle = '#ddc896'; c.fill(paper);
  c.restore();

  c.save();
  c.clip(paper);
  const gradient = (stops, x1, y1, x2, y2) => {
    const g = c.createLinearGradient(x1, y1, x2, y2);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    c.fillStyle = g; c.fillRect(L, T, W, H);
  };
  const spot = (x, y, radius, alpha) => {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(122,76,28,${alpha})`); g.addColorStop(.7, `rgba(122,76,28,${alpha*.6})`); g.addColorStop(1, 'rgba(122,76,28,0)');
    c.fillStyle = g; c.fillRect(x-radius, y-radius, radius*2, radius*2);
  };
  gradient([[0, '#efe0b9'], [.5, '#ddc591'], [1, '#bd9c62']], L, T, R, B);
  for (let i = 0; i < 12; i++) spot(i % 2 ? L + rnd()*W : (rnd() < .5 ? L : R), i % 2 ? (rnd() < .5 ? T : B) : T + rnd()*H, (4 + rnd()*9)*u, .3);
  for (let i = 0; i < 220; i++) spot(L + rnd()*W, T + rnd()*H, (.15 + rnd()**3 * .9)*u, .25 + rnd()*.4);

  const px = L + side, py = T + side, w = src.width, h = src.height;
  c.drawImage(src, px, py);
  c.save();
  c.beginPath(); c.rect(px, py, w, h); c.clip();
  c.globalCompositeOperation = 'color'; c.globalAlpha = .4; c.fillStyle = '#8a6a45'; c.fillRect(px, py, w, h);
  c.globalCompositeOperation = 'lighten'; c.globalAlpha = .7; c.fillStyle = '#2e2416'; c.fillRect(px, py, w, h);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const v = c.createRadialGradient(px+w/2, py+h/2, Math.min(w, h)*.3, px+w/2, py+h/2, Math.hypot(w, h)*.55);
  v.addColorStop(0, 'rgba(40,24,8,0)'); v.addColorStop(1, 'rgba(40,24,8,.45)');
  c.fillStyle = v; c.fillRect(px, py, w, h);
  c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 1.5*u; c.lineWidth = u;
  c.strokeRect(px - u/2, py - u/2, w + u, h + u); // ขอบในบุ๋มลง
  c.restore();

  // เม็ดกระดาษ
  const grain = Object.assign(document.createElement('canvas'), { width:128, height:128 });
  const gc = grain.getContext('2d');
  for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) {
    gc.fillStyle = `rgba(${rnd() < .5 ? '60,40,15' : '255,248,220'},${rnd()*.16})`; gc.fillRect(x, y, 2, 2);
  }
  c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(L, T, W, H);

  // แสงโค้งของกระดาษ รอยพับมุม และขอบเกรียม
  gradient([[.25, 'rgba(255,250,225,0)'], [.45, 'rgba(255,250,225,.14)'], [.65, 'rgba(255,250,225,0)']], L, T, R, B);
  c.lineWidth = .35*u;
  for (const [color, shift] of [['rgba(70,45,15,.45)', 0], ['rgba(255,248,215,.7)', .4*u]]) {
    c.strokeStyle = color; c.beginPath(); c.moveTo(R - 14*u + shift, B); c.lineTo(R + shift, B - 11*u); c.stroke();
  }
  c.shadowColor = 'rgba(92,55,15,.9)'; c.shadowBlur = 3*u;
  c.strokeStyle = 'rgba(105,68,25,.65)'; c.lineWidth = .9*u; c.stroke(paper);
  c.restore();
  return { x:px, y:py, w, h };
}
