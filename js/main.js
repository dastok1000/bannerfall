// Arranque, bucle principal y estados
// menu · select (VS) · cselect (raza campaña) · hub (campamento) · shop · play · controls · cdone
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  function fit() {
    const ins = (window.TouchUI && TouchUI.enabled) ? TouchUI.insets() : { l: 0, r: 0, t: 0, b: 0 };
    const wrap = document.getElementById('wrap');
    if (wrap) wrap.style.padding = (window.TouchUI && TouchUI.enabled) ? (ins.t + 'px ' + ins.r + 'px ' + ins.b + 'px ' + ins.l + 'px') : '';
    const aw = Math.max(1, window.innerWidth - ins.l - ins.r);
    const ah = Math.max(1, window.innerHeight - ins.t - ins.b);
    const s = Math.min(aw / W, ah / H);
    canvas.style.width = Math.floor(W * s) + 'px'; canvas.style.height = Math.floor(H * s) + 'px';
  }
  window.fitGame = fit;
  window.addEventListener('resize', () => { if (!(window.TouchUI && TouchUI.enabled)) fit(); });
  fit();
  // pausa automática al perder el foco (cambiar de ventana / pestaña)
  window.addEventListener('blur', () => { if (state === 'play' && !game.over && game.countdown <= 0) paused = true; });
  Input.init();
  loadSprites();
  loadArt();
  if (typeof AUDIO !== "undefined") AUDIO.load();
  Campaign.load();
  const MAP_IDS = ['plains', 'hills', 'ruins'];
  const NR = RACES.length; // 7 razas jugables (Los Velados no entran en VS/demo)
  function randRaces() { const a = Math.floor(Math.random() * NR); let b = Math.floor(Math.random() * (NR - 1)); if (b >= a) b++; return [a, b]; }
  // demo detrás del menú: IA contra IA
  function newDemo() {
    const map = MAP_IDS[Math.floor(Math.random() * 3)];
    const d = new Game(randRaces(), { mode: 'demo', map, ai: [new AI(0, 0.5), new AI(1, 0.5)] });
    d.countdown = 0; d.bg = buildBackground(d.fac, map); d.bg.mapArtVersion = ART.mapVersion || 0; return d;
  }
  function makeGame(races, opts) { const g = new Game(races, opts); g.bg = buildBackground(g.fac, g.map); g.bg.mapArtVersion = ART.mapVersion || 0; return g; }
  function vsOpts() { return { mode: 'vs', map: MAP_IDS[Math.floor(Math.random() * 3)] }; }
  function startGame(races) { game = makeGame(races, vsOpts()); state = 'play'; paused = false; FX.clear(); if (typeof AUDIO !== 'undefined') AUDIO.nextBattleTrack(); }
  function startStage(ti) {
    if (ti == null || !Campaign.attackable(ti)) { hub.msg = 'Ese territorio no limita con tus tierras'; hub.msgT = 2.5; goHub(); return; }
    Campaign.data.target = ti; Campaign.save();
    game = makeGame([Campaign.data.race, Campaign.enemyRace(ti)], Campaign.gameOpts(ti));
    state = 'play'; paused = false; FX.clear(); if (typeof AUDIO !== 'undefined') AUDIO.nextBattleTrack(); // nuevo nodo → pista nueva
  }
  // abandonar una batalla de campaña en curso (R/M con pausa) = DERROTA (tries++, sin oro) — anti-reroll (QA Kisame)
  function forfeitIfLive() {
    if (game.mode === 'campaign' && !game.over && !game.rewarded) {
      game.rewarded = true; game.result = Campaign.result(game, true); return true;
    }
    return false;
  }
  function restart() {
    forfeitIfLive();
    if (game.mode === 'campaign') { const ti = game.opts.terr; game = makeGame(game.races, Campaign.gameOpts(ti)); }
    else { const bg = game.bg; game = new Game(game.races, Object.assign({}, game.opts)); game.bg = bg; }
    paused = false;
    if (typeof AUDIO !== 'undefined') AUDIO.nextBattleTrack();
  }

  let state = 'menu', paused = false;
  const menu = { sel: 0, msg: 0, msgTxt: '', opts: [] };
  let audioCue = '';
  function cueAudio(id) {
    if (audioCue === id) return;
    audioCue = id;
    if (typeof AUDIO !== 'undefined') {
      // v3.3: menús → SOLO music_menu y SFX de combate OFF; combate → battle rotando + SFX ON
      AUDIO.setCombat(id === 'music_battle');
      if (id === 'music_menu') AUDIO.playMenuMusic();
      else if (id === 'music_battle') AUDIO.playBattleMusic();
      else AUDIO.stopMusic(true);
    }
  }
  function buildMenu() {
    const d = Campaign.data;
    const muted = typeof AUDIO !== 'undefined' && (AUDIO.muted || AUDIO.master <= 0.001);
    menu.opts = [
      { id: 'camp', icon: 'crown', label: d ? (d.done ? 'Campaña (completada)' : 'Continuar campaña') : 'Campaña (1 jugador)',
        sub: d ? `${RACES[d.race].name} · ${Campaign.ownedCount()}/${TERRS.length} territorios · capitales ${Campaign.capsTaken()}/${WIN_CAPS}${d.bossWon ? ' · ☾' : ''} · ${d.gold} oro` : 'Mapa de conquista contra 3 reinos (+ Eclipse), oro y tienda' },
      { id: 'vs', icon: 'vs', label: 'VS local 2 jugadores', sub: 'mismo teclado', subT: 'misma pantalla' },
      { id: 'mute', icon: 'settings', label: muted ? 'Sonido: silenciado' : 'Sonido: activado',
        sub: muted ? 'Pulsa para activar · se guarda en este navegador' : `Volumen ${typeof AUDIO !== 'undefined' ? AUDIO.labelVol() : '75%'} · pulsa para silenciar (se guarda)`,
        subT: muted ? 'Toca OK para activar · se guarda en este navegador' : `Volumen ${typeof AUDIO !== 'undefined' ? AUDIO.labelVol() : '75%'} · toca OK para silenciar (se guarda)` },
      { id: 'ctrl', icon: 'settings', label: 'Controles' },
    ];
  }
  buildMenu();
  const sel = { idx: [3, 1], ok: [false, false], warn: 0, go: 0, solo: false };
  const hub = { sel: 0, opts: [], msg: '', msgT: 0, confirm: 0, target: null };
  function buildHub() {
    const d = Campaign.data, tg = Campaign.targets();
    if (hub.target == null || !Campaign.attackable(hub.target)) hub.target = tg.includes(d.target) ? d.target : (tg[0] != null ? tg[0] : TIDX.home);
    hub.opts = [{ id: 'fight', label: tg.length ? '¡Atacar territorio!' : 'Todo conquistado' }, { id: 'shop', label: 'Tienda' }, { id: 'menu', label: 'Menú principal' }, { id: 'new', label: 'Nueva campaña' }];
    hub.sel = Math.min(hub.sel, hub.opts.length - 1);
  }
  // A/D: recorre los territorios atacables ordenados de arriba abajo e izquierda a derecha
  function cycleTarget(dir) {
    const tg = Campaign.targets().sort((a, b) => TERRS[a].x - TERRS[b].x || TERRS[a].y - TERRS[b].y);
    if (!tg.length) return;
    const k = tg.indexOf(hub.target);
    hub.target = tg[(k < 0 ? 0 : k + dir + tg.length) % tg.length];
  }
  function goHub() { buildHub(); state = 'hub'; paused = false; FX.clear(); cueAudio('music_menu'); }
  let game = makeGame([3, 1], vsOpts());
  let demo = newDemo();
  function demoTick() { if (demo.over || Math.abs(demo.territory) > 70 || demo.time > 90) demo = newDemo(); }

  function act(code, side) {
    const k = KEYS[side];
    for (const a of ['up', 'down', 'prev', 'next', 'spawn', 'charge']) if (k[a].includes(code)) return a;
    return null;
  }
  // en campaña / menús de un jugador valen las dos manos del teclado
  function anyAct(code) { return act(code, 0) || act(code, 1); }
  const isOK = code => ['Space', 'Enter', 'NumpadEnter'].includes(code);

  // tras cambiar de pantalla, ignorar Espacio/Enter un instante (evita que una pulsación encadene
  // fin de batalla → campamento → ¡Atacar! o menú → Continuar sin querer)
  // El bloqueo arranca al cambiar `state` (cada fotograma y tras procesar una tecla), no al
  // llegar la pulsación siguiente: si no, esa primera tecla se descartaba siempre.
  let okLock = 0, lastState = 'menu';
  function armOkLock() {
    if (state !== lastState) {
      // tras una batalla el bloqueo es más largo (spam de Espacio en resultado → mapa → ¡Atacar!)
      okLock = lastState === 'play' || lastState === 'cdone' ? 0.5 : 0.25;
      lastState = state;
    }
  }
  function handleKeys() {
    armOkLock();
    for (const code of Input.take()) {
      try {
      if (isOK(code) && okLock > 0 && state !== 'play') continue;
      if (state === 'menu') {
        const n = menu.opts.length;
        if (['KeyW', 'ArrowUp'].includes(code)) menu.sel = (menu.sel + n - 1) % n;
        if (['KeyS', 'ArrowDown'].includes(code)) menu.sel = (menu.sel + 1) % n;
        if (isOK(code)) {
          const id = menu.opts[menu.sel].id;
          if (id === 'vs') { state = 'select'; sel.solo = false; sel.ok = [false, false]; sel.go = 0; if (sel.idx[1] < 0) sel.idx[1] = 1; }
          else if (id === 'camp') {
            if (Campaign.data) goHub();
            else { state = 'cselect'; sel.solo = true; sel.ok = [false, false]; sel.go = 0; sel.idx[1] = -1; }
          } else if (id === 'mute') {
            if (typeof AUDIO !== 'undefined') { AUDIO.toggleMute(); buildMenu(); menu.msg = 1.6; menu.msgTxt = AUDIO.muted ? 'Sonido silenciado' : 'Sonido activado'; }
          } else state = 'controls';
        }
      } else if (state === 'select' || state === 'cselect') {
        if (code === 'Escape' || code === 'Backspace') { state = 'menu'; sel.idx[1] = sel.idx[1] < 0 ? 1 : sel.idx[1]; continue; }
        if (sel.go > 0) continue;
        if (state === 'cselect') {
          const a = anyAct(code); if (!a) continue;
          if (a === 'prev' || a === 'up') sel.idx[0] = (sel.idx[0] + NR - 1) % NR;
          if (a === 'next' || a === 'down') sel.idx[0] = (sel.idx[0] + 1) % NR;
          if (a === 'spawn') { sel.ok[0] = true; sel.go = 0.7; }
          continue;
        }
        for (const side of [0, 1]) {
          const a = act(code, side); if (!a) continue;
          if (a === 'charge') { sel.ok[side] = false; continue; }
          if (sel.ok[side]) continue;
          if (a === 'prev' || a === 'up') sel.idx[side] = (sel.idx[side] + NR - 1) % NR;
          if (a === 'next' || a === 'down') sel.idx[side] = (sel.idx[side] + 1) % NR;
          if (a === 'spawn') sel.ok[side] = true; // se permite espejo: los tintes _p1/_p2 distinguen bandos
        }
        if (sel.ok[0] && sel.ok[1]) sel.go = 0.9;
      } else if (state === 'hub') {
        if (code === 'Escape') { buildMenu(); state = 'menu'; continue; }
        const a = anyAct(code), n = hub.opts.length;
        if (a === 'up') { hub.sel = (hub.sel + n - 1) % n; hub.confirm = 0; }
        if (a === 'down') { hub.sel = (hub.sel + 1) % n; hub.confirm = 0; }
        if (a === 'prev') cycleTarget(-1);
        if (a === 'next') cycleTarget(1);
        if (isOK(code)) {
          const id = hub.opts[hub.sel].id;
          if (id === 'fight') { if (Campaign.targets().length) startStage(hub.target); else { hub.msg = 'No quedan territorios por conquistar'; hub.msgT = 2.5; } }
          else if (id === 'shop') { state = 'shop'; Shop.fightTarget = hub.target; Shop.row = 0; Shop.col = Campaign.data.unlocked[0] ? 1 : 0; }
          else if (id === 'menu') { buildMenu(); state = 'menu'; }
          else if (id === 'new') {
            if (hub.confirm > 0) { Campaign.reset(); hub.target = null; hub.confirm = 0; buildMenu(); state = 'cselect'; sel.solo = true; sel.ok = [false, false]; sel.go = 0; sel.idx[1] = -1; }
            else { hub.confirm = 2.5; hub.msg = TH('⚠ Se borrará el progreso: pulsa Espacio/Enter otra vez para confirmar', '⚠ Se borrará el progreso: toca OK otra vez para confirmar'); hub.msgT = 2.5; }
          }
        }
      } else if (state === 'shop') {
        if (code === 'Escape' || code === 'Backspace') { goHub(); continue; }
        const a = anyAct(code);
        if (a === 'charge' || code === 'Tab') { Shop.row = SHOP_FIGHT; continue; } // atajo a «¡Atacar!»
        if (a && a !== 'spawn') Shop.move(a);
        if (isOK(code)) {
          if (Shop.row === SHOP_FIGHT) { if (Shop.fightTarget != null && Campaign.attackable(Shop.fightTarget)) startStage(Shop.fightTarget); else goHub(); }
          else Shop.buy();
        }
      } else if (state === 'cdone') {
        if (isOK(code) || code === 'Escape') goHub();
      } else if (state === 'controls') {
        state = 'menu';
      } else if (state === 'play') {
        const camp = game.mode === 'campaign';
        if (code === 'Escape' || code === 'KeyP') { if (!game.over) paused = !paused; continue; }
        // volumen master en partida (pausa o vivo): −/= bajar/subir · 0 mute toggle
        if (typeof AUDIO !== 'undefined' && (code === 'Minus' || code === 'NumpadSubtract')) { AUDIO.nudgeMaster(-0.05); continue; }
        if (typeof AUDIO !== 'undefined' && (code === 'Equal' || code === 'NumpadAdd')) { AUDIO.nudgeMaster(0.05); continue; }
        if (typeof AUDIO !== 'undefined' && code === 'Digit0') { AUDIO.toggleMute(); continue; }
        // R solo con pausa o partida terminada (antes en VS reiniciaba en plena partida); en campaña no se repite una victoria
        if (code === 'KeyR' && (paused || (game.over && (!camp || game.winner !== 0)))) { restart(); continue; }
        if (code === 'KeyM' && (paused || game.over)) { if (camp) { const did = forfeitIfLive(); goHub(); if (did) { hub.msg = 'Abandono: cuenta como derrota (sin oro)'; hub.msgT = 3.2; } } else { buildMenu(); state = 'menu'; } paused = false; FX.clear(); continue; }
        if (game.over && isOK(code) && game.overT < 0.8) continue; // deja ver el resultado antes de salir
        if (camp && game.over && isOK(code)) { if (game.result && game.result.last) state = 'cdone'; else goHub(); continue; }
        if (paused) continue;
        if (camp) { const a = anyAct(code); if (a) game.handle(0, a); }
        else for (const side of [0, 1]) { const a = act(code, side); if (a) game.handle(side, a); }
      }
      } finally { armOkLock(); }
    }
  }

  let last = performance.now(), acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame); // primero: un frame largo no tumba el bucle
    // audio: una sola transición por estado (evita play() spam → freeze box)
    if (state === 'menu' || state === 'hub' || state === 'controls' || state === 'shop' || state === 'cselect' || state === 'select' || state === 'cdone') cueAudio('music_menu');
    else if (state === 'play') cueAudio('music_battle');

    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (typeof AUDIO !== 'undefined') { AUDIO.setCombat(state === 'play'); AUDIO.tick(dt); } // gate duro: demo de menú nunca suena
    handleKeys();
    if (window.TouchUI && TouchUI.enabled) TouchUI.sync();
    acc += dt;
    // tope de sim steps si el tab se atascó (evita while gigante tras hitch)
    let steps = 0;
    while (acc >= STEP && steps < 8) {
      steps++;
      acc -= STEP;
      if (state === 'play' && !paused) {
        game.update(STEP);
        if (game.over && game.mode === 'campaign' && !game.rewarded) { game.rewarded = true; game.result = Campaign.result(game); }
      } else if (state !== 'play') { demo.update(STEP); demoTick(); }
      menu.msg = Math.max(0, menu.msg - STEP); okLock = Math.max(0, okLock - STEP);
      sel.warn = Math.max(0, sel.warn - STEP);
      hub.msgT = Math.max(0, hub.msgT - STEP); hub.confirm = Math.max(0, hub.confirm - STEP);
      Shop.msgT = Math.max(0, Shop.msgT - STEP); Shop.flash = Math.max(0, Shop.flash - STEP);
      if (sel.go > 0) {
        sel.go -= STEP;
        if (sel.go <= 0) {
          if (state === 'select') startGame(sel.idx.slice());
          else if (state === 'cselect') { Campaign.start(sel.idx[0]); hub.target = null; buildMenu(); Shop.row = 0; Shop.col = 0; goHub(); }
        }
      }
    }
    if (acc >= STEP) acc = 0; // descarta atraso residual tras hitch
    // solo rehacer fondo si cambió arte de mapa/decor (no cada icono UI)
    const mapVer = ART.mapVersion || 0;
    if ((game.bg.mapArtVersion || 0) !== mapVer) { game.bg = buildBackground(game.fac, game.map); game.bg.mapArtVersion = mapVer; }
    if ((demo.bg.mapArtVersion || 0) !== mapVer) { demo.bg = buildBackground(demo.fac, demo.map); demo.bg.mapArtVersion = mapVer; }
    ctx.save();
    if (FX.shake > 0) ctx.translate((Math.random() - 0.5) * FX.shake, (Math.random() - 0.5) * FX.shake);
    if (state === 'play') {
      drawScene(ctx, game, game.bg);
      ctx.restore(); ctx.save();
      drawTopHUD(ctx, game);
      drawPlayerPanel(ctx, game, 0); drawPlayerPanel(ctx, game, 1);
      drawOverlay(ctx, game, paused);
    } else {
      drawScene(ctx, demo, demo.bg, { noCursor: true });
      ctx.restore(); ctx.save();
      if (state === 'menu') drawMenu(ctx, menu, demo.time);
      else if (state === 'select' || state === 'cselect') drawRaceSelect(ctx, sel, demo.time);
      else if (state === 'hub') drawHub(ctx, hub, demo.time);
      else if (state === 'shop') drawShop(ctx, demo.time);
      else if (state === 'cdone') drawCampaignDone(ctx, demo.time);
      else drawControls(ctx);
    }
    ctx.restore();
  }
  requestAnimationFrame(frame);
  window.__bannerfall = {
    get game() { return game; }, get state() { return state; }, get paused() { return paused; }, get demo() { return demo; }, sel, hub, menu,
    campaign: Campaign, shop: Shop, startStage: ti => startStage(ti), goHub: () => goHub(), art: () => Object.keys(ART.imgs).sort(), sprites: spriteStatus,
  };
})();
