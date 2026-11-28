import { renderMainlandParticipation } from './chapters/participation.mjs?v=3';
import { renderHongKongEventParticipation } from './chapters/hong-kong-events.mjs';
import { renderStationsReduction, renderHongKongComponents } from './chapters/workstations.mjs';
import { renderRoxzoneDistribution, renderQuartileGaps } from './chapters/pace.mjs';

import { initOpeningTrendTooltip } from './chapters/opening-trend-tooltip.mjs';

const trendFigure = document.querySelector('.opening-trend');
const trendSvg = trendFigure.querySelector('.opening-trend-svg');
const trendMonths = JSON.parse(document.getElementById('opening-trend-data').textContent);
initOpeningTrendTooltip(trendFigure, trendMonths);

const trendAxisNumbers = [...trendSvg.querySelectorAll('text.search-axis[text-anchor="end"]')];
function alignTrendHeading() {
  const firstNumber = Math.min(...trendAxisNumbers.map(tick => tick.getBoundingClientRect().left));
  const inset = firstNumber - trendFigure.getBoundingClientRect().left;
  if (Number.isFinite(inset)) {
    trendFigure.style.setProperty('--trend-label-inset', `${Math.max(0, inset)}px`);
  }
}
new ResizeObserver(alignTrendHeading).observe(trendSvg);
alignTrendHeading();

const panels = [...document.querySelectorAll('[data-chapter-chart]')];
const renderers = {
  'hong-kong': data => renderHongKongEventParticipation(data.participation.hong_kong.events),
  mainland: data => renderMainlandParticipation(data.participation.mainland.events),
  'station-reduction': data => renderStationsReduction(data.stations),
  'hong-kong-components': data => renderHongKongComponents(data.components),
  roxzone: data => renderRoxzoneDistribution(data.pace.roxzone),
  'quartile-gaps': data => renderQuartileGaps(data.pace.quartileGaps),
};

const nearViewport = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      nearViewport.unobserve(entry.target);
    }
  }
}, { rootMargin: '0px 0px -8% 0px' });

for (const passage of document.querySelectorAll('.news-enter, [data-chapter-chart]')) {
  nearViewport.observe(passage);
}
document.body.classList.add('news-enhanced');

function showError(panel) {
  const graphic = panel.querySelector('.news-graphic');
  if (!graphic.hasChildNodes()) graphic.textContent = '图表暂时未能加载，请刷新页面。';
}

try {
  const file = await fetch('assets/chapter-data.json?v=mainland-events');
  if (!file.ok) throw new Error(`HTTP ${file.status}`);
  const data = await file.json();
  for (const panel of panels) {
    try {
      panel.querySelector('.news-graphic').innerHTML = renderers[panel.dataset.chapterChart](data);
    } catch (error) {
      console.error('Unable to render chart', panel.dataset.chapterChart, error);
      showError(panel);
    }
  }
} catch (error) {
  console.error('Unable to load chapter data', error);
  for (const panel of panels) showError(panel);
}
