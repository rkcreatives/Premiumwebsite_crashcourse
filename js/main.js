/* Atelier Noor — homepage behaviour
   Everything below is progressive: the page reads fine without it. */

(function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- Mobile menu ---------- */
  const toggle = document.querySelector('.site-header__toggle');
  const nav = document.getElementById('site-nav');

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
  }

  if (toggle && nav) {
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  /* ---------- Hero video: still frame for reduced motion, paused off screen ---------- */
  const hero = document.querySelector('.hero');
  const heroVideo = document.querySelector('.hero__video');

  if (heroVideo && reduceMotion) {
    heroVideo.removeAttribute('autoplay');
    heroVideo.pause();
  } else if (heroVideo && hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        const playing = heroVideo.play();
        if (playing) playing.catch(() => {});
      } else {
        heroVideo.pause();
      }
    }).observe(hero);
  }

  /* ---------- Hover that only counts when the mouse really moves ----------
     Browsers also send pointer events when the page scrolls under a cursor that
     stands still. Those used to pick a step or tab while scrolling past them. */
  const cursor = { x: NaN, y: NaN };
  // Bubbling, so it runs after the handlers below have compared with the last position
  window.addEventListener('pointermove', (event) => {
    cursor.x = event.clientX;
    cursor.y = event.clientY;
  }, { passive: true });

  function onHover(element, action) {
    element.addEventListener('pointermove', (event) => {
      if (!finePointer.matches) return;
      if (event.clientX === cursor.x && event.clientY === cursor.y) return;
      action();
    });
  }

  /* ---------- The Slow Appointment: one highlighted step ---------- */
  const steps = Array.from(document.querySelectorAll('[data-step]'));

  function activateStep(step) {
    steps.forEach((item) => item.classList.toggle('is-active', item === step));
    if (step) step.classList.add('is-seen');
  }

  steps.forEach((step) => {
    onHover(step, () => {
      if (!step.classList.contains('is-active')) activateStep(step);
    });
    step.addEventListener('click', () => activateStep(step));
  });

  /* ---------- Treatments: tabs ---------- */
  const tabSets = Array.from(document.querySelectorAll('[data-tabs]')).map((body) => {
    const tabs = Array.from(body.querySelectorAll('[role="tab"]'));

    function select(tab) {
      body.classList.remove('is-waiting');
      tabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab));
      onHover(tab, () => {
        if (tab.getAttribute('aria-selected') !== 'true') select(tab);
      });
      tab.addEventListener('keydown', (event) => {
        const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!move) return;
        event.preventDefault();
        const next = tabs[(index + move + tabs.length) % tabs.length];
        select(next);
        next.focus();
      });
    });

    return { body, tabs, select };
  });

  /* ---------- Patient voices: arrows scroll the row ---------- */
  const track = document.querySelector('[data-voices-track]');
  const prev = document.querySelector('[data-voices-prev]');
  const next = document.querySelector('[data-voices-next]');

  if (track && prev && next) {
    const step = () => {
      const card = track.querySelector('.voice-card');
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
    };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max - 2;
    };
    const behavior = reduceMotion ? 'auto' : 'smooth';

    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- Mobile bar: shown once the hero has left the screen ---------- */
  const bar = document.querySelector('[data-mobile-bar]');
  const book = document.getElementById('book');

  if (bar && hero && 'IntersectionObserver' in window) {
    const seen = new Map();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => seen.set(entry.target, entry.isIntersecting));
      bar.classList.toggle('is-visible', !seen.get(hero) && !seen.get(book));
    });
    observer.observe(hero);
    if (book) observer.observe(book);
  }

  /* ==========================================================================
     Motion. Nothing above depends on it, and nothing is hidden without it.
     ========================================================================== */
  if (reduceMotion || !window.gsap || !window.ScrollTrigger) return;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const SplitText = window.SplitText;

  gsap.registerPlugin(ScrollTrigger);
  if (SplitText) gsap.registerPlugin(SplitText);
  root.classList.add('has-motion');

  const ease = 'power2.out';

  /* The two pinned blocks below add scroll length that everything under them is
     measured with, so they are created first and refreshed first (refreshPriority). */
  const mobileBar = document.querySelector('[data-mobile-bar]');
  const freeHeight = () => {
    const barShown = mobileBar && getComputedStyle(mobileBar).display !== 'none';
    return window.innerHeight - (barShown ? mobileBar.offsetHeight : 0);
  };
  const rem = () => parseFloat(getComputedStyle(root).fontSize) || 16;

  /* ---------- Prices: the tray holds still in the middle while the cards slide over each other ---------- */
  const stack = document.querySelector('[data-stack]');
  const stackCards = stack ? gsap.utils.toArray(stack.children) : [];
  // The cards that slide in are their own reveal, so their text is not faded as well
  const slidingParts = stackCards.slice(1).flatMap((card) => gsap.utils.toArray(card.querySelectorAll('[data-reveal]')));
  const skipFade = (element) => Boolean(stack) && stack.classList.contains('is-stacked') && slidingParts.includes(element);

  if (stack && stackCards.length > 1) {
    let timeline = null;
    let stacked;

    // One card, the strips of the cards behind it and the tray around it have to fit
    const fits = () => {
      const tallest = Math.max(...stackCards.map((card) => card.offsetHeight));
      const pad = parseFloat(getComputedStyle(stack).paddingTop) || 0;
      return tallest + 2 * pad + (stackCards.length - 1) * rem() + 48 <= freeHeight();
    };

    function build() {
      if (timeline) {
        timeline.scrollTrigger.kill(true);
        timeline.kill();
        timeline = null;
      }
      gsap.set(stackCards, { clearProps: 'transform' });
      stack.classList.remove('is-stacked');
      stacked = fits();
      if (!stacked) return;

      stack.classList.add('is-stacked');
      gsap.set(slidingParts, { autoAlpha: 1, y: 0 });
      gsap.set(stackCards, { transformOrigin: '50% 0%' });

      const peek = rem();
      timeline = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: stack,
          pin: true,
          refreshPriority: 2,
          start: () => 'center ' + Math.round(freeHeight() / 2) + 'px',
          // About half a window of scrolling per card, plus a moment to look at the last one
          end: () => '+=' + Math.round(window.innerHeight * 0.6 * (stackCards.length - 1) + window.innerHeight * 0.25),
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });

      stackCards.slice(1).forEach((card, index) => {
        const at = index * 1.15;
        // Up from below the tray's bottom edge to a strip lower than the card before it
        timeline.fromTo(card, { y: () => stack.clientHeight }, { y: peek * (index + 1), duration: 1 }, at);
        // The cards underneath step back a little, so the stack reads as layers
        stackCards.slice(0, index + 1).forEach((under, depth) => {
          const steps = index + 1 - depth;
          timeline.fromTo(under, { scale: 1 - 0.04 * (steps - 1) }, { scale: 1 - 0.04 * steps, duration: 1, immediateRender: false }, at);
        });
      });
      timeline.to({}, { duration: 0.35 });
    }

    build();

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (fits() === stacked) return;
        build();
        ScrollTrigger.refresh();
      }, 150);
    });
  }

  /* ---------- Treatments: the section holds still while 01, 02 and 03 pass ---------- */

  tabSets.forEach(({ body, tabs, select }) => {
    const section = body.closest('.section');
    const content = body.parentElement;
    let current = -1;
    let trigger;
    let pinned;

    const show = (index) => {
      if (index === current) return;
      current = index;
      select(tabs[index]);
    };
    const follow = (self) => {
      if (self.progress <= 0) return;
      show(Math.min(tabs.length - 1, Math.floor(self.progress * tabs.length)));
    };
    // Tabs and panel together have to fit in the window for the pin to make sense
    const fits = () => Boolean(section) && body.offsetHeight + 48 <= freeHeight();

    function build() {
      if (trigger) trigger.kill();
      pinned = fits();

      if (pinned) {
        trigger = ScrollTrigger.create({
          trigger: section,
          pin: true,
          refreshPriority: 1,
          // Heading and tabs are centred in the window. When they are taller than
          // the window, the heading scrolls out whole and only tabs and panel hold still,
          // so no line of the heading is ever cut in half.
          start: () => {
            const sectionBox = section.getBoundingClientRect();
            const contentBox = content.getBoundingClientRect();
            const bodyBox = body.getBoundingClientRect();
            const free = freeHeight();
            let top;

            if (contentBox.height + 48 <= free) {
              top = (free - contentBox.height) / 2 - (contentBox.top - sectionBox.top);
            } else {
              const header = content.firstElementChild;
              const gap = header === body ? 0 : bodyBox.top - header.getBoundingClientRect().bottom;
              top = Math.min((free - bodyBox.height) / 2, gap) - (bodyBox.top - sectionBox.top);
            }
            return 'top ' + Math.round(top) + 'px';
          },
          // A good third of a window per tab, and the same again to look at 03
          end: () => '+=' + Math.round(window.innerHeight * 1.2),
          onUpdate: follow,
          onRefresh: follow,
        });
      } else {
        // Too little room to pin: the tabs follow the scroll while the section passes
        trigger = ScrollTrigger.create({ trigger: body, start: 'top 75%', end: 'bottom 40%', onUpdate: follow, onRefresh: follow });
      }
    }

    // The first panel is held back until the block comes into view, then it opens
    body.classList.add('is-waiting');
    ScrollTrigger.create({
      trigger: body,
      start: 'top 75%',
      once: true,
      onEnter: () => { if (current < 0) show(0); },
    });
    build();

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (fits() === pinned) return;
        build();
        ScrollTrigger.refresh();
      }, 150);
    });
  });

  /* ---------- Into the treatments: the white page turns taupe ----------
     The price section and the treatments share the change, so there is no hard
     edge between them. Without motion the treatments simply stay taupe. */
  const treatments = document.querySelector('.treatments');
  const cost = document.querySelector('.cost');

  if (treatments) {
    const tokens = getComputedStyle(root);
    const page = tokens.getPropertyValue('--page').trim();
    const taupe = tokens.getPropertyValue('--taupe').trim();
    gsap.fromTo([cost, treatments].filter(Boolean), { backgroundColor: page }, {
      backgroundColor: taupe,
      ease: 'none',
      scrollTrigger: { trigger: treatments, start: 'top bottom', end: 'top 55%', scrub: true },
    });
  }

  /* ---------- Hero: plays once on load ---------- */
  const heroItems = gsap.utils.toArray('[data-hero-item]');
  const heroTitle = document.querySelector('[data-hero-title]');

  function introHero() {
    const timeline = gsap.timeline({ defaults: { ease, duration: 0.9 } });

    if (heroTitle && SplitText) {
      // Lines are masked so each one rises into place; words keep their spaces.
      const split = SplitText.create(heroTitle, { type: 'lines', mask: 'lines', linesClass: 'hero__line' });
      timeline.from(split.lines, { yPercent: 100, stagger: 0.08 }, 0.1);
    } else if (heroTitle) {
      timeline.from(heroTitle, { autoAlpha: 0, y: 24 }, 0.1);
    }

    timeline.from(heroItems, { autoAlpha: 0, y: 16, stagger: 0.08 }, 0.35);
  }

  // SplitText measures text, so both split effects wait for the fonts
  function startSplitEffects() {
    introHero();
    highlightHeadings();
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(startSplitEffects);
  } else {
    startSplitEffects();
  }

  /* ---------- Reading order: top to bottom, and left to right within a row ---------- */
  function inReadingOrder(elements) {
    const boxes = elements.map((element) => ({ element, rect: element.getBoundingClientRect() }));
    boxes.sort((a, b) => a.rect.top - b.rect.top);

    const rows = [];
    boxes.forEach((box) => {
      const row = rows[rows.length - 1];
      if (row && box.rect.top - row[0].rect.top < 24) row.push(box);
      else rows.push([box]);
    });

    return rows.flatMap((row) => row.sort((a, b) => a.rect.left - b.rect.left)).map((box) => box.element);
  }

  /* ---------- Text and elements: a fade with a small rise, one after the other ---------- */
  const fades = gsap.utils.toArray('[data-reveal]:not([data-reveal="image"])');

  // Hidden up front so nothing flashes before it fades in.
  gsap.set(fades.filter((element) => !skipFade(element)), { autoAlpha: 0, y: 24 });
  ScrollTrigger.batch(fades, {
    // clamp() keeps the last rows of the footer reachable: their start is capped at the end of the page
    start: 'clamp(top 88%)',
    once: true,
    onEnter: (batch) => {
      const items = batch.filter((element) => !skipFade(element));
      if (!items.length) return;
      gsap.to(inReadingOrder(items), {
        autoAlpha: 1,
        y: 0,
        duration: 0.8,
        ease,
        // data-reveal-delay holds text back that sits on a photo which is still opening
        stagger: (index, target) => index * 0.09 + (parseFloat(target.dataset.revealDelay) || 0),
        overwrite: true,
        clearProps: 'opacity,visibility,transform',
      });
    },
  });

  /* ---------- Photos: opened from the bottom edge to the top ---------- */
  const photoFrames = gsap.utils.toArray('[data-reveal="image"]');
  const closed = 'inset(100% 0% 0% 0%)';
  const open = 'inset(0% 0% 0% 0%)';

  photoFrames.forEach((frame) => {
    gsap.set(frame, { clipPath: closed });
    const photo = frame.querySelector('img');
    if (photo) gsap.set(photo, { scale: 1.15 });
  });

  ScrollTrigger.batch(photoFrames, {
    start: 'clamp(top 80%)',
    once: true,
    onEnter: (batch) => {
      inReadingOrder(batch).forEach((frame, index) => {
        const photo = frame.querySelector('img');
        const delay = index * 0.12;
        gsap.to(frame, { clipPath: open, duration: 1.2, ease: 'power3.inOut', delay, clearProps: 'clipPath' });
        if (photo) gsap.to(photo, { scale: 1, duration: 1.6, ease: 'power3.out', delay, clearProps: 'transform' });
      });
    },
  });

  /* ---------- Facts: the top rule is drawn left to right, the column rules top to bottom ---------- */
  gsap.utils.toArray('[data-lines]').forEach((list) => {
    const items = gsap.utils.toArray(list.children);

    gsap.set(list, { '--line-top': 0 });
    gsap.set(items, { '--line-side': 0 });
    gsap.timeline({ scrollTrigger: { trigger: list, start: 'clamp(top 85%)', once: true } })
      .to(list, { '--line-top': 1, duration: 1.1, ease: 'power2.inOut' })
      .to(items, { '--line-side': 1, duration: 0.9, ease: 'power2.inOut', stagger: 0.12 }, 0.35);
  });

  /* ---------- The Slow Appointment: 01, 02 and 03 light up as the list scrolls by ---------- */
  const stepList = document.querySelector('[data-steps]');

  if (stepList && steps.length) {
    let current = -1;
    const sync = (self) => {
      if (self.progress <= 0) return;
      const index = Math.min(steps.length - 1, Math.floor(self.progress * steps.length));
      if (index === current) return;
      current = index;
      // Steps that were passed in one jump still count as seen
      steps.slice(0, index).forEach((step) => step.classList.add('is-seen'));
      activateStep(steps[index]);
    };

    // No step is highlighted until the list is reached. Start and end use the same
    // line in the window, so the step that crosses that line is the one that lights up.
    activateStep(null);
    ScrollTrigger.create({ trigger: stepList, start: 'top 62%', end: 'bottom 62%', onUpdate: sync, onRefresh: sync });
  }

  /* ---------- Founders heading: a reading front that follows the scroll ---------- */
  function highlightHeadings() {
    if (!SplitText) return;

    gsap.utils.toArray('[data-highlight]').forEach((title) => {
      // The colours come from the heading's own context, light or dark
      const tokens = getComputedStyle(title);
      const ghost = tokens.getPropertyValue('--highlight-ghost').trim();
      const accent = tokens.getPropertyValue('--highlight-front').trim();
      // Words stay in place and keep their spaces; only their colour changes.
      const split = SplitText.create(title, { type: 'words', wordsClass: 'highlight__word' });
      // Every word settles into the heading colour, also the quieter second half
      const settled = getComputedStyle(title).color;
      const timeline = gsap.timeline({
        defaults: { ease: 'none', immediateRender: false },
        scrollTrigger: { trigger: title, start: 'top 80%', end: 'bottom 45%', scrub: 0.5 },
      });

      // Unread words are ghosted, the words at the reading front take the warm
      // accent, and what has been read settles into its own colour.
      gsap.set(split.words, { color: ghost });
      split.words.forEach((word, index) => {
        timeline
          .fromTo(word, { color: ghost }, { color: accent, duration: 1 }, index)
          .fromTo(word, { color: accent }, { color: settled, duration: 2 }, index + 2);
      });
    });
  }

  /* ---------- Figures that count up ---------- */
  gsap.utils.toArray('[data-count]').forEach((figure) => {
    const target = parseFloat(figure.textContent);
    if (!Number.isFinite(target)) return;

    const counter = { value: 0 };
    figure.textContent = '0';
    gsap.to(counter, {
      value: target,
      duration: 1.6,
      delay: 0.3,
      ease,
      scrollTrigger: { trigger: figure, start: 'clamp(top 88%)', once: true },
      onUpdate: () => { figure.textContent = String(Math.round(counter.value)); },
    });
  });

  // The stacking class changes the layout, so the trigger positions are measured again
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
