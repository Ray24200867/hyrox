import { mountNewsVideos } from './hyrox-news-video.mjs?v=3';
import { mountCategoryTrack } from './category-track.mjs?v=8';
import { mountSeasonEightResults } from './season-eight-results.mjs?v=4';

const mediaIntro = document.querySelector('.hyrox-news-intro');
if (mediaIntro) {
  const revealIntro = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      mediaIntro.classList.add('hyrox-news-entered');
      revealIntro.disconnect();
    }
  }, { threshold: .18 });
  revealIntro.observe(mediaIntro);

  mountNewsVideos(mediaIntro);
}

const story = document.querySelector('.editorial-story');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const categoryTrack = story?.querySelector('.category-global');
if (categoryTrack) mountCategoryTrack(categoryTrack);
if (story) mountSeasonEightResults(story);

const seasonChart = document.querySelector('#season-records');
const seasonOverview = seasonChart?.querySelector('.season-overview');
const seasonStory = document.querySelector('.season-story');
const seasonStage = seasonStory?.querySelector('.season-stage');
const seasonEvents = seasonStory?.querySelector('.season-events-section');
const seasonNineAnchor = seasonStory?.querySelector('.season-nine-anchor');
const seasonColumns = Array.from(seasonStory?.querySelectorAll('.season-event') ?? []);
const pinSeasons = window.matchMedia('(min-width: 781px) and (min-height: 660px) and (pointer: fine)');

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
    if (seasonOverview.getBoundingClientRect().top < viewport * .66) {
      seasonOverview.classList.add('editorial-seen');
    }
    if (seasonEvents.getBoundingClientRect().top < viewport * .75) {
      seasonEvents.classList.add('season-events-playing');
    }
    return;
  }

  const bounds = seasonStory.getBoundingClientRect();
  if (bounds.top > viewport || bounds.bottom < 0) return;
  const progress = progressBetween(-bounds.top, 0, bounds.height - seasonStage.offsetHeight);
  const chartTop = bounds.top + seasonChart.offsetTop;
  const growthEnter = 1 - progressBetween(chartTop, viewport * .15, viewport * .60);
  const copyEnter = 1 - progressBetween(chartTop, -viewport * .16, viewport * .06);
  seasonStage.style.setProperty('--growth-copy', copyEnter);
  seasonStage.style.setProperty('--growth-enter', growthEnter);
  seasonStage.style.setProperty('--growth-opacity', growthEnter * (1 - progressBetween(progress, .26, .39)));
  seasonStage.style.setProperty('--events-opacity', progressBetween(progress, .39, .53));
  if (progress >= .53) seasonEvents.classList.add('season-events-playing');
  if (progress < .39) seasonEvents.classList.remove('season-events-playing');
  seasonStage.dataset.phase = progress < .39 ? 'growth' : 'events';
}

if (seasonChart) {
  const points = Array.from(seasonChart.querySelectorAll('.season-point'));
  const picker = document.createElement('div');
  picker.className = 'season-picker';
  const options = picker.appendChild(document.createElement('select'));
  options.setAttribute('aria-label', '选择赛季');
  const readout = picker.appendChild(document.createElement('output'));
  readout.setAttribute('aria-live', 'polite');
  seasonOverview.querySelector('svg').after(picker);

  function selectSeason(point) {
    for (const candidate of points) {
      candidate.setAttribute('aria-pressed', String(candidate === point));
    }
    options.selectedIndex = points.indexOf(point);
    readout.value = point.getAttribute('aria-label');
  }

  for (const [index, point] of points.entries()) {
    options.add(new Option(`第 ${index + 1} 赛季`, String(index)));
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
  options.addEventListener('change', () => selectSeason(points[options.selectedIndex]));
  selectSeason(points.find(point => point.getAttribute('aria-pressed') === 'true') ?? points[0]);
}

if (story && 'IntersectionObserver' in window) {
  const scenes = Array.from(story.querySelectorAll('.editorial-scene'), scene => ({
    scene,
    stagedFinishChart: scene.id === 'finish-time-range',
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

    for (const { scene, stagedFinishChart, chart, steps, marks } of scenes) {
      const bounds = scene.getBoundingClientRect();
      if (bounds.top > viewport || bounds.bottom < 0) continue;
      if (stagedFinishChart) {
        const chartProgress = 1 - progressBetween(bounds.top, -viewport * .05, viewport * .17);
        scene.style.setProperty('--finish-chart-enter', chartProgress);
        scene.toggleAttribute('data-chart-ready', chartProgress === 1);
        if (chartProgress < 1) {
          delete scene.dataset.active;
          continue;
        }
      }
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

  const chapterTwoHeading = story.querySelector('#together-heading');
  if (chapterTwoHeading) {
    const chapterTwoObserver = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      story.classList.add('chapter-two-entered');
      observer.disconnect();
    }, { threshold: .16 });
    chapterTwoObserver.observe(chapterTwoHeading);
  }

  for (const element of story.querySelectorAll('.editorial-reveal, .editorial-chart')) {
    if (element !== seasonOverview) reveal.observe(element);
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
