// Controles táctiles de Bannerfall. Solo se activan en dispositivos táctiles.
// Los botones alimentan Input.press/release (la misma cola que el teclado, con okLock).
(function () {
  function mq(q) {
    try { return window.matchMedia(q).matches; } catch (e) { return false; }
  }
  function isTouchDevice() {
    const coarse = mq('(pointer: coarse)');
    const fine = mq('(pointer: fine)');
    const hover = mq('(hover: hover)');
    const points = navigator.maxTouchPoints || 0;
    const ontouch = 'ontouchstart' in window;
    const mobileUA = /Android|webOS|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if (coarse) return true;
    if (mobileUA && (points > 0 || ontouch)) return true;
    // Escritorio con ratón: no mostrar botones, aunque el aparato tenga pantalla táctil.
    if (fine && hover) return false;
    return (points > 0 || ontouch) && !fine;
  }

  const TouchUI = {
    enabled: false,
    portrait: false,

    insets() {
      if (!this.enabled || this.portrait) return { l: 0, r: 0, t: 0, b: 0 };
      const GAP = 8, TOP = 48;
      const measure = (id) => {
        const el = document.getElementById(id);
        if (!el || !el.classList.contains('on')) return 0;
        const r = el.getBoundingClientRect();
        return Math.ceil(r.width || 0);
      };
      const left = measure('tc-left');
      const right = Math.max(measure('tc-right'), measure('tc-pause'));
      const fs = document.getElementById('touch-fs');
      const mid = document.getElementById('tc-mid');
      let t = TOP;
      if (fs) t = Math.max(t, Math.ceil(fs.getBoundingClientRect().height) + GAP);
      if (mid && mid.classList.contains('on')) t = Math.max(t, Math.ceil(mid.getBoundingClientRect().height) + GAP);
      let l = (left || 0) + GAP, r = (right || 0) + GAP, b = GAP;
      // Si igualar márgenes no reduce el lienzo (el alto ya limita), céntralo.
      const W = 1280, H = 720;
      const s1 = Math.min((window.innerWidth - l - r) / W, (window.innerHeight - t - b) / H);
      const side = Math.max(l, r);
      const s2 = Math.min((window.innerWidth - 2 * side) / W, (window.innerHeight - t - b) / H);
      if (s2 >= s1 - 1e-6) { l = r = side; }
      return { l: l, r: r, t: t, b: b };
    },
    relayout() {
      this.updatePortrait();
      this.sync();
    },
  };
  window.TouchUI = TouchUI;
  window.__touchUI = TouchUI;

  if (!isTouchDevice()) return;

  const held = new Map(); // el -> code

  function bindHold(el, codeFn) {
    const codeOf = typeof codeFn === 'function' ? codeFn : () => codeFn;
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      const code = codeOf();
      el.dataset.ptr = String(e.pointerId);
      el.classList.add('on');
      held.set(el, code);
      Input.press(code);
      tryEnterFS();
    };
    const up = (e) => {
      if (el.dataset.ptr && String(e.pointerId) !== el.dataset.ptr) return;
      e.preventDefault();
      const code = held.get(el);
      held.delete(el);
      delete el.dataset.ptr;
      el.classList.remove('on');
      if (code) Input.release(code);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  }

  let triedFS = false;
  function tryEnterFS() {
    if (triedFS) return;
    triedFS = true;
    goFullscreen();
  }
  async function goFullscreen() {
    const el = document.documentElement;
    try {
      if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen();
    } catch (err) { /* el navegador puede bloquearlo fuera de un gesto, o no soportarlo */ }
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (err) { /* suele exigir pantalla completa; iOS y algunos Android no lo permiten */ }
    updateFSLabel();
    relayoutSoon();
  }
  function updateFSLabel() {
    const b = document.getElementById('touch-fs');
    if (!b) return;
    b.textContent = document.fullscreenElement ? 'Salir' : 'Pantalla completa';
  }

  function btn(id, label, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'tc-btn' + (cls ? ' ' + cls : '');
    b.textContent = label;
    return b;
  }

  function build() {
    const root = document.createElement('div');
    root.id = 'touch-root';

    const rot = document.createElement('div');
    rot.id = 'touch-rotate';
    rot.innerHTML = '<p class="tc-giro">Gira el móvil</p><p>Este juego se juega en horizontal</p>';
    root.appendChild(rot);

    const fs = document.createElement('button');
    fs.type = 'button';
    fs.id = 'touch-fs';
    fs.textContent = 'Pantalla completa';
    fs.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    fs.addEventListener('click', (e) => {
      e.preventDefault();
      if (document.fullscreenElement) {
        document.exitFullscreen && document.exitFullscreen();
      } else {
        triedFS = true;
        goFullscreen();
      }
    });
    root.appendChild(fs);

    const pad = document.createElement('div');
    pad.id = 'touch-pad';

    const left = document.createElement('div');
    left.id = 'tc-left';
    left.className = 'tc-cluster';
    const cap1 = document.createElement('div'); cap1.className = 'tc-cap'; cap1.id = 'tc-cap-j1'; cap1.textContent = 'J1';
    const dpad = document.createElement('div');
    dpad.className = 'tc-dpad';
    const up = btn('touch-up', '▲', 'tc-up');
    const leftB = btn('touch-left', '◀', 'tc-left');
    const rightB = btn('touch-right', '▶', 'tc-right');
    const down = btn('touch-down', '▼', 'tc-down');
    dpad.append(up, leftB, rightB, down);
    const rowL = document.createElement('div'); rowL.className = 'tc-col';
    const ok = btn('touch-ok', 'OK', 'ok wide');
    const back = btn('touch-back', 'Atrás', 'wide');
    rowL.append(back, ok);
    const rowL2 = document.createElement('div'); rowL2.className = 'tc-col';
    const spawn1 = btn('touch-j1-spawn', 'Sacar', 'ok wide');
    const charge1 = btn('touch-j1-charge', 'Carga', 'wide');
    rowL2.append(spawn1, charge1);
    left.append(cap1, dpad, rowL, rowL2);
    pad.appendChild(left);

    const right = document.createElement('div');
    right.id = 'tc-right';
    right.className = 'tc-cluster';
    const cap2 = document.createElement('div'); cap2.className = 'tc-cap'; cap2.id = 'tc-cap-j2'; cap2.textContent = 'J2';
    const dpad2 = document.createElement('div');
    dpad2.className = 'tc-dpad';
    const up2 = btn('touch-j2-up', '▲', 'tc-up');
    const left2 = btn('touch-j2-left', '◀', 'tc-left');
    const right2 = btn('touch-j2-right', '▶', 'tc-right');
    const down2 = btn('touch-j2-down', '▼', 'tc-down');
    dpad2.append(up2, left2, right2, down2);
    const rowR = document.createElement('div'); rowR.className = 'tc-col';
    const spawn2 = btn('touch-j2-spawn', 'Sacar', 'ok wide');
    const charge2 = btn('touch-j2-charge', 'Carga', 'wide');
    rowR.append(spawn2, charge2);
    right.append(cap2, dpad2, rowR);
    pad.appendChild(right);

    const mid = document.createElement('div');
    mid.id = 'tc-mid';
    mid.className = 'tc-cluster';
    const pause = btn('touch-pause', 'Pausa', 'wide');
    const atacar = btn('touch-atacar', '¡Atacar!', 'wide');
    mid.append(pause, atacar);
    pad.appendChild(mid);

    const pauseRow = document.createElement('div');
    pauseRow.id = 'tc-pause';
    pauseRow.className = 'tc-cluster';
    const resume = btn('touch-resume', 'Continuar', 'ok wide');
    const restart = btn('touch-restart', 'Reiniciar', 'wide');
    const menuB = btn('touch-menu', 'Menú', 'wide');
    const volDown = btn('touch-vol-down', '−', '');
    const volUp = btn('touch-vol-up', '+', '');
    const mute = btn('touch-mute', 'Silencio', 'wide');
    pauseRow.append(resume, restart, menuB, volDown, volUp, mute);
    pad.appendChild(pauseRow);

    root.appendChild(pad);
    document.body.appendChild(root);

    // Menú / campaña: WASD y flechas valen igual (anyAct). En VS partida/selección, J1 y J2 están separados.
    bindHold(up, () => navCode('up'));
    bindHold(down, () => navCode('down'));
    bindHold(leftB, () => navCode('left'));
    bindHold(rightB, () => navCode('right'));
    bindHold(ok, () => navCode('ok'));
    bindHold(back, 'Escape');
    bindHold(spawn1, 'Space');
    bindHold(charge1, 'KeyE');
    bindHold(up2, 'ArrowUp');
    bindHold(down2, 'ArrowDown');
    bindHold(left2, 'ArrowLeft');
    bindHold(right2, 'ArrowRight');
    bindHold(spawn2, 'Enter');
    bindHold(charge2, 'ShiftRight');
    bindHold(pause, 'Escape');
    bindHold(atacar, 'Tab');
    bindHold(resume, 'Escape');
    bindHold(restart, 'KeyR');
    bindHold(menuB, 'KeyM');
    bindHold(volDown, 'Minus');
    bindHold(volUp, 'Equal');
    bindHold(mute, 'Digit0');
  }

  function navCode(which) {
    // En menús y campaña usamos WASD/Espacio (anyAct cubre las dos manos).
    // En VS «Elige tu raza» el pad izquierdo es J1 (A/D + Espacio).
    const map = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', ok: 'Space' };
    return map[which];
  }

  function show(el, on) {
    if (!el) return;
    el.classList.toggle('on', !!on);
  }

  function snap() {
    const b = window.__bannerfall;
    if (!b) return { state: 'menu', paused: false, over: false, vs: false, camp: false };
    const g = b.game;
    const mode = g && g.mode;
    return {
      state: b.state,
      paused: !!b.paused,
      over: !!(g && g.over),
      vs: b.state === 'select' || (b.state === 'play' && mode === 'vs'),
      camp: mode === 'campaign',
      shop: b.state === 'shop',
    };
  }

  TouchUI.sync = function () {
    if (!this.enabled) return;
    updatePortrait();
    const s = snap();
    const left = document.getElementById('tc-left');
    const right = document.getElementById('tc-right');
    const mid = document.getElementById('tc-mid');
    const pauseRow = document.getElementById('tc-pause');
    const cap1 = document.getElementById('tc-cap-j1');
    const navRow = left && left.querySelector('.tc-row');
    const playRow = left && left.querySelectorAll('.tc-row')[1];
    const atacar = document.getElementById('touch-atacar');
    const pause = document.getElementById('touch-pause');
    const ok = document.getElementById('touch-ok');
    const back = document.getElementById('touch-back');
    const menuB = document.getElementById('touch-menu');
    const restart = document.getElementById('touch-restart');
    const resume = document.getElementById('touch-resume');

    const inMenuLike = s.state === 'menu' || s.state === 'cselect' || s.state === 'hub' || s.state === 'shop' || s.state === 'controls' || s.state === 'cdone';
    const inSelectVS = s.state === 'select';
    const inPlay = s.state === 'play';
    const showPauseBar = inPlay && (s.paused || s.over);
    const showPlayPads = inPlay && !s.paused && !s.over;

    show(left, inMenuLike || inSelectVS || showPlayPads || (inPlay && s.over));
    show(right, inSelectVS || (showPlayPads && s.vs));
    show(mid, inPlay || s.state === 'shop');
    show(pauseRow, showPauseBar);
    if (cap1) cap1.textContent = (inSelectVS || (s.vs && inPlay)) ? 'J1' : '';
    if (playRow) playRow.style.display = (showPlayPads || inSelectVS) ? '' : 'none';
    if (navRow) navRow.style.display = (inMenuLike || inSelectVS || s.over) ? '' : 'none';
    if (atacar) atacar.style.display = s.state === 'shop' ? '' : 'none';
    if (pause) pause.style.display = (inPlay && !s.over && !s.paused) ? '' : 'none';
    if (ok) ok.style.display = (inMenuLike || inSelectVS || s.over) ? '' : 'none';
    if (back) {
      const needBack = s.state === 'select' || s.state === 'cselect' || s.state === 'hub' || s.state === 'shop' || s.state === 'controls' || s.state === 'cdone';
      back.style.display = needBack ? '' : 'none';
    }
    if (menuB) menuB.textContent = s.camp ? 'Mapa' : 'Menú';
    if (restart) restart.style.display = (s.paused || (s.over && !s.camp) || (s.over && s.camp)) ? '' : 'none';
    if (resume) resume.style.display = s.paused && !s.over ? '' : 'none';
    applyFit();
  };

  let lastFitKey = '';
  function applyFit() {
    if (!TouchUI.enabled) return;
    const ins = TouchUI.insets();
    const key = [ins.l, ins.r, ins.t, ins.b, window.innerWidth, window.innerHeight, TouchUI.portrait ? 1 : 0].join(',');
    if (key === lastFitKey) return;
    lastFitKey = key;
    if (typeof window.fitGame === 'function') window.fitGame();
  }
  TouchUI.updatePortrait = function () {
    const port = window.innerHeight > window.innerWidth;
    TouchUI.portrait = port;
    document.documentElement.classList.toggle('touch-portrait', port);
  };
  function updatePortrait() { TouchUI.updatePortrait(); }
  function relayoutSoon() {
    TouchUI.relayout();
    requestAnimationFrame(() => TouchUI.relayout());
    setTimeout(() => TouchUI.relayout(), 50);
    setTimeout(() => TouchUI.relayout(), 200);
  }

  function guardGestures() {
    const stop = (e) => { e.preventDefault(); };
    document.addEventListener('contextmenu', stop);
    document.addEventListener('gesturestart', stop);
    document.addEventListener('gesturechange', stop);
    document.addEventListener('dblclick', stop);
    document.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
    document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  }

  TouchUI.init = function () {
    this.enabled = true;
    document.documentElement.classList.add('touch-on');
    document.body.classList.add('touch-on');
    build();
    guardGestures();
    updatePortrait();
    updateFSLabel();
    document.addEventListener('fullscreenchange', () => { updateFSLabel(); relayoutSoon(); });
    window.addEventListener('orientationchange', relayoutSoon);
    window.addEventListener('resize', () => TouchUI.relayout());
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', () => TouchUI.relayout());
      visualViewport.addEventListener('scroll', () => TouchUI.relayout());
    }
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', relayoutSoon);
    }
    this.sync();
  };

  TouchUI.init();
})();
