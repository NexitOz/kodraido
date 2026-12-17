
(() => {
  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let first = true;
  try { first = !sessionStorage.getItem('krWinterEntrance'); sessionStorage.setItem('krWinterEntrance','1'); } catch (_) {}
  if (first && !motion.matches) {
    root.classList.add('kr-opening');
    window.setTimeout(() => root.classList.remove('kr-opening'), 1350);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') root.classList.remove('kr-opening');
    });
  }
  const snow = document.querySelector('.kr-snow');
  if (snow && !motion.matches) {
    const n = innerWidth < 720 ? 13 : 26;
    for (let i=0;i<n;i++) {
      const flake = document.createElement('i');
      flake.style.cssText = '--x:'+(Math.random()*100).toFixed(2)+'%;--size:'+(1.6+Math.random()*3).toFixed(2)+'px;--o:'+(0.22+Math.random()*.54).toFixed(2)+';--speed:'+(10+Math.random()*16).toFixed(2)+'s;--delay:-'+(Math.random()*25).toFixed(2)+'s;--drift:'+(Math.random()*90-45).toFixed(2)+'px';
      snow.appendChild(flake);
    }
  }
  const audio = document.getElementById('kr-winter-audio');
  const controls = [...document.querySelectorAll('[data-kr-audio]')];
  let allowed = true, started = false, suspended = false;
  try { allowed = localStorage.getItem('krWinterAudio') !== 'off'; } catch (_) {}
  const sync = () => controls.forEach(button => {
    const playing = !audio.paused;
    button.setAttribute('aria-pressed',String(playing));
    button.textContent = playing ? '❚❚ Выключить напев' : '♫ Включить зимний напев';
  });
  const blockedByOther = () => !!document.querySelector('dialog[open],.player:not([hidden])');
  const play = async () => {
    if (!allowed || document.hidden || blockedByOther()) return;
    try { await audio.play(); started=true; } catch (_) {} finally { sync(); }
  };
  if (!audio || !controls.length) return;
  audio.volume = .26;
  for (const event of ['play','pause']) audio.addEventListener(event,sync);
  controls.forEach(button => button.addEventListener('click',() => {
    allowed = audio.paused;
    try { localStorage.setItem('krWinterAudio',allowed?'on':'off'); } catch (_) {}
    if (allowed) play(); else audio.pause();
    sync();
  }));
  function firstGesture(event) {
    if (event.target.closest('button,a,input,textarea,select,dialog,summary,audio,video')) return;
    document.removeEventListener('click',firstGesture);
    if (!started) play();
  }
  document.addEventListener('click',firstGesture);
  const pauseIfObscured = () => {
    root.classList.toggle('kr-tab-hidden',document.hidden);
    if (document.hidden || blockedByOther()) {
      if (!audio.paused) { suspended=true; audio.pause(); }
    } else if (suspended && allowed) { suspended=false; play(); }
  };
  document.addEventListener('visibilitychange',pauseIfObscured);
  const observer = new MutationObserver(pauseIfObscured);
  document.querySelectorAll('dialog,.player').forEach(element => observer.observe(element,{attributes:true,attributeFilter:['open','hidden']}));
  play();
})();

