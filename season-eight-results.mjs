import { mountSeasonEightParticles } from './season-eight-particles.mjs?v=2';

const dataRoot = new URL('./assets/season-eight-results/', import.meta.url);
const pageSize = 160;
const number = new Intl.NumberFormat('zh-CN');
const buckets = Array.from({ length: 22 }, (_, index) => String(55 + 5 * index));

function bucketLabel(bucket) {
  if (bucket === '55') return '低于 60 分钟';
  if (bucket === '160') return '160 分钟及以上';
  if (bucket === 'unavailable') return '未列完赛时间';
  return bucket + '–' + (Number(bucket) + 5) + ' 分钟';
}

function timeLabel(seconds) {
  if (!seconds) return '未列完赛时间';
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

export function mountSeasonEightResults(story) {
  const distribution = story.querySelector('#finish-time-by-age');
  const counts = story.querySelector('#age-record-counts');
  const dialog = story.querySelector('#season-eight-records');
  if (!distribution || !counts || !dialog) return;
  const form = dialog.querySelector('.record-filters');
  const age = form.elements.age;
  const times = form.elements.time;
  const dots = dialog.querySelector('.record-dots');
  const detail = dialog.querySelector('.record-selection');
  const status = dialog.querySelector('.record-status');
  const pageLabel = dialog.querySelector('.record-page');
  const next = dialog.querySelector('[data-page="next"]');
  const previous = dialog.querySelector('[data-page="previous"]');
  const cache = new Map();
  const palette = new Map();
  let results = [];
  let events = [];
  let page = 0;
  let requestNumber = 0;

  for (const item of distribution.querySelectorAll('.age-distribution-key li')) {
    const label = item.firstChild.textContent.trim();
    const group = label.replace(/ 岁$/, '');
    palette.set(group, item.style.getPropertyValue('--age-color'));
    age.add(new Option(label, group));
  }
  times.add(new Option('全部用时', 'all'));
  for (const bucket of [...buckets, 'unavailable']) times.add(new Option(bucketLabel(bucket), bucket));

  function load(name) {
    if (!cache.has(name)) {
      cache.set(name, (async () => {
        const response = await fetch(new URL(name, dataRoot));
        if (!response.ok) throw new Error('HTTP ' + response.status);
        if (!name.endsWith('.gz')) return response.json();
        const payload = await response.arrayBuffer();
        const bytes = new Uint8Array(payload);
        if (bytes[0] !== 31 || bytes[1] !== 139) return JSON.parse(new TextDecoder().decode(payload));
        const stream = new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(stream).json();
      })().catch(error => {
        cache.delete(name);
        throw error;
      }));
    }
    return cache.get(name);
  }

  function formatRecord([name, eventId, seconds, gender], age) {
    const group = gender === 'male' ? '男子 Open' : gender === 'female' ? '女子 Open' : 'Open';
    const location = events[eventId] || '场次未列';
    const ageLabel = age === '未列年龄' ? age : age + ' 岁';
    return [name || '姓名未列', [timeLabel(seconds), location, group, ageLabel].join(' · ')];
  }

  function renderPage() {
    const offset = page * pageSize;
    const fragment = document.createDocumentFragment();
    const slice = results.slice(offset, offset + pageSize);
    for (const [index, result] of slice.entries()) {
      const [name, , seconds] = result;
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', [name || '姓名未列', timeLabel(seconds)].join(' · '));
      button.setAttribute('aria-pressed', 'false');
      button.style.setProperty('--dot-color', palette.get(age.value));
      button.style.setProperty('--dot-delay', (-Math.random() * 2).toFixed(2) + 's');
      button.style.setProperty('--dot-duration', (.55 + Math.random() * .6).toFixed(2) + 's');
      button.style.setProperty('--dot-direction', index % 2 ? '-1' : '1');
      function showResult() {
        dots.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        const [athlete, summary] = formatRecord(result, age.value);
        detail.querySelector('strong').textContent = athlete;
        detail.querySelector('span').textContent = summary;
        detail.hidden = false;
      }
      button.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') showResult();
      });
      button.addEventListener('focus', showResult);
      button.addEventListener('click', showResult);
      fragment.append(button);
    }
    dots.replaceChildren(fragment);
    detail.hidden = true;
    previous.disabled = page === 0;
    next.disabled = offset + pageSize >= results.length;
    pageLabel.textContent = slice.length ? number.format(offset + 1) + '–' + number.format(offset + slice.length) : '';
  }

  async function showRecords() {
    const request = ++requestNumber;
    const group = age.value;
    const selected = times.value;
    results = [];
    page = 0;
    renderPage();
    status.textContent = '正在加载成绩…';
    try {
      const selectedBuckets = selected === 'all' ? [...buckets, 'unavailable'] : [selected];
      const [eventNames, ...records] = await Promise.all([
        load('events.json'),
        ...selectedBuckets.map(bucket => load(bucket + '.json.gz')),
      ]);
      if (request !== requestNumber) return;
      events = eventNames;
      results = records.flatMap(bucket => bucket[group] ?? []);
      status.textContent = results.length ? number.format(results.length) + ' 条成绩' : '这个年龄组在该区间没有记录。';
      renderPage();
    } catch {
      if (request === requestNumber) status.textContent = '成绩加载失败，请重新选择年龄组或用时区间。';
    }
  }

  function open(group, bucket) {
    age.value = group;
    times.value = bucket;
    if (!dialog.open) dialog.showModal();
    showRecords();
  }

  for (const [index, row] of [...distribution.querySelectorAll('.age-bar-row')].entries()) {
    for (const segment of row.querySelectorAll('.age-bar-segment')) {
      const group = segment.title.split(' · ')[1].replace(/ 岁$/, '');
      segment.addEventListener('click', () => open(group, buckets[index]));
    }
  }
  for (const column of counts.querySelectorAll('.age-column-dots')) {
    const group = column.closest('g').querySelector('.age-column-label').textContent;
    column.addEventListener('click', () => open(group, 'all'));
  }
  for (const opener of story.querySelectorAll('[data-season-eight-results]')) {
    opener.addEventListener('click', () => open(opener.dataset.age ?? '30–34', opener.dataset.seasonEightResults));
  }
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('change', showRecords);
  previous.addEventListener('click', () => { page--; renderPage(); });
  next.addEventListener('click', () => { page++; renderPage(); });
  dialog.addEventListener('close', () => { requestNumber++; });

  async function prepareCharts() {
    const files = [...buckets, 'unavailable'];
    const [names, ...datasets] = await Promise.all([
      load('events.json'),
      ...files.map(bucket => load(bucket + '.json.gz')),
    ]);
    events = names;
    const byBucket = new Map(files.map((bucket, index) => [bucket, datasets[index]]));
    mountSeasonEightParticles({ counts, distribution, palette, datasets: byBucket, buckets, formatRecord });
  }

  const loading = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    loading.disconnect();
    prepareCharts().catch(() => {});
  }, { rootMargin: '100% 0px' });
  loading.observe(counts);
  loading.observe(distribution);
}
