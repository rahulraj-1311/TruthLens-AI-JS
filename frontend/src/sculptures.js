// Camera at z = 600. The projected points and depth order are reused between frames.
const {sin, cos, PI} = Math;
const tau = 2 * PI;
const sequence = (n, fn) => Array.from({length: n}, (_, i) => fn(i));
const circle = sequence(96, i => [cos(i * tau / 96), sin(i * tau / 96), 0]);
const dust = sequence(46, i => [sin(i * 79) * 165, cos(i * 13) * 100, i % 4]);
const crown = sequence(5, i => [cos(i * tau / 5) * .89, -.45, sin(i * tau / 5) * .89]);
const crystal = [[0,-1,0], [0,1,0], ...crown, ...crown.map(([x,y,z]) => [-x,-y,-z])];
const faces = [];
for (let i = 0; i < 5; i++) {
  const a = i + 2, b = (i + 1) % 5 + 2, c = (i + 3) % 5 + 7, d = (i + 2) % 5 + 7;
  faces.push([0,a,b], [a,b,c], [a,d,c], [1,c,d]);
}

// Rz * Ry * Rx followed by perspective division.
function project(points, output, radius, pitch, yaw, roll, z = 0) {
  const a = cos(pitch), b = sin(pitch), c = cos(yaw), d = sin(yaw);
  const e = cos(roll), f = sin(roll);
  for (let i = 0; i < points.length; i++) {
    const [x,y,w] = points[i];
    const v = a*y - b*w, u = b*y + a*w;
    const h = c*x + d*u, depth = (c*u - d*x)*radius + z;
    const scale = 600 * radius / (600 - depth);
    const p = output[i];
    p.x = (e*h - f*v)*scale;
    p.y = (f*h + e*v)*scale;
    p.z = depth;
  }
}

function gradient(ctx, x, y, w, h, ...colors) {
  const g = ctx.createLinearGradient(x,y,w,h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function glow(ctx, x, y, radius, color, aspect = 1) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1,aspect);
  const g = ctx.createRadialGradient(0,0,0,0,0,radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0,7) + '00');
  ctx.fillStyle = g;
  ctx.fillRect(-radius,-radius,radius*2,radius*2);
  ctx.restore();
}

function spark(ctx, x, y, size, color) {
  glow(ctx,x,y,size*6,color+'99');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x,y,size,0,tau);
  ctx.fill();
}

function stroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function palette(theme, tone) {
  const light = theme === 'light';
  const css = getComputedStyle(document.documentElement);
  const token = name => css.getPropertyValue('--'+name).trim();
  const neutral = tone === 'error';
  const result = {good:'positive',warn:'negative',uncertain:'uncertain'}[tone];
  const mint = neutral ? token('muted') : token(result || 'accent');
  const blue = neutral ? mint : light ? '#5086b5' : '#62deff';
  const iris = neutral ? mint : token('info');
  const ink = light ? '#344865' : '#10172d';
  return {light, mint, blue, iris, ink, result, type: token('text'),
    metal: [ink,blue,'#ffffff',ink,iris,'#ffffff',ink,mint,'#ffffff',ink]};
}

const buffer = points => points.map(() => ({x:0,y:0,z:0}));
function geometry() {
  return {
    vertices: buffer(crystal),
    order: faces.map(indices => ({indices, depth:0})),
    rings: sequence(3, () => buffer(circle))
  };
}

function jewel(ctx, mesh, p, radius, time, pitch, yaw) {
  const {vertices:v, order} = mesh;
  project(crystal,v,radius,pitch + .32,yaw + time*.32,.15);
  for (const face of order) {
    const [i,j,k] = face.indices;
    face.depth = v[i].z + v[j].z + v[k].z;
  }
  order.sort((a,b) => a.depth - b.depth);
  for (const {indices:[i,j,k], depth} of order) {
    const a = v[i], b = v[j], c = v[k];
    // Shade each facet using the normal of its projected triangle.
    const ux=b.x-a.x, uy=b.y-a.y, uz=b.z-a.z;
    const vx=c.x-a.x, vy=c.y-a.y, vz=c.z-a.z;
    const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
    const lit = Math.abs(.45*x + .8*y - .38*z) / Math.hypot(x,y,z);
    const hue = i % 3 === 0 ? p.blue : j % 2 ? p.iris : p.mint;
    ctx.beginPath();
    ctx.moveTo(a.x,a.y);
    ctx.lineTo(b.x,b.y);
    ctx.lineTo(c.x,c.y);
    ctx.closePath();
    ctx.fillStyle = gradient(ctx,a.x,a.y,c.x,c.y,
      lit > .84 ? '#ffffffed' : hue+'db', lit > .55 ? hue+'77' : p.ink+'ab',p.mint+'38');
    ctx.fill();
    stroke(ctx,depth > 0 ? '#ffffffa6' : hue+'aa',.8);
  }
  glow(ctx,-radius*.15,-radius*.23,radius*.85,p.mint+'8c');
  const point = v[order.at(-1).indices[1]];
  spark(ctx,point.x,point.y,2,p.blue);
}

