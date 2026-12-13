"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const player = { x: W / 2, y: H - 50, w: 64, h: 20, speed: 380 };
const keys = { left: false, right: false };

let items = [];        // falling stars and rocks
let score = 0;
let lives = 3;
let best = Number(localStorage.getItem("starCatcherBest") || 0);
let state = "title";   // "title" | "playing" | "over"
let spawnTimer = 0;
let elapsed = 0;
let last = performance.now();

function reset() {
  items = [];
  score = 0;
  lives = 3;
  spawnTimer = 0;
  elapsed = 0;
  player.x = W / 2;
  state = "playing";
}

function spawn() {
  const isRock = Math.random() < Math.min(0.2 + elapsed / 120, 0.5);
  items.push({
    x: 20 + Math.random() * (W - 40),
    y: -20,
    r: isRock ? 16 : 12,
    vy: 120 + Math.random() * 80 + elapsed * 3,
    rock: isRock,
  });
}

function update(dt) {
  if (state !== "playing") return;
  elapsed += dt;

  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  player.x += dir * player.speed * dt;
  player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x));

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawn();
    spawnTimer = Math.max(0.25, 0.8 - elapsed / 100);
  }

  for (const it of items) {
    it.y += it.vy * dt;
    const caught =
      it.y + it.r >= player.y &&
      it.y - it.r <= player.y + player.h &&
      Math.abs(it.x - player.x) <= player.w / 2 + it.r * 0.5;
    if (caught) {
      it.dead = true;
      if (it.rock) lives--;
      else score++;
    } else if (it.y - it.r > H) {
      it.dead = true;
      // Missing a star costs nothing; it just falls away.
    }
  }
  items = items.filter((it) => !it.dead);

  if (lives <= 0) {
    state = "over";
    if (score > best) {
      best = score;
      localStorage.setItem("starCatcherBest", String(best));
    }
  }
}

function drawStar(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = "#ffd84a";
  ctx.fill();
}

function drawRock(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#7a7f96";
  ctx.fill();
  ctx.strokeStyle = "#4d526b";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function centerText(text, y, size, color = "#e8ecff") {
  ctx.fillStyle = color;
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(text, W / 2, y);
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  for (const it of items) {
    if (it.rock) drawRock(it.x, it.y, it.r);
    else drawStar(it.x, it.y, it.r);
  }

  ctx.fillStyle = "#5ad1ff";
  ctx.fillRect(player.x - player.w / 2, player.y, player.w, player.h);

  ctx.textAlign = "left";
  ctx.fillStyle = "#e8ecff";
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText(`Score: ${score}`, 14, 30);
  ctx.textAlign = "right";
  ctx.fillText(`Lives: ${"♥".repeat(Math.max(lives, 0))}`, W - 14, 30);

  if (state === "title") {
    centerText("Star Catcher", H / 2 - 20, 40);
    centerText("Press Space or tap to start", H / 2 + 20, 20, "#9aa4d6");
    if (best) centerText(`Best: ${best}`, H / 2 + 54, 18, "#9aa4d6");
  } else if (state === "over") {
    centerText("Game Over", H / 2 - 30, 40, "#ff7a7a");
    centerText(`Score: ${score}   Best: ${best}`, H / 2 + 10, 22);
    centerText("Press Space or tap to play again", H / 2 + 46, 18, "#9aa4d6");
  }
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); // clamp after tab switches
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function startOrRestart() {
  if (state !== "playing") reset();
}

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  if (e.code === "Space") {
    e.preventDefault();
    startOrRestart();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
});

// Pointer / touch: drag to move, tap to start.
function pointerToX(e) {
  const rect = canvas.getBoundingClientRect();
  return ((e.clientX - rect.left) / rect.width) * W;
}
canvas.addEventListener("pointerdown", (e) => {
  startOrRestart();
  player.x = pointerToX(e);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.buttons || e.pointerType === "touch") player.x = pointerToX(e);
});

requestAnimationFrame(frame);
