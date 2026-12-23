const nav = document.getElementById('nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > window.innerHeight - 80);
window.addEventListener('scroll', onScroll); onScroll();

// ---------- Dark / light mode ----------
const themeBtn = document.getElementById('themeToggle');
const applyTheme = theme => {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark';
  themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  themeBtn.title = dark ? 'Light mode' : 'Dark mode';
};
applyTheme(document.documentElement.dataset.theme || 'light');
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('theme', next); } catch (e) {}
});
// Follow the device setting live, unless the visitor picked a mode themselves
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
  let saved = null; try { saved = localStorage.getItem('theme'); } catch (err) {}
  if (!saved) applyTheme(e.matches ? 'dark' : 'light');
});

const menu = document.getElementById('menu');
document.getElementById('menuBtn').addEventListener('click', () => menu.classList.toggle('open'));
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.remove('open')));

// ---------- Intro screen ----------
(() => {
  const screen = document.getElementById('introScreen');
  const finishPage = () => { document.body.classList.add('loaded'); document.body.classList.remove('intro-lock'); };
  if (!screen) { finishPage(); return; }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DURATION = reduce ? 400 : 1600;           // counter run time
  const count = document.getElementById('introCount');
  const bar = document.getElementById('introBar');
  let done = false;

  const exit = () => {
    if (done) return; done = true;
    count.textContent = '100'; bar.style.width = '100%';
    screen.classList.add('fill');
    setTimeout(() => screen.classList.add('exit'), reduce ? 100 : 350);
    setTimeout(finishPage, reduce ? 300 : 800);
    setTimeout(() => { screen.remove(); document.querySelector('.intro-wipe')?.remove(); }, reduce ? 800 : 2000);
  };

  window.scrollTo(0, 0);
  requestAnimationFrame(() => screen.classList.add('play'));

  const start = performance.now();
  const tick = now => {
    if (done) return;
    const p = Math.min(1, (now - start) / DURATION);
    const eased = 1 - Math.pow(1 - p, 3);
    count.textContent = String(Math.round(eased * 100)).padStart(3, '0');
    bar.style.width = `${eased * 100}%`;
    if (p < 1) requestAnimationFrame(tick); else setTimeout(exit, 250);
  };
  requestAnimationFrame(tick);

  screen.addEventListener('click', exit); // click to skip
})();

// ---------- Scroll "pop" ----------
// Extra elements that should pop in too, plus a direction for some of them
document.querySelectorAll('.clip, .contact-card, .clips-head').forEach(el => el.classList.add('reveal'));
document.querySelectorAll('.badge, .clip').forEach(el => el.classList.add('zoom'));
document.querySelector('.about-img')?.classList.add('from-left');
document.querySelector('.about .about-img + .reveal')?.classList.add('from-right');
document.querySelectorAll('.job').forEach((el, i) => el.classList.add(i % 2 ? 'from-right' : 'from-left'));

