(function(){
  // ---------- Levels ----------
  const levels = [
    {den:4, num:1},
    {den:4, num:3},
    {den:3, num:2},
    {den:6, num:5},
    {den:2, num:1},
    {den:8, num:5},
    {den:5, num:3},
    {den:8, num:7},
  ];

  let levelIdx = 0;
  let shaded = 0;
  let score = 0;
  let soundOn = true;
  let solvedThisLevel = false;

  const pieSvg = document.getElementById('pieSvg');
  const addBtn = document.getElementById('addBtn');
  const removeBtn = document.getElementById('removeBtn');
  const feedback = document.getElementById('feedback');
  const levelBadge = document.getElementById('levelBadge');
  const scoreBadge = document.getElementById('scoreBadge');
  const targetNum = document.getElementById('targetNum');
  const targetDen = document.getElementById('targetDen');
  const progress = document.getElementById('progress');
  const soundToggle = document.getElementById('soundToggle');
  const card = document.getElementById('card');

  // ---------- Audio (Web Audio API, no external files) ----------
  let audioCtx = null;
  function ctx(){
    if(!audioCtx){ audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    return audioCtx;
  }
  function tone(freq, dur, type, gainVal, delay){
    if(!soundOn) return;
    const c = ctx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.value = gainVal || 0.08;
    osc.connect(gain);
    gain.connect(c.destination);
    const t0 = c.currentTime + (delay || 0);
    gain.gain.setValueAtTime(gain.gain.value, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.start(t0);
    osc.stop(t0 + dur);
  }
  function sfxAdd(){ tone(520, 0.12, 'triangle', 0.09); }
  function sfxRemove(){ tone(300, 0.12, 'triangle', 0.07); }
  function sfxCorrect(){ tone(523.25,0.15,'sine',0.09,0); tone(659.25,0.15,'sine',0.09,0.1); tone(783.99,0.25,'sine',0.09,0.2); }
  function sfxWrong(){ tone(180, 0.25, 'sawtooth', 0.05); }

  // ---------- Pie rendering ----------
  const CX = 150, CY = 150, R = 130;

  function polar(cx, cy, r, angleDeg){
    const a = (angleDeg - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }

  function sliceOrArcPath(den, i){
    if(den === 1){
      return `M ${CX} ${CY - R} A ${R} ${R} 0 1 1 ${CX - 0.01} ${CY - R} Z`;
    }
    const step = 360 / den;
    const start = i * step;
    const end = start + step;
    const p1 = polar(CX, CY, R, start);
    const p2 = polar(CX, CY, R, end);
    const large = step > 180 ? 1 : 0;
    return `M ${CX} ${CY} L ${p1.x} ${p1.y} A ${R} ${R} 0 ${large} 1 ${p2.x} ${p2.y} Z`;
  }

  function renderPie(den){
    pieSvg.innerHTML = '';
    for(let i=0;i<den;i++){
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d', sliceOrArcPath(den,i));
      path.setAttribute('class','slice');
      path.setAttribute('fill', 'var(--crust)');
      path.setAttribute('stroke', '#FFF9EE');
      path.setAttribute('stroke-width', '3');
      path.dataset.index = i;
      pieSvg.appendChild(path);
    }
  }

  function paintSlices(){
    const slices = pieSvg.querySelectorAll('.slice');
    slices.forEach((s, i) => {
      s.setAttribute('fill', i < shaded ? 'var(--berry)' : 'var(--crust)');
    });
  }

  function pulseSlice(index){
    const slices = pieSvg.querySelectorAll('.slice');
    const s = slices[index];
    if(!s) return;
    s.classList.remove('pop');
    void s.offsetWidth;
    s.classList.add('pop');
  }

  // ---------- Game flow ----------
  function currentLevel(){ return levels[levelIdx]; }

  function loadLevel(i){
    const lvl = levels[i];
    shaded = 0;
    solvedThisLevel = false;
    renderPie(lvl.den);
    paintSlices();
    targetNum.textContent = lvl.num;
    targetDen.textContent = lvl.den;
    levelBadge.textContent = `Level ${i+1} of ${levels.length}`;
    setFeedback('neutral', i === 0 ? 'Add pieces until you match the target.' : 'New pie, new target — good luck!');
    removeBtn.disabled = true;
    addBtn.disabled = false;
    renderProgress();
  }

  function renderProgress(){
    progress.innerHTML = '';
    levels.forEach((_, i) => {
      const d = document.createElement('div');
      d.className = 'dot' + (i < levelIdx ? ' done' : '') + (i === levelIdx ? ' current' : '');
      progress.appendChild(d);
    });
  }

  function setFeedback(kind, text){
    feedback.textContent = text;
    feedback.classList.remove('correct','over');
    if(kind === 'correct') feedback.classList.add('correct');
    if(kind === 'over') feedback.classList.add('over');
  }

  function checkAnswer(){
    const lvl = currentLevel();
    if(shaded === lvl.num){
      solvedThisLevel = true;
      score += 10;
      scoreBadge.textContent = `★ ${score}`;
      setFeedback('correct', `🎉 Correct! That's ${lvl.num}/${lvl.den} of the pie.`);
      sfxCorrect();
      launchConfetti();
      addBtn.disabled = true;
      removeBtn.disabled = false;
      setTimeout(() => {
        if(levelIdx < levels.length - 1){
          levelIdx++;
          loadLevel(levelIdx);
        } else {
          setFeedback('correct', `🏆 You've mastered every pie! Final score: ${score}.`);
          addBtn.disabled = true;
          removeBtn.disabled = true;
        }
      }, 1400);
    } else if(shaded > lvl.num){
      setFeedback('over', `Too many pieces! Remove one to reach ${lvl.num}/${lvl.den}.`);
      sfxWrong();
    } else {
      setFeedback('neutral', `${shaded}/${lvl.den} so far — keep going toward ${lvl.num}/${lvl.den}.`);
    }
  }

  addBtn.addEventListener('click', () => {
    const lvl = currentLevel();
    if(shaded >= lvl.den) return;
    // find first unshaded piece and shade it
    pulseSlice(shaded);
    shaded++;
    paintSlices();
    sfxAdd();
    removeBtn.disabled = shaded === 0;
    if(shaded >= lvl.den) addBtn.disabled = true;
    checkAnswer();
  });

  removeBtn.addEventListener('click', () => {
    if(shaded <= 0) return;
    // find last shaded piece and unshade it
    shaded--;
    pulseSlice(shaded);
    paintSlices();
    sfxRemove();
    addBtn.disabled = false;
    removeBtn.disabled = shaded === 0;
    if(!solvedThisLevel) checkAnswer();
    else setFeedback('neutral', 'Adjust the pieces if you want to try again.');
  });

  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? '🔊' : '🔇';
  });

  function launchConfetti(){
    const colors = ['#C8375D','#F4C15C','#3FBF8F','#3D2645'];
    for(let i=0;i<18;i++){
      const el = document.createElement('div');
      el.className = 'confetti';
      el.style.background = colors[i % colors.length];
      el.style.left = (140 + Math.random()*40) + 'px';
      el.style.top = '160px';
      card.appendChild(el);
      const dx = (Math.random()-0.5) * 220;
      const dy = -(Math.random()*160 + 60);
      const rot = Math.random()*360;
      el.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 1, offset:0.6 },
        { transform: `translate(${dx*1.2}px, ${dy+180}px) rotate(${rot*1.5}deg)`, opacity: 0 }
      ], { duration: 900 + Math.random()*400, easing:'cubic-bezier(.2,.7,.4,1)' });
      setTimeout(() => el.remove(), 1400);
    }
  }

  // ---------- Init ----------
  loadLevel(0);
})();

