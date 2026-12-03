// Ember Circuit — game loop, input, screens, sounds and screenshot staging.
// The game is a static page: open game/index.html in desktop Chrome, no
// network, no build step. Keyboard: Up/W accelerate, Down/S brake, Left/Right
// steer, Space handbrake, P pause, R restart, M mute, Enter start.
import { VIEW } from './config.js';
import { STEP, makeRace, raceStep, autopilotInput, playerPosition, raceTimeString } from './race.js';
import { drawRace } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';

let race = makeRace(20261203);
let screen = 'title'; // title | countdown | racing | paused | finished
let keys = {};
let muted = false;
let audio = null;
let bestTotal = null;
try { bestTotal = JSON.parse(localStorage.getItem('ember-circuit-best') || 'null'); } catch (e) { bestTotal = null; }

function beep(freq, dur, type = 'sine', gain = 0.12) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}

function playerInput() {
  const up = keys.ArrowUp || keys.KeyW;
  const down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : keys.Space ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

function startRace() {
  race = makeRace(20261203);
  screen = 'countdown';
  showOverlay(null);
  beep(440, 0.15);
}

function showOverlay(html) {
  const el = $('overlay');
  if (html === null) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = html;
}

function titleHtml() {
  return `<div class="panel"><h1>EMBER CIRCUIT</h1>
  <p class="tag">A 3-lap sunset sprint. Beat NOVA, AZURE and JADE —<br>stay on the asphalt, cut the corners, own the finish line.</p>
  <div class="how"><b>HOW TO PLAY</b><br>
  ↑ / W — accelerate &nbsp;·&nbsp; ↓ / S — brake &nbsp;·&nbsp; ← → — steer<br>
  Space — handbrake &nbsp;·&nbsp; P — pause &nbsp;·&nbsp; R — restart &nbsp;·&nbsp; M — mute</div>
  <p class="rules">3 laps around Ember Circuit. Off the track you lose grip and speed.
  First across the line after lap 3 wins — your best total is saved on this device.</p>
  <button id="startBtn">START RACE — ENTER</button>
  ${bestTotal ? `<p class="best">Best total: ${raceTimeString(bestTotal)}</p>` : ''}</div>`;
}

function finishHtml() {
  const you = race.cars[0];
  const pos = playerPosition(race);
  const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
  const title = pos === 1 ? '🏆 YOU WIN THE EMBER CIRCUIT!' : `FINISH — ${pos}${suffix} PLACE`;
  // Standings by progress: finished rivals show their time, the rest show
  // the lap they were on when you crossed the line.
  const standings = [...race.cars].sort((a, b) => b.progress - a.progress)
    .map((c, i) => `${i + 1}. ${c.driver.name} — ${c.finished ? raceTimeString(c.finishTime) : 'Lap ' + Math.min(c.lap, 3) + '/3'}`).join('<br>');
  return `<div class="panel"><h1>${title}</h1>
  <p class="tag">Total time ${raceTimeString(you.finishTime)} &nbsp;·&nbsp; Best lap ${raceTimeString(you.bestLap)}</p>
  <div class="how">${standings}</div>
  <button id="startBtn">RACE AGAIN — ENTER</button></div>`;
}

function updateHud() {
  const you = race.cars[0];
  $('hudLap').textContent = `LAP ${Math.min(you.lap, 3)}/3`;
  $('hudSpeed').textContent = `${Math.round(Math.abs(you.speed) * 0.85)} km/h`;
  $('hudTime').textContent = raceTimeString(race.time);
  $('hudPos').textContent = `${playerPosition(race)}${['', 'st', 'nd', 'rd'][playerPosition(race)] || 'th'}`;
  $('hudBest').textContent = `BEST ${raceTimeString(you.bestLap)}`;
  $('hudMsg').textContent = race.state === 'countdown' ? String(Math.ceil(race.countdown)) : (race.message || '');
  $('hudOff').textContent = you.offTrack ? 'OFF TRACK — SLOW!' : '';
}

function frame() {
  if (screen === 'countdown' || screen === 'racing') {
    // In a staged screenshot (?shot=...) the autopilot keeps driving, so
    // the frame Chrome captures is a live race, not a car coasting to a stop.
    const input = SHOT ? autopilotInput(race, race.cars[0]) : playerInput();
    raceStep(race, STEP, screen === 'racing' ? input : { throttle: 0, steer: 0, brake: 0 });
    if (race.state === 'racing' && screen === 'countdown') screen = 'racing';
    if (race.state === 'finished' && screen !== 'finished') {
      screen = 'finished';
      race.message = ''; // keep the big centre banner from ghosting through the win panel
      const you = race.cars[0];
      if (bestTotal === null || you.finishTime < bestTotal) {
        bestTotal = you.finishTime;
        try { localStorage.setItem('ember-circuit-best', JSON.stringify(bestTotal)); } catch (e) {}
      }
      beep(880, 0.4, 'sine', 0.15);
      showOverlay(finishHtml());
      $('startBtn').addEventListener('click', startRace);
    }
    if (race.state === 'countdown' && Math.ceil(race.countdown) !== frame.lastCount) {
      frame.lastCount = Math.ceil(race.countdown);
      beep(520, 0.12);
    }
    if (race.message === 'GO!' && !frame.goBeeped) { frame.goBeeped = true; beep(880, 0.3); }
  }
  drawRace(ctx, race);
  updateHud();
  requestAnimationFrame(frame);
}

function stageShot(name) {
  // Play the real rules forward with the autopilot, so each screenshot is
  // what a short race really looks like, and the same seed always gives
  // the same frame. No rendering happens during the simulation.
  race = makeRace(20261203);
  if (name === 'play') {
    race.state = 'racing';
    race.countdown = 0;
    for (let i = 0; i < 14 * 60; i++) raceStep(race, STEP, autopilotInput(race, race.cars[0]));
    screen = 'racing';
  } else if (name === 'end') {
    race.state = 'racing';
    race.countdown = 0;
    for (let i = 0; i < 600 * 60 && race.state !== 'finished'; i++) {
      raceStep(race, STEP, autopilotInput(race, race.cars[0]));
    }
    screen = 'finished';
    race.message = ''; // keep the big centre banner from ghosting through the win panel
    showOverlay(finishHtml());
    const btn = $('startBtn');
    if (btn) btn.addEventListener('click', startRace);
  } else {
    screen = 'title';
    showOverlay(titleHtml());
    $('startBtn').addEventListener('click', startRace);
  }
  updateHud();
  drawRace(ctx, race);
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter' && (screen === 'title' || screen === 'finished')) startRace();
  if (e.code === 'KeyR' && screen !== 'title') startRace();
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'KeyP' && (screen === 'racing' || screen === 'paused')) {
    screen = screen === 'paused' ? 'racing' : 'paused';
    showOverlay(screen === 'paused' ? '<div class="panel"><h1>PAUSED</h1><p class="tag">Press P to resume · R to restart</p></div>' : null);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
document.addEventListener('click', (e) => { if (e.target && e.target.id === 'startBtn') startRace(); });

if (SHOT) {
  stageShot(SHOT);
  // Keep rendering after staging so the frame is live, not frozen.
  requestAnimationFrame(frame);
} else {
  showOverlay(titleHtml());
  updateHud();
  requestAnimationFrame(frame);
}
