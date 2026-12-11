const width = 720;
const height = 420;
const center = { x: 360, y: 209 };
const outer = { x: 321, y: 137 };
const inner = { x: 236, y: 87 };
const startAngle = 0;
const turn = 2 * Math.PI;
const runnerTotal = 64;
const palette = ['#e48876', '#70b7ac', '#d7b778', '#879ec2', '#a4a498'];

function ring(context, start = startAngle, end = startAngle + turn, depth = 0) {
  context.beginPath();
  context.ellipse(center.x, center.y + depth, outer.x, outer.y, 0, start, end);
  context.ellipse(center.x, center.y + depth, inner.x, inner.y, 0, end, start, true);
  context.closePath();
}

function pointOnTrack(angle, lane) {
  return {
    x: center.x + (inner.x + (outer.x - inner.x) * lane) * Math.cos(angle),
    y: center.y + (inner.y + (outer.y - inner.y) * lane) * Math.sin(angle),
  };
}

// Arc length is measured along the center lane so visual distance reflects each share.
const resolution = 720;
const lengths = [0];
for (let index = 1; index <= resolution; index++) {
  const previous = pointOnTrack(startAngle + (index - 1) * turn / resolution, .5);
  const current = pointOnTrack(startAngle + index * turn / resolution, .5);
  lengths.push(lengths[index - 1] + Math.hypot(current.x - previous.x, current.y - previous.y));
}

function angleAt(fraction) {
  if (fraction <= 0) return startAngle;
  if (fraction >= 1) return startAngle + turn;

  const distance = fraction * lengths[resolution];
  let first = 0;
  let last = resolution;
  while (first + 1 < last) {
    const middle = Math.floor((first + last) / 2);
    if (lengths[middle] < distance) first = middle;
    else last = middle;
  }

  const offset = (distance - lengths[first]) / (lengths[last] - lengths[first]);
  return startAngle + (first + offset) * turn / resolution;
}

function getSectors(figure) {
  const items = Array.from(figure.querySelectorAll('.category-legend [data-share]'));
  const shares = items.map(item => Number(item.dataset.share));
  const total = shares.reduce((sum, share) => sum + share, 0);
  if (!Number.isFinite(total) || total <= 0 || shares.some(share => share < 0)) return [];

  let position = 0;
  const sectors = items.map((item, index) => {
    const share = shares[index] / total;
    const exactRunners = share * runnerTotal;
    const start = position;
    position += share;
    return {
      index,
      start,
      end: index === items.length - 1 ? 1 : position,
      color: getComputedStyle(item).getPropertyValue('--track-color').trim() || palette[index],
      runners: Math.floor(exactRunners),
      remainder: exactRunners % 1,
    };
  });
  const extras = runnerTotal - sectors.reduce((sum, sector) => sum + sector.runners, 0);
  const ranked = [...sectors].sort((a, b) => b.remainder - a.remainder);
  for (const sector of ranked.slice(0, extras)) sector.runners++;
  return sectors;
}

function getRunners(sectors) {
  const lanes = [.16, .40, .63, .85];
  const runners = [];
  for (const sector of sectors) {
    for (let index = 0; index < sector.runners; index++) {
      const fraction = sector.start + (sector.end - sector.start) * (index + .5) / sector.runners;
      const angle = angleAt(fraction);
      const lane = lanes[(index * 3 + Math.floor(index / 4) + sector.index) % lanes.length];
      const offset = .035 * Math.sin(index * 3.9 + sector.index);
      runners.push({ ...pointOnTrack(angle, lane + offset), angle, index, sector });
    }
  }
  return runners.sort((a, b) => a.y - b.y);
}

