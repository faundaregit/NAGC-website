// Preserve bookmarks to projects formerly hosted on Research.
if (document.body.dataset.page === 'research' && /^#(?:grant-record-\d+|preservation-funding|open-hardware-funding|open-source-community-funding|pending-proposal|grants)$/.test(location.hash)) {
  location.replace('/projects' + (location.hash === '#grants' ? '' : location.hash));
}
(() => {
  const menu = document.querySelector('.mobile-menu');
  if (menu) {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
    document.addEventListener('click', (event) => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { menu.open = false; }));
  }
  const copy = document.querySelector('[data-copy-email]');
  if (copy && navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      const status = document.querySelector('.copy-status');
      try { await navigator.clipboard.writeText(copy.dataset.copyEmail); status.textContent = 'Email address copied.'; }
      catch { status.textContent = 'Could not copy automatically. You can select the address above or use the email link.'; }
    });
  }
})();

// A small optical shift lets the membrane respond to exploration.
(() => {
  const art = document.querySelector('.living-art');
  const hero = document.querySelector('.living-hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!art || !hero) return;
  let frame;
  hero.addEventListener('pointermove', event => {
    if (motion.matches || document.body.classList.contains('effects-paused') || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const box = hero.getBoundingClientRect();
      art.style.setProperty('--drift-x', `${((event.clientX-box.left)/box.width-.5)*14}px`);
      art.style.setProperty('--drift-y', `${((event.clientY-box.top)/box.height-.5)*10}px`);
    });
  });
  hero.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    art.style.setProperty('--drift-x','0px'); art.style.setProperty('--drift-y','0px');
  });
  const observer = new IntersectionObserver(entries => {
    art.querySelector('img').style.animationPlayState = entries[0].isIntersecting && !motion.matches && !document.body.classList.contains('effects-paused') ? 'running' : 'paused';
  });
  observer.observe(hero);
})();

(() => {
  const top = document.querySelector('.back-top');
  let pending = false;
  const update = () => { if (top) top.hidden = scrollY < 700; pending = false; };
  addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(update); } }, {passive:true});
  update();
  const links = [...document.querySelectorAll('.reading-index a')];
  if (links.length) {
    let queued = false;
    const updateSection = () => {
      queued = false;
      let active = links[0];
      links.forEach(link => {
        const target = document.getElementById(link.hash.slice(1));
        if (target && target.getBoundingClientRect().top <= 160) active = link;
      });
      links.forEach(link => {
        if (link === active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };
    addEventListener('scroll', () => {
      if (!queued) { queued = true; requestAnimationFrame(updateSection); }
    }, {passive:true});
    updateSection();
  }
  let states = [];
  addEventListener('beforeprint', () => {
    states = [...document.querySelectorAll('main details')].map(node => [node,node.open]);
    states.forEach(([node]) => {node.open=true;});
  });
  addEventListener('afterprint', () => {states.forEach(([node,open]) => {node.open=open;});states=[];});
})();
(() => {
  const video = document.querySelector('.nagc-hero-video');
  const button = document.querySelector('.nagc-motion');
  if (!video || !button) return;
  const phone = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const skipAutoplay = () => phone.matches || reduced.matches || !!navigator.connection?.saveData;
  let visible = false, idle = false, manual = null;
  const update = () => {
    if (!visible || document.hidden || !(manual ?? (idle && !skipAutoplay()))) {
      video.pause(); return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.muted = true;
    video.play().catch(() => {});
  };
  button.hidden = false;
  const label = playing => { button.textContent = playing ? 'Pause video' : 'Play video'; };
  button.addEventListener('click', () => {
    manual = video.paused;
    update();
  });
  video.addEventListener('playing', () => { video.classList.add('is-playing'); label(true); });
  video.addEventListener('pause', () => label(false));
  video.addEventListener('error', () => { video.classList.remove('is-playing'); button.hidden = true; });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(video.closest('.leadership-hero'));
  document.addEventListener('visibilitychange', update);
  phone.addEventListener('change', update);
  reduced.addEventListener('change', update);
  const start = () => { idle = true; update(); };
  if ('requestIdleCallback' in window) requestIdleCallback(start, {timeout:1400});
  else setTimeout(start, 800);
})();
// Pointer light is decorative; cards remain ordinary, non-interactive content.
(() => {
 const fine=matchMedia('(hover: hover) and (pointer: fine)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('.services-light-preview .nagc-service').forEach(card=>{
  let frame=0,x=0,y=0;
  const clear=()=>{cancelAnimationFrame(frame);frame=0;card.style.removeProperty('--light-x');card.style.removeProperty('--light-y');};
  card.addEventListener('pointermove',event=>{
   if(!fine.matches||reduced.matches)return;
   const rect=card.getBoundingClientRect();x=event.clientX-rect.left;y=event.clientY-rect.top;
   if(!frame)frame=requestAnimationFrame(()=>{card.style.setProperty('--light-x',x+'px');card.style.setProperty('--light-y',y+'px');frame=0;});
  });
  card.addEventListener('pointerleave',clear);
  reduced.addEventListener('change',clear);
 });
})();
