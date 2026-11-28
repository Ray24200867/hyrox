const colors = {
  total: '#eef4e8', doubles: '#b9ef5c', singles: '#8fcfbb',
  grid: '#2e4032', muted: '#a9b9a4', surface: '#0d130f',
};

const series = [
  { key: 'total', label: '样本总人次' },
  { key: 'doubles', label: '双人赛' },
  { key: 'singles', label: '单人赛' },
];

const chartLayouts = {
  wide: { width: 732, height: 326, left: 62, right: 653, bottom: 268, legendX: [69, 205, 331], font: 14 },
  compact: { width: 385, height: 326, left: 48, right: 335, bottom: 237, legendX: [49, 157, 252], font: 12 },
};

const escapeText = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const number = (value) => value.toLocaleString('en-US');

function textAt(x, y, value, options = {}) {
  const { anchor = 'start', size = 14, fill = colors.muted, className = '', weight = 500 } = options;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}" class="${className}">${escapeText(value)}</text>`;
}

function normalizeRows(rows) {
  return rows.flatMap((row) => {
    const match = String(row.year).match(/^(\d{4})\.(\d{2})\.(\d{2})(?:[–\-](\d{2}))?$/);
    if (!match) return [];
    const [, year, month, day, end] = match;
    const total = +row['样本总人次'];
    const doubles = +row['双人类'];
    const singles = +row['单人类（Open＋Pro）'];
    if (![total, doubles, singles].every((value) => Number.isFinite(value) && value >= 0)) return [];
    const date = `${month}.${day}${end ? `–${end}` : ''}`;
    return [{ year, date, exactDate: `${year}.${date}`, start: Date.UTC(+year, +month - 1, +day), total, doubles, singles }];
  }).sort((a, b) => a.start - b.start);
}

function eventDescription(event) {
  return `${event.exactDate}，${series.map(({ key, label }) => `${label} ${number(event[key])} 人次`).join('，')}`;
}

function renderLayout(events, name) {
  const { width, height, left, right, bottom, legendX, font } = chartLayouts[name];
  const compact = name === 'compact';
  const top = 54;
  const start = events[0].start;
  const elapsed = events.at(-1).start - start;
  const tickInterval = 3500;
  const maximum = Math.max(14000, Math.ceil(Math.max(...events.map((event) => event.total)) / tickInterval) * tickInterval);
  const x = (event) => left + 8 + (right - left - 16) * (elapsed ? (event.start - start) / elapsed : .5);
  const y = (count) => bottom - (bottom - top) * count / maximum;
  let content = series.map(({ key, label }, index) => {
    const lx = legendX[index];
    const ink = colors[key];
    return `<path d="M${lx},14h17" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/><circle cx="${lx + 8.5}" cy="14" r="2.5" fill="${ink}"/>`
      + textAt(lx + 24, 19, label, { size: font + 1, fill: ink });
  }).join('');
  content += textAt(left - 9, 37, '人次', { anchor: 'end', size: font });
  for (let tick = 0; tick <= maximum; tick += tickInterval) {
    const position = y(tick);
    content += `<line x1="${left}" y1="${position}" x2="${right}" y2="${position}" stroke="${colors.grid}" vector-effect="non-scaling-stroke"/>`
      + textAt(left - 8, position + 4, number(tick), { anchor: 'end', size: font - 1 });
  }

  series.forEach(({ key }, index) => {
    const ink = colors[key];
    if (events.length > 1) {
      const path = events.map((event, eventIndex) => `${eventIndex === 0 ? 'M' : 'L'}${x(event)},${y(event[key])}`).join(' ');
      content += `<path class="chapter-line" style="--mark-delay:${index * 65}ms" pathLength="1" d="${path}" stroke="${ink}" fill="none" stroke-width="${key === 'doubles' ? 3 : 2.5}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    content += events.map((event) => `<circle class="chapter-value" cx="${x(event)}" cy="${y(event[key])}" r="${compact ? 3.5 : 4.4}" fill="${ink}" stroke="${colors.surface}" stroke-width="1.3"/>`).join('');
    const latest = events.at(-1);
    content += textAt(x(latest) + 9, y(latest[key]) + 4, number(latest[key]), {
      fill: ink, size: compact ? 12 : 16, className: 'chapter-value', weight: 650,
    });
  });

  events.forEach((event, index) => {
    const mark = x(event);
    const stagger = compact && index % 2 ? 26 : 0;
    content += `<line x1="${mark}" y1="${bottom}" x2="${mark}" y2="${bottom + 4 + stagger}" stroke="${colors.grid}" vector-effect="non-scaling-stroke"/>`
      + textAt(mark, bottom + 17 + stagger, event.year, { anchor: 'middle', size: font, fill: colors.total })
      + textAt(mark, bottom + 33 + stagger, event.date, { anchor: 'middle', size: font - 1 });
    const hitStart = index ? (x(events[index - 1]) + mark) / 2 : left;
    const hitEnd = index === events.length - 1 ? right : (mark + x(events[index + 1])) / 2;
    content += `<rect x="${hitStart}" y="${top}" width="${hitEnd - hitStart}" height="${bottom - top}" fill="transparent"><title>${escapeText(eventDescription(event))}</title></rect>`;
  });

  const fallbackStyle = compact ? ' style="display:none"' : '';
  const description = escapeText(events.map(eventDescription).join('。'));
  return `<svg class="chapter-chart-svg chapter-hk-event-svg" data-layout="${name}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img"${fallbackStyle}><title>香港 HYROX 各场比赛折算人次</title><desc>${description}</desc>${content}</svg>`;
}

export function renderHongKongEventParticipation(rows) {
  const events = normalizeRows(rows);
  if (!events.length) return '';

  return `<style>
    .chapter-hk-events { container-type: inline-size; }
    .chapter-hk-events .chapter-hk-event-svg { display: block; width: 100%; height: auto; }
    @container (max-width: 500px) {
      .chapter-hk-events [data-layout="wide"] { display: none; }
      .chapter-hk-events [data-layout="compact"] { display: block !important; }
    }
  </style><div class="chapter-hk-events">${renderLayout(events, 'wide')}${renderLayout(events, 'compact')}</div>`;
}
