// Ember Circuit — race physics, AI rivals, laps and positions.
// One fixed step (1/60 s) drives everything, so a staged screenshot run and
// a live race use exactly the same rules. No wall clock, no Math.random.
import { CENTRELINE, ROAD_WIDTH, LAPS_TO_WIN, SECTORS, START_INDEX, TRACK_LENGTH, pointAtFromStart, nearestOnTrack, mulberry32 } from './config.js';

export const STEP = 1 / 60;
export const DRIVERS = [
  { name: 'YOU', color: '#ffcf3d', dark: '#b98a00', topSpeed: 265, accel: 200, skill: 1.0 },
  { name: 'NOVA', color: '#ff5a5a', dark: '#a11f1f', topSpeed: 255, accel: 192, skill: 0.97 },
  { name: 'AZURE', color: '#4da6ff', dark: '#1d5fb0', topSpeed: 245, accel: 185, skill: 0.94 },
  { name: 'JADE', color: '#3ddc84', dark: '#147a3f', topSpeed: 235, accel: 178, skill: 0.9 },
];

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function makeCar(driver, gridSlot) {
  const ahead = (gridSlot * 34 + 24);
  const start = pointAtFromStart(ahead);
  const side = gridSlot % 2 === 0 ? -22 : 22;
  const nx = Math.cos(start.angle + Math.PI / 2) * side;
  const ny = Math.sin(start.angle + Math.PI / 2) * side;
  return {
    driver, x: start.x + nx, y: start.y + ny, angle: start.angle,
    speed: 0, lap: 1, sector: 0, progress: ahead, finished: false,
    finishTime: null, lapStart: 0, lastLap: null, bestLap: null,
    offTrack: false, hint: START_INDEX, gridSlot,
  };
}

export function makeRace(seed = 20261203) {
  const rand = mulberry32(seed);
  const cars = DRIVERS.map((d, i) => makeCar(d, i));
  // Slightly stagger the AI grid so the pack is not a perfect column.
  cars.forEach((c) => { c.progress += rand() * 4; });
  return {
    cars, time: 0, countdown: 3.2, state: 'countdown', // countdown | racing | finished
    seed, message: '', finishedOrder: [],
  };
}

function driveCar(car, dt, throttle, steer, brake) {
  const near = nearestOnTrack(car.x, car.y, car.hint);
  car.hint = near.index;
  car.offTrack = near.dist > ROAD_WIDTH / 2 - 6;
  const top = car.offTrack ? car.driver.topSpeed * 0.42 : car.driver.topSpeed;
  if (throttle > 0) car.speed += car.driver.accel * throttle * dt * (car.offTrack ? 0.55 : 1);
  if (brake > 0) car.speed -= 460 * brake * dt;
  car.speed -= car.speed * 0.35 * dt; // drag
  if (throttle <= 0 && brake <= 0) car.speed -= 60 * dt; // coast
  car.speed = clamp(car.speed, -90, top);
  const grip = car.offTrack ? 0.45 : 1;
  const steerRate = 2.7 * clamp(Math.abs(car.speed) / 180, 0.25, 1) * grip;
  car.angle += steer * steerRate * dt * (car.speed >= 0 ? 1 : -1);
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  // Soft push back from the far grass so a car can never get lost.
  if (near.dist > ROAD_WIDTH / 2 + 90) {
    const p = CENTRELINE[near.index];
    car.x = p[0] + (car.x - p[0]) * 0.92;
    car.y = p[1] + (car.y - p[1]) * 0.92;
    car.speed *= 0.94;
  }
}

// An AI driver: aim at a point ahead on the racing line, slow for corners.
function aiInput(race, car) {
  const look = 46 + Math.abs(car.speed) * 0.32;
  const target = pointAtFromStart(car.progress + look);
  const offset = (car.gridSlot - 1.5) * 14;
  const tx = target.x + Math.cos(target.angle + Math.PI / 2) * offset;
  const ty = target.y + Math.sin(target.angle + Math.PI / 2) * offset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = clamp(diff * 2.2, -1, 1);
  // Corner ahead? Ease off when the line bends hard in front of us.
  const ahead = pointAtFromStart(car.progress + 150);
  const bend = Math.abs(angleDiff(ahead.angle, target.angle));
  const cornerSpeed = bend > 0.55 ? 145 : bend > 0.3 ? 190 : car.driver.topSpeed;
  const throttle = car.speed < cornerSpeed * car.driver.skill ? 1 : 0.25;
  return { throttle, steer, brake: Math.abs(diff) > 1.2 && car.speed > 200 ? 0.7 : 0 };
}

// The player autopilot used to stage screenshots: a careful AI driver.
export function autopilotInput(race, car) {
  const input = aiInput(race, car);
  input.throttle = car.speed < 205 ? 1 : 0.4;
  return input;
}

function updateProgress(race, car, dt) {
  const step = TRACK_LENGTH / CENTRELINE.length;
  const n = CENTRELINE.length;
  const sectorSize = Math.floor(n / SECTORS);
  // Sectors are measured from the start/finish line, so a car on the grid
  // is in sector 0 and must pass 1..7 in order before the line counts.
  const rel = (((car.hint - START_INDEX) % n) + n) % n;
  const sector = Math.floor(rel / sectorSize) % SECTORS;
  // Check the lap crossing BEFORE advancing the sector: sector 7 -> 0 is
  // the line, and the increment below would otherwise eat the wrap.
  if (car.sector === SECTORS - 1 && sector === 0 && car.progress > 0) {
    // Crossed the line after the final sector: lap done.
    const lapTime = race.time - car.lapStart;
    car.lastLap = lapTime;
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapStart = race.time;
    car.sector = 0;
    if (car.lap > LAPS_TO_WIN && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      race.finishedOrder.push(car);
      if (car.driver.name === 'YOU') race.message = 'FINISH!';
    }
  } else if (sector === (car.sector + 1) % SECTORS) {
    car.sector = sector;
  }
  car.progress = (car.lap - 1) * TRACK_LENGTH + rel * step;
}

function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 26) {
        const push = (26 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        a.speed *= 0.97; b.speed *= 0.97;
      }
    }
  }
}

export function raceStep(race, dt, playerInput) {
  if (race.state === 'countdown') {
    race.countdown -= dt;
    race.time = 0;
    if (race.countdown <= 0) { race.state = 'racing'; race.message = 'GO!'; }
    return;
  }
  if (race.state !== 'racing') return;
  race.time += dt;
  race.cars.forEach((car, i) => {
    const input = i === 0 ? playerInput : aiInput(race, car);
    driveCar(car, dt, input.throttle, input.steer, input.brake);
    updateProgress(race, car, dt);
  });
  separateCars(race.cars);
  if (race.cars[0].finished && race.finishedOrder.length >= 1) {
    // The player's race ends when they finish; rivals keep their order.
    if (race.cars[0].finished) race.state = 'finished';
  }
}

export function playerPosition(race) {
  const order = [...race.cars].sort((a, b) => b.progress - a.progress);
  return order.indexOf(race.cars[0]) + 1;
}

export function raceTimeString(t) {
  if (t === null || t === undefined) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0');
}
