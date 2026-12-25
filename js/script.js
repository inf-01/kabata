document.addEventListener('DOMContentLoaded', () => {

    /* ═══════════════════════════════════════
       PARTICLE SYSTEM (Luciérnagas)
    ═══════════════════════════════════════ */
    const canvas = document.createElement('canvas');
    canvas.id = 'particle-canvas';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    function resizeCanvas() {
        canvas.width  = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const PCOLORS = [
        [140, 198, 63],
        [111, 176, 43],
        [200, 240, 96],
        [212, 160, 32],
        [232, 192, 80],
    ];

    class Particle {
        constructor() { this.reset(); }
        reset() {
            this.x  = Math.random() * canvas.width;
            this.y  = Math.random() * canvas.height;
            this.r  = Math.random() * 1.6 + 0.3;
            this.vx = (Math.random() - 0.5) * 0.25;
            this.vy = (Math.random() - 0.5) * 0.25;
            this.a  = Math.random() * 0.18 + 0.04;
            this.c  = PCOLORS[Math.floor(Math.random() * PCOLORS.length)];
        }
        step() {
            this.x += this.vx; this.y += this.vy;
            if (this.x < 0) this.x = canvas.width;
            if (this.x > canvas.width)  this.x = 0;
            if (this.y < 0) this.y = canvas.height;
            if (this.y > canvas.height) this.y = 0;
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${this.c[0]},${this.c[1]},${this.c[2]},${this.a})`;
            ctx.fill();
        }
    }

    const particles = Array.from({ length: 70 }, () => new Particle());

    (function loop() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => { p.step(); p.draw(); });
        requestAnimationFrame(loop);
    })();

    /* ═══════════════════════════════════════
       SMOOTH SCROLLING
    ═══════════════════════════════════════ */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) target.scrollIntoView({ behavior: 'smooth' });
        });
    });

    /* ═══════════════════════════════════════
       SCROLL ANIMATIONS
    ═══════════════════════════════════════ */
    const animatedEls = document.querySelectorAll('.fade-up, .bento-item');

    if ('IntersectionObserver' in window) {
        const observerOpts = {
            root: null,
            rootMargin: '0px 0px -50px 0px',
            threshold: 0.1
        };

        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    if (entry.target.classList.contains('bento-item')) {
                        setTimeout(() => {
                            entry.target.style.opacity = '1';
                            entry.target.style.transform = 'translateY(0) scale(1)';
                        }, (index % 4) * 90);
                    } else {
                        entry.target.classList.add('visible');
                    }
                    obs.unobserve(entry.target);
                }
            });
        }, observerOpts);

        animatedEls.forEach(item => {
            if (item.classList.contains('bento-item')) {
                item.style.opacity   = '0';
                item.style.transform = 'translateY(40px) scale(0.95)';
            }
            observer.observe(item);
        });
    }

    /* ═══════════════════════════════════════
       NAVBAR SCROLL EFFECT
    ═══════════════════════════════════════ */
    const navbar = document.querySelector('nav');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.style.background   = 'rgba(22, 14, 10, 0.95)';
            navbar.style.borderBottom = '1px solid rgba(140, 198, 63, 0.18)';
            navbar.style.boxShadow    = '0 4px 30px rgba(0,0,0,0.7)';
        } else {
            navbar.style.background   = 'rgba(22, 14, 10, 0.82)';
            navbar.style.borderBottom = '1px solid rgba(140, 198, 63, 0.08)';
            navbar.style.boxShadow    = 'none';
        }
    });

    /* ═══════════════════════════════════════
       ORGANIC BACKGROUND ORBS (subtle)
    ═══════════════════════════════════════ */
    const orb1 = document.createElement('div');
    const orb2 = document.createElement('div');
    const orb3 = document.createElement('div');

    [orb1, orb2, orb3].forEach(o => {
        o.style.cssText = `
            position:fixed; border-radius:50%;
            filter:blur(120px); z-index:0;
            pointer-events:none;
        `;
        document.body.appendChild(o);
    });

    orb1.style.cssText += `width:500px;height:500px;top:-150px;left:-120px;background:rgba(140,198,63,0.07);animation:orbPulse 10s ease-in-out infinite;`;
    orb2.style.cssText += `width:400px;height:400px;top:50%;right:-100px;background:rgba(212,160,32,0.06);animation:orbPulse 13s 3s ease-in-out infinite;`;
    orb3.style.cssText += `width:320px;height:320px;bottom:-80px;left:30%;background:rgba(111,176,43,0.06);animation:orbPulse 9s 6s ease-in-out infinite;`;

    const orbStyle = document.createElement('style');
    orbStyle.textContent = `
        @keyframes orbPulse {
            0%,100% { opacity:0.6; transform:scale(1); }
            50% { opacity:1; transform:scale(1.12); }
        }
    `;
    document.head.appendChild(orbStyle);

});