// Split the near and far parts of each tilted orbit around the crystal.
function orbit(ctx, ring, p, phase, front, band) {
  const shift = 26*sin(phase*.09);
  const metal = band && gradient(ctx,-72+shift,-30,72+shift,24,...p.metal);
  for (let layer = 0; layer < (band ? 3 : 1); layer++) {
    ctx.beginPath();
    let connected = false;
    for (let i = 0; i <= ring.length; i++) {
      const q = ring[i % ring.length];
      if ((q.z >= 0) !== front || (band && (i+phase)%24 < 5)) {
        connected = false;
        continue;
      }
      if (connected) ctx.lineTo(q.x,q.y);
      else ctx.moveTo(q.x,q.y);
      connected = true;
    }
    stroke(ctx,band ? [p.ink,metal,'#ffffff88'][layer] : p.blue+'a0',band ? [5,4,.6][layer] : .9);
  }
  const node = ring[Math.floor(phase) % ring.length];
  const next = ring[(Math.floor(phase)+1) % ring.length];
  if ((node.z >= 0) === front) {
    const u = phase % 1;
    spark(ctx,node.x+(next.x-node.x)*u,node.y+(next.y-node.y)*u,2.1,p.mint);
  }
}

function core(ctx, mesh, p, t, x, y, lite) {
  const lift = sin(t*1.4)*5;
  glow(ctx,x*6,59,78-lift*2,p.ink+'8c',.1);
  ctx.translate(0,lift);
  glow(ctx,0,0,110,p.blue+'38',.65);
  glow(ctx,36*cos(t),22*sin(t),65,p.iris+'58');
  const [a,b,c] = mesh.rings;
  project(circle,a,63,1.06+y,.18+x,t*.32-.4);
  project(circle,b,95,1.28-y,.16-x,.32+sin(t*.6)*.23);
  if (!lite) project(circle,c,83,1.32+y,-.33+x,-.36+cos(t*.38)*.17);
  for (const front of [false,true]) {
    orbit(ctx,a,p,t*9,front,true);
    orbit(ctx,b,p,35+t*15,front,false);
    if (!lite) orbit(ctx,c,p,11+t*10,front,false);
    if (!front) jewel(ctx,mesh,p,48,t*1.55,y,x);
  }
  for (const side of [-1,1]) {
    ctx.save();
    ctx.translate(side*102,side*16 + sin(t+side)*9);
    ctx.rotate(side*.55+t*.21);
    jewel(ctx,mesh,p,7,t*2,y,x);
    ctx.restore();
  }
}


// A tabbed glass back, three independently suspended sheets and a bowed lip.
const folderBack = [[-80,-29,-24],[-33,-29,-24],[-21,-16,-24],[80,-16,-24],
  [80,61,-24],[-80,61,-24]];
const folderLip = [[-81,1,34],[81,1,34],[80,61,19],[-80,61,19]];

function archive(ctx,mesh,p,t,x,y,lite,sheet,spread) {
  const pitch = -.18+y*.47, yaw = -.33+x+sin(t*.75)*.11;
  const lift = sin(t*1.3)*4;
  glow(ctx,0,78,98-lift,p.ink+'97',.085);
  ctx.translate(0,lift);
  glow(ctx,0,-3,124,p.blue+'38',.75);
  const shine = sin(t*1.15)*48;
  const chrome = gradient(ctx,-90+shine,0,90+shine,14,...p.metal);
  function panel(points,front) {
    const v = mesh.vertices;
    project(points,v,1,pitch,yaw,-.045);
    ctx.beginPath();
    for (let i=0;i<points.length;i++) ctx.lineTo(v[i].x,v[i].y);
    ctx.closePath();
    ctx.lineJoin = 'round';
    stroke(ctx,chrome,4);
    ctx.fillStyle = front
      ? gradient(ctx,-71,0,73,58,p.blue+'ed',p.ink+'df',p.iris+'bd',p.mint+'ce')
      : gradient(ctx,-70,-22,66,46,p.iris+'d9',p.blue+'50',p.ink+'bc');
    ctx.fill();
    stroke(ctx,'#ffffffb0',.85);
    ctx.save();
    ctx.clip();
    glow(ctx,shine,front ? 5 : -22,53,'#ffffffe0',.22);
    if (front) {
      ctx.translate(-10,27);
      ctx.rotate(-.065);
      for (let i=0;i<3;i++) {
        ctx.beginPath();
        ctx.moveTo(-13,i*5);
        ctx.lineTo(0,i*5+5);
        ctx.lineTo(13,i*5);
        if (!i) {ctx.lineTo(0,-5);ctx.closePath()}
        stroke(ctx,'#ffffff',1.6);
      }
    }
    ctx.restore();
    const pos = (t*.52+(front ? 0 : .5))%1;
    spark(ctx,v[0].x+(v[1].x-v[0].x)*pos,v[0].y+(v[1].y-v[0].y)*pos,2,p.mint);
  }
  panel(folderBack,false);
  for (const i of [-1,1,0]) {
    const phase = t*1.95-i*1.35;
    const high = (1+sin(phase))*.5;
    ctx.save();
    ctx.translate(i*(34+spread*35)-5,-6-13*high-(i ? 0 : 16)-spread*(i ? 8 : 18));
    ctx.rotate(i*(.24+.26*spread)+.045*cos(phase));
    documentPane(ctx,mesh,sheet,pitch,yaw+i*.16,0,47);
    const a=mesh.vertices[0], b=mesh.vertices[1], c=mesh.vertices[2];
    const u=(phase/tau+1)%1;
    const edge=u<.5 ? c : b;
    const f=Math.abs(2*u-1);
    spark(ctx,a.x+(edge.x-a.x)*f,a.y+(edge.y-a.y)*f,1.6,p.blue);
    ctx.restore();
  }
  panel(folderLip,true);
  if (!lite) {
    fragment(ctx,p,-112,14+sin(t)*14,-.38,.48);
    fragment(ctx,p,110,-30+cos(t)*16,.35,.52);
  }
}

