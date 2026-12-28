const tau = Math.PI * 2;
const {sin, cos, sqrt, pow} = Math;
const clamp = n => Math.max(-1, Math.min(1, n));

// Deterministic geometry keeps the still and the first animated frame identical.
function geometry(small) {
  let seed = 125;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const count = small ? 350 : 1200;
  const nodes = Array.from({length: count}, (_, i) => {
    const y = 1 - (2 * i + 1) / count;
    const r = sqrt(1 - y * y);
    const angle = i * Math.PI * (3 - sqrt(5)) + random() * .06;
    return {
      x: cos(angle) * r, y, z: sin(angle) * r,
      size: .45 + pow(random(), 4) * 1.4, links: []
    };
  });
  // Fibonacci neighbours occur at Fibonacci index offsets. Bound the search
  // to those offsets and keep only short chords on the original sphere.
  for (const [i, point] of nodes.entries()) {
    for (const offset of [1, 2, 3, 5, 8, 13, 21, 34, 55]) {
      const next = nodes[i + offset];
      if (!next || random() < .28) continue;
      const d2 = (point.x-next.x)**2 + (point.y-next.y)**2 + (point.z-next.z)**2;
      if (d2 < 32 / count) point.links.push(next);
    }
  }

  // Bundles of curved meridians trace the flow across the particle shell.
  const currents = Array.from({length: small ? 14 : 32}, (_, i) => {
    const band = i % 4;
    const offset = (random() - .5) * .36;
    return Array.from({length: small ? 55 : 100}, (_, j) => {
      const a = j * tau / (small ? 54 : 99);
      const b = .42 * sin(a * 2 + .7) + .21 * sin(3 * a + band) + offset + (band - 1.5) * .39;
      return {x: cos(a) * cos(b), y: sin(b), z: sin(a) * cos(b)};
    });
  });
  const dust = Array.from({length: small ? 95 : 270}, () => ({
    x: random() * 4.8 - 2.4, y: random() * 3.2 - 1.6, z: random(), size: pow(random(), 5) * 1.2 + .25
  }));
  return {nodes, currents, dust};
}

function glow(ctx, x, y, r, color, alpha) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
  halo.addColorStop(0, color);
  halo.addColorStop(.42, color + '55');
  halo.addColorStop(1, color + '00');
  ctx.fillStyle = halo;
  ctx.globalAlpha = alpha;
  ctx.fillRect(x-r, y-r, 2*r, 2*r);
}

