(() => {
  'use strict';

  const canvas = document.querySelector('#flight');
  const ctx = canvas.getContext('2d');
  const $ = (selector) => document.querySelector(selector);
  const sim = $('#sim');
  const hero = $('#heroCopy');
  const hud = $('#flightHud');
  const countdown = $('#countdownPanel');
  const state = {
    mode: 'menu', camera: 'wide', elapsed: 0, countdown: 5,
    steering: 0, drift: 0, altitude: 0, score: 0,
    sound: true, trailer: false, trailerTime: 0, last: 0,
    stars: [], toastTimer: 0, originalTitle: '', originalIntro: ''
  };
  let width = 0, height = 0, dpr = 1, audio = null, musicTimer = null;

  state.originalTitle = hero.querySelector('h1').innerHTML;
  state.originalIntro = hero.querySelector('.intro').textContent;

  function resize() {
    const rect = sim.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.stars = Array.from({ length: Math.max(120, Math.floor(width * height / 5000)) }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      r: Math.random() * 1.25 + .2, a: Math.random() * .7 + .15,
      p: Math.random() * 8, z: Math.random() * .9 + .1
    }));
  }
  window.addEventListener('resize', resize);
  resize();

  function glow(x, y, radius, color, alpha = 1) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(0, radius));
    gradient.addColorStop(0, color.replace('ALPHA', alpha));
    gradient.addColorStop(1, color.replace('ALPHA', 0));
    ctx.fillStyle = gradient;
    ctx.beginPath(); ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2); ctx.fill();
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#040a12'); sky.addColorStop(.5, '#0b1a29'); sky.addColorStop(1, '#172c38');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
    const nebula = ctx.createRadialGradient(width * .77, height * .43, 0, width * .77, height * .43, width * .64);
    nebula.addColorStop(0, 'rgba(42,105,129,.18)'); nebula.addColorStop(.58, 'rgba(18,51,72,.08)'); nebula.addColorStop(1, 'rgba(10,23,37,0)');
    ctx.fillStyle = nebula; ctx.fillRect(0, 0, width, height);
    for (const star of state.stars) {
      const speed = state.camera === 'onboard' ? 6 : 1;
      const x = (star.x - time * speed * star.z + width) % width;
      ctx.fillStyle = `rgba(214,237,244,${star.a * (.6 + .4 * Math.sin(time * .8 + star.p))})`;
      ctx.beginPath(); ctx.arc(x, star.y, star.r * (state.camera === 'plume' ? 1.4 : 1), 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); ctx.translate(width * .54, height * .33); ctx.rotate(-.27);
    const band = ctx.createLinearGradient(0, -height * .2, 0, height * .2);
    band.addColorStop(0, 'rgba(94,143,167,0)'); band.addColorStop(.5, 'rgba(105,159,179,.045)'); band.addColorStop(1, 'rgba(94,143,167,0)');
    ctx.fillStyle = band; ctx.fillRect(-width, -height * .22, width * 2, height * .44); ctx.restore();
  }

  function drawEarth(time, centerY) {
    const cx = width * .69, cy = centerY ?? height * (.94 + Math.min(state.elapsed / 34, 1) * .32);
    const radius = Math.max(width * .73, height * 1.02), top = cy - radius;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, radius, Math.PI, 0); ctx.closePath();
    const ocean = ctx.createLinearGradient(0, top, 0, height);
    ocean.addColorStop(0, '#497d8b'); ocean.addColorStop(.13, '#214f63'); ocean.addColorStop(.5, '#0d2939'); ocean.addColorStop(1, '#071721');
    ctx.fillStyle = ocean; ctx.fill();
    ctx.shadowColor = 'rgba(133,227,242,.8)'; ctx.shadowBlur = 19; ctx.strokeStyle = 'rgba(167,241,249,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, radius, Math.PI + .02, -.02); ctx.stroke(); ctx.shadowBlur = 0; ctx.clip();
    for (let i = 0; i < 38; i++) {
      const px = (i * 137 + time * (3 + i % 4)) % (width * 1.55) - width * .1;
      const py = top + 20 + (i * 83) % Math.max(height * .48, 1);
      ctx.strokeStyle = `rgba(188,225,220,${.025 + i % 4 * .012})`; ctx.lineWidth = 2 + i % 7;
      ctx.beginPath(); ctx.ellipse(px, py, 25 + i % 65, 4 + i % 8, -.12, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const px = width * .35 + (i * 97) % (width * .7), py = top + 70 + (i * 53) % (height * .45);
      if (Math.sin((px - cx) / radius) > -.18) glow(px, py, 15, 'rgba(255,199,126,ALPHA)', .2);
    }
    ctx.restore();
  }

  function drawPad() {
    if (state.elapsed > 13 || state.camera === 'onboard') return;
    const x = width * .70, base = height * .82;
    ctx.fillStyle = '#101c22'; ctx.beginPath(); ctx.moveTo(0, height * .83); ctx.lineTo(width * .36, height * .79); ctx.lineTo(width * .55, height * .81); ctx.lineTo(width * .71, height * .79); ctx.lineTo(width, height * .82); ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.fill();
    ctx.fillStyle = '#35464b'; ctx.fillRect(x + 40, base - 160, 8, 164); ctx.fillStyle = '#75878a'; ctx.fillRect(x + 38, base - 160, 3, 164);
    for (let i = 0; i < 9; i++) { const y = base - 151 + i * 17; ctx.fillStyle = '#53666b'; ctx.fillRect(x + 44, y, 20, 3); ctx.strokeStyle = '#44575e'; ctx.beginPath(); ctx.moveTo(x + 48, y); ctx.lineTo(x + 62, y + 16); ctx.stroke(); }
    ctx.fillStyle = '#8e9a95'; ctx.fillRect(x + 34, base - 166, 18, 7); ctx.fillStyle = '#e2a666'; ctx.fillRect(x + 48, base - 151, 4, 3);
    ctx.fillStyle = '#536165'; ctx.fillRect(x - 58, base - 13, 131, 15); ctx.fillStyle = '#899897'; ctx.fillRect(x - 48, base - 19, 89, 7);
    ctx.fillStyle = '#334449'; ctx.beginPath(); ctx.moveTo(x - 42, base); ctx.lineTo(x - 29, base - 4); ctx.lineTo(x - 19, base + 14); ctx.lineTo(x - 36, base + 14); ctx.fill();
    ctx.fillStyle = '#314247'; ctx.fillRect(x - 17, base + 2, 17, 31); ctx.fillRect(x + 24, base + 3, 13, 21);
    glow(x + 67, base - 140, 17, 'rgba(250,220,150,ALPHA)', .17); ctx.fillStyle = '#d5c18d'; ctx.fillRect(x + 61, base - 142, 3, 2);
    for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 3 ? 'rgba(176,222,210,.4)' : 'rgba(238,190,116,.8)'; ctx.fillRect((x - 250 + i * 40 + width) % width, base + 17 + i % 3 * 5, 2, 2); }
  }

  function drawExhaust(x, y, time) {
    const flicker = Math.sin(time * 13) * 4, length = state.elapsed < 2 ? 48 + Math.random() * 10 : 83 + flicker;
    ctx.save(); ctx.translate(x, y);
    const gradient = ctx.createLinearGradient(0, 0, 0, length);
    gradient.addColorStop(0, '#fff8dc'); gradient.addColorStop(.12, '#e8fff5'); gradient.addColorStop(.36, '#90f6ec'); gradient.addColorStop(.72, '#4ebddd'); gradient.addColorStop(1, 'rgba(99,170,238,0)');
    ctx.shadowColor = '#77f4e4'; ctx.shadowBlur = 16; ctx.fillStyle = gradient; ctx.beginPath();
    ctx.moveTo(-7, 0); ctx.bezierCurveTo(-8 + flicker * .08, 22, -21, length * .65, 0, length); ctx.bezierCurveTo(16, length * .69, 7 + flicker * .1, 20, 7, 0); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,242,.86)'; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(-6, 24, 0, length * .58); ctx.quadraticCurveTo(6, 22, 3, 0); ctx.fill(); ctx.restore();
  }

  function drawRocket(x, y, scale, tilt, flame, time) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(scale, scale);
    const metal = ctx.createLinearGradient(-12, 0, 12, 0);
    metal.addColorStop(0, '#839294'); metal.addColorStop(.18, '#e2e5df'); metal.addColorStop(.53, '#c8d0cd'); metal.addColorStop(.83, '#929f9f'); metal.addColorStop(1, '#59696e');
    ctx.fillStyle = '#82908f'; ctx.beginPath(); ctx.moveTo(-9, 106); ctx.lineTo(-21, 134); ctx.lineTo(-17, 139); ctx.lineTo(-4, 132); ctx.lineTo(3, 106); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 106); ctx.lineTo(21, 134); ctx.lineTo(17, 139); ctx.lineTo(4, 132); ctx.lineTo(-3, 106); ctx.fill();
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(-13, 30); ctx.quadraticCurveTo(-12, 15, 0, 0); ctx.quadraticCurveTo(12, 15, 13, 30); ctx.lineTo(12, 119); ctx.quadraticCurveTo(10, 124, 8, 126); ctx.lineTo(-8, 126); ctx.quadraticCurveTo(-12, 121, -12, 116); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(72,86,88,.72)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-11, 31); ctx.quadraticCurveTo(0, 34, 11, 31); ctx.stroke();
    for (let i = 0; i < 7; i++) { ctx.strokeStyle = `rgba(76,88,89,${.19 + i % 2 * .09})`; ctx.beginPath(); ctx.moveTo(-11, 48 + i * 10); ctx.lineTo(11, 48 + i * 10); ctx.stroke(); }
    ctx.fillStyle = '#14232b'; ctx.beginPath(); ctx.ellipse(0, 25, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#26383e'; ctx.font = 'bold 4px Arial'; ctx.textAlign = 'center'; ctx.fillText('SPACEX', 0, 70);
    ctx.fillStyle = '#e1e8df'; ctx.fillRect(-10, 113, 20, 7);
    for (let i = -1; i <= 1; i++) { ctx.fillStyle = '#364448'; ctx.beginPath(); ctx.moveTo(i * 6 - 3, 125); ctx.lineTo(i * 6 - 4, 134); ctx.lineTo(i * 6 + 4, 134); ctx.lineTo(i * 6 + 3, 125); ctx.fill(); }
    if (flame) drawExhaust(0, 135, time); ctx.restore();
  }

  function drawJellyfish(cx, cy, radius, time, strength = 1) {
    if (radius < 1) return;
    ctx.save(); ctx.translate(cx, cy); const pulse = 1 + Math.sin(time * 2.1) * .035; ctx.scale(pulse, pulse);
    const gradient = ctx.createRadialGradient(-radius * .13, -radius * .1, radius * .04, 0, 0, radius * 1.08);
    gradient.addColorStop(0, `rgba(255,255,246,${.93 * strength})`); gradient.addColorStop(.12, `rgba(191,255,236,${.94 * strength})`); gradient.addColorStop(.31, `rgba(110,238,227,${.89 * strength})`); gradient.addColorStop(.58, `rgba(77,179,222,${.65 * strength})`); gradient.addColorStop(.8, `rgba(121,112,223,${.36 * strength})`); gradient.addColorStop(1, 'rgba(90,128,229,0)');
    ctx.shadowBlur = radius * .75; ctx.shadowColor = 'rgba(93,239,233,.78)'; ctx.fillStyle = gradient; ctx.beginPath();
    ctx.moveTo(-radius, 0); ctx.bezierCurveTo(-radius * .92, -radius * .53, -radius * .47, -radius * .93, 0, -radius * .91); ctx.bezierCurveTo(radius * .5, -radius * .91, radius * .92, -radius * .52, radius, 0); ctx.bezierCurveTo(radius * .6, radius * .22, radius * .23, radius * .07, 0, radius * .13); ctx.bezierCurveTo(-radius * .27, radius * .07, -radius * .68, radius * .24, -radius, 0); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(207,255,242,${.8 * strength})`; ctx.lineWidth = Math.max(1.2, radius * .014); ctx.beginPath(); ctx.moveTo(-radius * .93, 0); ctx.bezierCurveTo(-radius * .59, radius * .23, -radius * .25, radius * .02, 0, radius * .11); ctx.bezierCurveTo(radius * .28, radius * .03, radius * .65, radius * .24, radius * .94, 0); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const startX = (i / 11 - .5) * radius * 1.45;
      const sway = Math.sin(time * 1.25 + i * 1.8) * radius * (.07 + i % 3 * .035);
      const length = radius * (.72 + .65 * ((i * 7 % 11) / 11));
      const hue = i % 3 === 0 ? '190,255,236' : i % 3 === 1 ? '118,221,255' : '202,169,255';
      ctx.beginPath(); ctx.moveTo(startX, radius * .08); ctx.bezierCurveTo(startX - sway, length * .25, startX + sway * 1.5, length * .68, startX + sway, length);
      ctx.strokeStyle = `rgba(${hue},${(.38 + i % 4 * .1) * strength})`; ctx.lineWidth = Math.max(.8, radius * (.009 + i % 2 * .004)); ctx.shadowColor = `rgba(${hue},.7)`; ctx.shadowBlur = radius * .09; ctx.stroke(); ctx.shadowBlur = 0;
      if (i % 3 === 0) { ctx.strokeStyle = `rgba(223,255,250,${.34 * strength})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(startX, radius * .08); ctx.quadraticCurveTo(startX + sway, length * .3, startX + sway * .6, length * .65); ctx.stroke(); }
    }
    glow(0, -radius * .11, radius * .42, 'rgba(237,255,243,ALPHA)', .22 * strength); ctx.restore();
  }

  function drawOnboard(time) {
    ctx.fillStyle = '#07121b'; ctx.fillRect(0, 0, width, height);
    const cx = width * .5, cy = height * .57, radius = Math.max(width * .77, height * .73);
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, width * .72, height * .64, 0, 0, Math.PI * 2); ctx.clip();
    const sky = ctx.createLinearGradient(0, 0, 0, height); sky.addColorStop(0, '#050a13'); sky.addColorStop(.55, '#0a1824'); sky.addColorStop(1, '#244a5a'); ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
    for (const star of state.stars) { const x = (star.x - time * (10 + star.z * 55) + width * 2) % width; ctx.fillStyle = `rgba(223,242,249,${star.a})`; ctx.beginPath(); ctx.arc(x, star.y * .7, star.r, 0, Math.PI * 2); ctx.fill(); }
    const earthY = height * (.84 + Math.min(state.elapsed / 45, 1) * .3), earthGradient = ctx.createLinearGradient(0, earthY - height * .2, 0, height);
    earthGradient.addColorStop(0, '#a5e1df'); earthGradient.addColorStop(.05, '#427c8f'); earthGradient.addColorStop(.38, '#153d54'); earthGradient.addColorStop(1, '#081621'); ctx.fillStyle = earthGradient;
    ctx.beginPath(); ctx.ellipse(cx, earthY, radius, height * .62, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.shadowColor = '#a7eff1'; ctx.shadowBlur = 17; ctx.strokeStyle = 'rgba(180,248,248,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, earthY, radius, height * .62, 0, Math.PI, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0; ctx.restore();
    ctx.strokeStyle = '#1b2a33'; ctx.lineWidth = Math.max(22, width * .035); ctx.beginPath(); ctx.ellipse(cx, cy, width * .72, height * .64, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(161,194,201,.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, width * .72 - 13, height * .64 - 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(195,227,229,.08)'; ctx.beginPath(); ctx.moveTo(width * .13, height * .19); ctx.quadraticCurveTo(width * .26, height * .12, width * .39, height * .16); ctx.lineTo(width * .28, height * .51); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(5,11,17,.72)'; ctx.fillRect(0, height * .88, width, height * .12); ctx.fillStyle = 'rgba(185,213,215,.7)'; ctx.font = '9px monospace'; ctx.textAlign = 'left'; ctx.fillText('STARSHIP · FLIGHT DECK', width * .07, height * .945); ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(168,243,229,.8)'; ctx.fillText(`ALT ${String(Math.floor(state.altitude)).padStart(3, '0')} KM`, width * .93, height * .945); glow(width * .5, height * .58, height * .35, 'rgba(97,199,220,ALPHA)', .045);
  }

  function render(time) {
    if (!width || !height) return;
    drawBackground(time);
    if (state.camera === 'onboard') { drawOnboard(time); return; }
    const earthY = state.camera === 'plume' && state.elapsed > 16 ? height * 1.27 : height * (.94 + Math.min(state.elapsed / 34, 1) * .32);
    drawEarth(time, earthY); if (state.camera !== 'plume' || state.elapsed < 15) drawPad();
    const flying = state.mode === 'flying' || state.mode === 'complete';
    const t = flying ? state.elapsed : 0;
    const rise = Math.min(t / 17, 1) * height * .47;
    const scale = Math.min(Math.max(height / 650, .78), 1.38);
    let rocketX = width * .705 + state.drift * (state.camera === 'wide' ? 58 : 30);
    let rocketY = height * .82 - rise - 134 * scale;
    let rocketScale = scale;
    if (state.camera === 'plume') { rocketX = width * .5 + state.drift * 25; rocketY = height * .16; rocketScale = Math.min(scale * .72, .94); }
    const tilt = state.drift * .075 + (flying ? Math.sin(t * .6) * .015 : 0);
    const flame = !flying || t < 27 || (t > 34 && t < 45);
    if (flying && t > 15) {
      const growth = Math.max(0, Math.min((t - 18) / 16, 1));
      const plumeRadius = (state.camera === 'plume' ? Math.min(width * .29, height * .34) : Math.min(width * .19, height * .25)) * growth;
      const plumeX = rocketX + Math.sin(t * .28) * (state.camera === 'plume' ? 12 : 6);
      const plumeY = rocketY + (state.camera === 'plume' ? 173 * rocketScale : 188 * rocketScale);
      if (t < 21) { ctx.save(); ctx.globalAlpha = Math.max(0, (21 - t) / 5); drawExhaust(plumeX - rocketX, plumeY - rocketY, time); ctx.restore(); }
      drawJellyfish(plumeX, plumeY, Math.max(plumeRadius, state.camera === 'plume' ? 5 : 2), time, Math.min(.18 + growth * .82, .98));
      if (t > 22 && t < 38) for (let i = 0; i < 8; i++) { const angle = time * .22 + i * Math.PI * 2 / 8; glow(plumeX + Math.cos(angle) * plumeRadius * (1.15 + .1 * Math.sin(time + i)), plumeY + Math.sin(angle) * plumeRadius * .46, plumeRadius * .12, 'rgba(119,230,244,ALPHA)', .13); }
      if (state.camera === 'plume' && t > 21) drawJellyfish(plumeX, plumeY + plumeRadius * .55, plumeRadius * .72, time + .35, .48);
    } else if (flying || state.mode === 'countdown') {
      const alpha = flying ? Math.min(t * .7, 1) : .28;
      ctx.save(); ctx.globalAlpha = alpha; glow(rocketX, rocketY + 162 * rocketScale, 70 * rocketScale, 'rgba(100,233,234,ALPHA)', .4); ctx.restore();
    }
    if (flying && t > 17 && t < 23 && state.camera === 'wide') {
      const q = Math.min((t - 17) / 6, 1); drawRocket(rocketX - 49 - q * 55, rocketY + 111 + q * 72, scale * .66, -.28, false, time); glow(rocketX - 90, rocketY + 190, 48, 'rgba(102,222,233,ALPHA)', .12);
    }
    drawRocket(rocketX, rocketY, rocketScale, tilt, flame, time);
    if (flying && t > 30 && state.camera !== 'plume') {
      for (let i = 0; i < 5; i++) { const angle = t * .11 + i * 1.26, dx = Math.cos(angle) * (width * .14 + i * 8), dy = Math.sin(angle * .8) * height * .09 - height * .05; ctx.save(); ctx.translate(rocketX + dx, rocketY + dy); ctx.rotate(angle); ctx.fillStyle = 'rgba(191,211,211,.62)'; ctx.fillRect(-3, -2, 6, 4); ctx.restore(); }
    }
  }

  function startAudio() {
    try {
      if (!audio) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audio = new AudioContext();
        const master = audio.createGain(); master.gain.value = state.sound ? .11 : 0; master.connect(audio.destination); audio.master = master;
        const bass = audio.createOscillator(), bassGain = audio.createGain(); bass.type = 'sine'; bass.frequency.value = 55; bassGain.gain.value = .14; bass.connect(bassGain); bassGain.connect(master); bass.start();
        const pad = audio.createOscillator(), padGain = audio.createGain(), filter = audio.createBiquadFilter(); pad.type = 'triangle'; pad.frequency.value = 110; filter.type = 'lowpass'; filter.frequency.value = 500; padGain.gain.value = .035; pad.connect(filter); filter.connect(padGain); padGain.connect(master); pad.start();
      }
      if (audio.state === 'suspended') audio.resume();
      if (!musicTimer) {
        const notes = [110, 164.81, 146.83, 196, 130.81, 164.81, 220, 146.83]; let note = 0;
        musicTimer = window.setInterval(() => {
          if (!audio || !state.sound || audio.state !== 'running') return;
          const oscillator = audio.createOscillator(), gain = audio.createGain(); oscillator.type = 'sine'; oscillator.frequency.value = notes[note++ % notes.length];
          gain.gain.setValueAtTime(.0001, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.04, audio.currentTime + .12); gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + 1.8); oscillator.connect(gain); gain.connect(audio.master); oscillator.start(); oscillator.stop(audio.currentTime + 1.9);
        }, 720);
      }
    } catch (_) { /* Audio is optional; the simulator remains playable when unavailable. */ }
  }

  function toggleSound() {
    state.sound = !state.sound; $('#soundButton').classList.toggle('muted', !state.sound); $('#soundLabel').textContent = state.sound ? 'SOUND ON' : 'SOUND OFF';
    if (state.sound) startAudio();
    if (audio) audio.master.gain.setTargetAtTime(state.sound ? .11 : 0, audio.currentTime, .08);
  }

  function toast(message) {
    const element = $('#toast'); element.textContent = message; element.classList.add('show');
    window.clearTimeout(state.toastTimer); state.toastTimer = window.setTimeout(() => element.classList.remove('show'), 2200);
  }

  function resetMission() {
    state.mode = 'countdown'; state.elapsed = 0; state.countdown = 5; state.drift = 0; state.steering = 0; state.altitude = 0; state.score = 0;
    hero.classList.add('is-hidden'); hud.classList.remove('is-hidden'); countdown.classList.remove('hidden');
    $('#countdownNumber').textContent = '05'; $('#phaseLabel').textContent = 'PAD 39A · GO FOR LAUNCH'; $('#missionLabel').textContent = 'LAUNCH SEQUENCE'; $('#statusText').textContent = 'T− MINUS 00:05'; $('#hudTip').textContent = 'FLIGHT DIRECTOR IS GO';
    $('#mobileSteer').classList.remove('enabled'); $('#progressFill').style.width = '0%'; $('#missionTime').textContent = 'T− 00:00';
    startAudio();
  }

  function abortMission() {
    state.mode = 'menu'; state.elapsed = 0; state.steering = 0; state.drift = 0;
    countdown.classList.add('hidden'); hero.classList.remove('is-hidden'); hud.classList.remove('is-hidden');
    $('#phaseLabel').textContent = 'PAD 39A · STANDBY'; $('#missionLabel').textContent = 'MISSION CONTROL'; $('#statusText').textContent = 'SEQUENCE ABORTED'; $('#mobileSteer').classList.remove('enabled');
    toast('LAUNCH SEQUENCE ABORTED');
  }

  function completeMission() {
    state.mode = 'complete'; hero.classList.remove('is-hidden');
    hero.querySelector('h1').innerHTML = 'ORBIT IS<br><em>YOURS.</em>';
    hero.querySelector('.intro').textContent = `Insertion complete. Flight score ${Math.round(state.score)} · your Starship is on course for orbit.`;
    $('#playButton').querySelectorAll('span')[1].textContent = 'FLY AGAIN'; $('#phaseLabel').textContent = 'ORBIT · INSERTION COMPLETE';
    $('#statusText').textContent = 'MISSION SUCCESS'; $('#hudTip').textContent = `FLIGHT SCORE ${Math.round(state.score)} · PRESS FLY AGAIN`;
    $('#mobileSteer').classList.remove('enabled'); toast('ORBIT INSERTION COMPLETE');
  }

  function updateFlight(delta) {
    if (state.mode === 'countdown') {
      state.countdown -= delta;
      const number = Math.max(0, Math.ceil(state.countdown));
      $('#countdownNumber').textContent = String(number).padStart(2, '0');
      $('#statusText').textContent = `T− MINUS 00:0${Math.min(5, number)}`;
      if (state.countdown <= 0) {
        state.mode = 'flying'; state.elapsed = 0; countdown.classList.add('hidden');
        $('#phaseLabel').textContent = 'LIFTOFF · STARSHIP IS GO'; $('#missionLabel').textContent = 'LIVE MISSION'; $('#statusText').textContent = 'LIFTOFF';
        $('#hudTip').textContent = 'STEER TO KEEP YOUR FLIGHT PATH CENTERED'; $('#mobileSteer').classList.add('enabled'); toast('LIFTOFF · LIFTOFF · LIFTOFF');
      }
    } else if (state.mode === 'flying') {
      state.elapsed += delta;
      state.drift += state.steering * delta * 1.15 - state.drift * delta * .58;
      state.drift = Math.max(-1.25, Math.min(1.25, state.drift));
      state.altitude = Math.min(408, state.elapsed * 13.6 + Math.max(0, state.elapsed - 18) * 3.9);
      const seconds = state.elapsed;
      const speed = Math.floor(360 + seconds * 168 + Math.max(0, seconds - 20) * 80);
      const phase = seconds < 4 ? 'LIFTOFF · MAX-Q APPROACH' : seconds < 13 ? 'MAX-Q · THROTTLE UP' : seconds < 20 ? 'STAGE SEPARATION' : seconds < 34 ? 'UPPER STAGE · ENGINE BURN' : seconds < 48 ? 'ORBITAL INSERTION' : 'ORBIT · FINAL CHECKS';
      $('#phaseLabel').textContent = phase; $('#missionTime').textContent = `T+ 00:${String(Math.floor(seconds)).padStart(2, '0')}`;
      $('#altitude').innerHTML = `${String(Math.floor(state.altitude)).padStart(3, '0')} <small>KM</small>`;
      $('#velocity').innerHTML = `${String(speed).padStart(4, '0')} <small>KM/H</small>`;
      $('#progressFill').style.width = `${Math.min(seconds / 54 * 100, 100)}%`;
      $('#statusText').textContent = seconds > 28 ? 'SPACE ENVIRONMENT' : 'VEHICLE NOMINAL';
      $('#hudTip').textContent = seconds > 48 ? 'TARGET ORBIT ACQUIRED' : Math.abs(state.drift) > .82 ? 'CORRECT COURSE · COUNTER-STEER' : '← →  STEER · HOLD THE CENTERLINE';
      state.score += (1 - Math.min(Math.abs(state.drift), 1)) * delta * 18;
      if (seconds >= 54) completeMission();
    }
  }

  const trailerScenes = [
    ['A NEW PERSPECTIVE', 'From the coast of Florida to the edge of our world.'],
    ['POWER, REDEFINED', 'Feel the first light of a new era in human spaceflight.'],
    ['THE WORLD BELOW', 'A living blue horizon, opening into infinite possibility.'],
    ['ORBIT IS YOURS', 'Take the controls. Find your way beyond the atmosphere.']
  ];
  function closeTrailer() { state.trailer = false; $('#trailerCard').classList.add('hidden'); $('#trailerProgress').style.width = '0%'; }
  function startTrailer() {
    if (state.mode === 'countdown' || state.mode === 'flying') { toast('TRAILER AVAILABLE AFTER FLIGHT'); return; }
    state.trailer = true; state.trailerTime = 0; $('#trailerCard').classList.remove('hidden'); startAudio();
  }
  function setCamera(camera) {
    state.camera = camera;
    document.querySelectorAll('.camera-button').forEach((button) => button.classList.toggle('active', button.dataset.camera === camera));
    toast(`${camera.toUpperCase()} CAMERA`);
  }

  $('#playButton').addEventListener('click', () => {
    if (state.mode === 'complete') {
      hero.querySelector('h1').innerHTML = state.originalTitle;
      hero.querySelector('.intro').textContent = state.originalIntro;
      $('#playButton').querySelectorAll('span')[1].textContent = 'PLAY NOW';
      hero.querySelector('.mission-facts').classList.remove('is-hidden');
    }
    closeTrailer(); resetMission();
  });
  $('#abortButton').addEventListener('click', abortMission);
  $('#soundButton').addEventListener('click', toggleSound);
  $('#trailerButton').addEventListener('click', startTrailer);
  $('#trailerClose').addEventListener('click', closeTrailer);
  $('#trailerSkip').addEventListener('click', closeTrailer);
  document.querySelectorAll('.camera-button').forEach((button) => button.addEventListener('click', () => setCamera(button.dataset.camera)));

  function steerFromEvent(event, amount) { event.preventDefault(); state.steering = amount; }
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D'].includes(event.key)) { event.preventDefault(); state.steering = event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a' ? -1 : 1; }
    if (event.key === 'Escape' && state.mode === 'countdown') abortMission();
    if (event.key === 'Escape' && state.trailer) closeTrailer();
    if (event.key.toLowerCase() === 'c') { const cameras = ['wide', 'plume', 'onboard']; setCamera(cameras[(cameras.indexOf(state.camera) + 1) % cameras.length]); }
  });
  window.addEventListener('keyup', (event) => { if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D'].includes(event.key)) state.steering = 0; });
  document.querySelectorAll('[data-steer]').forEach((button) => {
    button.addEventListener('pointerdown', (event) => { button.setPointerCapture?.(event.pointerId); steerFromEvent(event, Number(button.dataset.steer)); });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, () => { state.steering = 0; });
  });
  window.addEventListener('blur', () => { state.steering = 0; });

  function frame(timestamp) {
    const time = timestamp / 1000;
    const delta = state.last ? Math.min((timestamp - state.last) / 1000, .05) : 0;
    state.last = timestamp;
    updateFlight(delta);
    if (state.trailer) {
      state.trailerTime += delta;
      const sceneIndex = Math.min(Math.floor(state.trailerTime / 6), trailerScenes.length - 1);
      $('#trailerTitle').textContent = trailerScenes[sceneIndex][0]; $('#trailerCaption').textContent = trailerScenes[sceneIndex][1];
      $('#trailerProgress').style.width = `${Math.min(state.trailerTime / 24 * 100, 100)}%`;
      if (state.trailerTime >= 24) closeTrailer();
    }
    render(time);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
})();
