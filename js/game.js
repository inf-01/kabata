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
    
    // Variables globales
    let score = 0;
    let level = 1;
    let frameCount = 0;
    let speedMultiplier = 1;
    let lastShotFrame = 0;
    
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
        
        // Agregar un pequeño delay (0.02s) es clave en iOS Safari para que no se salte el sonido si el hilo principal está ocupado
        const now = audioCtx.currentTime + 0.02; 
        
        switch (type) {
            case 'shoot':
                osc.type = 'square';
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
            case 'collect':
                osc.type = 'triangle'; // Triangle se escucha mucho mejor que Sine en bocinas de celular
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.linearRampToValueAtTime(880, now + 0.1);
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
            case 'hit':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(100, now);
                osc.frequency.exponentialRampToValueAtTime(0.01, now + 0.2);
                gainNode.gain.setValueAtTime(0.15, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
                break;
            case 'levelUp':
                osc.type = 'square';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.setValueAtTime(554.37, now + 0.1); // C#
                osc.frequency.setValueAtTime(659.25, now + 0.2); // E
                osc.frequency.setValueAtTime(880, now + 0.3); // A
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.4);
                osc.start(now);
                osc.stop(now + 0.4);
                break;
            case 'gameOver':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.linearRampToValueAtTime(50, now + 0.5);
                gainNode.gain.setValueAtTime(0.15, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.5);
                osc.start(now);
                osc.stop(now + 0.5);
                break;
            case 'start':
                osc.type = 'square';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.linearRampToValueAtTime(880, now + 0.3);
                gainNode.gain.setValueAtTime(0.1, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
        }
    }

    // Cargar imagen del jugador (Rana KABATA)
    const playerImg = new Image();
    playerImg.src = 'assets/rana juego.webp'; // Rana KABATA (antes: nave)

    // Nave Player ampliada
    const player = {
        x: 0,
        y: 0,
        width: 72,  // Más grande
        height: 72, // Más grande
        speed: 8,
        vx: 0,
        vy: 0,
        color: '#8cc63f'
    };

    // Entidades
    let collectibles = [];
    let hazards = [];
    let stars = [];
    let projectiles = [];
    let actionLog = []; // Anti-Cheat Shield

    // Auto-Ajuste del Canvas
    function resize() {
        const wrapper = document.getElementById('game-wrapper');
        canvas.width = wrapper.clientWidth;
        canvas.height = wrapper.clientHeight;
        if(player.y > canvas.height) player.y = canvas.height - 80;
    }
    window.addEventListener('resize', resize);

    // Controles de teclado omnidireccionales + Disparo
    const keys = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false, Space: false };
    window.addEventListener('keydown', e => {
        if(e.code === 'ArrowLeft') keys.ArrowLeft = true;
        if(e.code === 'ArrowRight') keys.ArrowRight = true;
        if(e.code === 'ArrowUp') keys.ArrowUp = true;
        if(e.code === 'ArrowDown') keys.ArrowDown = true;
        if(e.code === 'Space') keys.Space = true;
    });
    window.addEventListener('keyup', e => {
        if(e.code === 'ArrowLeft') keys.ArrowLeft = false;
        if(e.code === 'ArrowRight') keys.ArrowRight = false;
        if(e.code === 'ArrowUp') keys.ArrowUp = false;
        if(e.code === 'ArrowDown') keys.ArrowDown = false;
        if(e.code === 'Space') keys.Space = false;
    });

    // Controles Touch (Movimiento omnidireccional y disparo automático)
    let isTouching = false;
    canvas.addEventListener('touchstart', e => {
        if(!isPlaying) return;
        e.preventDefault();
        isTouching = true;
        updateTouchPos(e);
        actionLog.push({ t: 'T_START', timestamp: Date.now() });
    }, {passive: false});
    
    canvas.addEventListener('touchmove', e => {
        if(!isPlaying) return;
        e.preventDefault();
        updateTouchPos(e);
        actionLog.push({ t: 'T_MOVE', timestamp: Date.now() });
    }, {passive: false});
    
    canvas.addEventListener('touchend', e => {
        isTouching = false;
    });

    function updateTouchPos(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        player.x = (e.touches[0].clientX - rect.left) * scaleX;
        // Ajustamos la posicion en Y un poco mas arriba del dedo para no tapar la nave
        player.y = (e.touches[0].clientY - rect.top) * scaleY - 40; 
    }

    // Dibujar Nave (Logo)
    function drawPlayer(x, y, w, h) {
        ctx.save();
        ctx.translate(x, y);
        
        // Sombra/Brillo tipo neon
        ctx.shadowColor = player.color;
        ctx.shadowBlur = 20;
        
        // Dibujar imagen
        if(playerImg.complete && playerImg.naturalWidth !== 0) {
            ctx.drawImage(playerImg, -w/2, -h/2, w, h);
        } else {
            // Fallback
            ctx.fillStyle = player.color;
            ctx.beginPath();
            ctx.arc(0,0, w/2, 0, Math.PI*2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Sistema de disparo
    function shoot() {
        if (level < 3) return; // Restringir hasta nivel 3
        
        // Limitar la cadencia de fuego
        if (frameCount - lastShotFrame > 12) {
            playSFX('shoot');
            actionLog.push({ t: 'SHOOT', timestamp: Date.now() });
            projectiles.push({
                x: player.x,
                y: player.y - player.height/2,
                radius: 4,
                speed: 15,
                color: '#c8f060' // Lima brillante
            });
            lastShotFrame = frameCount;
        }
    }

    function drawProjectiles() {
        projectiles.forEach(p => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;
            ctx.fill();
            ctx.restore();
        });
    }

    // Dibujar Recolectables (Círculo verde con flor/corazón rojo en el centro que crece)
    function drawCollectible(x, y, r) {
        ctx.save();
        ctx.translate(x, y);
        
        // Anillo exterior verde
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#8cc63f';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#8cc63f';
        ctx.shadowBlur = 10;
        ctx.stroke();
        
        // Flor/Corazón rojo en el interior
        let pulse = 1 + Math.sin(frameCount * 0.1) * 0.3; // Efecto de crecimiento (0.7 a 1.3)
        let hr = (r * 0.35) * pulse;
        
        ctx.fillStyle = '#ef4444'; 
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 8;
        
        // Dibujar forma de pétalo/corazón
        ctx.beginPath();
        ctx.moveTo(0, hr/2);
        ctx.bezierCurveTo(hr, -hr, hr*2.5, hr/2, 0, hr*1.8);
        ctx.bezierCurveTo(-hr*2.5, hr/2, -hr, -hr, 0, hr/2);
        ctx.fill();

        ctx.restore();
    }

    // Dibujar Peligros (Virus rojo destructible)
    function drawVirus(x, y, r) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 15;
        
        // Núcleo del virus
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        // Espinas
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ef4444';
        let numSpikes = 8;
        for (let i = 0; i < numSpikes; i++) {
            let angle = (i * Math.PI * 2) / numSpikes + (frameCount * 0.05); // Rotación sutil
            let x1 = Math.cos(angle) * (r * 0.5);
            let y1 = Math.sin(angle) * (r * 0.5);
            let x2 = Math.cos(angle) * r;
            let y2 = Math.sin(angle) * r;
            
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            
            // Puntas de las espinas
            ctx.beginPath();
            ctx.arc(x2, y2, 2.5, 0, Math.PI*2);
            ctx.fill();
        }
        ctx.restore();
    }

    function initGame() {
        // Descontar una ficha visualmente si tiene más de 0
        if (window.playzentTokens > 0) {
            window.playzentTokens--;
            const hudTokens = document.getElementById('hud-token-balance');
            if (hudTokens) hudTokens.innerText = window.playzentTokens;
        }

        resize(); // Asegurar dimensiones
        score = 0;
        level = 1;
        speedMultiplier = 1;
        frameCount = 0;
        collectibles = [];
        hazards = [];
        projectiles = [];
        actionLog = [];
        
        // Posicionar jugador
        player.x = canvas.width / 2;
        player.y = canvas.height - 80;
        
        // Inicializar estrellas fondo
        stars = [];
        for(let i=0; i<120; i++) {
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
        
        if(gameLoopId) cancelAnimationFrame(gameLoopId);
        gameLoop();
    }

    function gameOver() {
        isPlaying = false;
        playSFX('gameOver');
        finalScoreDisplay.innerText = score;
        gameOverOverlay.classList.remove('hidden');

        // Anti-Cheat: Validar la partida en la Caja Negra de Vercel
        if (window.validateAndSubmitScore && score > 0) {
            window.validateAndSubmitScore(score, actionLog);
        }
    }

    function update() {
        if(!isPlaying) return;

        // Movimiento Jugador Horizontal
        if(keys.ArrowLeft) { player.vx = -player.speed; actionLog.push({ t: 'L', timestamp: Date.now() }); }
        else if(keys.ArrowRight) { player.vx = player.speed; actionLog.push({ t: 'R', timestamp: Date.now() }); }
        else player.vx = 0;

        // Movimiento Jugador Vertical
        if(keys.ArrowUp) { player.vy = -player.speed; actionLog.push({ t: 'U', timestamp: Date.now() }); }
        else if(keys.ArrowDown) { player.vy = player.speed; actionLog.push({ t: 'D', timestamp: Date.now() }); }
        else player.vy = 0;

        player.x += player.vx;
        player.y += player.vy;
        
        // Limites Pantalla
        if(player.x < player.width/2) player.x = player.width/2;
        if(player.x > canvas.width - player.width/2) player.x = canvas.width - player.width/2;
        if(player.y < player.height/2) player.y = player.height/2;
        if(player.y > canvas.height - player.height/2) player.y = canvas.height - player.height/2;

        // Disparo Automático si toca pantalla o presiona Espacio
        if (keys.Space || isTouching) {
            shoot();
        }

        // Subir de nivel
        if(score > level * 1000) {
            level++;
            levelDisplay.innerText = level;
            speedMultiplier += 0.2;
            playSFX('levelUp');
        }

        // Actualizar Proyectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
            let p = projectiles[i];
            p.y -= p.speed; // Mover hacia arriba
            if (p.y < -10) {
                projectiles.splice(i, 1);
            }
        }

        // Spawn Recolectables (Círculos verdes con flores)
        if(frameCount % Math.max(30, 80 - level*5) === 0) {
            collectibles.push({
                x: Math.random() * (canvas.width - 60) + 30,
                y: -30,
                radius: 16,
                speed: (Math.random() * 2 + 2.5) * speedMultiplier
            });
        }

        // Spawn Peligros (Virus)
        if(frameCount % Math.max(50, 100 - level*8) === 0) {
            hazards.push({
                x: Math.random() * (canvas.width - 60) + 30,
                y: -30,
                size: 26, // Equivalente al radio general
                speed: (Math.random() * 3 + 3) * speedMultiplier,
                hp: 1 // Vidas del virus
            });
        }

        // Actualizar Recolectables y Colisiones
        for(let i = collectibles.length - 1; i >= 0; i--) {
            let c = collectibles[i];
            c.y += c.speed;
            
            // Colision con Nave
            let dx = c.x - player.x;
            let dy = c.y - player.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            
            // Usamos un radio de colisión menor para la nave, para que sea justo
            if(dist < c.radius + (player.height * 0.4)) {
                collectibles.splice(i, 1);
                score += 50;
                scoreDisplay.innerText = score;
                playSFX('collect');
                continue;
            }

            if(c.y > canvas.height + 40) {
                collectibles.splice(i, 1);
            }
        }

        // Actualizar Virus (Hazards) y Colisiones
        for(let i = hazards.length - 1; i >= 0; i--) {
            let h = hazards[i];
            h.y += h.speed;
            
            // Colision con Proyectiles
            let hit = false;
            for (let j = projectiles.length - 1; j >= 0; j--) {
                let p = projectiles[j];
                let dxP = p.x - h.x;
                let dyP = p.y - h.y;
                let distP = Math.sqrt(dxP*dxP + dyP*dyP);
                
                if (distP < h.size + p.radius) {
                    // Impacto de bala!
                    projectiles.splice(j, 1);
                    h.hp--;
                    if (h.hp <= 0) {
                        hazards.splice(i, 1);
                        score += 20; // Destruir virus da puntos
                        scoreDisplay.innerText = score;
                        playSFX('hit');
                        hit = true;
                    }
                    break;
                }
            }
            if (hit) continue;

            // Colision con Nave (Game Over)
            let dx = h.x - player.x;
            let dy = h.y - player.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            
            if(dist < (h.size * 0.8) + (player.height * 0.4)) {
                gameOver();
                return;
            }

            if(h.y > canvas.height + 40) {
                hazards.splice(i, 1);
            }
        }

        // Movimiento Parallax de Estrellas
        stars.forEach(s => {
            s.y += s.speed * speedMultiplier;
            if(s.y > canvas.height) {
                s.y = 0;
                s.x = Math.random() * canvas.width;
            }
        });

        frameCount++;
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Dibujar estrellas
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        stars.forEach(s => {
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI*2);
            ctx.fill();
        });

        if(isPlaying) {
            // Dibujar Nave
            drawPlayer(player.x, player.y, player.width, player.height);
            
            // Dibujar Balas
            drawProjectiles();

            // Dibujar Recolectables (Flores)
            collectibles.forEach(c => {
                drawCollectible(c.x, c.y, c.radius);
            });

            // Dibujar Virus
            hazards.forEach(h => {
                drawVirus(h.x, h.y, h.size);
            });
            
            // Dibujar Marcador HUD in-game
            ctx.save();
            ctx.font = 'bold 24px "Space Grotesk", sans-serif';
            ctx.fillStyle = '#c8f060';
            ctx.shadowColor = '#c8f060';
            ctx.shadowBlur = 10;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            // Utilizamos el mismo sistema de inglés para el marcador (SCORE, LEVEL) 
            ctx.fillText(`SCORE: ${score}`, 20, 20);
            
            ctx.font = '14px "Space Mono", monospace';
            ctx.fillStyle = '#ccc';
            ctx.shadowBlur = 0;
            ctx.fillText(`CUSTODY LEVEL: ${level}`, 20, 50);

            if (level < 3) {
                ctx.fillStyle = '#ef4444';
                ctx.fillText(`WEAPONS: OFFLINE (Req. Lvl 3)`, 20, 75);
            } else {
                ctx.fillStyle = '#8cc63f';
                ctx.fillText(`WEAPONS: ONLINE`, 20, 75);
            }

            // Barra de Progreso
            let prevThreshold = (level - 1) * 1000;
            let nextThreshold = level * 1000;
            let currentProgress = score - prevThreshold;
            let totalNeeded = nextThreshold - prevThreshold;
            let progressPct = Math.max(0, Math.min(1, currentProgress / totalNeeded));
            
            // Dibujar fondo de barra
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fillRect(20, 100, 150, 6);
            
            // Dibujar relleno
            ctx.fillStyle = '#8cc63f';
            ctx.shadowColor = '#8cc63f';
            ctx.shadowBlur = 8;
            ctx.fillRect(20, 100, 150 * progressPct, 6);
            
            ctx.restore();
        }
    }

    function gameLoop() {
        update();
        draw();
        if(isPlaying) {
            gameLoopId = requestAnimationFrame(gameLoop);
        }
    }

    // Render Inicial
    resize();
    draw();

    // Eventos UI
    btnStart.addEventListener('click', initGame);
    const persuasionModal = document.getElementById('persuasion-modal-overlay');
    const btnContinueFree = document.getElementById('btn-continue-free');
    const btnBuyChipsPersuasion = document.getElementById('btn-buy-chips-persuasion');

    if (btnContinueFree) {
        btnContinueFree.addEventListener('click', () => {
            persuasionModal.classList.add('hidden');
            initGame();
        });
    }

    if (btnBuyChipsPersuasion) {
        btnBuyChipsPersuasion.addEventListener('click', () => {
            persuasionModal.classList.add('hidden');
            if (window.buyTokensUI) {
                window.buyTokensUI();
            } else {
                window.location.href = 'index.html';
            }
        });
    }

    btnRestart.addEventListener('click', () => {
        // Consider it free only if definitively 0 tokens or no connected wallet.
        const walletConnected = localStorage.getItem('playzent_wallet');
        const isFree = !walletConnected || window.playzentTokens === 0;
        
        if (isFree) {
            let freeLosses = parseInt(localStorage.getItem('playzent_free_losses') || '0');
            freeLosses++;
            localStorage.setItem('playzent_free_losses', freeLosses.toString());
            
            if (freeLosses % 3 === 0) {
                gameOverOverlay.classList.add('hidden');
                persuasionModal.classList.remove('hidden');
                return;
            }
        }
        
        initGame();
    });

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
