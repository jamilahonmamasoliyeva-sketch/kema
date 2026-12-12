// --- 1. OVOZ EFFEKTLARI ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playTone(kind) {
    try {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;

        if (kind === 'chest') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(640, now);
            osc.frequency.exponentialRampToValueAtTime(1180, now + 0.15);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.start(now);
            osc.stop(now + 0.16);
        } else if (kind === 'crash') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(175, now);
            osc.frequency.exponentialRampToValueAtTime(55, now + 0.35);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
            osc.start(now);
            osc.stop(now + 0.36);
        }
    } catch (e) {}
}

// --- 2. CANVAS VA CHEKSIZ UMMON ---
const canvas = document.getElementById('ocean-canvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

// --- 3. O'YIN HOLATI ---
let gameRunning = false;
let distancePx = 0;
let chestsCollected = 0;
let bestMeters = parseInt(localStorage.getItem('endless_ocean_best') || '0', 10);
let waveTime = 0;

const boat = {
    x: 0,
    y: 0,
    angle: 0, // 0 = yuqoriga (shimolga)
    speed: 0,
    maxSpeed: 280,
    reverseMax: -90,
    radius: 22
};

const input = { up: false, down: false, left: false, right: false };

let rocks = [];
let whirlpools = [];
let chests = [];
let wakeTrail = [];
let spawnAccumulator = 0;

// UI elementlari
const hud = document.getElementById('hud');
const startScreen = document.getElementById('start-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const distVal = document.getElementById('dist-val');
const chestVal = document.getElementById('chest-val');
const bestVal = document.getElementById('best-val');
const speedVal = document.getElementById('speed-val');
const startBestEl = document.getElementById('start-best');
const endBestEl = document.getElementById('end-best');

startBestEl.textContent = bestMeters + ' m';
bestVal.textContent = bestMeters + ' m';

// Cheksiz dunyo atrofida obyektlar yaratish
function spawnAroundBoat() {
    const spreadX = Math.max(700, canvas.width * 0.85);
    const aheadY = boat.y - Math.max(750, canvas.height * 0.9);
    const rx = boat.x + (Math.random() - 0.5) * spreadX * 2;
    const ry = aheadY + (Math.random() - 0.5) * 180;

    // Kemaga juda yaqin joyga qo'ymaslik
    if (Math.hypot(rx - boat.x, ry - boat.y) < 260) return;

    const roll = Math.random();
    if (roll < 0.42) {
        rocks.push({
            x: rx,
            y: ry,
            radius: 24 + Math.random() * 18,
            seed: Math.random() * 6.28
        });
    } else if (roll < 0.72) {
        whirlpools.push({
            x: rx,
            y: ry,
            radius: 44 + Math.random() * 16,
            spin: Math.random() * 6.28
        });
    } else {
        chests.push({
            x: rx,
            y: ry,
            radius: 18,
            collected: false
        });
    }
}

function pruneFarEntities() {
    const maxDist = Math.max(1400, Math.max(canvas.width, canvas.height) * 1.6);
    rocks = rocks.filter(r => Math.hypot(r.x - boat.x, r.y - boat.y) < maxDist);
    whirlpools = whirlpools.filter(w => Math.hypot(w.x - boat.x, w.y - boat.y) < maxDist);
    chests = chests.filter(c => !c.collected && Math.hypot(c.x - boat.x, c.y - boat.y) < maxDist);
}

function startGame() {
    boat.x = 0;
    boat.y = 0;
    boat.angle = 0;
    boat.speed = 110;

    distancePx = 0;
    chestsCollected = 0;
    spawnAccumulator = 0;
    rocks = [];
    whirlpools = [];
    chests = [];
    wakeTrail = [];

    for (let i = 0; i < 26; i++) {
        spawnAroundBoat();
    }

    distVal.textContent = '0 m';
    chestVal.textContent = '0';
    speedVal.textContent = '0 uz';

    startScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    gameRunning = true;
}

function gameOver(reason) {
    if (!gameRunning) return;
    gameRunning = false;
    playTone('crash');

    const meters = Math.floor(distancePx / 22);
    if (meters > bestMeters) {
        bestMeters = meters;
        localStorage.setItem('endless_ocean_best', bestMeters.toString());
    }

    document.getElementById('gameover-title').textContent = reason;
    document.getElementById('final-dist').textContent = meters + ' m';
    document.getElementById('final-chests').textContent = chestsCollected;
    endBestEl.textContent = bestMeters + ' m';
    bestVal.textContent = bestMeters + ' m';
    startBestEl.textContent = bestMeters + ' m';

    hud.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

// Klaviatura boshqaruvi
window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
});

// Mobil sensor tugmalari
function bindTouch(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); input[key] = true; });
    el.addEventListener('touchend', (e) => { e.preventDefault(); input[key] = false; });
}
bindTouch('btn-left', 'left');
bindTouch('btn-right', 'right');
bindTouch('btn-forward', 'up');
bindTouch('btn-slow', 'down');

