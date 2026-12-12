import { mountCategoryTrack } from './category-track.mjs?v=2';

const story = document.querySelector('.editorial-story');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const categoryTrack = story?.querySelector('.category-global');
if (categoryTrack) mountCategoryTrack(categoryTrack);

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

function mountAgeDotMotion(story, reducedMotion) {
  const visibleAreas = new Set();
  let textures = new WeakMap();
  let frame = 0;

  function getTexture(element) {
    if (textures.has(element)) return textures.get(element);

    const style = getComputedStyle(element);
    const width = parseFloat(style.width);
    const height = parseFloat(style.height);
    const pitch = parseFloat(getComputedStyle(element, '::before').backgroundSize);
    const radius = pitch * .2;
    let texture = null;

    if (width >= 2 * radius && height >= 2 * radius && pitch > 0) {
      let canvas = element.querySelector('canvas');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        canvas.className = 'age-dot-motion';
      }
      const context = canvas.getContext('2d');
      if (context) {
        const scale = Math.min(devicePixelRatio || 1, 3);
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        context.scale(scale, scale);
        context.fillStyle = style.getPropertyValue('--age-color').trim();

        const dots = [];
        const amplitude = pitch * .22;
        for (let row = 0, y = Math.min(pitch / 2, height / 2); y <= height - radius; row++, y += pitch) {
          const stagger = row % 2 ? pitch / 2 : 0;
          for (let x = Math.min(pitch / 2 + stagger, width / 2); x <= width - radius; x += pitch) {
            dots.push({
              x, y,
              phaseX: Math.random() * Math.PI * 2,
              phaseY: Math.random() * Math.PI * 2,
              speed: 7 + Math.random() * 8,
              reachX: Math.min(amplitude, x - radius, width - x - radius),
              reachY: Math.min(amplitude, y - radius, height - y - radius),
            });
          }
        }

        if (dots.length) {
          if (!canvas.isConnected) element.append(canvas);
          element.classList.add('age-dots-rendered');
          texture = { context, width, height, radius, dots };
        }
      }
    }

    if (!texture) element.classList.remove('age-dots-rendered');
    textures.set(element, texture);
    return texture;
  }

  function draw(time) {
    frame = 0;
    for (const area of visibleAreas) {
      for (const element of area) {
        const texture = getTexture(element);
        if (!texture) continue;
        const { context, width, height, radius, dots } = texture;
        context.clearRect(0, 0, width, height);
        context.beginPath();
        for (const dot of dots) {
          const rate = time * .001 * dot.speed;
          const x = dot.x + Math.sin(rate + dot.phaseX) * dot.reachX;
          const y = dot.y + Math.sin(rate * 1.4 + dot.phaseY) * dot.reachY;
          context.moveTo(x + radius, y);
          context.arc(x, y, radius, 0, Math.PI * 2);
        }
        context.fill();
      }
    }
    sync();
  }

  function sync() {
    if (visibleAreas.size && !reducedMotion.matches) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  const ageCounts = story.querySelector('#age-record-counts .age-count-svg');
  if (ageCounts && 'ResizeObserver' in window) {
    const matchDotScale = new ResizeObserver(([{ contentRect }]) => {
      const scale = contentRect.width / ageCounts.viewBox.baseVal.width;
      if (scale > 0) {
        ageCounts.closest('.age-counts').style.setProperty('--age-dot-scale', scale);
        textures = new WeakMap();
      }
    });
    matchDotScale.observe(ageCounts);
  }

  const areas = new Map(Array.from(
    story.querySelectorAll('.age-bar-row, #age-record-counts .age-count-svg'),
    area => [area, area.querySelectorAll('.age-bar-segment, .age-column-dots')]
  ));
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visibleAreas.add(areas.get(target));
      else visibleAreas.delete(areas.get(target));
    }
    sync();
  });
  for (const area of areas.keys()) observer.observe(area);
  window.addEventListener('resize', () => { textures = new WeakMap(); }, { passive: true });
  reducedMotion.addEventListener('change', sync);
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
  const growthEnter = 1 - progressBetween(bounds.top, viewport * .48, viewport * .86);
  seasonStage.style.setProperty('--growth-enter', growthEnter);
  seasonStage.style.setProperty('--growth-opacity', growthEnter * (1 - progressBetween(progress, .26, .39)));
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

  mountAgeDotMotion(story, reducedMotion);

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
