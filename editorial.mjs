import { mountCategoryTrack } from './category-track.mjs?v=1';

const story = document.querySelector('.editorial-story');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const categoryTrack = story?.querySelector('.category-global');
if (categoryTrack) mountCategoryTrack(categoryTrack);

function drawAgeDots(canvas, groups, recordsPerDot) {
  const context = canvas.getContext('2d');
  if (!context) return;

  const width = 980;
  const height = 710;
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const left = 104;
  const right = 828;
  const top = 32;
  const rowHeight = 44;
  const bottom = top + rowHeight * groups.length;
  const binWidth = (right - left) / groups[0][2].length;
  const individual = recordsPerDot === 1;
  const columns = individual ? 29 : 10;
  const maximum = Math.max(...groups.flatMap(group => group[2]));
  const rows = Math.ceil(maximum / (recordsPerDot * columns));
  const rise = 28 / Math.max(1, rows);
  const radius = individual ? .69 : Math.min(1.38, binWidth / columns * .44, rise * .44);

  context.font = '17px system-ui, sans-serif';
  context.fillStyle = '#b4c1b4';
  context.textAlign = 'right';
  context.fillText('中位数 · 条数', width - 8, 18);
  context.textAlign = 'center';

  for (let minute = 60; minute <= 160; minute += 20) {
    const x = left + (1 + (minute - 60) / 5) * binWidth;
    context.strokeStyle = '#40514888';
    context.beginPath();
    context.moveTo(x, top);
    context.lineTo(x, bottom);
    context.stroke();
    context.fillText(String(minute), x, bottom + 24);
  }
  context.fillText('完赛用时（分钟）', (left + right) / 2, bottom + 49);

  for (const [row, [label, color, bins, median]] of groups.entries()) {
    const baseline = top + (row + 1) * rowHeight - 4;
    context.fillStyle = color;
    context.textAlign = 'left';
    context.fillText(label, 3, baseline - 12);
    context.textAlign = 'right';
    const total = bins.reduce((sum, count) => sum + count, 0);
    context.fillText(`${median.toFixed(2)} · ${total.toLocaleString('en-US')}`, width - 8, baseline - 12);

    const remainders = [];
    context.beginPath();
    for (const [bin, count] of bins.entries()) {
      const full = Math.floor(count / recordsPerDot);
      const remainder = count % recordsPerDot;
      const xAt = dot => left + binWidth * (bin + (dot % columns + .5) / columns);
      const yAt = dot => baseline - Math.floor(dot / columns) * rise;

      for (let dot = 0; dot < full; dot++) {
        const x = xAt(dot);
        const y = yAt(dot);
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, 2 * Math.PI);
      }
      if (remainder) remainders.push([xAt(full), yAt(full)]);
    }
    context.fill();

    context.strokeStyle = color;
    context.lineWidth = .8;
    context.beginPath();
    for (const [x, y] of remainders) {
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 2 * Math.PI);
    }
    context.stroke();

    const medianX = left + (1 + (median - 60) / 5) * binWidth;
    const markerY = baseline - 32;
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(medianX, markerY + 6);
    context.lineTo(medianX, baseline + 2);
    context.stroke();
    context.beginPath();
    context.moveTo(medianX - 4, markerY);
    context.lineTo(medianX + 4, markerY);
    context.lineTo(medianX, markerY + 6);
    context.closePath();
    context.fill();
  }
}

const ageDots = document.querySelector('.age-dot-chart');
if (ageDots) {
  const groups = JSON.parse(document.querySelector('#age-dot-data').textContent);
  const toggle = document.querySelector('#age-dot-individual');
  const key = document.querySelector('#age-dot-key');

  function renderAgeDots() {
    drawAgeDots(ageDots, groups, toggle.checked ? 1 : 20);
    key.textContent = toggle.checked ? '每个圆点 = 1 条完赛记录' : '实心圆点 = 20 条 · 空心圆点 = 不足 20 条';
  }

  toggle.addEventListener('change', renderAgeDots);
  renderAgeDots();
}

const seasonChart = document.querySelector('#season-records');
const seasonStory = document.querySelector('.season-story');
const seasonStage = seasonStory?.querySelector('.season-stage');
const seasonEvents = seasonStory?.querySelector('.season-events-section');
const seasonNineAnchor = seasonStory?.querySelector('.season-nine-anchor');
const seasonColumns = Array.from(seasonStory?.querySelectorAll('.season-event') ?? []);
const pinSeasons = window.matchMedia('(min-width: 781px) and (min-height: 660px)');

