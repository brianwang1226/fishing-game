// Golden Hour Fishing — everything the player sees, painted on one canvas.
// The sky, the water and the light all follow the day clock (06:00–18:00).
import { BAITS, LOG_BUTTONS, RODS, TITLE_BUTTON, VIEW, WATER_Y } from './config.js';
import { drawFish } from './fish.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hourOf(state) { return state.clockMin / 60; }

/** Sky colours by hour: pink dawn, blue noon, orange dusk. */
function skyFor(hour) {
  const t = (hour - 6) / 12;
  if (t < 0.25) {
    return { top: '#7d6aa8', mid: '#e8a06a', low: '#f7cf9a', sun: '#ffd98a', sunY: 190 };
  }
  if (t < 0.75) {
    return { top: '#3f7fc4', mid: '#8ec3e8', low: '#cfe9f7', sun: '#fff3b0', sunY: 90 };
  }
  return { top: '#5d4a86', mid: '#e07f4e', low: '#f7b96a', sun: '#ff9d5c', sunY: 200 };
}

function fmtClock(min) {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, fill = 'rgba(12,20,28,0.82)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSky(state) {
    const sky = skyFor(hourOf(state));
    const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
    g.addColorStop(0, sky.top);
    g.addColorStop(0.55, sky.mid);
    g.addColorStop(1, sky.low);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, WATER_Y);
    // Sun.
    const sunX = 150 + (hourOf(state) - 6) * 85;
    ctx.fillStyle = sky.sun;
    ctx.beginPath();
    ctx.arc(sunX, sky.sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(sunX, sky.sunY, 46, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drift slowly.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((state.time * 6 + i * 340) % 1500) - 120;
      const cy = 52 + i * 38;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 6, 44, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far hills.
    ctx.fillStyle = 'rgba(46,74,58,0.55)';
    ctx.beginPath();
    ctx.moveTo(330, WATER_Y);
    ctx.quadraticCurveTo(640, WATER_Y - 86, 900, WATER_Y - 30);
    ctx.quadraticCurveTo(1100, WATER_Y - 70, 1280, WATER_Y - 18);
    ctx.lineTo(1280, WATER_Y);
    ctx.closePath();
    ctx.fill();
  }

  function drawWater(state) {
    const g = ctx.createLinearGradient(0, WATER_Y, 0, VIEW.height);
    g.addColorStop(0, '#2f7d9e');
    g.addColorStop(0.35, '#1d5a78');
    g.addColorStop(1, '#0d2f45');
    ctx.fillStyle = g;
    ctx.fillRect(0, WATER_Y, VIEW.width, VIEW.height - WATER_Y);
    // Light rays from the surface.
    ctx.fillStyle = 'rgba(255,244,190,0.07)';
    for (let i = 0; i < 5; i += 1) {
      const rx = 420 + i * 170 + Math.sin(state.time * 0.4 + i) * 14;
      ctx.beginPath();
      ctx.moveTo(rx, WATER_Y);
      ctx.lineTo(rx + 60, VIEW.height);
      ctx.lineTo(rx + 110, VIEW.height);
      ctx.lineTo(rx + 26, WATER_Y);
      ctx.closePath();
      ctx.fill();
    }
    // Surface shimmer.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 8) {
      const y = WATER_Y + Math.sin(x * 0.02 + state.time * 1.6) * 2.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Weeds and stones on the bottom.
    ctx.strokeStyle = 'rgba(38,110,74,0.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i += 1) {
      const wx = 400 + i * 92;
      const sway = Math.sin(state.time * 1.1 + i * 1.7) * 8;
      ctx.beginPath();
      ctx.moveTo(wx, VIEW.height);
      ctx.quadraticCurveTo(wx + sway, VIEW.height - 46, wx + sway * 1.6, VIEW.height - 78);
      ctx.stroke();
    }
    ctx.fillStyle = '#24343e';
    for (let i = 0; i < 6; i += 1) {
      const sx = 430 + i * 140;
      ctx.beginPath();
      ctx.ellipse(sx, VIEW.height - 6, 46, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPier(state) {
    // Deck planks from the left edge to the pier end.
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(0, 262, 330, 16);
    ctx.fillStyle = '#6e4f30';
    for (let x = 8; x < 330; x += 34) ctx.fillRect(x, 262, 3, 16);
    ctx.fillStyle = '#a07a4e';
    ctx.fillRect(0, 262, 330, 4);
    // Posts down into the water.
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(28, 278, 14, 120);
    ctx.fillRect(150, 278, 14, 150);
    ctx.fillRect(292, 278, 14, 170);
    // A coiled rope and a bucket on the deck.
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(96, 256, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7d8a96';
    ctx.fillRect(250, 240, 26, 22);
    ctx.fillStyle = '#5d6b76';
    ctx.fillRect(248, 238, 30, 4);
  }

  function drawAngler(state) {
    const x = state.anglerX;
    const y = 262;
    const bob = Math.sin(state.time * 2) * 1.5;
    // Legs, body, head, hat.
    ctx.fillStyle = '#3a2c22';
    ctx.fillRect(x - 9, y - 26, 7, 26);
    ctx.fillRect(x + 3, y - 26, 7, 26);
    ctx.fillStyle = '#b8452f';
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 58 + bob, 26, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(x, y - 66 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a2e';
    ctx.beginPath();
    ctx.ellipse(x, y - 74 + bob, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 9, y - 86 + bob, 18, 10);
    // Rod: from the hands out over the water, tip follows the line.
    const tip = rodTip(state);
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 44 + bob);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 44 + bob);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  }

  function rodTip(state) {
    return { x: state.anglerX + 46, y: 196 };
  }

  function lineEnd(state) {
    if (state.phase === 'fight' && state.hooked) return { x: state.hooked.x, y: state.hooked.y };
    if (state.phase === 'flying' || state.phase === 'sinking' || state.phase === 'waiting' || state.phase === 'bite') {
      return { x: state.hook.x, y: state.hook.y };
    }
    return null;
  }

  function drawLine(state) {
    const end = lineEnd(state);
    if (!end) return;
    const tip = rodTip(state);
    const fighting = state.phase === 'fight';
    const sag = fighting ? (1 - state.tension) * 46 : 26;
    const mx = (tip.x + end.x) / 2;
    const my = (tip.y + end.y) / 2 + sag;
    ctx.strokeStyle = fighting && state.tension > 0.8 ? '#ff5a4e' : 'rgba(240,240,230,0.9)';
    ctx.lineWidth = fighting ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(mx, my, end.x, end.y);
    ctx.stroke();
    // Bobber while the hook waits.
    if (state.phase === 'waiting' || state.phase === 'bite') {
      const bobY = WATER_Y + Math.sin(state.time * 2.4) * 3;
      ctx.fillStyle = '#e84a3a';
      ctx.beginPath();
      ctx.arc(state.hook.x, bobY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(state.hook.x - 7, bobY - 2, 14, 3);
    }
    // The hook itself, a small glint under the water.
    if (state.phase === 'sinking' || state.phase === 'waiting') {
      ctx.strokeStyle = '#d8d8d8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.hook.x, state.hook.y, 5, 0.3, Math.PI * 1.2);
      ctx.stroke();
    }
    // A bite reads in the frame: a ring and a splash where the fish struck.
    if (state.phase === 'bite') {
      const r = 12 + (0.95 - state.biteT) * 40;
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 1 - r / 60)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(state.hook.x, WATER_Y, r, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, 'BITE!', state.hook.x, WATER_Y - 46, 30, '#ffd94d', 'center', '800');
    }
  }

  function drawHud(state) {
    panel(ctx, 12, 12, 300, 54, 'rgba(12,20,28,0.72)');
    text(ctx, `Day ${state.day}  ${fmtClock(state.clockMin)}`, 26, 34, 20);
    panel(ctx, 968, 12, 300, 54, 'rgba(12,20,28,0.72)');
    text(ctx, `Coins ${state.coins}   Caught ${state.creel.length}   Today $${state.dayValue}`, 1256, 34, 18, '#fff', 'right');
    if (state.message && state.messageT > 0) {
      text(ctx, state.message, 640, 100, 22, '#fff', 'center');
    }
  }

  function drawPower(state) {
    if (!state.charging) return;
    panel(ctx, 440, 640, 400, 26, 'rgba(12,20,28,0.75)');
    ctx.fillStyle = state.power > 0.85 ? '#ff9d5c' : '#7ec850';
    ctx.fillRect(448, 646, 384 * state.power, 14);
    text(ctx, 'Hold to charge the cast — release to throw', 640, 630, 16, '#fff', 'center');
  }

  function drawTension(state) {
    if (state.phase !== 'fight') return;
    const w = 420;
    const x = 640 - w / 2;
    const y = 640;
    panel(ctx, x - 8, y - 8, w + 16, 44, 'rgba(12,20,28,0.78)');
    // Green zone, red edges.
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(x, y, w, 26);
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(x + w * 0.2, y, w * 0.6, 26);
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(x + w * 0.12, y, w * 0.08, 26);
    ctx.fillRect(x + w * 0.8, y, w * 0.08, 26);
    // The needle.
    const nx = x + w * state.tension;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(nx, y - 4);
    ctx.lineTo(nx - 7, y - 16);
    ctx.lineTo(nx + 7, y - 16);
    ctx.closePath();
    ctx.fill();
    text(ctx, 'Hold to reel — keep the needle green', 640, y + 44, 15, '#fff', 'center');
    text(ctx, `${state.hooked.species.name}  ·  ${Math.max(0, Math.round(state.distance))} m out`, 640, y - 24, 18, '#ffd94d', 'center', '700');
  }

  function drawCatchCard(state) {
    const c = state.catchCard;
    if (!c || state.phase !== 'caught') return;
    panel(ctx, 440, 220, 400, 190);
    text(ctx, 'CAUGHT!', 640, 262, 30, '#ffd94d', 'center', '800');
    text(ctx, c.species, 640, 302, 26, '#fff', 'center', '700');
    text(ctx, `${c.weight} kg   ·   worth $${c.value}`, 640, 336, 20, '#cfe9f7', 'center');
    text(ctx, `Catch ${state.creel.length} of the day  ·  today $${state.dayValue}`, 640, 372, 16, '#9fb8c8', 'center');
  }

  function drawShopRow(ctx2, rect, name, blurb, price, owned, current, locked) {
    panel(ctx2, rect.x, rect.y, rect.w, rect.h, current ? 'rgba(39,174,96,0.25)' : 'rgba(255,255,255,0.08)');
    text(ctx2, name, rect.x + 18, rect.y + 32, 21, '#fff', 'left', '700');
    text(ctx2, blurb, rect.x + 18, rect.y + 60, 15, '#cfe9f7');
    const right = owned ? (current ? 'EQUIPPED' : 'OWNED') : (locked ? `NEED $${price}` : `$${price} — click to buy`);
    text(ctx2, right, rect.x + rect.w - 18, rect.y + 32, 17, current ? '#7ec850' : '#ffd94d', 'right', '700');
  }

  function drawShop(state) {
    // Rows sit exactly on LOG_BUTTONS.rod / .bait, which the world clicks.
    text(ctx, 'TACKLE SHOP', LOG_BUTTONS.rod.x, 140, 24, '#ffd94d', 'left', '800');
    text(ctx, `Your coins: ${state.coins}`, LOG_BUTTONS.rod.x, 168, 17, '#fff');
    const rod = RODS[state.gear.rod];
    const nextRod = RODS[state.gear.rod + 1];
    drawShopRow(ctx, LOG_BUTTONS.rod,
      `Rod: ${rod.name}`,
      nextRod ? `Next: ${nextRod.name} — ${nextRod.blurb}` : 'You own the finest rod on the pier.',
      nextRod ? nextRod.price : 0, !nextRod, true, nextRod ? state.coins < nextRod.price : false);
    const bait = BAITS[state.gear.bait];
    const nextBait = BAITS[state.gear.bait + 1];
    drawShopRow(ctx, LOG_BUTTONS.bait,
      `Bait: ${bait.name}`,
      nextBait ? `Next: ${nextBait.name} — ${nextBait.blurb}` : 'Nothing finer wriggles anywhere.',
      nextBait ? nextBait.price : 0, !nextBait, true, nextBait ? state.coins < nextBait.price : false);
    text(ctx, 'Click a row to buy. B closes the shop.', LOG_BUTTONS.rod.x, 470, 15, '#9fb8c8');
  }

  function drawDayLog(state) {
    ctx.fillStyle = 'rgba(8,16,24,0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, `DAY ${state.day} — DUSK ON THE PIER`, 640, 64, 34, '#ffd94d', 'center', '800');
    // Left: the day's log.
    panel(ctx, 60, 96, 560, 500);
    text(ctx, "TODAY'S CATCH LOG", 90, 132, 22, '#fff', 'left', '800');
    if (state.creel.length === 0) {
      text(ctx, 'No fish today. The water keeps its secrets.', 90, 180, 17, '#cfe9f7');
      text(ctx, 'Try a longer cast, or a better bait.', 90, 208, 17, '#cfe9f7');
    } else {
      let rowY = 168;
      for (const c of state.creel) {
        text(ctx, c.species, 90, rowY, 18, '#fff');
        text(ctx, `${c.weight} kg`, 400, rowY, 18, '#cfe9f7', 'right');
        text(ctx, `$${c.value}`, 590, rowY, 18, '#ffd94d', 'right', '700');
        rowY += 30;
        if (rowY > 520) break;
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(90, 530);
    ctx.lineTo(590, 530);
    ctx.stroke();
    text(ctx, `Day's worth:  $${state.dayValue}   (${state.creel.length} fish, ${state.dayWeight} kg)`, 90, 562, 20, '#ffd94d', 'left', '700');
    text(ctx, `Best day so far: $${state.best}   ·   Lifetime: $${state.lifetimeValue}`, 90, 588, 16, '#9fb8c8');
    // Right: the shop.
    drawShop(state);
    // Next-day button.
    const b = LOG_BUTTONS.nextDay;
    ctx.fillStyle = '#27ae60';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + 34, 22, '#fff', 'center', '700');
  }

  function drawTitle(state) {
    text(ctx, 'GOLDEN HOUR', 640, 150, 64, '#fff', 'center', '800');
    text(ctx, 'FISHING', 640, 216, 64, '#ffd94d', 'center', '800');
    text(ctx, 'One pier. One day. Dawn to dusk — catch what the water is worth.', 640, 258, 20, '#fff', 'center');
    panel(ctx, 340, 300, 600, 150, 'rgba(12,20,28,0.72)');
    text(ctx, 'Move: mouse or arrow keys      Cast: hold Space or mouse', 640, 336, 18, '#fff', 'center');
    text(ctx, 'Hook the bite in time, then keep the tension green.', 640, 366, 18, '#fff', 'center');
    text(ctx, 'Deeper casts find bigger fish. Dusk ends the day.', 640, 396, 18, '#fff', 'center');
    text(ctx, 'P pauses · B opens the tackle shop · M mutes', 640, 426, 16, '#9fb8c8', 'center');
    const b = TITLE_BUTTON;
    ctx.fillStyle = '#27ae60';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + 40, 22, '#fff', 'center', '700');
    if (state.best > 0) text(ctx, `Best day so far: $${state.best}`, 640, 660, 18, '#ffd94d', 'center');
  }

  function drawPaused(state) {
    panel(ctx, 440, 280, 400, 160);
    text(ctx, 'PAUSED', 640, 336, 34, '#fff', 'center', '800');
    text(ctx, 'Space or P to carry on · B for the shop', 640, 378, 17, '#cfe9f7', 'center');
  }

  function draw(state) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawSky(state);
    drawWater(state);
    for (const fish of state.fishes) {
      if (fish.state === 'gone') continue;
      drawFish(ctx, fish, state.time);
    }
    if (state.screen !== 'over') {
      drawPier(state);
      drawAngler(state);
      drawLine(state);
    }
    if (state.screen === 'title') {
      drawTitle(state);
    } else if (state.screen === 'over') {
      drawDayLog(state);
    } else {
      drawHud(state);
      drawPower(state);
      drawTension(state);
      drawCatchCard(state);
      if (state.screen === 'paused') drawPaused(state);
      if (state.shopOpen) {
        ctx.fillStyle = 'rgba(8,16,24,0.82)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        drawShop(state);
        text(ctx, 'B closes the shop', 640, 520, 16, '#9fb8c8', 'center');
      }
    }
  }

  return { draw };
}
