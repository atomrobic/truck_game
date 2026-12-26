/* Highway Runner: Lorry Chase — menus, briefings, news bulletins, garage */
(function (HR) {
  'use strict';

  const $ = id => document.getElementById(id);
  const U = HR.util;
  const IDS = ['screen-title', 'screen-brief', 'screen-news', 'screen-pause', 'screen-result', 'screen-garage', 'screen-levels'];

  function show(id) {
    for (const s of IDS) $(s).classList.toggle('hidden', s !== id);
    if (id) $('hud').classList.toggle('hidden', !(id === null));
  }
  function hideAll() {
    for (const s of IDS) $(s).classList.add('hidden');
    $('hud').classList.remove('hidden');
  }

  let newsQueue = [], newsCallback = null;
  let resultData = null;
  let garageReturn = 'screen-title';

  function wire() {
    $('btn-start').addEventListener('click', () => {
      HR.audio.unlock();
      HR.game.enterFullscreen();
      showBrief(HR.game.save.unlocked - 1);
    });
    $('btn-mountain-map').addEventListener('click', () => {
      HR.audio.unlock();
      HR.game.enterFullscreen();
      hideAll();
      HR.game.startLevel(10);
    });
    $('btn-garage-title').addEventListener('click', () => { garageReturn = 'screen-title'; showGarage(); });
    $('btn-levels-title').addEventListener('click', () => showLevels());
    const cycleVeh = dir => {
      const list = HR.VEHICLE_LIST || [];
      if (!list.length) return;
      const cur = HR.game.save.vehicle || 'cab';
      let idx = list.findIndex(v => v.id === cur);
      if (idx < 0) idx = 0;
      idx = (idx + dir + list.length) % list.length;
      HR.game.save.vehicle = list[idx].id;
      U.writeSave(HR.game.save);
      HR.audio.click(820, 0.04, 0.06);
      syncVehUI();
    };
    $('btn-veh-prev').addEventListener('click', () => cycleVeh(-1));
    $('btn-veh-next').addEventListener('click', () => cycleVeh(1));
    syncVehUI();
    $('btn-fullscreen-title').addEventListener('click', () => HR.game.toggleFullscreen());
    $('btn-fullscreen').addEventListener('click', () => HR.game.toggleFullscreen());
    $('btn-fullscreen').addEventListener('pointerdown', e => e.stopPropagation());
    const syncFsLabel = () => {
      const fs = HR.game.isFullscreen();
      const tb = $('btn-fullscreen-title');
      if (tb) tb.textContent = fs ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
      const hb = $('btn-fullscreen');
      if (hb) hb.innerHTML = fs ? 'EXIT<br><span>⛶</span>' : 'FULL<br><span>⛶</span>';
    };
    document.addEventListener('fullscreenchange', syncFsLabel);
    document.addEventListener('webkitfullscreenchange', syncFsLabel);
    $('btn-go').addEventListener('click', () => { HR.game.enterFullscreen(); hideAll(); HR.game.startLevel(pendingLevel); });
    $('btn-news-next').addEventListener('click', () => {
      if (newsQueue.length) showNews(newsQueue.shift(), newsCallback);
      else { const cb = newsCallback; newsCallback = null; cb && cb(); }
    });
    $('btn-resume').addEventListener('click', () => { HR.game.togglePause(); });
    $('btn-restart').addEventListener('click', () => { hideAll(); HR.game.startLevel(HR.game.currentLevel); });
    $('btn-mute').addEventListener('click', () => {
      HR.game.save.muted = !HR.game.save.muted;
      HR.audio.setMuted(HR.game.save.muted);
      U.writeSave(HR.game.save);
      $('btn-mute').textContent = 'SOUND: ' + (HR.game.save.muted ? 'OFF' : 'ON');
    });
    $('btn-quit').addEventListener('click', () => { HR.game.state.running = false; HR.game.state.paused = false; HR.audio.setPaused(true); show('screen-title'); refreshTitle(); });
    $('btn-next-level').addEventListener('click', () => {
      const next = Math.min(HR.LEVELS.length - 1, (resultData ? resultData.level.id : 0) + 1);
      const news = HR.LEVELS[next].news;
      newsQueue = [news];
      newsCallback = () => showBrief(next);
      showNews(newsQueue.shift(), newsCallback);
    });
    $('btn-result-garage').addEventListener('click', () => { garageReturn = 'screen-result'; showGarage(); });
    $('btn-result-levels').addEventListener('click', () => showLevels());
    $('btn-result-retry').addEventListener('click', () => { hideAll(); HR.game.startLevel(HR.game.currentLevel); });
    $('btn-result-menu').addEventListener('click', () => { show('screen-title'); refreshTitle(); });
    $('btn-garage-back').addEventListener('click', () => {
      if (garageReturn === 'screen-result' && resultData) show('screen-result');
      else { show('screen-title'); refreshTitle(); }
    });
    $('btn-levels-back').addEventListener('click', () => { show('screen-title'); refreshTitle(); });
    $('btn-pause').addEventListener('pointerdown', e => e.stopPropagation());
  }

  function syncVehUI() {
    const list = HR.VEHICLE_LIST || [];
    const cur = (HR.game && HR.game.save && HR.game.save.vehicle) || 'cab';
    const item = list.find(v => v.id === cur) || list[0];
    if (item && $('veh-name')) {
      $('veh-name').textContent = item.name;
      $('veh-tag').textContent = item.tag;
    }
  }

  let pendingLevel = 0;
  function showBrief(idx) {
    pendingLevel = idx;
    const l = HR.LEVELS[idx];
    $('brief-num').textContent = idx + 1;
    $('brief-title').textContent = l.name;
    $('brief-text').textContent = l.brief;
    $('brief-stats').innerHTML = '<span>' + l.place + '</span><span>' + l.distance + ' M</span>' +
      '<span>CARGO: ' + l.cargo.toUpperCase() + '</span><span>' + (HR.PALETTES[l.env].rain ? 'MONSOON' : (HR.PALETTES[l.env].night > 0.4 ? 'NIGHT' : 'DRY')) + '</span>';
    $('btn-go').textContent = 'ROLL OUT';
    show('screen-brief');
  }

  function showNews(item, cb) {
    newsCallback = cb;
    $('news-headline').textContent = item.headline;
    $('news-story').textContent = item.story;
    $('news-ticker').textContent = item.ticker || (item.headline + '  //  PURSUIT CONTINUES  //  STAY OFF THE HIGHWAY  //');
    $('news-time').textContent = item.time || 'LIVE';
    show('screen-news');
  }

  function showPause(on) {
    if (on) { $('btn-mute').textContent = 'SOUND: ' + (HR.game.save.muted ? 'OFF' : 'ON'); show('screen-pause'); }
    else hideAll();
  }

  function showResult(data) {
    resultData = data;
    const l = data.level;
    $('result-kicker').textContent = data.failed ? 'PURSUIT ENDED' : ('LEVEL ' + (l.id + 1) + ' COMPLETE');
    $('result-title').textContent = data.failed ? (data.reason || 'BUSTED') : 'CHECKPOINT REACHED';
    $('result-stars').textContent = data.failed ? '☆☆☆☆☆' : ('★'.repeat(data.stars) + '☆'.repeat(5 - data.stars));
    $('result-details').innerHTML =
      '<div><span>Time</span><b>' + U.fmtTime(data.time) + ' / ' + U.fmtTime(l.parTime) + '</b></div>' +
      '<div><span>Coins earned</span><b>₹' + data.coins + '</b></div>' +
      '<div><span>Body damage</span><b>' + Math.round(data.damage) + '%</b></div>' +
      '<div><span>Cargo safety</span><b>' + Math.round(data.cargo) + '%</b></div>' +
      '<div><span>Fuel left</span><b>' + Math.round(data.fuel) + '%</b></div>' +
      '<div><span>Peak wanted</span><b>' + '★'.repeat(HR.game.state.police.wanted) + '</b></div>';
    const isLast = l.id >= HR.LEVELS.length - 1;
    $('btn-next-level').classList.toggle('hidden', data.failed || isLast);
    show('screen-result');
  }

  function showGarage() {
    const save = HR.game.save;
    $('garage-coins').textContent = Math.round(save.coins);
    const container = $('garage-items');
    container.innerHTML = '';
    for (const it of HR.GARAGE_ITEMS) {
      let pct, price, label, disabled = false;
      if (it.kind === 'consume') {
        pct = save.condition.fuel;
        price = Math.ceil((100 - pct) * 0.9);
        label = price <= 0 ? 'FULL' : 'FILL ₹' + price;
        disabled = price <= 0 || save.coins < price;
      } else if (it.kind === 'repair') {
        pct = save.condition[it.key];
        price = Math.ceil((100 - pct) * 1.1);
        label = price <= 0 ? 'OK' : 'REPAIR ₹' + price;
        disabled = price <= 0 || save.coins < price;
      } else {
        const lvl = save.upgrades[it.ref];
        pct = lvl / it.max * 100;
        price = 90 + lvl * 85;
        label = lvl >= it.max ? 'MAXED' : 'UPGRADE ₹' + price;
        disabled = lvl >= it.max || save.coins < price;
      }
      const div = document.createElement('div');
      div.className = 'g-item';
      div.innerHTML = '<div class="g-item-top"><span>' + it.name + '</span><span>' + Math.round(pct) + (it.kind === 'upgrade' ? '/4' : '%') + '</span></div>' +
        '<div class="g-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="g-item-desc">' + it.desc + '</div>' +
        '<button class="g-buy" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>';
      div.querySelector('button').addEventListener('click', () => buy(it));
      container.appendChild(div);
    }
    drawGarageTruck();
    show('screen-garage');
  }

  function buy(it) {
    const save = HR.game.save;
    if (it.kind === 'consume') {
      const price = Math.ceil((100 - save.condition.fuel) * 0.9);
      if (save.coins < price) return;
      save.coins -= price; save.condition.fuel = 100;
    } else if (it.kind === 'repair') {
      const price = Math.ceil((100 - save.condition[it.key]) * 1.1);
      if (save.coins < price) return;
      save.coins -= price; save.condition[it.key] = 100;
    } else {
      const lvl = save.upgrades[it.ref];
      const price = 90 + lvl * 85;
      if (lvl >= it.max || save.coins < price) return;
      save.coins -= price; save.upgrades[it.ref] = lvl + 1;
    }
    U.writeSave(save);
    HR.audio.click(880, 0.05, 0.08);
    showGarage();
  }

  function drawGarageTruck() {
    let c = $('garage-truck-art').querySelector('canvas');
    if (!c) { c = document.createElement('canvas'); c.width = 560; c.height = 190; $('garage-truck-art').appendChild(c); }
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath(); x.ellipse(280, 166, 220, 12, 0, 0, Math.PI * 2); x.fill();
    // trailer
    const g = x.createLinearGradient(80, 0, 460, 0);
    g.addColorStop(0, '#5b6b78'); g.addColorStop(.3, '#dbe5ea'); g.addColorStop(1, '#4a5965');
    x.fillStyle = g; x.fillRect(84, 52, 310, 104);
    x.fillStyle = '#e08a1e'; x.fillRect(84, 68, 310, 18);
    x.fillStyle = '#1f6f5c'; x.fillRect(84, 86, 310, 6);
    x.fillStyle = '#1a1208'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center';
    x.fillText('KERALA PORT LINE  •  CUSTOMS SEALED', 239, 81);
    x.strokeStyle = '#8c9aa5'; x.lineWidth = 2;
    for (const px of [120, 355]) { x.beginPath(); x.moveTo(px, 52); x.lineTo(px, 156); x.stroke(); }
    // cab
    const cg = x.createLinearGradient(394, 0, 502, 0);
    cg.addColorStop(0, '#b86227'); cg.addColorStop(.55, '#f2b45e'); cg.addColorStop(1, '#8e451b');
    x.fillStyle = cg; x.fillRect(394, 70, 106, 86);
    x.fillStyle = '#96c2db'; x.fillRect(449, 82, 40, 26);
    x.fillStyle = '#ffd479'; x.fillRect(396, 64, 98, 8);
    // wheels
    x.fillStyle = '#11151b';
    for (const wx of [120, 158, 340, 375, 425, 476]) {
      x.beginPath(); x.arc(wx, 158, 15, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#56626f'; x.beginPath(); x.arc(wx, 158, 6, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#11151b';
    }
    x.fillStyle = '#ff3040'; x.fillRect(84, 138, 12, 12); x.fillRect(488, 138, 12, 12);
  }

  function showLevels() {
    const save = HR.game.save;
    $('levels-coins').textContent = Math.round(save.coins);
    const grid = $('levels-grid');
    grid.innerHTML = '';
    HR.LEVELS.forEach((l, idx) => {
      const locked = idx + 1 > save.unlocked;
      const stars = save.stars[idx] || 0;
      const card = document.createElement('button');
      card.className = 'lvl-card' + (locked ? ' locked' : '') + (idx === HR.game.currentLevel ? ' active' : '');
      const weather = (HR.PALETTES[l.env].rain ? 'MONSOON' : (HR.PALETTES[l.env].night > 0.4 ? 'NIGHT' : l.env.toUpperCase()));
      card.innerHTML = '<div class="lvl-num">LEVEL ' + (idx + 1) + (locked ? ' • LOCKED' : '') + '</div>' +
        '<div class="lvl-title">' + l.name + '</div>' +
        '<div class="lvl-stars">' + ('★'.repeat(stars) + '☆'.repeat(5 - stars)) + '</div>' +
        '<div class="lvl-sub">' + weather + ' • ' + l.distance + ' m • ' + '★'.repeat(l.startWanted) + '</div>';
      if (!locked) card.addEventListener('click', () => showBrief(idx));
      grid.appendChild(card);
    });
    show('screen-levels');
  }

  function refreshTitle() {
    const save = HR.game.save;
    const anyProgress = save.unlocked > 1 || (save.stars && save.stars.length && save.stars[0]);
    $('btn-start').textContent = anyProgress ? 'CONTINUE CHASE' : 'START ENGINE';
    $('btn-garage-title').classList.toggle('hidden', !anyProgress);
  }

  HR.screens = { wire, show, hideAll, showBrief, showNews, showPause, showResult, showGarage, showLevels, refreshTitle };
})(window.HR);
