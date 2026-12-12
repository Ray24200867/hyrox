const width = 720;
const height = 420;
const center = { x: 360, y: 209 };
const outer = { x: 321, y: 137 };
const inner = { x: 236, y: 87 };
const startAngle = 0;
const turn = 2 * Math.PI;
const runnerTotal = 64;
const palette = ['#b9ef5c', '#eaffd0', '#224f10', '#0d0d0d', '#656e5b'];
const shareLabels = [
  { x: 351, y: 389 },
  { x: 338, y: 31 },
  { x: 650, y: 103, backing: '#eaffd0' },
  { x: 663, y: 296, elbow: [705, 238], backing: '#eaffd0' },
];
// Tight crops remove the transparent padding in the reusable station artwork.
const poses = [
  { file: 'lunge-pose-1.png', crop: [149, 105, 430, 580], height: 25, facing: -1 },
  { file: 'wall-pose-1.png', crop: [215, 275, 241, 416], height: 22, facing: 1 },
  { file: 'skierg-pose-1.png', crop: [190, 10, 446, 714], height: 31, facing: 1 },
  { file: 'burpee-bottom-diagonal.png', crop: [105, 297, 676, 424], height: 14, facing: 1 },
];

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
      share: item.dataset.share,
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
      const poseIndex = (index + sector.index) % poses.length;
      runners.push({ ...pointOnTrack(angle, lane + offset), angle, sector, poseIndex });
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

  for (const lane of [0, .28, .52, .76, 1]) {
    context.beginPath();
    context.ellipse(center.x, center.y, inner.x + (outer.x - inner.x) * lane,
      inner.y + (outer.y - inner.y) * lane, 0, 0, turn);
    const edge = lane === 0 || lane === 1;
    context.strokeStyle = edge ? '#eaffd085' : '#eaffd057';
    context.lineWidth = edge ? 1.15 : .8;
    context.stroke();
  }
}

function drawShareLabels(context, sectors) {
  context.save();
  context.font = '700 26px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 1.5;
  for (const [index, label] of shareLabels.entries()) {
    const sector = sectors[index];
    const anchor = pointOnTrack(angleAt((sector.start + sector.end) / 2), 1);
    const text = sector.share + '%';
    const halfWidth = context.measureText(text).width / 2 + 7;

    context.beginPath();
    context.moveTo(anchor.x, anchor.y);
    if (label.elbow) context.lineTo(...label.elbow);
    context.lineTo(label.x, label.y);
    context.strokeStyle = label.backing ?? sector.color;
    context.stroke();

    context.beginPath();
    context.roundRect(label.x - halfWidth, label.y - 16, halfWidth * 2, 32, 5);
    context.fillStyle = label.backing ?? '#080b09';
    context.fill();
    context.fillStyle = sector.color;
    context.fillText(text, label.x, label.y + 1);
  }
  context.restore();
}

function drawRunner(context, runner, focus, pose) {
  const { x, y, angle, sector } = runner;
  const scale = .74 + (y - (center.y - outer.y)) / (2 * outer.y) * .48;
  const facing = Math.sin(angle) < 0 ? pose.facing : -pose.facing;
  const muted = focus !== -1 && focus !== sector.index;

  context.save();
  context.globalAlpha = muted ? .55 : 1;
  context.translate(x, y);
  context.scale(scale * facing, scale);
  context.fillStyle = '#121d1855';
  context.beginPath();
  context.ellipse(0, 1.4, 6.25, 1.8, 0, 0, turn);
  context.fill();
  const spriteWidth = pose.height * pose.crop[2] / pose.crop[3];
  context.drawImage(pose.image, ...pose.crop, -spriteWidth / 2, -pose.height, spriteWidth, pose.height);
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
  const sprites = poses.map(pose => {
    const image = new Image();
    image.addEventListener('load', draw, { once: true });
    image.src = new URL('./assets/race-progress/' + pose.file, import.meta.url).href;
    return { ...pose, image };
  });
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = width * ratio;
  canvas.height = height * ratio;

  function draw() {
    const focus = { doubles: 0, open: 1 }[scene.dataset.active] ?? -1;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    drawTrack(context, sectors, focus);
    for (const runner of runners) {
      const pose = sprites[runner.poseIndex];
      if (pose.image.naturalWidth) drawRunner(context, runner, focus, pose);
    }
    drawShareLabels(context, sectors);
  }

  draw();
  figure.classList.add('category-track-ready');
  const observer = new MutationObserver(draw);
  observer.observe(scene, { attributes: true, attributeFilter: ['data-active'] });
}