// --- 4. FIZIKA VA SIMULYATSIYA ---
let prevTime = performance.now();

function update(dt) {
    waveTime += dt;

    if (!gameRunning) return;

    // Tezlanish va sekinlashuv
    if (input.up) {
        boat.speed += 170 * dt;
    } else if (input.down) {
        boat.speed -= 160 * dt;
    } else {
        // Tabiiy oqim tezligi
        const cruise = 115;
        boat.speed += (cruise - boat.speed) * Math.min(1, dt * 1.4);
    }

    boat.speed = Math.max(boat.reverseMax, Math.min(boat.maxSpeed, boat.speed));

    // Rul boshqaruvi
    const turnRate = 2.4;
    if (Math.abs(boat.speed) > 8) {
        const dir = boat.speed >= 0 ? 1 : -1;
        if (input.left) boat.angle -= turnRate * dt * dir;
        if (input.right) boat.angle += turnRate * dt * dir;
    }

    // Oldinga siljish (0 burchak = yuqoriga, -Y)
    const vx = Math.sin(boat.angle) * boat.speed;
    const vy = -Math.cos(boat.angle) * boat.speed;
    const prevX = boat.x;
    const prevY = boat.y;

    boat.x += vx * dt;
    boat.y += vy * dt;

    // Girdoblarning tortish kuchi
    for (const w of whirlpools) {
        w.spin += dt * 3.2;
        const dx = w.x - boat.x;
        const dy = w.y - boat.y;
        const dist = Math.hypot(dx, dy);

        if (dist < w.radius * 2.2 && dist > 1) {
            const pull = ((w.radius * 2.2 - dist) / (w.radius * 2.2)) * 120 * dt;
            boat.x += (dx / dist) * pull - (dy / dist) * pull * 0.55;
            boat.y += (dy / dist) * pull + (dx / dist) * pull * 0.55;
        }
        if (dist < w.radius * 0.62) {
            gameOver("KEMA GIRDOBGA TUSHDI!");
            return;
        }
    }

    // Qoyalar bilan to'qnashuv
    for (const r of rocks) {
        const dist = Math.hypot(r.x - boat.x, r.y - boat.y);
        if (dist < r.radius + boat.radius * 0.78) {
            gameOver("KEMA QOYAGA URILDI!");
            return;
        }
    }

    // Xazinalarni yig'ish
    for (const c of chests) {
        if (c.collected) continue;
        if (Math.hypot(c.x - boat.x, c.y - boat.y) < c.radius + boat.radius + 8) {
            c.collected = true;
            chestsCollected++;
            distancePx += 110; // Bonus masofa
            chestVal.textContent = chestsCollected;
            playTone('chest');
        }
    }

    // Bosib o'tilgan masofa
    const stepDist = Math.hypot(boat.x - prevX, boat.y - prevY);
    if (boat.speed >= 0) {
        distancePx += stepDist;
    }
    const meters = Math.floor(distancePx / 22);
    distVal.textContent = meters + ' m';
    speedVal.textContent = Math.max(0, Math.round(boat.speed / 10)) + ' uz';

    if (meters > bestMeters) {
        bestMeters = meters;
        bestVal.textContent = bestMeters + ' m';
        localStorage.setItem('endless_ocean_best', bestMeters.toString());
    }

    // Orqada qoladigan ko'pikli iz (wake)
    if (Math.abs(boat.speed) > 25 && Math.random() < 0.75) {
        wakeTrail.push({
            x: boat.x - Math.sin(boat.angle) * 20,
            y: boat.y + Math.cos(boat.angle) * 20,
            alpha: 0.55,
            size: 5
        });
    }
    for (let i = wakeTrail.length - 1; i >= 0; i--) {
        wakeTrail[i].alpha -= dt * 0.45;
        wakeTrail[i].size += dt * 12;
        if (wakeTrail[i].alpha <= 0) wakeTrail.splice(i, 1);
    }

    // Cheksiz obyektlar generatsiyasi
    spawnAccumulator += stepDist + 40 * dt;
    while (spawnAccumulator >= 95) {
        spawnAccumulator -= 95;
        spawnAroundBoat();
    }
    pruneFarEntities();
}