// The paper is drawn again through the aperture at higher magnification.
// A second clipped edge pass gives the glass a refracted rim.
function paper(ctx, p, width, height, report = false) {
  const x = -width/2, y = -height/2;
  const sheet = gradient(ctx,x,y,-x,-y,'#ffffffba',p.blue+'56',p.ink+'32',p.iris+'65',p.mint+'80');
  ctx.beginPath();
  ctx.roundRect(x,y,width,height,6);
  ctx.fillStyle = p.light ? '#eef5fdbe' : '#151f38dd';
  ctx.fill();
  ctx.fillStyle = sheet;
  ctx.fill();
  stroke(ctx,gradient(ctx,x,y,-x,-y,'#ffffff',p.mint,p.iris,'#ffffff'),1.6);
  ctx.save();
  ctx.clip();
  ctx.scale(width/144,height/180);
  ctx.fillStyle = p.type;
  ctx.fillRect(-58,-74,116,1);
  ctx.font = 'bold 21px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(report ? 'Report' : 'News',0,-51);
  ctx.fillRect(-58,-44,116,1);
  ctx.fillStyle = p.mint;
  ctx.fillRect(-58,-39,116,2);
  if (report) {
    ctx.beginPath();
    ctx.arc(0,-4,21,0,tau);
    stroke(ctx,p.mint,3);
    ctx.beginPath();
    ctx.arc(0,-4,16,0,tau);
    stroke(ctx,p.blue,1);
  } else {
    ctx.fillStyle = gradient(ctx,-58,-28,0,10,p.iris+'bb',p.blue+'dd',p.mint+'99');
    ctx.fillRect(-58,-28,54,40);
    ctx.beginPath();
    ctx.moveTo(-58,8);
    ctx.lineTo(-42,-11);
    ctx.lineTo(-33,-3);
    ctx.lineTo(-22,-18);
    ctx.lineTo(-4,8);
    stroke(ctx,'#ffffffcc',1.4);
  }
  ctx.fillStyle = p.type+'b0';
  for (let i=0; i<14; i++) {
    if (report && i<7) continue;
    const h = -28 + i*7.6;
    if (i>=6) ctx.fillRect(-58,h,i%5 ? 54 : 37,2.6);
    ctx.fillRect(4,h,i%4 ? 54 : 41,2.6);
  }
  ctx.fillStyle = gradient(ctx,-70,-90,60,72,'#ffffff00','#ffffff05','#ffffff3a','#ffffff00','#ffffff16');
  ctx.fillRect(-72,-90,144,180);
  ctx.restore();
}

function fragment(ctx,p,x,y,angle,scale) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  ctx.fillStyle = gradient(ctx,-24,-12,24,12,p.iris+'44',p.blue+'63','#ffffff70');
  ctx.fillRect(-24,-12,48,24);
  ctx.strokeStyle = p.blue+'b0';
  ctx.strokeRect(-24,-12,48,24);
  ctx.fillStyle = p.type+'ae';
  for (let i=0; i<3; i++) ctx.fillRect(-18,-6+i*5,i===2 ? 22 : 36,1.5);
  ctx.restore();
}

function rim(ctx, points, width, color, gap = 0, phase = 0) {
  ctx.beginPath();
  for (let i=0; i<=points.length; i++) {
    const {x,y} = points[i % points.length];
    if (i===0 || (i+phase)%24 < gap) ctx.moveTo(x,y);
    else ctx.lineTo(x,y);
  }
  stroke(ctx,color,width);
}

