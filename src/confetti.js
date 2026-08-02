// Custom Canvas-based Confetti Engine

class ConfettiParticle {
  constructor(canvasWidth, canvasHeight, startX, startY, angle, spread, baseHue) {
    this.x = startX;
    this.y = startY;
    this.size = Math.random() * 8 + 6;
    
    // Choose colors: some match the habit theme hue, some are gold/celebration colors
    const rand = Math.random();
    if (rand < 0.6 && baseHue !== undefined) {
      // Habit matching colors: random shade of the habit hue
      this.color = `hsl(${baseHue}, ${Math.floor(Math.random() * 30 + 70)}%, ${Math.floor(Math.random() * 20 + 50)}%)`;
    } else if (rand < 0.8) {
      // Golden/orange celebration color
      this.color = `hsl(${Math.floor(Math.random() * 10 + 35)}, 95%, 55%)`;
    } else {
      // Bright white/yellow
      this.color = `hsl(${Math.floor(Math.random() * 20 + 50)}, 90%, 65%)`;
    }

    // Physics calculations
    const radAngle = (angle + (Math.random() - 0.5) * spread) * (Math.PI / 180);
    const speed = Math.random() * 12 + 10;
    
    this.vx = Math.cos(radAngle) * speed;
    this.vy = -Math.sin(radAngle) * speed;
    
    this.gravity = 0.25;
    this.friction = 0.98;
    
    this.rotation = Math.random() * 360;
    this.rotationSpeed = (Math.random() - 0.5) * 8;
    this.opacity = 1;
    this.fadeSpeed = Math.random() * 0.01 + 0.008;
    
    // Particle shapes: 0 = rectangle, 1 = circle
    this.shape = Math.random() > 0.4 ? 0 : 1;
  }

  update() {
    this.vx *= this.friction;
    this.vy *= this.friction;
    this.vy += this.gravity;
    
    this.x += this.vx;
    this.y += this.vy;
    
    this.rotation += this.rotationSpeed;
    this.opacity -= this.fadeSpeed;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation * (Math.PI / 180));
    ctx.globalAlpha = Math.max(0, this.opacity);
    ctx.fillStyle = this.color;

    if (this.shape === 0) {
      // Draw rectangle
      ctx.fillRect(-this.size / 2, -this.size / 3, this.size, this.size / 1.5);
    } else {
      // Draw circle
      ctx.beginPath();
      ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function initConfetti() {
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');
  let particles = [];
  let animationFrameId = null;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles = particles.filter(p => p.opacity > 0);
    particles.forEach(p => {
      p.update();
      p.draw(ctx);
    });

    if (particles.length > 0) {
      animationFrameId = requestAnimationFrame(loop);
    } else {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  function trigger(themeHue) {
    const w = canvas.width;
    const h = canvas.height;

    // Trigger particles from both bottom corners pointing inward and upward
    const pCount = 80;
    
    // Left nozzle
    for (let i = 0; i < pCount; i++) {
      particles.push(new ConfettiParticle(w, h, 0, h, 45, 35, themeHue));
    }
    
    // Right nozzle
    for (let i = 0; i < pCount; i++) {
      particles.push(new ConfettiParticle(w, h, w, h, 135, 35, themeHue));
    }

    if (!animationFrameId) {
      loop();
    }
  }

  return { trigger };
}