function drawTrack(context, sectors, focus) {
  context.save();
  context.shadowColor = '#0009';
  context.shadowBlur = 26;
  context.shadowOffsetY = 12;
  ring(context, startAngle, startAngle + turn, 11);
  context.fillStyle = '#161d1b';
  context.fill();
  context.restore();

  for (const depth of [10, 0]) {
    for (const sector of sectors) {
      const muted = focus !== -1 && focus !== sector.index;
      context.globalAlpha = muted ? .42 : 1;
      context.fillStyle = sector.color;
      ring(context, angleAt(sector.start), angleAt(sector.end), depth);
      context.fill();
      if (depth === 10) {
        context.fillStyle = '#1017157a';
        context.fill();
      }
    }
  }
  context.globalAlpha = 1;

  const light = context.createLinearGradient(0, center.y - outer.y, 0, center.y + outer.y);
  light.addColorStop(0, '#fff3');
  light.addColorStop(.46, '#ffffff11');
  light.addColorStop(1, '#17201a24');
  ring(context);
  context.fillStyle = light;
  context.fill();

  for (const lane of [0, .28, .52, .76, 1]) {
    context.beginPath();
    context.ellipse(center.x, center.y, inner.x + (outer.x - inner.x) * lane,
      inner.y + (outer.y - inner.y) * lane, 0, 0, turn);
    const edge = lane === 0 || lane === 1;
    context.strokeStyle = edge ? '#f9f0d27a' : '#f9f0d262';
    context.lineWidth = edge ? 1.15 : .8;
    context.stroke();
  }
}

function strokeLimb(context, points, color, width) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const point of points.slice(1)) context.lineTo(...point);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function drawRunner(context, runner, focus) {
  const { x, y, angle, index, sector } = runner;
  const scale = .74 + (y - (center.y - outer.y)) / (2 * outer.y) * .48;
  const facing = Math.sin(angle) < 0 ? 1 : -1;
  const muted = focus !== -1 && focus !== sector.index;
  const alternate = index % 2 === 0;
  const darkInk = ['#382922', '#17362f', '#443323', '#273445', '#2d332e'][sector.index];
  const jersey = ['#ffdcd0', '#daf4e6', '#fff1cb', '#e5edf7', '#f2f1df'][sector.index];
  const skin = ['#f4c9a0', '#ad7253', '#dd9d70', '#8e5e45'][index % 4];

  context.save();
  context.globalAlpha = muted ? .55 : 1;
  context.translate(x, y);
  context.scale(scale * facing, scale);
  context.fillStyle = '#121d1855';
  context.beginPath();
  context.ellipse(1.5, 1.4, 6.25, 1.8, 0, 0, turn);
  context.fill();

  context.lineJoin = 'round';
  context.lineCap = 'round';
  const hips = [0, -7];
  const shoulder = [2.8, -14.7];
  strokeLimb(context, [shoulder, [-1, -10.8], [-5.4, -11.1]], darkInk, 1.65);
  if (alternate) {
    strokeLimb(context, [hips, [4.2, -3.1], [8.0, -.5]], darkInk, 2.15);
    strokeLimb(context, [hips, [-3.4, -3.0], [-8, -2.1]], darkInk, 2.1);
  } else {
    strokeLimb(context, [hips, [-3.4, -3.6], [-6.8, -.4]], darkInk, 2.1);
    strokeLimb(context, [hips, [4.8, -4.9], [4.4, -1.2]], darkInk, 2.15);
  }

  strokeLimb(context, [shoulder, hips], darkInk, 5.25);
  strokeLimb(context, [shoulder, [0.2, -8.1]], jersey, 3.45);
  strokeLimb(context, [shoulder, [6.4, -11.6], [9.8, -13.7]], skin, 1.85);

  context.beginPath();
  context.arc(4.5, -19.1, 2.75, 0, turn);
  context.fillStyle = darkInk;
  context.fill();
  context.beginPath();
  context.arc(4.8, -18.4, 2.15, -.6, Math.PI + .35);
  context.fillStyle = skin;
  context.fill();
  context.restore();
}

export function mountCategoryTrack(figure) {
  const canvas = figure.querySelector('.category-track-canvas');
  const context = canvas?.getContext('2d');
  const scene = figure.closest('.editorial-scene');
  if (!context || !scene) return;

  const sectors = getSectors(figure);
  if (!sectors.length) return;
  const runners = getRunners(sectors);
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = width * ratio;
  canvas.height = height * ratio;

  function draw() {
    const focus = { doubles: 0, open: 1 }[scene.dataset.active] ?? -1;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    drawTrack(context, sectors, focus);
    for (const runner of runners) drawRunner(context, runner, focus);
  }

  draw();
  figure.classList.add('category-track-ready');
  const observer = new MutationObserver(draw);
  observer.observe(scene, { attributes: true, attributeFilter: ['data-active'] });
}