function lens(ctx, mesh, p, t, x, y, lite, scanning, sheet) {
  const [back,front,edge] = mesh.rings;
  const lift = p.result ? 0 : sin(t*1.3)*4;
  const pitch = p.result ? 0 : -.17+y*.55;
  const yaw = p.result ? 0 : -.38+x*.6+sin(t*.55)*.07;
  const shine = sin(t*.74)*18;
  const metal = gradient(ctx,-86,-65+shine,86,65+shine,...p.metal);
  const hue = p.mint;
  glow(ctx,0,109,105,p.ink+'81',.075);
  ctx.translate(0,lift);
  glow(ctx,0,0,p.result ? 114 : 144,hue+'38',.8);
  project(circle,back,89,pitch,yaw,0,-22);
  project(circle,front,89,pitch,yaw,0);
  project(circle,edge,102,pitch,yaw,0);
  if (!p.result) {
    fragment(ctx,p,-113,-47+lift,-.36,.95);
    fragment(ctx,p,116,42-lift,.32,1.14);
    if (!lite) fragment(ctx,p,103,-69+lift,.2,.56);
    ctx.save();
    ctx.rotate(-.19);
    ctx.translate(14,1);
    ctx.drawImage(sheet,-59,-80,118,160);
    ctx.restore();
  }
  rim(ctx,back,14,p.ink);
  rim(ctx,back,11,metal);
  rim(ctx,back,4,hue+'ba');
  rim(ctx,front,14,p.ink);
  rim(ctx,front,11,metal);
  rim(ctx,front,1.4,'#ffffffb0');
  rim(ctx,edge,1,hue+'94');
  rim(ctx,edge,3,scanning ? hue : metal,scanning ? 10 : 17,scanning ? t*33 : 0);
  project(circle,back,81,pitch,yaw,0);
  rim(ctx,back,2,hue);
  ctx.save();
  ctx.clip();
  if (!p.result) {
    for (const scale of [1.19,1]) {
      ctx.save();
      ctx.scale(scale,scale);
      ctx.beginPath();
      ctx.arc(0,0,72,0,tau);
      ctx.clip();
      ctx.rotate(-.19);
      ctx.translate(5,15);
      ctx.drawImage(sheet,-82.5/scale,-106.5/scale,165/scale,213/scale);
      ctx.restore();
    }
    if (scanning) {
      const pos = 72*sin(t*3.6);
      ctx.fillStyle = gradient(ctx,0,pos-42,0,pos,hue+'00',hue+'9c');
      ctx.fillRect(-90,pos-42,180,42);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-90,pos,180,2);
    }
  }
  const g = ctx.createRadialGradient(0,0,43,0,0,84);
  g.addColorStop(0,hue+'00');
  g.addColorStop(.6,hue+'22');
  g.addColorStop(.84,hue+'90');
  g.addColorStop(1,p.ink+'bf');
  ctx.fillStyle = g;
  ctx.fillRect(-90,-90,180,180);
  glow(ctx,-43+shine,-61,48,'#ffffffac',.45);
  glow(ctx,30-shine,70,42,hue+'c9',.35);
  ctx.restore();
  for (const i of [10,59]) spark(ctx,front[i].x,front[i].y,2.4,hue);
}


// Project a thin pane. Use the mean of opposite projected edges for the
// print texture so small lettering stays continuous at low resolutions.
const pageCorners = [[-0.8,-1,0],[.8,-1,0],[-.8,1,0],[.8,1,0]];
function documentPane(ctx, mesh, sheet, pitch, yaw, roll, size) {
  const pts = mesh.vertices;
  project(pageCorners,pts,size,pitch,yaw,roll);
  const [a,b,c,d] = pts;
  ctx.save();
  ctx.transform((b.x-a.x+d.x-c.x)/2,(b.y-a.y+d.y-c.y)/2,
    (c.x-a.x+d.x-b.x)/2,(c.y-a.y+d.y-b.y)/2,0,0);
  ctx.drawImage(sheet,-.5,-.5,1,1);
  ctx.restore();
}

function streams(ctx,p,t,lite,branch) {
  const count = lite ? 4 : 8;
  for (let i=0; i<count; i++) {
    const side = i%2 ? 1 : -1;
    const color = side>0 ? p.iris : p.mint;
    const line = gradient(ctx,-218,0,218,0,color+'00',color+'ab',p.blue,color+'95',color+'00');
    ctx.beginPath();
    const u = (t*.17+i*.27)%1;
    for (let k=0; k<=60; k++) {
      const x = k/60;
      const h = branch ? 122-x*157 : 47*sin(x*6.5+t*.32+i*.12);
      const px = branch ? side*92*Math.sqrt(x) : x*440-220;
      const py = h + (i-count/2)*5 + 11*sin(x*12+t*.7);
      ctx.lineTo(px,py);
      if (Math.abs(x-u)<.0084) {
        ctx.fillStyle = color;
        ctx.fillRect(px-2,py-1,5,2);
      }
    }
    stroke(ctx,line,i===2 ? 2.2 : .85);
  }
}

function chip(ctx,p,x,y,word,roll) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(roll);
  ctx.font = '600 14px Segoe UI, sans-serif';
  const w = Math.max(58,ctx.measureText(word).width+26);
  ctx.beginPath();
  ctx.roundRect(-w/2,-15,w,30,8);
  ctx.fillStyle = p.light ? '#f4f9ffff' : '#162239f5';
  ctx.fill();
  ctx.fillStyle = gradient(ctx,-w/2,-15,w/2,15,p.blue+'59',p.mint+'24',p.iris+'4c');
  ctx.fill();
  stroke(ctx,p.mint,1);
  ctx.fillStyle = p.type;
  ctx.textAlign = 'center';
  ctx.fillText(word,0,5);
  ctx.restore();
}