// --- 5. CHIZISH (RENDER) ---
function render() {
    const w = canvas.width;
    const h = canvas.height;

    // Chuqur ummon rangi
    ctx.fillStyle = '#075985';
    ctx.fillRect(0, 0, w, h);

    const camX = boat.x - w / 2;
    const camY = boat.y - h * 0.58;

    ctx.save();
    ctx.translate(-camX, -camY);

    // Harakatlanuvchi to'lqin chiziqlari (cheksizlik hissini beradi)
    const spacing = 110;
    const startX = Math.floor((camX - spacing) / spacing) * spacing;
    const endX = camX + w + spacing * 2;
    const startY = Math.floor((camY - spacing) / spacing) * spacing;
    const endY = camY + h + spacing * 2;

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.lineWidth = 2;
    for (let gy = startY; gy <= endY; gy += spacing) {
        for (let gx = startX; gx <= endX; gx += spacing) {
            const waveShift = Math.sin(waveTime * 1.8 + gy * 0.02) * 10;
            ctx.beginPath();
            ctx.moveTo(gx + waveShift, gy);
            ctx.quadraticCurveTo(gx + 22 + waveShift, gy - 7, gx + 44 + waveShift, gy);
            ctx.stroke();
        }
    }

    // Kema orqasidagi ko'pikli iz
    for (const wk of wakeTrail) {
        ctx.fillStyle = `rgba(240, 249, 255, ${wk.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(wk.x, wk.y, wk.size, 0, Math.PI * 2);
        ctx.fill();
    }

    // Girdoblar
    for (const whirl of whirlpools) {
        ctx.save();
        ctx.translate(whirl.x, whirl.y);
        ctx.rotate(whirl.spin);

        for (let ring = 3; ring >= 1; ring--) {
            ctx.strokeStyle = ring === 1 ? '#7dd3fc' : 'rgba(56, 189, 248, 0.45)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, (whirl.radius / 3) * ring, 0, Math.PI * 1.55);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Qoyalar
    for (const rock of rocks) {
        ctx.save();
        ctx.translate(rock.x, rock.y);
        ctx.rotate(rock.seed);

        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const pts = 7;
        for (let i = 0; i < pts; i++) {
            const a = (i / pts) * Math.PI * 2;
            const rad = rock.radius * (0.82 + 0.22 * Math.sin(i * 2.3));
            const px = Math.cos(a) * rad;
            const py = Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Qoyadagi yorug' qirra
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(-rock.radius * 0.25, -rock.radius * 0.25, rock.radius * 0.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // Xazinalar
    for (const chest of chests) {
        if (chest.collected) continue;
        const bob = Math.sin(waveTime * 4 + chest.x) * 3;
        ctx.save();
        ctx.translate(chest.x, chest.y + bob);

        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-14, -10, 28, 20, 4);
        ctx.fill();
        ctx.stroke();

        // Oltin chiziq va qulf
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-14, -2, 28, 4);
        ctx.fillRect(-3, -4, 6, 8);

        ctx.restore();
    }

    // Kemani chizish
    ctx.save();
    ctx.translate(boat.x, boat.y);
    ctx.rotate(boat.angle);

    // Kema korpusi
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(18, -6, 15, 22);
    ctx.lineTo(-15, 22);
    ctx.quadraticCurveTo(-18, -6, 0, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Qizil bezak chizig'i
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(13, -4, 11, 14);
    ctx.lineTo(-11, 14);
    ctx.quadraticCurveTo(-13, -4, 0, -22);
    ctx.closePath();
    ctx.fill();

    // Kapitan kabinasi
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-8, -6, 16, 16, 4);
    ctx.fill();

    ctx.restore();
    ctx.restore();
}

function loop(now) {
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    update(dt);
    render();

    requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
