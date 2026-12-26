document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const startOverlay = document.getElementById('start-overlay');
    const gameOverOverlay = document.getElementById('game-over-overlay');
    const btnStart = document.getElementById('btn-start-game');
    const btnRestart = document.getElementById('btn-restart-game');

    const scoreDisplay = document.getElementById('current-score');
    const levelDisplay = document.getElementById('current-level');
    const finalScoreDisplay = document.getElementById('final-score');

    let gameLoopId;
    let isPlaying = false;

    /* ═══════════════════════════════════════════
       FROGGER KABATA — Carriles del bosque
       Fila 0: nidos (meta) · 1-5: río · 6: pradera
       7-11: carretera · 12: salida
    ═══════════════════════════════════════════ */
    const COLS = 11;
    const ROWS = 13;
    const GOAL_ROW = 0;
    const START_ROW = 12;
    const WATER_ROWS = [1, 2, 3, 4, 5];
    const SAFE_ROWS = [6, 12];
    const ROAD_ROWS = [7, 8, 9, 10, 11];
    const NEST_COLS = [1, 3, 5, 7, 9];
    const TIME_MAX = 30 * 60; // 30 segundos (a 60 fps)

    let cellW = 60;
    let cellH = 40;

    // Variables globales
    let score = 0;
    let level = 1;
    let frameCount = 0;
    let speedMultiplier = 1;
    let lives = 3;
    let timeLeft = TIME_MAX;
    let nests = [false, false, false, false, false];
    let maxRowReached = START_ROW;

    // Sistema de Audio Web (Web Audio API)
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioContext();

    function playSFX(type) {
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        // Delay de 0.02s clave en iOS Safari
        const now = audioCtx.currentTime + 0.02;

        switch (type) {
            case 'hop':
                osc.type = 'square';
                osc.frequency.setValueAtTime(520, now);
                osc.frequency.linearRampToValueAtTime(780, now + 0.06);
                gainNode.gain.setValueAtTime(0.08, now);
                gainNode.gain.linearRampToValueAtTime(0.001, now + 0.07);
                osc.start(now);
                osc.stop(now + 0.07);
                break;
            case 'collect':
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.linearRampToValueAtTime(880, now + 0.1);
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
            case 'goal':
                osc.type = 'square';
                osc.frequency.setValueAtTime(523.25, now);      // C5
                osc.frequency.setValueAtTime(659.25, now + 0.09); // E5
                osc.frequency.setValueAtTime(783.99, now + 0.18); // G5
                osc.frequency.setValueAtTime(1046.5, now + 0.27); // C6
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0.001, now + 0.4);
                osc.start(now);
                osc.stop(now + 0.4);
                break;
            case 'splash':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(420, now);
                osc.frequency.exponentialRampToValueAtTime(60, now + 0.35);
                gainNode.gain.setValueAtTime(0.13, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                osc.start(now);
                osc.stop(now + 0.35);
                break;
            case 'hit':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(140, now);
                osc.frequency.exponentialRampToValueAtTime(30, now + 0.25);
                gainNode.gain.setValueAtTime(0.15, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.start(now);
                osc.stop(now + 0.25);
                break;
            case 'levelUp':
                osc.type = 'square';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.setValueAtTime(554.37, now + 0.1); // C#
                osc.frequency.setValueAtTime(659.25, now + 0.2); // E
                osc.frequency.setValueAtTime(880, now + 0.3);    // A
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0.001, now + 0.4);
                osc.start(now);
                osc.stop(now + 0.4);
                break;
            case 'gameOver':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.linearRampToValueAtTime(50, now + 0.5);
                gainNode.gain.setValueAtTime(0.15, now);
                gainNode.gain.linearRampToValueAtTime(0.001, now + 0.5);
                osc.start(now);
                osc.stop(now + 0.5);
                break;
            case 'start':
                osc.type = 'square';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.linearRampToValueAtTime(880, now + 0.3);
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
        }
    }

    // Cargar imagen del jugador (Rana KABATA)
    const playerImg = new Image();
    playerImg.src = 'assets/rana juego.webp';

    // Rana (grid Frogger)
    const frog = {
        x: 0,
        y: 0,
        row: START_ROW,
        size: 40,
        color: '#8cc63f',
        hopping: false,
        hopT: 0,
        hopDur: 9,
        fromX: 0, fromY: 0,
        toX: 0, toY: 0,
        toRow: START_ROW
    };

    // Entidades
    let lanes = [];      // carriles (agua/carretera) con plataformas y obstáculos
    let flowers = [];    // bio-energía (bonus)
    let stars = [];
    let actionLog = [];

    // Auto-Ajuste del Canvas
    function resize() {
        const wrapper = document.getElementById('game-wrapper');
        canvas.width = wrapper.clientWidth;
        canvas.height = wrapper.clientHeight;
        cellW = canvas.width / COLS;
        cellH = canvas.height / ROWS;
        frog.size = Math.min(cellW, cellH) * 0.92;
        if (lanes.length) buildLanes();
        snapFrog();
    }
    window.addEventListener('resize', resize);

    function rowY(row) { return (row + 0.5) * cellH; }
    function colX(col) { return (col + 0.5) * cellW; }

    function snapFrog() {
        if (frog.hopping) {
            frog.hopping = false;
            frog.row = frog.toRow;
        }
        const col = Math.max(0, Math.min(COLS - 1, Math.floor(frog.x / cellW)));
        frog.x = colX(col);
        frog.y = rowY(frog.row);
        frog.fromX = frog.toX = frog.x;
        frog.fromY = frog.toY = frog.y;
    }

    function resetFrog() {
        frog.row = START_ROW;
        frog.x = colX(Math.floor(COLS / 2));
        frog.y = rowY(START_ROW);
        frog.hopping = false;
        frog.fromX = frog.toX = frog.x;
        frog.fromY = frog.toY = frog.y;
        frog.toRow = START_ROW;
        timeLeft = TIME_MAX;
        maxRowReached = START_ROW;
    }

    /* ── Construcción de carriles ─────────────── */
    function buildLanes() {
        lanes = [];
        const base = cellH / 22; // velocidad base en px/frame

        WATER_ROWS.forEach((row, i) => {
            const dir = i % 2 === 0 ? 1 : -1;
            const speed = base * (0.7 + i * 0.12) * speedMultiplier;
            const gap = cellW * (2.4 + Math.random() * 1.4);
            const items = [];
            let x = Math.random() * cellW;
            while (x < canvas.width + cellW * 3) {
                const w = cellW * (2.0 + Math.random() * 1.4);
                items.push({ x, w });
                x += w + gap;
            }
            lanes.push({ row, type: 'water', dir, speed, items, gap });
        });

        ROAD_ROWS.forEach((row, i) => {
            const dir = i % 2 === 0 ? -1 : 1;
            const speed = base * (1.0 + i * 0.16) * speedMultiplier;
            const gap = cellW * (2.8 + Math.random() * 2.2);
            const items = [];
            let x = Math.random() * cellW * 2;
            while (x < canvas.width + cellW * 3) {
                const w = cellW * (0.9 + Math.random() * 0.9);
                items.push({ x, w });
                x += w + gap;
            }
            lanes.push({ row, type: 'road', dir, speed, items, gap });
        });
    }

    function laneAt(row) {
        for (let i = 0; i < lanes.length; i++) if (lanes[i].row === row) return lanes[i];
        return null;
    }

    /* ── Controles: salto por casillero ───────── */
    window.addEventListener('keydown', e => {
        if (!isPlaying) return;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
        switch (e.code) {
            case 'ArrowLeft': case 'KeyA': hop(-1, 0); break;
            case 'ArrowRight': case 'KeyD': hop(1, 0); break;
            case 'ArrowUp': case 'KeyW': case 'Space': hop(0, -1); break;
            case 'ArrowDown': case 'KeyS': hop(0, 1); break;
        }
    });

    // Touch: deslizar para saltar / toque para elegir dirección
    let touchStart = null;
    canvas.addEventListener('touchstart', e => {
        if (!isPlaying) return;
        e.preventDefault();
        const t = e.touches[0];
        touchStart = { x: t.clientX, y: t.clientY };
        actionLog.push({ t: 'T_START', timestamp: Date.now() });
    }, { passive: false });

    canvas.addEventListener('touchend', e => {
        if (!isPlaying || !touchStart) return;
        e.preventDefault();
        const t = (e.changedTouches && e.changedTouches[0]) || { clientX: touchStart.x, clientY: touchStart.y };
        const dx = t.clientX - touchStart.x;
        const dy = t.clientY - touchStart.y;
        touchStart = null;

        if (Math.abs(dx) > 24 || Math.abs(dy) > 24) {
            // Deslizar
            if (Math.abs(dx) > Math.abs(dy)) hop(Math.sign(dx), 0);
            else hop(0, Math.sign(dy));
        } else {
            // Toque: saltar hacia la posición tocada
            const rect = canvas.getBoundingClientRect();
            const tx = (t.clientX - rect.left) * (canvas.width / rect.width);
            const ty = (t.clientY - rect.top) * (canvas.height / rect.height);
            const ax = tx - frog.x;
            const ay = ty - frog.y;
            if (Math.abs(ax) > Math.abs(ay)) hop(Math.sign(ax), 0);
            else hop(0, Math.sign(ay));
        }
    }, { passive: false });

    function hop(dx, dy) {
        if (!isPlaying || frog.hopping) return;

        const curCol = Math.floor(frog.x / cellW);
        const targetCol = Math.max(0, Math.min(COLS - 1, curCol + dx));
        const targetRow = frog.row + dy;
        if (targetRow < GOAL_ROW || targetRow > START_ROW) return;
        if (targetCol === curCol && targetRow === frog.row) return;

        frog.hopping = true;
        frog.hopT = 0;
        frog.fromX = frog.x;
        frog.fromY = frog.y;
        frog.toX = colX(targetCol);
        frog.toY = rowY(targetRow);
        frog.toRow = targetRow;

        playSFX('hop');
        actionLog.push({ t: 'HOP', timestamp: Date.now() });
    }

    /* ── Lógica al aterrizar ──────────────────── */
    function onLand() {
        frog.x = frog.toX;
        frog.y = frog.toY;
        frog.row = frog.toRow;

        // Meta: nido
        if (frog.row === GOAL_ROW) {
            // Encontrar el nido más cercano (las zonas entre nidos = pared = muerte)
            let idx = -1, bestDist = cellW * 0.45;
            NEST_COLS.forEach((c, i) => {
                const d = Math.abs(frog.x - colX(c));
                if (d < bestDist) { bestDist = d; idx = i; }
            });
            if (idx < 0 || nests[idx]) {
                loseLife('hit'); // pared o nido ocupado
                return;
            }
            nests[idx] = true;
            const bonus = 100 + Math.floor(timeLeft / 60) * 10;
            score += bonus;
            scoreDisplay.innerText = score;
            playSFX('goal');
            actionLog.push({ t: 'GOAL', timestamp: Date.now() });

            if (nests.every(Boolean)) {
                // Ronda completa: subir de nivel
                level++;
                speedMultiplier = 1 + (level - 1) * 0.15;
                score += 500;
                scoreDisplay.innerText = score;
                levelDisplay.innerText = level;
                nests = [false, false, false, false, false];
                buildLanes();
                playSFX('levelUp');
            }
            resetFrog();
            return;
        }

        // Avance máximo → puntos por avanzar
        if (frog.row < maxRowReached) {
            score += 10 * (maxRowReached - frog.row);
            scoreDisplay.innerText = score;
            maxRowReached = frog.row;
        }

        // Flor de bio-energía
        for (let i = flowers.length - 1; i >= 0; i--) {
            const f = flowers[i];
            if (f.row === frog.row && Math.abs(f.x - frog.x) < cellW * 0.55) {
                flowers.splice(i, 1);
                score += 50;
                scoreDisplay.innerText = score;
                playSFX('collect');
            }
        }

        // Agua: ¿hay plataforma?
        if (WATER_ROWS.includes(frog.row)) {
            const lane = laneAt(frog.row);
            const onLog = lane && lane.items.some(it => frog.x >= it.x + 4 && frog.x <= it.x + it.w - 4);
            if (!onLog) {
                loseLife('splash');
                return;
            }
        }
    }

    function loseLife(sfx) {
        lives--;
        if (window.__kabataDeaths) window.__kabataDeaths.push((sfx || 'hit') + '@fila' + frog.row);
        playSFX(sfx || 'hit');
        actionLog.push({ t: 'LIFE', timestamp: Date.now() });
        if (lives <= 0) {
            gameOver();
        } else {
            resetFrog();
        }
    }

    function initGame() {
        const hudBest = document.getElementById('hud-token-balance');
        if (hudBest) hudBest.innerText = parseInt(localStorage.getItem('kabata_best') || '0').toLocaleString('es-CR');

        resize();
        score = 0;
        level = 1;
        speedMultiplier = 1;
        frameCount = 0;
        lives = 3;
        nests = [false, false, false, false, false];
        flowers = [];
        actionLog = [];
        buildLanes();
        resetFrog();

        // Estrellas de fondo
        stars = [];
        for (let i = 0; i < 120; i++) {
            stars.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * 1.5,
                speed: Math.random() * 0.5 + 0.1
            });
        }

        scoreDisplay.innerText = score;
        levelDisplay.innerText = level;

        startOverlay.classList.add('hidden');
        gameOverOverlay.classList.add('hidden');
        isPlaying = true;
        playSFX('start');

        if (gameLoopId) cancelAnimationFrame(gameLoopId);
        gameLoop();
    }

    function gameOver() {
        isPlaying = false;
        playSFX('gameOver');
        finalScoreDisplay.innerText = score;
        gameOverOverlay.classList.remove('hidden');

        // Guardar mejor marca local
        const best = parseInt(localStorage.getItem('kabata_best') || '0');
        if (score > best) localStorage.setItem('kabata_best', score.toString());
        const hudBest = document.getElementById('hud-token-balance');
        if (hudBest) hudBest.innerText = Math.max(best, score).toLocaleString('es-CR');

        if (window.validateAndSubmitScore && score > 0) {
            window.validateAndSubmitScore(score, actionLog);
        }
    }

    /* ── Actualización ────────────────────────── */
    function update(dtf) {
        if (!isPlaying) return;
        frameCount++;

        // Mover carriles
        lanes.forEach(lane => {
            lane.items.forEach(it => { it.x += lane.speed * lane.dir * dtf; });
            // Wrap-around con separación correcta
            if (lane.dir < 0) {
                lane.items.forEach(it => {
                    if (it.x + it.w < -cellW) {
                        const right = Math.max(...lane.items.map(o => o.x + o.w));
                        it.x = right + lane.gap;
                    }
                });
            } else {
                lane.items.forEach(it => {
                    if (it.x > canvas.width + cellW) {
                        const left = Math.min(...lane.items.map(o => o.x));
                        it.x = left - lane.gap - it.w;
                    }
                });
            }
        });

        // Salto en curso
        if (frog.hopping) {
            frog.hopT += dtf;
            if (frog.hopT >= frog.hopDur) {
                frog.hopping = false;
                onLand();
                if (!isPlaying) return;
            }
        } else if (WATER_ROWS.includes(frog.row)) {
            // Andar sobre plataforma
            const lane = laneAt(frog.row);
            if (lane) {
                frog.x += lane.speed * lane.dir * dtf;
                frog.fromX = frog.toX = frog.x;
                if (frog.x < cellW * 0.3 || frog.x > canvas.width - cellW * 0.3) {
                    loseLife('splash');
                    if (!isPlaying) return;
                }
            }
        }

        // Colisión con obstáculos (contaminantes)
        if (isPlaying && ROAD_ROWS.includes(frog.row) && !frog.hopping) {
            const lane = laneAt(frog.row);
            if (lane) {
                const fr = { x: frog.x - cellW * 0.3, w: cellW * 0.6, y: frog.y - cellH * 0.3, h: cellH * 0.6 };
                for (const it of lane.items) {
                    const ir = { x: it.x, w: it.w, y: rowY(lane.row) - cellH * 0.36, h: cellH * 0.72 };
                    if (fr.x < ir.x + ir.w && fr.x + fr.w > ir.x) {
                        loseLife('hit');
                        break;
                    }
                }
                if (!isPlaying) return;
            }
        }

        // Bonus: spawn de flores
        if (frameCount % 480 === 0 && flowers.length < 2) {
            const rows = [...ROAD_ROWS, 6];
            const row = rows[Math.floor(Math.random() * rows.length)];
            flowers.push({
                row,
                x: colX(Math.floor(Math.random() * COLS)),
                radius: Math.min(cellW, cellH) * 0.32
            });
        }

        // Temporizador por cruzada
        timeLeft -= dtf;
        if (timeLeft <= 0) {
            loseLife('splash');
            if (!isPlaying) return;
        }

        // Parallax de estrellas (suave)
        stars.forEach(s => {
            s.y += s.speed * 0.4 * speedMultiplier;
            if (s.y > canvas.height) {
                s.y = 0;
                s.x = Math.random() * canvas.width;
            }
        });
    }

    /* ── Dibujo ───────────────────────────────── */
    function drawPlayer(x, y, w, h) {
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = frog.color;
        ctx.shadowBlur = 20;
        if (playerImg.complete && playerImg.naturalWidth !== 0) {
            // El sprite tiene padding transparente: se dibuja 2.1× para que la guaspa llene la celda
            const s = w * 2.1;
            ctx.drawImage(playerImg, -s / 2, -s / 2, s, s);
        } else {
            ctx.fillStyle = frog.color;
            ctx.beginPath();
            ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Bio-energía (anillo verde con flor roja pulsante)
    function drawCollectible(x, y, r) {
        ctx.save();
        ctx.translate(x, y);

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#8cc63f';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#8cc63f';
        ctx.shadowBlur = 10;
        ctx.stroke();

        let pulse = 1 + Math.sin(frameCount * 0.1) * 0.3;
        let hr = (r * 0.35) * pulse;

        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, hr / 2);
        ctx.bezierCurveTo(hr, -hr, hr * 2.5, hr / 2, 0, hr * 1.8);
        ctx.bezierCurveTo(-hr * 2.5, hr / 2, -hr, -hr, 0, hr / 2);
        ctx.fill();

        ctx.restore();
    }

    // Contaminante (virus rojo) — obstáculo de carretera
    function drawVirus(x, y, r) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 15;

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ef4444';
        let numSpikes = 8;
        for (let i = 0; i < numSpikes; i++) {
            let angle = (i * Math.PI * 2) / numSpikes + (frameCount * 0.05);
            let x1 = Math.cos(angle) * (r * 0.5);
            let y1 = Math.sin(angle) * (r * 0.5);
            let x2 = Math.cos(angle) * r;
            let y2 = Math.sin(angle) * r;

            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Plataforma de agua (guadua / hoja)
    function drawPlatform(it, y) {
        const h = cellH * 0.6;
        ctx.save();
        ctx.beginPath();
        const r = h / 2;
        ctx.moveTo(it.x + r, y - h / 2);
        ctx.lineTo(it.x + it.w - r, y - h / 2);
        ctx.quadraticCurveTo(it.x + it.w, y - h / 2, it.x + it.w, y);
        ctx.quadraticCurveTo(it.x + it.w, y + h / 2, it.x + it.w - r, y + h / 2);
        ctx.lineTo(it.x + r, y + h / 2);
        ctx.quadraticCurveTo(it.x, y + h / 2, it.x, y);
        ctx.quadraticCurveTo(it.x, y - h / 2, it.x + r, y - h / 2);
        ctx.closePath();
        ctx.fillStyle = '#2a1c10';
        ctx.shadowColor = '#8cc63f';
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.strokeStyle = 'rgba(140,198,63,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Nudos de guadua
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(200,240,96,0.35)';
        ctx.lineWidth = 1;
        const nodes = Math.max(1, Math.floor(it.w / (cellW * 0.8)));
        for (let i = 1; i <= nodes; i++) {
            const nx = it.x + (it.w * i) / (nodes + 1);
            ctx.beginPath();
            ctx.moveTo(nx, y - h / 2 + 2);
            ctx.lineTo(nx, y + h / 2 - 2);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawBoard() {
        // Banda de filas
        WATER_ROWS.forEach(row => {
            ctx.fillStyle = 'rgba(12,36,34,0.55)';
            ctx.fillRect(0, rowY(row) - cellH / 2, canvas.width, cellH);
            // Ondas sutiles
            ctx.strokeStyle = 'rgba(91,191,160,0.10)';
            ctx.lineWidth = 1;
            ctx.setLineDash([8, 14]);
            ctx.beginPath();
            ctx.moveTo(0, rowY(row) + cellH * 0.32);
            ctx.lineTo(canvas.width, rowY(row) + cellH * 0.32);
            ctx.stroke();
            ctx.setLineDash([]);
        });

        ROAD_ROWS.forEach(row => {
            ctx.fillStyle = 'rgba(0,0,0,0.30)';
            ctx.fillRect(0, rowY(row) - cellH / 2, canvas.width, cellH);
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
            ctx.lineWidth = 1;
            ctx.setLineDash([14, 18]);
            ctx.beginPath();
            ctx.moveTo(0, rowY(row) - cellH / 2);
            ctx.lineTo(canvas.width, rowY(row) - cellH / 2);
            ctx.stroke();
            ctx.setLineDash([]);
        });

        SAFE_ROWS.forEach(row => {
            ctx.fillStyle = 'rgba(140,198,63,0.06)';
            ctx.fillRect(0, rowY(row) - cellH / 2, canvas.width, cellH);
            ctx.strokeStyle = 'rgba(140,198,63,0.18)';
            ctx.setLineDash([6, 8]);
            ctx.strokeRect(0.5, rowY(row) - cellH / 2 + 0.5, canvas.width - 1, cellH - 1);
            ctx.setLineDash([]);
        });

        // Fila meta: 5 nidos
        ctx.fillStyle = 'rgba(140,198,63,0.08)';
        ctx.fillRect(0, 0, canvas.width, cellH);
        NEST_COLS.forEach((col, i) => {
            const x = colX(col);
            const w = cellW * 0.78;
            const h = cellH * 0.66;
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x - w / 2, rowY(0) - h / 2, w, h, 6);
            if (nests[i]) {
                ctx.fillStyle = 'rgba(140,198,63,0.85)';
                ctx.shadowColor = '#8cc63f';
                ctx.shadowBlur = 16;
                ctx.fill();
            } else {
                ctx.strokeStyle = 'rgba(140,198,63,0.45)';
                ctx.setLineDash([5, 5]);
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
            ctx.restore();
        });

        // Plataformas de agua
        lanes.forEach(lane => {
            if (lane.type === 'water') {
                lane.items.forEach(it => drawPlatform(it, rowY(lane.row)));
            }
        });

        // Obstáculos de carretera
        lanes.forEach(lane => {
            if (lane.type === 'road') {
                const r = Math.min(cellW, cellH) * 0.34;
                lane.items.forEach(it => drawVirus(it.x + it.w / 2, rowY(lane.row), r));
            }
        });

        // Flores de bio-energía
        flowers.forEach(f => drawCollectible(f.x, rowY(f.row), f.radius));
    }

    function drawHUD() {
        ctx.save();

        // Panel traslúcido detrás del HUD
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(10, 12, 176, 126, 10);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Puntaje
        ctx.font = 'bold 24px "Space Grotesk", sans-serif';
        ctx.fillStyle = '#c8f060';
        ctx.shadowColor = '#c8f060';
        ctx.shadowBlur = 10;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`SCORE: ${score}`, 20, 20);

        ctx.font = '14px "Space Mono", monospace';
        ctx.fillStyle = '#ccc';
        ctx.shadowBlur = 0;
        ctx.fillText(`CUSTODY LEVEL: ${level}`, 20, 50);

        // Vidas
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 8;
        ctx.fillText('LIVES', 20, 72);
        ctx.fillText('♥'.repeat(Math.max(0, lives)), 68, 71);

        // Barra de tiempo
        const tFrac = Math.max(0, timeLeft / TIME_MAX);
        ctx.shadowBlur = 0;
        ctx.font = '10px "Space Mono", monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText('TIME', 20, 92);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(20, 100, 150, 6);
        ctx.fillStyle = tFrac > 0.5 ? '#8cc63f' : (tFrac > 0.25 ? '#d4a020' : '#ef4444');
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 8;
        ctx.fillRect(20, 100, 150 * tFrac, 6);

        // Progreso de nidos
        const filled = nests.filter(Boolean).length;
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText('NESTS', 20, 116);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(20, 124, 150, 6);
        ctx.fillStyle = '#8cc63f';
        ctx.shadowColor = '#8cc63f';
        ctx.shadowBlur = 8;
        ctx.fillRect(20, 124, 150 * (filled / 5), 6);

        ctx.restore();
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Estrellas de fondo
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        stars.forEach(s => {
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();
        });

        if (!canvas.width) return;

        drawBoard();

        // Rana (con arco de salto)
        if (frog.hopping) {
            const t = Math.min(1, frog.hopT / frog.hopDur);
            const ease = t * t * (3 - 2 * t); // smoothstep
            const x = frog.fromX + (frog.toX - frog.fromX) * ease;
            const y = frog.fromY + (frog.toY - frog.fromY) * ease;
            const arc = Math.sin(Math.PI * t) * cellH * 0.55;
            drawPlayer(x, y - arc, frog.size, frog.size);
        } else {
            drawPlayer(frog.x, frog.y, frog.size, frog.size);
        }

        if (isPlaying) drawHUD();
    }

    function gameLoop() {
        const now = performance.now();
        const dt = now - (gameLoop.lastTs || now);
        gameLoop.lastTs = now;
        // Factor de frame (60 fps = 1) para que el tempo no dependa del FPS
        const dtf = Math.max(0.2, Math.min(3, dt / 16.667));
        update(dtf);
        draw();
        if (isPlaying) {
            gameLoopId = requestAnimationFrame(gameLoop);
        }
    }

    // Render inicial (tablero visible tras el overlay)
    resize();
    buildLanes();
    resetFrog();
    stars = [];
    for (let i = 0; i < 120; i++) {
        stars.push({
            x: Math.random() * (canvas.width || 800),
            y: Math.random() * (canvas.height || 450),
            size: Math.random() * 1.5,
            speed: Math.random() * 0.5 + 0.1
        });
    }
    draw();

    // Hook de depuración (solo lectura) — usado por las pruebas automatizadas
    window.__kabataDeaths = [];
    window.KABATA_DEBUG = {
        // Colocar la rana en una celda (solo pruebas)
        teleport: (row, x) => {
            if (!isPlaying) return false;
            frog.hopping = false;
            frog.row = Math.max(GOAL_ROW, Math.min(START_ROW, row));
            frog.x = x;
            frog.y = rowY(frog.row);
            frog.toRow = frog.row;
            frog.fromX = frog.toX = frog.x;
            frog.fromY = frog.toY = frog.y;
            timeLeft = TIME_MAX;
            return true;
        },
        setTime: units => { timeLeft = units; },
        fillNest: i => { nests[i] = true; },
        state: () => ({
            frog: { x: frog.x, row: frog.row, hopping: frog.hopping },
            lanes: lanes.map(l => ({ row: l.row, type: l.type, dir: l.dir, speed: l.speed, items: l.items.map(i => ({ x: i.x, w: i.w })) })),
            nests: nests.slice(),
            lives, score, level, timeLeft: Math.round(timeLeft / 60),
            cellW, cellH, canvasW: canvas.width, canvasH: canvas.height,
            isPlaying
        })
    };

    // Eventos UI
    btnStart.addEventListener('click', initGame);
    btnRestart.addEventListener('click', () => { initGame(); });

    const btnOpenInfo = document.getElementById('btn-open-info');
    const btnCloseInfo = document.getElementById('btn-close-info');
    const infoModalOverlay = document.getElementById('info-modal-overlay');

    if (btnOpenInfo) {
        btnOpenInfo.addEventListener('click', () => {
            infoModalOverlay.classList.remove('hidden');
        });
    }

    if (btnCloseInfo) {
        btnCloseInfo.addEventListener('click', () => {
            infoModalOverlay.classList.add('hidden');
        });
    }
});