function platform(ctx,mesh,p,x,y,radius,height,color,t) {
  ctx.save();
  ctx.translate(x,y);
  const [base,top] = mesh.rings;
  project(circle,base,radius,1.29,0,0);
  project(circle,top,radius,1.29,0,0);
  for (const q of top) q.y -= height;
  rim(ctx,base,1.5,color);
  ctx.beginPath();
  for (let i=0; i<=48; i++) ctx.lineTo(base[i].x,base[i].y);
  for (let i=48; i>=0; i--) ctx.lineTo(top[i].x,top[i].y);
  ctx.closePath();
  ctx.fillStyle = gradient(ctx,-radius,0,radius,0,color+'ce','#ffffff75',color+'28',p.ink+'65',color+'af');
  ctx.fill();
  stroke(ctx,color,1);
  rim(ctx,top,1.5,color);
  ctx.fillStyle = color+'48';
  ctx.fill();
  const q = top[Math.floor(t*18)%96];
  spark(ctx,q.x,q.y,1.75,color);
  ctx.restore();
}

function journey(ctx,mesh,p,t,x,y,lite,stage,sheet,words,enter) {
  const float = 5*sin(t*1.24);
  const turn = sin(t*.58)*.07 + x + enter*.38;
  glow(ctx,0,118,151,p.ink+'85',.09);
  glow(ctx,-42,5,151,p.blue+'38');
  glow(ctx,60,4,142,p.iris+'42');
  streams(ctx,p,t,lite,stage===3);
  ctx.translate(0,float);
  if (stage<=0 || stage===4) {
    const sign = stage===4 ? 1 : -1;
    for (let i=0; i<(lite ? 3 : 7); i++) {
      const side = i%2 ? 1 : -1;
      fragment(ctx,p,side*(109+i*11+10*cos(t+i)),sin(i*4+.2*t)*78,
        side*.2+cos(t*.33+i)*.36,.52+i*.067);
    }
    const layers = stage===-1 ? (lite ? 2 : 4) : 0;
    for (let layer=layers; layer>=0; layer--) {
      ctx.save();
      ctx.globalAlpha *= layer ? .5 : 1;
      ctx.translate(layers ? 50-layer*41 : 0,layer*3);
      documentPane(ctx,mesh,sheet,.08+y,sign*.42+turn,sign*(.11+layer*.09),105-layer*10);
      ctx.restore();
    }
    const offset = layers ? 50 : 0;
    glow(ctx,offset-52+sin(t)*20,-91,48,'#ffffff9c',.2);
    spark(ctx,offset+sign*71,-79,2.6,p.mint);
    if (stage===4) {
      ctx.translate(69,50);
      const rimPoints = mesh.rings[0];
      project(circle,rimPoints,36,.18,turn,.15);
      rim(ctx,rimPoints,7,gradient(ctx,-30,-16,30,16,...p.metal));
      ctx.fillStyle = p.mint+'38';
      ctx.fill();
      glow(ctx,-10,-20,19,'#ffffffbd',.48);
    }
  } else if (stage===1) {
    ctx.save();
    ctx.translate(-114,0);
    documentPane(ctx,mesh,sheet,.1+y,-.44+turn,-.16,78);
    ctx.restore();
    for (let i=0;i<words.length;i++) {
      const dx = (i%2)*115 + 5;
      const dy = Math.floor(i/2)*69-69;
      chip(ctx,p,dx-enter*(dx+60),dy+sin(i+t)*5,words[i],turn*.36);
    }
  } else if (stage===2) {
    for (let i=0;i<3;i++) {
      const height = [86,147,109][i]*(1-enter);
      const dx = (i-1)*108;
      const color = [p.mint,p.blue,p.iris][i];
      platform(ctx,mesh,p,dx,55,36,height,color,t+i);
      chip(ctx,p,dx,92,words[i],0);
    }
  } else {
    for (const side of [-1,1]) {
      const dx = side*(92+enter*38);
      const color = side<0 ? p.mint : p.iris;
      platform(ctx,mesh,p,dx,52,70,13,color,t);
      if (side<0) {
        ctx.save();
        ctx.translate(dx,-29);
        jewel(ctx,mesh,p,57,t,y,turn);
        ctx.restore();
      } else {
        for (let i=0; i<3; i++) platform(ctx,mesh,p,dx,8-i*34,46-i*6,17,color,t+i);
      }
    }
  }
}


// Extrude a rounded speech balloon. Project the front, back and typing dots
// together so the thickness and reflections follow each independent rotation.
function conversationMesh() {
  const outline = [];
  for (const [i,x,y] of [[0,48,21],[1,-48,21],[2,-48,-21],[3,48,-21]]) {
    for (let j=0;j<=10;j++) {
      const angle = (i+j/10)*PI/2;
      outline.push([x+25*cos(angle),y+25*sin(angle)]);
    }
    if (!i) outline.push([-7,46],[-39,67],[-33,46]);
  }
  const points = [-11,11].flatMap(z=>outline.map(([x,y])=>[x,y,z]));
  points.push([-26,0,15],[0,0,15],[26,0,15]);
  return {points, size:outline.length, vertices:buffer(points)};
}