/* =====================================================================
   AMBIENT BACKGROUND — Three.js
   Purely decorative "sprinkles" drifting behind the game card. This does
   not touch game state or logic; it only exists to add depth/atmosphere
   and to demonstrate a lightweight Three.js integration alongside the
   2D SVG gameplay layer. Works on both desktop and mobile since it just
   fills whatever viewport it's given.
   ===================================================================== */
(function initAmbientScene(){
  if(typeof THREE === 'undefined') return; // fail silently if CDN didn't load

  const canvas = document.getElementById('bgCanvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 18;

  function resize(){
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  // A handful of small "sprinkle" spheres in the pie-shop palette, gently
  // drifting and rotating to give the background some life without
  // distracting from the actual game in front of it.
  const palette = [0xC8375D, 0xF4C15C, 0x3FBF8F, 0x3D2645];
  const sprinkles = [];
  const geo = new THREE.SphereGeometry(0.35, 12, 12);

  for(let i=0;i<26;i++){
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.16
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      (Math.random()-0.5) * 30,
      (Math.random()-0.5) * 20,
      (Math.random()-0.5) * 10
    );
    mesh.userData.speed = 0.15 + Math.random()*0.25;
    mesh.userData.driftPhase = Math.random()*Math.PI*2;
    scene.add(mesh);
    sprinkles.push(mesh);
  }

  const clock = new THREE.Clock();
  function animate(){
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    sprinkles.forEach(s => {
      s.position.y += Math.sin(t * s.userData.speed + s.userData.driftPhase) * 0.003;
      s.rotation.y += 0.002;
    });
    renderer.render(scene, camera);
  }

  // Respect reduced-motion preference: render one static frame only.
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    renderer.render(scene, camera);
  } else {
    animate();
  }
})();