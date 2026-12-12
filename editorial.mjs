import { mountCategoryTrack } from './category-track.mjs?v=1';

const story = document.querySelector('.editorial-story');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const categoryTrack = story?.querySelector('.category-global');
if (categoryTrack) mountCategoryTrack(categoryTrack);

function mountAgeDots(chart, groups) {
  const width = 980;
  const left = 66;
  const right = 866;
  const binWidth = (right - left) / groups[0][2].length;
  const pitch = 4.2;
  const columns = Math.floor((binWidth - 1) / pitch);
  const radius = 1.55;
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
  const tickMinutes = [60, 80, 100, 120, 140, 160];
  const minuteX = minute => left + (1 + (minute - 60) / 5) * binWidth;

  function createCanvas(height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('2d');
    chart.append(canvas);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.font = '14px system-ui, sans-serif';
    context.textBaseline = 'middle';
    return { canvas, context };
  }

  function drawAxis(atTop) {
    const { context } = createCanvas(atTop ? 32 : 42);
    context.fillStyle = '#b4c1b4';
    context.textAlign = 'center';
    for (const minute of tickMinutes) context.fillText(String(minute), minuteX(minute), 12);
    if (atTop) {
      context.textAlign = 'right';
      context.fillText('中位数 · 条数', width - 3, 12);
    } else {
      context.fillText('完赛用时（分钟）', (left + right) / 2, 32);
    }
  }

  const animations = new Map();
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) animations.get(entry.target)(entry.isIntersecting);
  }) : null;
  drawAxis(true);

  for (const [row, [label, color, bins, median]] of groups.entries()) {
    const rows = Math.ceil(Math.max(...bins) / columns);
    const height = Math.max(27, (rows - 1) * pitch + 21);
    const { canvas, context } = createCanvas(height);
    const baseline = height - 6;
    const dots = [];
    for (const [bin, count] of bins.entries()) {
      const start = left + binWidth * (bin + .5) - (columns - 1) * pitch / 2;
      for (let index = 0; index < count; index++) {
        dots.push([
          start + (index % columns) * pitch,
          baseline - Math.floor(index / columns) * pitch,
          row * 1.83 + bin * 2.4 + index * 1.61
        ]);
      }
    }

    function draw(elapsed = 0, strength = 0) {
      context.clearRect(0, 0, width, height);
      context.strokeStyle = '#40514888';
      context.beginPath();
      for (const minute of tickMinutes) {
        const x = minuteX(minute);
        context.moveTo(x, 0);
        context.lineTo(x, height);
      }
      context.stroke();

      context.fillStyle = color;
      context.textAlign = 'right';
      context.fillText(label, left - 8, 12);
      context.fillText(`${median.toFixed(2)} · ${dots.length.toLocaleString('en-US')}`, width - 3, 12);

      const amplitude = .28 * strength;
      context.beginPath();
      for (const [cx, cy, phase] of dots) {
        const x = amplitude ? cx + amplitude * Math.sin(phase + elapsed * .018) : cx;
        const y = amplitude ? cy + amplitude * Math.cos(phase * 1.23 + elapsed * .021) : cy;
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, 2 * Math.PI);
      }
      context.fill();

      const medianX = minuteX(median);
      context.strokeStyle = color;
      context.setLineDash([2, 3]);
      context.beginPath();
      context.moveTo(medianX, 7);
      context.lineTo(medianX, height - 2);
      context.stroke();
      context.setLineDash([]);
      context.beginPath();
      context.moveTo(medianX - 4, 2);
      context.lineTo(medianX + 4, 2);
      context.lineTo(medianX, 8);
      context.closePath();
      context.fill();
    }

    let frame = 0;
    let visible = false;
    function play(inView) {
      visible = inView;
      cancelAnimationFrame(frame);
      draw();
      if (!visible || reducedMotion.matches) return;
      const start = performance.now();
      let last = start;
      function animate(now) {
        const elapsed = now - start;
        if (elapsed >= 4300) {
          draw();
          return;
        }
        if (now - last >= 42) {
          last = now;
          draw(elapsed, Math.min(1, (4300 - elapsed) / 450));
        }
        frame = requestAnimationFrame(animate);
      }
      frame = requestAnimationFrame(animate);
    }

    draw();
    animations.set(canvas, play);
    observer?.observe(canvas);
    reducedMotion.addEventListener('change', () => play(visible));
  }

  drawAxis(false);
}

const ageDots = document.querySelector('.age-dot-chart');
if (ageDots) mountAgeDots(ageDots, JSON.parse(document.querySelector('#age-dot-data').textContent));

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