function conversation(ctx,mesh,p,t,x,y,spread,sent,pulse) {
  const {points,size,vertices:v} = mesh;
  const [violet,cyan,mint] = p.light ? ['#9b7ac8','#ffaf92','#4b9b90'] : ['#ae83ff','#56dbff','#61f6c1'];
  glow(ctx,0,104,152,p.ink+'70',.09);
  glow(ctx,-58,-15,112,violet+'45');
  glow(ctx,64,15,110,mint+(sent?'69':'32'));
  if (pulse>0) {
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(0,0,190-100*pulse,120-72*pulse,0,0,tau);
    stroke(ctx,mint,2);
    ctx.restore();
  }
  const trail = gradient(ctx,-180,0,180,0,violet+'00',violet,cyan,mint,mint+'00');
  for (const side of [-1,1]) {
    ctx.beginPath();
    ctx.moveTo(-183,side*24);
    ctx.bezierCurveTo(-87,side*137,83,-side*137,183,-side*24);
    stroke(ctx,trail,1);
    for (let i=0;i<4;i++) {
      const a=t*.48+i*1.57+side;
      spark(ctx,163*cos(a),side*65*sin(a)+13*cos(a),1.35,side>0?mint:violet);
    }
  }
  function path(start) {
    ctx.beginPath();
    for(let i=start;i<start+size;i++) ctx.lineTo(v[i].x,v[i].y);
    ctx.closePath();
  }
  function bubble(i,dx,dy,scale,color,accent) {
    const phase=t*(1+i*.17)+i*2.1;
    const flip=i===2 ? -1 : 1;
    ctx.save();
    ctx.translate(dx*(1+spread*.19)+x*(i*48-38),dy*(1+spread*.24)+y*(i*39-30)+6*sin(phase));
    ctx.scale(flip,1);
    project(points,v,scale*(1+spread*.07),y+.17*cos(phase),flip*x-.32+.21*sin(phase*.7),-.12+.11*cos(phase*.6));
    const shift=36*sin(phase*.85)+x*60;
    const edge=gradient(ctx,-70+shift,-38,71+shift,38,accent,'#ffffff',color,p.ink,accent,'#ffffff',color);
    glow(ctx,0,0,scale*100,color+(sent?'af':'4f'),.75);
    path(0);
    ctx.fillStyle=accent+'43';
    ctx.fill();
    stroke(ctx,edge,3);
    // Bridge the visible side walls between the projected faces.
    for(let j=0;j<size;j++) {
      const a=v[j], b=v[(j+1)%size], c=v[size+(j+1)%size], d=v[size+j];
      if ((b.x-a.x)*(d.y-a.y)>(b.y-a.y)*(d.x-a.x)) {
        ctx.beginPath();
        ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);
        ctx.fillStyle=edge;
        ctx.fill();
      }
    }
    path(size);
    ctx.fillStyle=gradient(ctx,-52,-49,35,52,'#ffffffbd',color+'a8',p.light?'#fffaff91':'#1225378c',accent+'90','#ffffffad');
    ctx.fill();
    stroke(ctx,edge,3);
    stroke(ctx,'#ffffffe0',.85);
    ctx.clip();
    ctx.save();
    ctx.scale(.94,.91);
    path(size);
    stroke(ctx,'#ffffff66',1);
    ctx.restore();
    glow(ctx,shift,-36*scale,44,'#ffffffea',.19);
    glow(ctx,-shift,39*scale,50,accent+'ed',.19);
    for(let j=0;j<3;j++) {
      const dot=v[2*size+j];
      const r=scale*(7+1.15*sin(t*3-j*.9));
      glow(ctx,dot.x,dot.y,r*2.6,color+'bf');
      ctx.beginPath();
      ctx.arc(dot.x,dot.y,r,0,tau);
      ctx.fillStyle=gradient(ctx,0,dot.y-r,0,dot.y+r,'#ffffff','#fffaff',accent);
      ctx.fill();
    }
    ctx.restore();
  }
  bubble(0,-99,39,.54,cyan,violet);
  bubble(1,-51,-38,1,violet,cyan);
  bubble(2,65,23,.89,mint,cyan);
}

// A bevelled glass shell. Keep the outline, inset and keyway in the same camera space.
function shieldMesh() {
  const edge = [];
  for (const side of [1,-1]) {
    for (let i=0;i<32;i++) {
      const u = side===1 ? i : 32-i;
      const t = u/12, v = (u-12)/20;
      edge.push(u<12 ? [side*82*t,-99+31*t*(2-t)]
        : [side*82*(1-v*v*v),-68+169*v+22*v*(1-v)]);
    }
  }
  const layer = (size,z) => edge.map(([x,y]) => [x*size,y*size,z]);
  const key = sequence(42,i => {
    const a = 1.95 + i*(tau- .76)/41;
    return [17*cos(a),17*sin(a)-19,22];
  });
  key.push([12,24,22],[-12,24,22]);
  const layers = [layer(.96,-14),layer(1,-7),layer(1,9),layer(.93,16),layer(.83,16),layer(.79,12),key];
  return {layers, projected:layers.map(buffer)};
}