function frame(ctx, field, time, pointer, small, light) {
  const turn = time * .078 + pointer.x * .29;
  const tilt = .22 + pointer.y * .18 + .07 * sin(time * .19);
  const ct = cos(turn), st = sin(turn), cp = cos(tilt), sp = sin(tilt);
  const lightX = pointer.x * 125, lightY = pointer.y * 125;
  function project(p) {
    const x = p.x * ct - p.z * st;
    const z = p.z * ct + p.x * st;
    const y = p.y * cp + z * sp;
    p.depth = z * cp - p.y * sp;
    const scale = 156 / (1.02 - .19 * p.depth);
    p.u = (x * .94 + y * .34) * scale;
    p.v = (y * .94 - x * .34) * scale;
    p.flare = pointer.power * Math.max(0, 1 - ((p.u-lightX)**2 + (p.v-lightY)**2) / 6500);
  }

  ctx.fillStyle = light ? '#634579' : '#e2d2f8';
  for (const p of field.dust) {
    ctx.globalAlpha = .2 + p.z * .55;
    ctx.fillRect(p.x * 160 - pointer.x * p.z * 18, p.y * 160 + 6 * sin(time * .24 + p.x) - pointer.y * p.z * 18, p.size, p.size);
  }
  ctx.translate(pointer.x * 9, pointer.y * 7);
  glow(ctx, -58, -29, 245, '#995adc', .34);
  glow(ctx, 83, 52, 220, '#28bc91', .32);

  function rings(front) {
    for (let i = 0; i < 3; i++) {
      const angle = [-.34,.51,-.78][i] + .07 * sin(time * .17 + i) + pointer.y * .09;
      const a = [266,228,205][i], b = [61,85,117][i] + 9 * sin(time * .2 + i);
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = light
        ? (i === 1 ? '#006a58' : '#623e88')
        : (i === 1 ? '#74efca' : '#dfb9ff');
      ctx.globalAlpha = (front ? .52 : .24) - i * .065;
      ctx.lineWidth = .85;
      ctx.beginPath();
      ctx.ellipse(0,0,a,b,0,front ? 0 : Math.PI,front ? Math.PI : tau);
      ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const t = time * (.12 + i * .024) + k * tau / 3 + i * 1.4 + .22;
        if ((sin(t) > 0) !== front) continue;
        const x = a * cos(t), y = b * sin(t);
        glow(ctx,x,y,12,ctx.strokeStyle,.75);
        ctx.fillStyle = light ? '#644379' : '#f3eaff';
        ctx.globalAlpha = .95;
        ctx.beginPath();
        ctx.arc(x,y,front ? 2.3 : 1.6,0,tau);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  rings(false);

  const body = ctx.createRadialGradient(light ? -52 : 0, light ? -56 : 0, 12, 0, 0, 157);
  body.addColorStop(0, light ? '#f6edf9' : '#120f20');
  body.addColorStop(.75, light ? '#afabd2' : '#231c38');
  body.addColorStop(.95, light ? '#8c99b9' : '#3a4a60');
  body.addColorStop(1, light ? '#effbf6' : '#a5e7d7');
  ctx.globalAlpha = .87;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0,0,156,0,tau);
  ctx.fill();

  const color = ctx.createLinearGradient(-125,-85,105,110);
  color.addColorStop(0,light ? '#652b88' : '#e5afff');
  color.addColorStop(.5,light ? '#513285' : '#b8a1fa');
  color.addColorStop(1,light ? '#005d56' : '#59e3b1');
  ctx.strokeStyle = color;
  ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
  if (pointer.power > .01) glow(ctx,lightX,lightY,104,light ? '#fff9fe' : '#bf88ec',.34 * pointer.power);
  for (const node of field.nodes) project(node);
  for (const front of [false,true]) {
    ctx.beginPath();
    for (const p of field.nodes) {
      if ((p.depth > 0) !== front) continue;
      for (const q of p.links) {
        ctx.moveTo(p.u,p.v);
        ctx.lineTo(q.u,q.v);
      }
    }
    ctx.globalAlpha = front ? .40 : .08;
    ctx.lineWidth = .65;
    ctx.stroke();
  }

  for (const path of field.currents) {
    ctx.beginPath();
    for (const p of path) {
      project(p);
      if (p.depth < 0) ctx.moveTo(p.u,p.v);
      else ctx.lineTo(p.u,p.v);
    }
    ctx.globalAlpha = .25;
    ctx.lineWidth = .8;
    ctx.stroke();
  }

  ctx.fillStyle = color;
  for (const p of field.nodes) {
    const r = p.size * (small ? 1.35 : 1) * (1 + p.depth * .3 + p.flare);
    ctx.globalAlpha = .64 + .36 * p.depth;
    ctx.fillRect(p.u-r/2,p.v-r/2,r,r);
    if (p.size > 1.65 && p.depth > .05) {
      glow(ctx,p.u,p.v,10,light ? '#74428f' : '#c1a7ff',.55);
      ctx.fillStyle = light ? '#fef9ff' : '#ddffff';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(p.u,p.v,r * .72,0,tau);
      ctx.fill();
      ctx.fillStyle = color;
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  rings(true);
}

export function createSphere(canvas, onSlow) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.ResizeObserver) return null;
  const hero = canvas.closest('section');
  const coarse = matchMedia('(pointer: coarse), (update: slow)');
  const constrained = document.documentElement.hasAttribute('data-lite');
  let light = document.documentElement.dataset.theme === 'light';
  let field, small, scale, width, height;
  let raf, last, nextFrame, elapsed = 0, slowFrames = 0;
  const aim = {x:0,y:0,power:0};
  const pointer = {...aim};

  function paint() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.translate(canvas.width/2,canvas.height/2);
    ctx.scale(scale,scale);
    frame(ctx,field,elapsed,pointer,small,light);
    ctx.restore();
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const lite = width < 380 || coarse.matches || constrained;
    const ratio = Math.min(devicePixelRatio, lite ? 1 : 1.5);
    if (field && small === lite && canvas.width === Math.round(width * ratio) && canvas.height === Math.round(height * ratio)) return;
    if (!field || small !== lite) field = geometry(lite);
    small = lite;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = Math.min(canvas.width / 533, canvas.height / 396);
    paint();
    canvas.classList.add('drawn');
  }
  function move(event) {
    if (coarse.matches || !width || !height || event.pointerType === 'touch') return;
    const box = canvas.getBoundingClientRect();
    const radius = scale * 140 * width / canvas.width;
    aim.x = clamp((event.clientX - box.left - width / 2) / radius);
    aim.y = clamp((event.clientY - box.top - height / 2) / radius);
    aim.power = 1;
  }
  function reset() {
    aim.x = aim.y = aim.power = 0;
  }
  function tick(now) {
    // Retain the fractional interval on displays such as 90 Hz. Limit
    // catch-up after a delayed frame so the loop never draws a backlog.
    if (now >= nextFrame - 1) {
      const interval = 1000 / (small ? 30 : 60);
      nextFrame = Math.max(nextFrame + interval, now + interval / 2);
      const delta = now - last;
      last = now;
      slowFrames = delta > (small ? 51 : 34) ? slowFrames + 1 : 0;
      if (slowFrames >= 24) {
        stop();
        onSlow();
        return;
      }
      const dt = Math.min(delta, 50) / 1000;
      elapsed += dt;
      const damping = 1 - Math.exp(-dt * 5);
      for (const key of ['x','y','power']) pointer[key] += (aim[key] - pointer[key]) * damping;
      paint();
    }
    raf = requestAnimationFrame(tick);
  }
  function start() {
    last = performance.now();
    nextFrame = last + 1000 / (small ? 30 : 60);
    slowFrames = 0;
    hero.addEventListener('pointermove',move);
    hero.addEventListener('pointerleave',reset);
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(raf);
    hero.removeEventListener('pointermove',move);
    hero.removeEventListener('pointerleave',reset);
    reset();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function setTheme(theme) {
    if (light === (theme === 'light')) return;
    light = theme === 'light';
    paint();
  }
  return {start, stop, setTheme, dispose() { stop(); observer.disconnect(); }};
}
