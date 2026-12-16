(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const menu = document.querySelector('.mobile-menu');
  const compact = matchMedia('(max-width: 56rem)');
  document.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.querySelector('nav').addEventListener('click', () => { menu.open = false; });
  compact.addEventListener('change', () => { menu.open = false; });

  const links = document.querySelectorAll('header a[href^="#"]:not(.brand)');
  const sections = [...document.querySelectorAll('main > section')];
  const header = document.querySelector('header');
  function highlightSection() {
    const line = header.offsetHeight + 60;
    const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    const current = last ? sections.at(-1) : sections.findLast(section => section.getBoundingClientRect().top <= line);
    for (const link of links) {
      if (link.hash === '#' + current?.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  document.addEventListener('scroll', highlightSection, { passive: true });
  window.addEventListener('resize', highlightSection);
  highlightSection();

  const dialog = document.querySelector('.lightbox');
  document.querySelectorAll('[data-lightbox]').forEach(link => {
    link.addEventListener('click', event => {
      if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const image = dialog.querySelector('img');
      image.src = link.href;
      image.alt = link.querySelector('img').alt;
      dialog.querySelector('p').textContent = link.parentElement.querySelector('figcaption').innerText;
      dialog.showModal();
    });
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });

  // Illustrative projection of the eight hinges shown in report §§8.3 and 9.3.
  // These angles and screen dimensions are drawing parameters, not servo settings.
  function svg(parent, name, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }
  const arms = Array.from({ length: 8 }, (_, index) => {
    const angle = (index + .45) * Math.PI / 4;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }).sort((a, b) => a.y - b.y);
  for (const arm of arms) {
    const group = svg(byId('petals'), 'g', { 'stroke-linejoin': 'round' });
    arm.link = svg(group, 'path', { stroke: '#63737b', 'stroke-width': 5, fill: 'none' });
    arm.edge = svg(group, 'path', { fill: '#8a9eab', stroke: '#506071' });
    arm.face = svg(group, 'path', { fill: 'url(#arm)', stroke: '#8a9eab' });
    arm.hinge = svg(group, 'circle', { r: 4, fill: '#475661', stroke: '#f4f6fa', 'stroke-width': 2 });
    arm.pin = svg(group, 'circle', { r: 2, fill: '#64757e' });
  }

  let closure = 0;
  function draw(progress) {
    closure = progress;
    const tilt = (7 + progress * 65) * Math.PI / 180;
    for (const { x, y, edge, face, link, hinge, pin } of arms) {
      function project(length, width = 0) {
        const radius = 59 + length * Math.cos(tilt);
        return [
          (260 + radius * x - width * y).toFixed(2),
          (157 + .4 * (radius * y + width * x) - length * Math.sin(tilt)).toFixed(2)
        ];
      }
      const outline = [project(0, -8), project(23, -8), project(29, -11), project(100, -11),
        project(105, -7), project(105, 7), project(100, 11), project(29, 11), project(23, 8), project(0, 8)];
      const shape = 'M' + outline.join('L') + 'Z';
      face.setAttribute('d', shape);
      edge.setAttribute('d', shape);
      edge.setAttribute('transform', 'translate(0 4)');
      link.setAttribute('d', 'M' + [260 + 48 * x, 163 + 19 * y] + 'L' + project(24));
      for (const [part, length] of [[hinge, 0], [pin, 24]]) {
        const [cx, cy] = project(length);
        part.setAttribute('cx', cx);
        part.setAttribute('cy', cy);
      }
    }
  }

  const range = byId('session-progress');
  const desk = byId('at-desk');
  const away = byId('take-break');
  const play = byId('play-cycle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let present = true;
  let lastState = '';
  function render(value) {
    const amount = Math.max(0, Math.min(1, value));
    draw(amount);
    range.value = present ? Math.round(amount * 100) : 0;
    const position = amount === 0 ? 'Open' : amount === 1 ? 'Closed'
      : amount >= .45 && amount <= .55 ? 'Half-open' : amount < .5 ? 'Partly open' : 'Nearly closed';
    const duration = !present ? 'Reset' : amount === 0 ? 'Start' : amount === 1 ? 'End'
      : amount < .45 ? 'Early' : amount <= .55 ? 'Midpoint' : 'Later';
    const returning = !present && amount > 0;
    const state = duration + position;
    if (lastState === state) return;
    lastState = state;
    desk.setAttribute('aria-pressed', String(present));
    away.setAttribute('aria-pressed', String(!present));
    range.disabled = !present;
    range.setAttribute('aria-valuetext', duration + ', petals ' + position.toLowerCase());
    byId('device').setAttribute('aria-label', 'Simulated petal position, ' + position.toLowerCase());
    byId('signal').style.opacity = present ? 1 : 0;
    byId('presence-status').classList.toggle('away', !present);
    byId('presence-status').textContent = present ? 'At the desk' : 'Away';
    byId('progress-value').textContent = duration;
    byId('flow-sensor').textContent = present ? 'Detected' : 'Away';
    byId('flow-time').textContent = duration;
    byId('flow-command').textContent = !present ? 'Reset session' : amount === 0 ? 'Start session'
      : amount === 1 ? 'Hold position' : 'Update target';
    byId('flow-servo').textContent = returning ? 'Reverse' : amount === 0 ? 'Hold open'
      : amount === 1 ? 'Hold closed' : 'Drive inward';
    byId('flow-motion').textContent = returning ? 'Reopening' : position;

    const [title, description] = !present
      ? returning
        ? ['Petals reopening', 'Arduino clears the timer and reverses the servos.']
        : ['Session reset', 'The petals are open. Choose At the Desk to start again.']
      : amount === 0
        ? ['Petals open', 'The sensor detects someone at the desk. Arduino starts the timer.']
        : amount === 1
          ? ['Petals closed', 'The servos hold the arms upright until you step away.']
          : ['Petals closing', 'Arduino adjusts the servos over time. The linked arms fold inward.'];
    if (byId('state-title').textContent !== title) {
      byId('state-title').textContent = title;
      byId('state-description').textContent = description;
    }
  }

  // Playback compresses a session into seconds. The report specifies sequence only.
  const closeMs = 10000, holdMs = 1500, reopenMs = 2500;
  let frame = 0;
  let elapsed = 0;
  let playing = false;
  let paused = false;

  function stop(pause = false) {
    cancelAnimationFrame(frame);
    frame = 0;
    playing = false;
    paused = pause;
    byId('play-label').textContent = pause ? 'Resume' : 'Play';
    byId('play-icon').textContent = '▶';
  }

  function setPresence(atDesk) {
    stop();
    elapsed = 0;
    present = atDesk;
    const initial = closure;
    if (initial === 0 || reduced.matches || atDesk) {
      render(0);
      return;
    }
    const start = performance.now();
    function release(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 1250));
      render(initial * (1 - t * t * (3 - 2 * t)));
      frame = t < 1 ? requestAnimationFrame(release) : 0;
    }
    release(start);
  }

  play.addEventListener('click', () => {
    if (playing) {
      stop(true);
      return;
    }
    if (!paused) elapsed = present ? closure * closeMs : 0;
    stop();
    playing = true;
    byId('play-label').textContent = 'Pause';
    byId('play-icon').textContent = 'Ⅱ';
    const start = performance.now() - elapsed;
    function tick(now) {
      elapsed = Math.max(0, now - start);
      present = elapsed < closeMs + holdMs;
      if (present) {
        const value = Math.min(1, elapsed / closeMs);
        render(reduced.matches ? Math.floor(value * 4) / 4 : value);
      } else {
        const t = Math.min(1, (elapsed - closeMs - holdMs) / reopenMs);
        render(reduced.matches ? 0 : 1 - t * t * (3 - 2 * t));
        if (t === 1 || reduced.matches) {
          stop();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    tick(start + elapsed);
  });
  desk.addEventListener('click', () => { if (!present) setPresence(true); });
  away.addEventListener('click', () => { if (present) setPresence(false); });
  byId('reset-sim').addEventListener('click', () => setPresence(true));
  range.addEventListener('input', () => {
    stop();
    render(Number(range.value) / 100);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (playing) stop(true);
    else if (frame) {
      stop();
      render(0);
    }
  });
  render(0);
})();