// Elements that enter together pop one after another (stagger)
const io = new IntersectionObserver(entries => {
  entries.filter(e => e.isIntersecting).forEach((e, i) => {
    const el = e.target;
    el.style.transitionDelay = `${i * 90}ms`;
    el.classList.add('in');
    io.unobserve(el);
    // afterwards: drop the delay and hand back to the element's own hover transitions
    setTimeout(() => { el.style.transitionDelay = ''; el.classList.add('done'); }, 1000 + i * 90);
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Duplicate the tool logos so the right-to-left scroll loops seamlessly
const toolsTrack = document.querySelector('.tools-track');
if (toolsTrack) {
  const copy = toolsTrack.querySelector('.tools-list').cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  toolsTrack.appendChild(copy);
}

// Proof pop-ups (e.g. the 3M+ views chart)
document.querySelectorAll('[data-proof]').forEach(btn => {
  const modal = document.querySelector(btn.dataset.proof);
  if (!modal) return;
  btn.addEventListener('click', () => modal.showModal());
  modal.querySelector('.proof-close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); }); // click outside closes
});

// AI edit cards: silent preview on hover; click opens the shared video pop-up with sound
const videoModal = document.getElementById('videoModal');
if (videoModal) {
  const player = videoModal.querySelector('video');
  const title = videoModal.querySelector('#videoModalTitle');
  videoModal.querySelector('.proof-close').addEventListener('click', () => videoModal.close());
  videoModal.addEventListener('click', e => { if (e.target === videoModal) videoModal.close(); });
  videoModal.addEventListener('close', () => player.pause());

  document.querySelectorAll('.clip-video').forEach(card => {
    const preview = card.querySelector('.clip-preview');
    card.addEventListener('mouseenter', () => { preview.preload = 'auto'; preview.play().catch(() => {}); });
    card.addEventListener('mouseleave', () => { preview.pause(); preview.currentTime = 0; });
    card.addEventListener('click', () => {
      preview.pause();
      title.innerHTML = card.dataset.title;
      player.poster = card.dataset.poster;
      player.src = card.dataset.video;
      videoModal.showModal();
      player.play().catch(() => {});
    });
  });
}

// ---------- Featured clips on phones: auto-scrolls right → left in a loop, still swipeable ----------
document.querySelectorAll('.clips-swipe').forEach(row => {
  const cards = [...row.querySelectorAll('.clip')];
  const n = cards.length;
  // One copy of every card so the row can loop without a jump (copies are hidden on PC by CSS)
  cards.forEach(c => {
    const copy = c.cloneNode(true);
    copy.classList.add('is-clone');
    copy.setAttribute('aria-hidden', 'true');
    copy.tabIndex = -1;
    row.appendChild(copy);
  });

  const dots = document.createElement('div');
  dots.className = 'swipe-hint';
  dots.setAttribute('aria-hidden', 'true');
  dots.innerHTML = cards.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('');
  row.after(dots);

  const phone = matchMedia('(max-width: 900px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SPEED = 40;                     // pixels per second
  const loopW = () => row.querySelector('.is-clone').offsetLeft - cards[0].offsetLeft;
  const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
  let pos = 0, last = 0, pausedUntil = 0, touching = false;

  const pause = ms => { pausedUntil = performance.now() + ms; };
  row.addEventListener('pointerdown', () => { touching = true; });
  row.addEventListener('touchstart', () => { touching = true; }, { passive: true });
  const release = () => { touching = false; pos = row.scrollLeft; pause(2500); };
  row.addEventListener('touchend', release);
  row.addEventListener('pointerup', release);
  row.addEventListener('pointercancel', release);

  row.addEventListener('scroll', () => {
    const w = loopW();
    if (w > 0 && row.scrollLeft >= w) { row.scrollLeft -= w; pos = row.scrollLeft; }   // wrap around
    const i = Math.round(row.scrollLeft / step()) % n;
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
  }, { passive: true });

  const tick = now => {
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    if (phone.matches && !calm.matches && !touching && now > pausedUntil && !document.hidden) {
      const r = row.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {     // only move while it's on screen
        pos += SPEED * dt;
        const w = loopW();
        if (w > 0 && pos >= w) pos -= w;
        row.scrollLeft = pos;
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

// ---------- Section dividers draw in when their edge comes into view ----------
const edgeIO = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('seen'); edgeIO.unobserve(e.target); }
}), { rootMargin: '0px 0px -15% 0px' });
document.querySelectorAll('section, footer').forEach(s => edgeIO.observe(s));

// ---------- Certification filter buttons ----------
const filterBtns = document.querySelectorAll('.cert-filter');
const badges = [...document.querySelectorAll('.badge[data-issuer]')];
filterBtns.forEach(btn => {
  const key = btn.dataset.filter;
  btn.querySelector('span').textContent = key === 'all' ? badges.length : badges.filter(b => b.dataset.issuer === key).length;
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => { const on = b === btn; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    let i = 0;
    badges.forEach(badge => {
      const show = key === 'all' || badge.dataset.issuer === key;
      badge.classList.remove('filter-in');
      badge.classList.toggle('is-hidden', !show);
      if (show) {
        badge.classList.add('in', 'done');           // make sure the scroll-pop doesn't keep it hidden
        void badge.offsetWidth;                      // restart the pop animation
        badge.style.animationDelay = `${i++ * 45}ms`;
        badge.classList.add('filter-in');
      }
    });
  });
});

const slides = document.querySelectorAll('.slide');
let current = 0;
setInterval(() => {
  slides[current].classList.remove('active');
  current = (current + 1) % slides.length;
  slides[current].classList.add('active');
}, 3000);

document.getElementById('year').textContent = new Date().getFullYear();
