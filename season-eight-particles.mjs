const margin = 2;
const dotPitch = 6.5;

function clamp(value, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value));
}

function grid(count, rect) {
  const maxColumns = Math.max(1, Math.floor(rect.width / dotPitch));
  const maxRows = Math.max(1, Math.floor(rect.height / dotPitch));
  const slots = Math.min(count, maxColumns * maxRows);
  const columns = Math.min(maxColumns, Math.max(1, Math.ceil(Math.sqrt(
    slots * Math.max(1, rect.width) / Math.max(1, rect.height)))));
  return { columns, rows: Math.min(maxRows, Math.ceil(count / columns)) };
}

function gridPoint(index, grid, rect) {
  // Dense groups share screen positions. Each visible mark still resolves
  // to an original result, and the full group is available in the detail view.
  const slot = index % (grid.columns * grid.rows);
  const column = slot % grid.columns;
  const row = Math.floor(slot / grid.columns);
  const xOffset = ((slot * 19 % 23) / 22 - .5) * .26;
  const yOffset = ((slot * 13 % 17) / 16 - .5) * .26;
  return [
    rect.left + (column + .5 + xOffset) / grid.columns * rect.width,
    rect.top + (row + .5 + yOffset) / grid.rows * rect.height,
  ];
}

function rgb(hex) {
  return Number.parseInt(hex.slice(1, 3), 16)
    | Number.parseInt(hex.slice(3, 5), 16) << 8
    | Number.parseInt(hex.slice(5, 7), 16) << 16;
}