function shield(ctx, mesh, p, time, x, y) {
  const turn = -.22 + .26*sin(time*.86) + x*1.45;
  const tilt = -.06 + .09*cos(time*.92) - y;
  const shift = sin(time*.84)*65 + x*100;
  const {layers, projected} = mesh;
  layers.forEach((layer,i) => project(layer,projected[i],1,tilt,turn,.045*sin(time*.7)));
  const [back,side,edge,rim,inset,face,key] = projected;
  function outline(points) {
    ctx.moveTo(points[0].x,points[0].y);
    for (const q of points) ctx.lineTo(q.x,q.y);
    ctx.closePath();
  }
  function pane(points, fill, line, width) {
    ctx.beginPath();
    outline(points);
    ctx.fillStyle = fill;
    ctx.fill();
    if (width) stroke(ctx,line,width);
  }
  const metal = gradient(ctx,-94+shift,-87,103+shift,93,...p.metal);
  const pearl = '#ffffff';
  // Leave the centre transparent so the far orbit is visible through the glass.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-160,-160,320,320);
  outline(face);
  ctx.clip('evenodd');
  pane(back,p.ink+'ac',p.iris,3);
  pane(side,metal,pearl,1);
  pane(edge,gradient(ctx,-80,-80,66,89,p.blue,p.ink,p.iris,p.ink,p.mint),metal,2);
  pane(rim,gradient(ctx,-65,40,60,-62,p.iris,p.blue,pearl,p.mint,p.ink),pearl+'d0',1);
  pane(inset,metal,p.ink,1);
  ctx.restore();
  pane(face,gradient(ctx,-70,-48,68,57,p.blue+'cc',p.light?'#e4edf9af':'#1c30516b',p.iris+'c5'),pearl,1);
  ctx.save();
  ctx.clip();
  glow(ctx,shift*.5,46,87,p.mint+'ce');
  glow(ctx,-shift,-50,64,p.iris+'da');
  pane([face[0],face[32],face[52]],p.ink+'28',pearl+'36',1);
  pane([face[0],face[12],face[52]],pearl+'23');
  ctx.fillStyle = gradient(ctx,shift-50,0,shift+58,62,'#ffffff00','#ffffff28','#ffffff70','#ffffff08','#ffffff00');
  ctx.fillRect(-105,-110,210,220);
  ctx.restore();
  glow(ctx,key[0].x,0,44,pearl+'88');
  pane(key,gradient(ctx,0,-35,0,27,p.ink,'#19253e',p.iris),pearl,2.6);
  stroke(ctx,p.ink,.85);
  for (const i of [0,12,32,52]) {
    const q=edge[i];
    spark(ctx,q.x,q.y,1.7+.9*sin(time*2+i),i%3 ? p.blue : p.mint);
  }
}

function insignia(ctx,mesh,p,time,x,y,identity) {
  const [outer,inner] = mesh.rings;
  const swing = .15*sin(time*.63);
  project(circle,outer,144,1.12+swing*.45-y*.4,x,-.4+swing);
  project(circle,inner,132,1.04-swing*.6-y*.3,x,.38+swing);
  if (!identity) {
    glow(ctx,0,116,93,p.mint+'55',.09);
    ctx.translate(0,6*sin(time*1.28));
  }
  glow(ctx,0,0,129,p.iris+'52');
  glow(ctx,-50,28,101,p.mint+'54');
  for (const front of [false,true]) {
    orbit(ctx,outer,p,time*9+17,front,false);
    orbit(ctx,inner,p,time*12+55,front,!identity);
    if (!front && !identity) shield(ctx,mesh,p,time,x,y);
  }
}

