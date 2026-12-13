
"use strict";

const btn = document.getElementById("celebrateBtn");
const statusText = document.getElementById("status");


// ========================================
// GOOGLE APPS SCRIPT
// ========================================

const GOOGLE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzHViEqIJUA5b4yg93kgNQTmk72zs_4Y5hjJ2kQjKfM79X1Agg_Hp9Da42KhynkAPHp/exec";


// ========================================
// GPS LOCATION
// ========================================

function getGPSLocation() {

  return new Promise((resolve, reject) => {

    if (!navigator.geolocation) {
      reject(new Error("المتصفح لا يدعم تحديد الموقع."));
      return;
    }

    navigator.geolocation.getCurrentPosition(

      position => {

        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });

      },

      error => {

        const messages = {
          1: "لم تسمح بالوصول إلى موقع الجهاز.",
          2: "تعذر تحديد موقع الجهاز.",
          3: "انتهت مهلة تحديد الموقع."
        };

        reject(
          new Error(
            messages[error.code] || "تعذر تحديد الموقع."
          )
        );

      },

      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 30000
      }

    );

  });

}


// ========================================
// REVERSE GEOCODING
// تحويل الإحداثيات إلى عنوان
// ========================================

async function getReadableAddress(latitude, longitude) {

  const url =
    "https://nominatim.openstreetmap.org/reverse" +
    "?format=jsonv2" +
    "&lat=" + encodeURIComponent(latitude) +
    "&lon=" + encodeURIComponent(longitude);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("تعذر الحصول على العنوان.");
  }

  const data = await response.json();

  return data.display_name || "العنوان غير متوفر";

}


// ========================================
// SEND TO GOOGLE SHEETS
// ========================================

async function sendLocationToSheets(record) {

  const response = await fetch(GOOGLE_SCRIPT_URL, {

    method: "POST",

    mode: "no-cors",

    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },

    body: JSON.stringify(record)

  });

  // في وضع no-cors لا يستطيع المتصفح قراءة
  // استجابة Google Apps Script أو تأكيد نجاح التخزين.

  return response;

}


// ========================================
// FIREWORKS ENGINE
// ========================================

window.celebrationRunning = false;