export function mountSeasonEightParticles({
  counts, distribution, palette, datasets, buckets, formatRecord,
}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'season-eight-particles';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;

  const sources = new Map();
  for (const element of counts.querySelectorAll('.age-column-bar')) {
    const group = element.closest('g').querySelector('.age-column-label').textContent;
    sources.set(group, element);
  }
  sources.set('未列年龄', counts.querySelector('.record-unknown-age'));

  const targets = new Map();
  for (const [index, row] of [...distribution.querySelectorAll('.age-bar-row')].entries()) {
    for (const element of row.querySelectorAll('.age-bar-segment')) {
      const age = element.title.split(' · ')[1].replace(/ 岁$/, '');
      targets.set(buckets[index] + ':' + age, element);
    }
  }

  const unknownTime = distribution.querySelector('.record-unknown-time');
  const timePlot = distribution.querySelector('.age-bars');
  const agePlot = counts.querySelector('.age-count-svg');
  if (!timePlot || !agePlot || !unknownTime || !sources.get('未列年龄')) return;

  const records = [];
  const groups = [];
  let missingTimeOffset = 0;
  for (const [age, source] of sources) {
    const batches = [...buckets, 'unavailable'].map(bucket => ({
      rows: datasets.get(bucket)[age] ?? [],
      target: bucket === 'unavailable' ? unknownTime : targets.get(bucket + ':' + age),
    }));
    const size = batches.reduce((sum, batch) => sum + batch.rows.length, 0);
    let offset = 0;
    for (const batch of batches) {
      if (batch.rows.length) {
        if (!batch.target) return;
        groups.push({
          ...batch, source, size, offset, start: records.length,
          missingTimeOffset, color: rgb(palette.get(age)),
        });
        if (batch.target === unknownTime) missingTimeOffset += batch.rows.length;
        for (const record of batch.rows) records.push({ record, age });
        offset += batch.rows.length;
      }
    }
  }
  if (records.length !== 279256 || !missingTimeOffset) return;

  const tooltip = document.createElement('div');
  tooltip.className = 'season-eight-hover';
  tooltip.hidden = true;
  const title = tooltip.appendChild(document.createElement('strong'));
  const details = tooltip.appendChild(document.createElement('span'));
  document.body.append(canvas, tooltip);
  counts.classList.add('age-result-particles-ready');
  distribution.classList.add('age-result-particles-ready');
  for (const target of targets.values()) target.removeAttribute('title');

  let frame = 0;
  let image;
  let colors;
  let hits;
  let ratio = 1;
  let previousHover = -1;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function resizeBuffer(width, height) {
    if (image?.width === width && image.height === height) return;
    canvas.width = width;
    canvas.height = height;
    image = context.createImageData(width, height);
    colors = new Uint32Array(image.data.buffer);
    hits = new Int32Array(width * height);
  }

  function place(x, y, color, recordIndex, width, height) {
    const column = Math.floor(x * ratio);
    const row = Math.floor(y * ratio);
    if (column < 0 || column >= width || row < 0 || row >= height) return;
    const position = row * width + column;
    colors[position] = color;
    hits[position] = recordIndex + 1;

    const feather = (color & 0x00ffffff) | Math.round((color >>> 24) * .72) << 24;
    if (column > 0 && !hits[position - 1]) colors[position - 1] = feather;
    if (column + 1 < width && !hits[position + 1]) colors[position + 1] = feather;
    if (row > 0 && !hits[position - width]) colors[position - width] = feather;
    if (row + 1 < height && !hits[position + width]) colors[position + width] = feather;
  }

  function draw() {
    frame = 0;
    const ageBounds = agePlot.getBoundingClientRect();
    const timeBounds = timePlot.getBoundingClientRect();
    const viewport = window.innerHeight;
    if (ageBounds.top > viewport || distribution.getBoundingClientRect().bottom < 0) {
      canvas.hidden = true;
      return;
    }
    canvas.hidden = false;
    ratio = Math.min(1.4, Math.sqrt(1700000 / (window.innerWidth * viewport)));
    const width = Math.ceil(window.innerWidth * ratio);
    const height = Math.ceil(viewport * ratio);
    resizeBuffer(width, height);
    colors.fill(0);
    hits.fill(0);

    const progress = clamp((viewport * .98 - timeBounds.top) / (viewport * .64));
    const moving = progress > 0 && progress < 1 && !reduceMotion.matches;
    const rise = Math.max(0, viewport * .27 - ageBounds.bottom);
    const rects = new Map();
    function getRect(element) {
      if (!rects.has(element)) rects.set(element, element.getBoundingClientRect());
      return rects.get(element);
    }

    const restingAlpha = 255 << 24;
    const movingAlpha = 242 << 24;
    const lift = 4 * progress * (1 - progress);
    for (const group of groups) {
      const origin = getRect(group.source);
      const destination = getRect(group.target);
      const from = grid(group.size, origin);
      const first = group.target === unknownTime
        ? {left: destination.left + destination.width * group.missingTimeOffset / missingTimeOffset, top: destination.top,
           width: Math.max(1, destination.width * group.rows.length / missingTimeOffset), height: destination.height}
        : destination;
      const sourceVisible = origin.bottom >= 0 && origin.top <= viewport;
      const targetVisible = destination.bottom >= 0 && destination.top <= viewport;
      if ((!moving && progress === 0 && !sourceVisible && !reduceMotion.matches)
        || (!moving && progress === 1 && !targetVisible && !reduceMotion.matches)
        || (reduceMotion.matches && !sourceVisible && !targetVisible)) continue;
      const to = grid(group.rows.length, first);
      for (let index = 0; index < group.rows.length; index++) {
        const recordIndex = group.start + index;
        if (reduceMotion.matches) {
          if (sourceVisible) {
            const [x, y] = gridPoint(group.offset + index, from, origin);
            place(x, y, group.color | restingAlpha, recordIndex, width, height);
          }
          if (targetVisible) {
            const [x, y] = gridPoint(index, to, first);
            place(x, y, group.color | restingAlpha, recordIndex, width, height);
          }
          continue;
        }
        const [startX, startY] = gridPoint(group.offset + index, from, origin);
        const [endX, endY] = gridPoint(index, to, first);
        const offset = (recordIndex * 53 % 101) / 100 - .5;
        const phase = clamp(progress + lift * offset * .38);
        const x = startX + (endX - startX) * phase + offset * lift * 70;
        const y = startY + (endY - startY) * phase + rise * lift + offset * lift * 130;
        place(x, y, group.color | (moving ? movingAlpha : restingAlpha), recordIndex, width, height);
      }
    }
    context.putImageData(image, 0, 0);
  }

  function schedule() {
    tooltip.hidden = true;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function hover(event) {
    if (canvas.hidden || !hits || document.querySelector('dialog[open]')) {
      tooltip.hidden = true;
      return;
    }
    const column = Math.floor(event.clientX * ratio);
    const row = Math.floor(event.clientY * ratio);
    let selected = -1;
    let distance = Infinity;
    for (let y = -margin; y <= margin; y++) {
      for (let x = -margin; x <= margin; x++) {
        if (column + x < 0 || column + x >= image.width || row + y < 0 || row + y >= image.height) continue;
        const hit = hits[(row + y) * image.width + column + x];
        if (!hit || x * x + y * y >= distance) continue;
        distance = x * x + y * y;
        selected = hit - 1;
      }
    }
    if (selected < 0) {
      tooltip.hidden = true;
      return;
    }
    if (selected !== previousHover) {
      const {record, age} = records[selected];
      const [name, summary] = formatRecord(record, age);
      title.textContent = name;
      details.textContent = summary;
      previousHover = selected;
    }
    tooltip.hidden = false;
    tooltip.style.left = Math.max(8, Math.min(event.clientX + 13, window.innerWidth - tooltip.offsetWidth - 8)) + 'px';
    tooltip.style.top = Math.max(8, Math.min(event.clientY + 13, window.innerHeight - tooltip.offsetHeight - 8)) + 'px';
  }

  window.addEventListener('scroll', schedule, { passive: true, capture: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pointermove', hover, { passive: true });
  reduceMotion.addEventListener('change', schedule);
  schedule();
}
