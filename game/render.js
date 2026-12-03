// Ember Circuit — canvas rendering: grass, kerbs, asphalt, cars, minimap.
import { CENTRELINE, ROAD_WIDTH, START_INDEX, VIEW, mulberry32 } from './config.js';
import { raceTimeString } from './race.js';

const GRASS_DOTS = (() => {
  const rand = mulberry32(7);
  const dots = [];
  for (let i = 0; i < 260; i++) dots.push([rand() * VIEW.width, rand() * VIEW.height, 1 + rand() * 2]);
  return dots;
})();

function tracePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

export function drawTrack(ctx) {
  // Grass.
  ctx.fillStyle = '#1e5c2e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  GRASS_DOTS.forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
  // Kerbs: wide red/white dashed edge, then asphalt, then centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d23b3b';
  ctx.lineWidth = ROAD_WIDTH + 14;
  tracePath(ctx, CENTRELINE);
  ctx.stroke();
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = ROAD_WIDTH + 14;
  ctx.setLineDash([26, 26]);
  tracePath(ctx, CENTRELINE);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = ROAD_WIDTH;
  tracePath(ctx, CENTRELINE);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245,240,230,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 22]);
  tracePath(ctx, CENTRELINE);
  ctx.stroke();
  ctx.setLineDash([]);
  // Start/finish chequers across the road at the start line.
  const a = CENTRELINE[START_INDEX];
  const b = CENTRELINE[(START_INDEX + 1) % CENTRELINE.length];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const nx = Math.cos(ang + Math.PI / 2);
  const ny = Math.sin(ang + Math.PI / 2);
  const tx = Math.cos(ang);
  const ty = Math.sin(ang);
  for (let s = -4; s < 4; s++) {
    for (let t = -1; t <= 1; t++) {
      ctx.fillStyle = (s + t) % 2 === 0 ? '#111' : '#fff';
      const cx = a[0] + nx * s * 13 + tx * t * 12;
      const cy = a[1] + ny * s * 13 + ty * t * 12;
      ctx.fillRect(cx - 6, cy - 6, 13, 12);
    }
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-14, -9, 30, 20);
  // Body.
  ctx.fillStyle = car.driver.color;
  ctx.beginPath();
  ctx.roundRect(-15, -10, 30, 20, 5);
  ctx.fill();
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(-2, -10, 8, 20);
  // Cockpit + nose stripe.
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.roundRect(-4, -6, 9, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(10, -2, 4, 4);
  // Number on the roof, readable from the screenshots.
  ctx.fillStyle = '#101418';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.gridSlot + 1), -9, 0);
  ctx.restore();
  // Off-track dust puff.
  if (car.offTrack && Math.abs(car.speed) > 60) {
    ctx.fillStyle = 'rgba(210,190,140,0.5)';
    ctx.beginPath();
    ctx.arc(car.x - Math.cos(car.angle) * 16, car.y - Math.sin(car.angle) * 16, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMinimap(ctx, race, x, y, w, h) {
  const sx = w / VIEW.width;
  const sy = h / VIEW.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#8a93a3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => {
    const px = p[0] * sx;
    const py = p[1] * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  race.cars.forEach((car) => {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car.driver.name === 'YOU' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

export function drawRace(ctx, race) {
  drawTrack(ctx);
  // Draw the pack far-to-near so the leader is never hidden.
  const order = [...race.cars].sort((a, b) => b.progress - a.progress);
  order.slice().reverse().forEach((car) => drawCar(ctx, car));
  drawMinimap(ctx, race, VIEW.width - 172, VIEW.height - 122, 160, 100);
}

export function fmtLap(t) { return raceTimeString(t); }