function launchFireworks() {

  if (window.celebrationRunning) return;

  window.celebrationRunning = true;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  canvas.style.cssText = `
    position:fixed;
    inset:0;
    width:100%;
    height:100%;
    pointer-events:none;
    z-index:99999;
  `;

  document.body.appendChild(canvas);

  const colors = [
    "#ff1744",
    "#ff9100",
    "#ffea00",
    "#00e676",
    "#00e5ff",
    "#2979ff",
    "#d500f9",
    "#ff4081",
    "#ffffff"
  ];

  let w, h;
  let frame = 0;
  let particles = [];
  let rockets = [];
  let balloons = [];

  let lastTime = 0;
  let lastExplosionSound = 0;
  let animationId;

  const totalDuration = 12000;
  const maxParticles = 420;

  let finalBurstDone = false;
  let audio = null;

  // ========================================
  // SOUND ENGINE
  // ========================================

  try {

    const AudioEngine =
      window.AudioContext || window.webkitAudioContext;

    if (AudioEngine) {
      audio = new AudioEngine();
      audio.resume().catch(() => {});
    }

  } catch (error) {
    audio = null;
  }

  function playLaunchSound() {

    if (!audio || audio.state !== "running") return;

    const now = audio.currentTime;
    const duration = 0.65;

    const buffer = audio.createBuffer(
      1,
      Math.floor(audio.sampleRate * duration),
      audio.sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < data.length; i++) {

      data[i] =
        (Math.random() * 2 - 1) *
        (1 - i / data.length);

    }
 
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();

    source.buffer = buffer;

    filter.type = "lowpass";

    filter.frequency.setValueAtTime(1200, now);

    filter.frequency.exponentialRampToValueAtTime(
      160,
      now + duration
    );

    gain.gain.setValueAtTime(0.001, now);

    gain.gain.linearRampToValueAtTime(
      0.14,
      now + 0.08
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);

    source.start(now);
    source.stop(now + duration);

  }

  function playExplosionSound() {

    if (!audio || audio.state !== "running") return;

    const now = audio.currentTime;

    if (now - lastExplosionSound < 0.14) return;

    lastExplosionSound = now;

    const duration = 1.15;

    const buffer = audio.createBuffer(
      1,
      Math.floor(audio.sampleRate * duration),
      audio.sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < data.length; i++) {

      const fade = Math.exp(
        -i / (audio.sampleRate * 0.25)
      );

      data[i] =
        (Math.random() * 2 - 1) * fade;

    }

    const noise = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();

    noise.buffer = buffer;

    filter.type = "lowpass";

    filter.frequency.setValueAtTime(1100, now);

    filter.frequency.exponentialRampToValueAtTime(
      120,
      now + duration
    );

    gain.gain.setValueAtTime(0.001, now);

    gain.gain.linearRampToValueAtTime(
      0.55,
      now + 0.025
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);

    noise.start(now);
    noise.stop(now + duration);

    // الصوت العميق

    const boom = audio.createOscillator();
    const boomGain = audio.createGain();

    boom.type = "sine";

    boom.frequency.setValueAtTime(100, now);

    boom.frequency.exponentialRampToValueAtTime(
      32,
      now + 0.6
    );

    boomGain.gain.setValueAtTime(0.38, now);

    boomGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.7
    );

    boom.connect(boomGain);
    boomGain.connect(audio.destination);

    boom.start(now);
    boom.stop(now + 0.72);

  }

  function playCrackleSound() {

    if (!audio || audio.state !== "running") return;

    const now = audio.currentTime;

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = "square";

    oscillator.frequency.setValueAtTime(
      1400 + Math.random() * 1200,
      now
    );

    oscillator.frequency.exponentialRampToValueAtTime(
      350,
      now + 0.08
    );

    gain.gain.setValueAtTime(0.045, now);

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.09
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.1);

  }


  // ========================================
  // CANVAS
  // ========================================

  function resize() {

    const dpr = Math.min(
      window.devicePixelRatio || 1,
      1.5
    );

    w = window.innerWidth;
    h = window.innerHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  }

  resize();

  window.addEventListener("resize", resize);

  function color() {

    return colors[
      Math.floor(Math.random() * colors.length)
    ];

  }


  // ========================================
  // EXPLOSIONS
  // ========================================

  function burst(x, y, amount = 48) {

    playExplosionSound();

    const c = color();

    for (let i = 0; i < amount; i++) {

      if (particles.length >= maxParticles) break;

      const angle =
        Math.PI * 2 * i / amount;

      const speed =
        1.5 + Math.random() * 4.5;

      particles.push({

        x,
        y,

        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,

        life: 65 + Math.random() * 35,
        maxLife: 100,

        size: 2 + Math.random() * 3,

        color: c,
        kind: "spark"

      });

    }

    // فرقعات صغيرة

    for (let i = 0; i < 3; i++) {

      setTimeout(() => {

        if (window.celebrationRunning) {
          playCrackleSound();
        }

      }, 120 + i * 130);

    }

  }


  // ========================================
  // ROCKETS
  // ========================================

  function rocket(x) {

    playLaunchSound();

    rockets.push({

      x,

      y: h + 10,
      previousY: h + 10,

      target: h * (
        0.15 + Math.random() * 0.35
      ),

      speed: 5 + Math.random() * 2,

      color: color()

    });

  }


  // ========================================
  // CONFETTI
  // ========================================

  function confetti(amount = 100) {

    for (let i = 0; i < amount; i++) {

      if (particles.length >= maxParticles) break;

      particles.push({

        x: Math.random() * w,
        y: -20 - Math.random() * 100,

        vx: (Math.random() - 0.5) * 3,
        vy: 2 + Math.random() * 3,

        life: 180,
        maxLife: 180,

        size: 4 + Math.random() * 5,

        color: color(),

        kind: "confetti",

        rotation: Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.15

      });

    }

  }


  // ========================================
  // BALLOONS
  // ========================================

  function makeBalloons() {

    for (let i = 0; i < 12; i++) {

      balloons.push({

        x: w * (0.08 + Math.random() * 0.84),

        y: h + 60 + Math.random() * 200,

        speed: 1.2 + Math.random() * 1.3,

        size: 18 + Math.random() * 12,

        color: color(),

        sway: Math.random() * 6

      });

    }

  }

  function drawBalloon(b) {

    const x =
      b.x + Math.sin(frame * 0.025 + b.sway) * 15;

    ctx.save();

    ctx.fillStyle = b.color;

    ctx.beginPath();

    ctx.ellipse(
      x,
      b.y,
      b.size * 0.7,
      b.size,
      0,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = "#ffffff55";

    ctx.beginPath();

    ctx.ellipse(
      x - b.size * 0.2,
      b.y - b.size * 0.35,
      b.size * 0.12,
      b.size * 0.25,
      -0.4,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.strokeStyle = "#ffffffaa";
    ctx.lineWidth = 1;

    ctx.beginPath();

    ctx.moveTo(x, b.y + b.size);
    ctx.lineTo(x, b.y + b.size + 40);

    ctx.stroke();

    ctx.restore();

  }


  // ========================================
  // UPDATE PARTICLES
  // ========================================

  function updateParticles() {

    for (let i = particles.length - 1; i >= 0; i--) {

      const p = particles[i];

      p.x += p.vx;
      p.y += p.vy;

      if (p.kind === "spark") {

        p.vx *= 0.985;
        p.vy *= 0.985;
        p.vy += 0.035;

      } else {

        p.vy += 0.025;
        p.rotation += p.spin;

      }

      p.life--;

      ctx.globalAlpha = Math.max(
        0,
        p.life / p.maxLife
      );

      ctx.fillStyle = p.color;

      if (p.kind === "confetti") {

        ctx.save();

        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        ctx.fillRect(
          -p.size / 2,
          -p.size / 2,
          p.size,
          p.size * 0.65
        );

        ctx.restore();

      } else {

        ctx.beginPath();

        ctx.arc(
          p.x,
          p.y,
          p.size,
          0,
          Math.PI * 2
        );

        ctx.fill();

      }

      if (p.life <= 0 || p.y > h + 80) {
        particles.splice(i, 1);
      }

    }

    ctx.globalAlpha = 1;

  }


  // ========================================
  // UPDATE ROCKETS
  // ========================================

  function updateRockets() {

    for (let i = rockets.length - 1; i >= 0; i--) {

      const r = rockets[i];

      r.previousY = r.y;
      r.y -= r.speed;

      ctx.save();

      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;

      ctx.beginPath();

      ctx.moveTo(r.x, r.previousY);
      ctx.lineTo(r.x, r.y);

      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 1;

      ctx.beginPath();

      ctx.arc(r.x, r.y, 3, 0, Math.PI * 2);

      ctx.fill();

      ctx.restore();

      if (r.y <= r.target) {

        burst(r.x, r.y, 55);

        rockets.splice(i, 1);

      }

    }

  }


  // ========================================
  // UPDATE BALLOONS
  // ========================================

  function updateBalloons() {

    for (let i = balloons.length - 1; i >= 0; i--) {

      const b = balloons[i];

      b.y -= b.speed;

      drawBalloon(b);

      if (b.y < -100) {
        balloons.splice(i, 1);
      }

    }

  }


  // ========================================
  // MAIN ANIMATION
  // ========================================

  function animate(timestamp) {

    if (!lastTime) lastTime = timestamp;

    const delta = Math.min(
      timestamp - lastTime,
      40
    );

    lastTime = timestamp;

    frame += delta / 16.67;

    const elapsed = timestamp - startTime;

    ctx.clearRect(0, 0, w, h);

    // المرحلة الأولى

    if (elapsed < 3500 && frame < 5) {

      makeBalloons();
      confetti(100);

    }

    // المرحلة الثانية

    if (
      elapsed < 8500 &&
      Math.floor(elapsed / 420) !==
      Math.floor((elapsed - delta) / 420)
    ) {

      rocket(w * (0.12 + Math.random() * 0.76));

    }

    // المرحلة الثالثة

    if (
      elapsed > 8500 &&
      elapsed < 9800 &&
      Math.floor(elapsed / 300) !==
      Math.floor((elapsed - delta) / 300)
    ) {

      rocket(w * 0.25);
      rocket(w * 0.5);
      rocket(w * 0.75);

    }

    // الختام الكبير

    if (
      elapsed >= 9800 &&
      elapsed < 10200 &&
      !finalBurstDone
    ) {

      finalBurstDone = true;

      burst(w * 0.2, h * 0.3, 75);
      burst(w * 0.5, h * 0.22, 85);
      burst(w * 0.8, h * 0.3, 75);

      confetti(100);

    }

    updateRockets();
    updateParticles();
    updateBalloons();

    if (
      elapsed < totalDuration ||
      particles.length > 0 ||
      rockets.length > 0 ||
      balloons.length > 0
    ) {

      animationId = requestAnimationFrame(animate);

    } else {

      cancelAnimationFrame(animationId);

      window.removeEventListener("resize", resize);

      canvas.remove();

      if (audio) {
        audio.close().catch(() => {});
      }

      window.celebrationRunning = false;

    }

  }

  const startTime = performance.now();

  animationId = requestAnimationFrame(animate);

}


// ========================================
// CELEBRATION BUTTON
// ========================================

btn.addEventListener("click", async () => {

  if (btn.disabled) return;

  // تشغيل الاحتفال مرة واحدة عند الضغط

  launchFireworks();

  // لا نطلب GPS دون موافقة المستخدم

  btn.disabled = true;

  try {

    // 1. تحديد موقع GPS

    const gps = await getGPSLocation();

    const latitude = gps.latitude;
    const longitude = gps.longitude;
    const accuracy = gps.accuracy;

    // 2. تحويل الإحداثيات إلى عنوان

    let address = "العنوان غير متوفر";

    try {

      address = await getReadableAddress(
        latitude,
        longitude
      );

    } catch (error) {

      console.warn("Address error:", error);

    }

    // 5. إرسال البيانات بموافقة المستخدم

    const record = {

  consent: "yes",

  latitude: latitude,
  longitude: longitude,

  accuracy: accuracy,

  address: address,

  date: new Date().toISOString()

};

await sendLocationToSheets(record);

    statusText.textContent = "🎉 استمتع بالاحتفال!";

} catch (error) {

  console.error(error);

  statusText.textContent = "⚠️ تعذر إكمال العملية.";

} finally {

  btn.disabled = false;

}

});