export function createScene(canvas, kind) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const chat = kind==='conversation';
  const badge = kind==='shield' || kind==='identity';
  const mesh = chat ? conversationMesh() : badge ? {rings: sequence(2, () => buffer(circle))} : geometry();
  const dustScale = kind==='core' ? .54 : kind==='files' ? .7 : 1;
  if (kind==='shield') Object.assign(mesh,shieldMesh());
  const coarse = matchMedia('(pointer: coarse), (update: slow), (max-width: 760px)');
  let sheet;
  const host = canvas.closest('header') || canvas.parentElement;
  let state, colors, words, scale, lite, stopped = false;
  let frame, time = 0, last, next, slow = 0, transition = 0;
  let x = 0, y = 0, aimX = 0, aimY = 0, spread = 0, hover = 0;

  function paint() {
    const {stage,tone} = state;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
    ctx.save();
    ctx.lineJoin = 'round';
    if (!colors.result && tone!=='error') {
      for (let i=0;i<(lite ? 12 : dust.length);i++) {
        const [dx,dy,r] = dust[i];
        ctx.fillStyle = (i%2 ? colors.blue : colors.mint)+'a2';
        ctx.fillRect(dx*dustScale*1.18,dy*dustScale+sin(i+time)*4,.8+r*.5,.8+r*.5);
      }
    }
    if (badge) insignia(ctx,mesh,colors,time,x,y,kind==='identity');
    else if (chat) conversation(ctx,mesh,colors,time,x,y,spread,tone==='sent',transition);
    else if (kind==='core') core(ctx,mesh,colors,time,x,y,lite);
    else if (kind==='files') archive(ctx,mesh,colors,time,x,y,lite,sheet,spread);
    else if (kind==='lens') lens(ctx,mesh,colors,time,x,y,lite,tone==='scan',sheet);
    else {
      ctx.scale(1-transition*.15,1-transition*.15);
      ctx.globalAlpha = 1-transition*.66;
      journey(ctx,mesh,colors,time,x,y,lite,stage,sheet,words,transition);
    }
    ctx.restore();
  }

  // Sample the last pointer position once per painted frame.
  let pointer;
  function move(event) {
    if (event.pointerType!=='touch') pointer = event;
  }
  function aim(event) {
    pointer = null;
    const rect = (kind==='files' || kind==='core' ? canvas : host).getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (event.clientX<rect.left || event.clientX>rect.right ||
        event.clientY<rect.top || event.clientY>rect.bottom) return reset();
    hover = 1;
    aimX = (event.clientX-rect.left)/rect.width*.56-.28;
    aimY = (event.clientY-rect.top)/rect.height*.42-.21;
  }
  function reset() { pointer = null; aimX = aimY = hover = 0; }
  function stop() {
    cancelAnimationFrame(frame);
    host.removeEventListener('pointermove',move);
    host.removeEventListener('pointerleave',reset);
    reset();
  }
  function tick(now) {
    if (!state || !canvas.isConnected) return;
    if (now >= next-1) {
      const interval = 1000/(lite ? 30 : 60);
      next = Math.max(next+interval,now+interval/2);
      // A frame timestamp can predate a restart in the same refresh cycle.
      const delta = Math.max(0, now-last);
      last = now;
      slow = delta > (lite ? 52 : 34) ? slow+1 : 0;
      if (slow>=18) {
        stopped = lite;
        resize(true);
        return;
      }
      const dt = Math.min(delta,50)/1000;
      time += dt;
      if (pointer) aim(pointer);
      const ease = 1-Math.exp(-dt*6);
      x += (aimX-x)*ease;
      y += (aimY-y)*ease;
      spread += (hover-spread)*ease;
      transition = Math.max(0,transition-dt*2.1);
      paint();
    }
    frame = requestAnimationFrame(tick);
  }

  let degraded = false;
  function resize(degrade = false) {
    stop();
    if (!state?.visible || !canvas.isConnected || !canvas.clientWidth || !canvas.clientHeight) return;
    degraded ||= degrade;
    lite = degraded || coarse.matches || document.documentElement.hasAttribute('data-lite');
    const ratio = Math.min(devicePixelRatio,lite ? 1 : 1.5);
    const width = Math.round(canvas.clientWidth*ratio), height = Math.round(canvas.clientHeight*ratio);
    if (canvas.width!==width) canvas.width = width;
    if (canvas.height!==height) canvas.height = height;
    const [w,h] = kind==='shield' ? [346,276] : kind==='identity' ? [330,218] :
      chat ? [404,252] : kind==='core' ? [232,150] : kind==='files' ? [278,213] :
      kind==='lens' ? [colors.result ? 228 : 328,234] : [440,300];
    scale = Math.min(width/w,height/h);
    const running = state.animate && !stopped && state.tone!=='error' && !((chat || badge) && lite);
    if (!running) transition = 0;
    paint();
    if (!running) return;
    if (!lite) {
      host.addEventListener('pointermove',move);
      host.addEventListener('pointerleave',reset);
    }
    slow = 0;
    next = last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  const observer = window.ResizeObserver && new ResizeObserver(() => resize());
  observer?.observe(canvas);
  const change = () => resize();
  coarse.addEventListener('change',change);
  return {
    update(options) {
      const changed = state?.stage!==options.stage;
      const recolor = state?.theme!==options.theme || state?.tone!==options.tone;
      if (changed && state?.visible) transition = 1;
      if (chat && options.tone!==state?.tone) transition = options.tone==='sent' && state?.visible ? 1 : 0;
      if (recolor) colors = palette(options.theme,options.tone);
      const usesPaper = kind==='files' || (kind==='lens' ? !colors.result : kind==='journey' && ![2,3].includes(options.stage));
      if (usesPaper && (changed || recolor)) {
        sheet ??= document.createElement('canvas');
        sheet.width = 324;
        sheet.height = 405;
        const surface = sheet.getContext('2d');
        surface.translate(162,202.5);
        paper(surface,colors,320,400,options.stage===4);
      }
      if (kind==='journey' && state?.text!==options.text) words = options.text.split(' ').slice(0,6);
      state = options;
      resize();
    },
    dispose() {
      state = null;
      stop();
      observer?.disconnect();
      coarse.removeEventListener('change',change);
    }
  };
}
