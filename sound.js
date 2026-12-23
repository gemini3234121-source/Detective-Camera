// เสียงชัตเตอร์และเลื่อนฟิล์ม ถ้าเบราว์เซอร์บล็อกเสียงจะเงียบไปเฉย ๆ
export async function shutterSound() {
  try {
    const ac = new AudioContext();
    if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 200))]);
    if (ac.state !== 'running') return ac.close();
    const click = (at, len, freq, vol) => {
      const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2 - 1) * (1 - i/d.length) ** 3;
      const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
      src.buffer = buf; filter.type = 'bandpass'; filter.frequency.value = freq; gain.gain.value = vol;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(ac.currentTime + .02 + at);
    };
    click(0, .06, 2500, 1.4); click(.09, .05, 1100, 1);
    for (let i = 0; i < 9; i++) click(.3 + i*.06, .03, 3500, .5);
    setTimeout(() => ac.close(), 1500);
  } catch {}
}
