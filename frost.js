(() => {
  const clips = [...document.querySelectorAll('.frost-player video')];
  const winter = document.getElementById('kr-winter-audio');
  let resume = false;
  function restore() {
    if (resume && !document.hidden && clips.every(v => v.paused) && !document.querySelector('dialog[open],.player:not([hidden])')) {
      resume = false;
      winter.play().catch(() => {});
    }
  }
  for (const clip of clips) {
    const cover = clip.nextElementSibling;
    clip.tabIndex = -1;
    const reset = () => {
      const focused = document.activeElement === clip;
      cover.hidden = false;
      clip.tabIndex = -1;
      if (focused) cover.focus({preventScroll:true});
    };
    cover.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || clip.error) return;
      e.preventDefault();
      cover.hidden = true;
      clip.tabIndex = 0;
      clip.focus({preventScroll:true});
      clip.play().catch(reset);
    });
    clip.addEventListener('ended', reset);
    clip.addEventListener('error', reset);
    clip.addEventListener('pause', restore);
  }
  document.addEventListener('play', e => {
    const current = e.target;
    if (current.muted || current.paused) return;
    if (clips.includes(current)) {
      if (document.querySelector("#player:not([hidden])")) document.getElementById("close-player")?.click();
      if (winter && !winter.paused) { resume = true; winter.pause(); }
      document.querySelectorAll('dialog video').forEach(v => v.pause());
    } else resume = false;
    clips.forEach(v => { if (v !== current) v.pause(); });
  }, true);
  const player = document.getElementById("player");
  if (player) new MutationObserver(() => {
    if (!player.hidden) { resume = false; clips.forEach(v => v.pause()); }
  }).observe(player, {attributes:true, attributeFilter:["hidden"]});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clips.forEach(v => v.pause());
    else restore();
  });
})();