seasonEvents?.style.setProperty('--event-count', seasonColumns.length);
for (const [index, column] of seasonColumns.entries()) {
  column.style.setProperty('--event-index', index);
}

function progressBetween(progress, from, to) {
  return Math.min(1, Math.max(0, (progress - from) / (to - from)));
}

function updateSeasons(viewport) {
  if (!seasonStory) return;
  if (!pinSeasons.matches) {
    if (seasonEvents.getBoundingClientRect().top < viewport * .75) {
      seasonEvents.classList.add('season-events-playing');
    }
    return;
  }

  const bounds = seasonStory.getBoundingClientRect();
  if (bounds.top > viewport || bounds.bottom < 0) return;
  const progress = progressBetween(-bounds.top, 0, bounds.height - seasonStage.offsetHeight);
  seasonStage.style.setProperty('--growth-copy', progressBetween(progress, .045, .16));
  seasonStage.style.setProperty('--growth-opacity', 1 - progressBetween(progress, .26, .39));
  seasonStage.style.setProperty('--events-opacity', progressBetween(progress, .39, .53));
  if (progress >= .53) seasonEvents.classList.add('season-events-playing');
  if (progress < .39) seasonEvents.classList.remove('season-events-playing');
  seasonStage.dataset.phase = progress < .39 ? 'growth' : 'events';
}

if (seasonChart) {
  const points = Array.from(seasonChart.querySelectorAll('.season-point'));

  function selectSeason(point) {
    for (const candidate of points) {
      candidate.setAttribute('aria-pressed', String(candidate === point));
    }
  }

  for (const [index, point] of points.entries()) {
    point.addEventListener('pointerenter', () => selectSeason(point));
    point.addEventListener('focus', () => selectSeason(point));
    point.addEventListener('click', () => selectSeason(point));
    point.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectSeason(point);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const direction = event.key === 'ArrowLeft' ? -1 : 1;
        event.preventDefault();
        points[Math.max(0, Math.min(points.length - 1, index + direction))].focus();
      }
    });
  }
}

if (story && 'IntersectionObserver' in window) {
  const scenes = Array.from(story.querySelectorAll('.editorial-scene'), scene => ({
    scene,
    chart: scene.querySelector('.editorial-chart-pair, .editorial-chart'),
    steps: Array.from(scene.querySelectorAll('.editorial-step')),
    marks: Array.from(scene.querySelectorAll('[data-mark]')),
  }));
  let pending = false;

  function update() {
    pending = false;
    if (reducedMotion.matches) return;
    const viewport = window.innerHeight;
    updateSeasons(viewport);
    const narrow = window.innerWidth <= 780 && viewport > 640;

    for (const { scene, chart, steps, marks } of scenes) {
      const bounds = scene.getBoundingClientRect();
      if (bounds.top > viewport || bounds.bottom < 0) continue;
      const chartBounds = chart.getBoundingClientRect();
      const readingLine = narrow
        ? Math.min(viewport - 18, Math.max(viewport * .73, chartBounds.bottom + 24))
        : viewport * .76;
      let active = null;

      for (const step of steps) {
        if (step.getBoundingClientRect().top > readingLine) break;
        step.classList.add('editorial-seen');
        active = step;
      }

      const focus = active?.dataset.focus;
      if (scene.dataset.active === focus) continue;
      if (focus) scene.dataset.active = focus;
      else delete scene.dataset.active;
      for (const mark of marks) {
        mark.classList.toggle('editorial-in-focus', mark.dataset.mark.split(' ').includes(focus));
      }
    }
  }

  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('editorial-seen');
        reveal.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px' });

  for (const element of story.querySelectorAll('.editorial-reveal, .editorial-chart')) {
    reveal.observe(element);
  }

  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }

  function syncMotion() {
    const animated = !reducedMotion.matches;
    story.classList.toggle('editorial-live', animated);
    if (seasonNineAnchor) {
      const pinned = animated && pinSeasons.matches;
      seasonNineAnchor.id = pinned ? 'season-nine' : '';
      seasonEvents.id = pinned ? '' : 'season-nine';
    }
    schedule();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  reducedMotion.addEventListener('change', syncMotion);
  pinSeasons.addEventListener('change', syncMotion);
  syncMotion();
  if (window.location.hash === '#season-nine') {
    window.addEventListener('load', () => {
      document.getElementById('season-nine')?.scrollIntoView({ behavior: 'instant' });
    }, { once: true });
  }
}
