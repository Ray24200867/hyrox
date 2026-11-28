const participationColors = {
  lime: '#b9ef5c',
  mint: '#a5dcca',
  text: '#eaf0e5',
  muted: '#a9b9a4',
  grid: '#2b3d2e',
  surface: '#101712',
};

const escapeParticipation = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const participationCount = (value) => value.toLocaleString('en-US');
const participationPercent = (value) => `${value.toFixed(1)}%`;

function participationText(x, y, value, { anchor = 'start', size = 14, fill = participationColors.muted, className = '' } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" class="${className}">${escapeParticipation(value)}</text>`;
}

function participationGrid(x1, y1, x2, y2) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${participationColors.grid}" vector-effect="non-scaling-stroke"/>`;
}

function participationSvg(width, height, className, title, summary, content) {
  return `<svg class="chapter-chart-svg ${className}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="display:block;width:100%;height:auto" role="img"><title>${escapeParticipation(title)}</title><desc>${escapeParticipation(summary)}</desc>${content}</svg>`;
}

function participationLegend(x, y, label, color, line = false) {
  const swatch = line
    ? `<path d="M${x},${y - 5}h16" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/><circle cx="${x + 8}" cy="${y - 5}" r="2.6" fill="${color}"/>`
    : `<rect x="${x}" y="${y - 10}" width="15" height="9" rx="2" fill="${color}"/>`;
  return swatch + participationText(x + 23, y, label, { fill: color, size: 15 });
}

export function renderHongKongParticipation(rows) {
  const years = [...rows].sort((a, b) => a.year - b.year);
  if (!years.length) return '';

  const width = 432;
  const height = 320;
  const left = 62;
  const right = 378;
  const top = 58;
  const bottom = 275;
  const maxRecords = Math.max(12000, Math.ceil(Math.max(...years.map((row) => row.total_records)) / 3000) * 3000);
  const maxShare = Math.max(60, Math.ceil(Math.max(...years.map((row) => row.double_record_share)) / 60) * 60);
  const x = (index) => left + 9 + (right - left - 18) * (years.length === 1 ? 0.5 : index / (years.length - 1));
  const y = (value, max) => bottom - value / max * (bottom - top);

  let content = participationLegend(left, 18, '成绩记录总数', participationColors.mint, true)
    + participationLegend(230, 18, '双人赛记录占比', participationColors.lime, true)
    + participationText(left - 10, 43, '条', { anchor: 'end', fill: participationColors.mint });
  for (let step = 0; step <= 3; step += 1) {
    const position = y(step, 3);
    content += participationGrid(left, position, right, position)
      + participationText(left - 10, position + 5, participationCount(maxRecords * step / 3), { anchor: 'end', fill: participationColors.mint })
      + participationText(right + 10, position + 5, `${maxShare * step / 3}%`, { fill: participationColors.lime });
  }

  const series = [
    { key: 'total_records', scale: maxRecords, color: participationColors.mint, format: participationCount, label: '成绩记录总数' },
    { key: 'double_record_share', scale: maxShare, color: participationColors.lime, format: participationPercent, label: '双人赛记录占比' },
  ];
  series.forEach(({ key, scale, color, format, label }, seriesIndex) => {
    const points = years.map((row, index) => ({ index, x: x(index), y: y(row[key], scale), row }));
    const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
    if (points.length > 1) {
      content += `<path class="chapter-line" style="--mark-delay:${seriesIndex * 80}ms" d="${path}" pathLength="1" fill="none" stroke="${color}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    for (const point of points) {
      const value = format(point.row[key]);
      content += `<circle class="chapter-value" cx="${point.x}" cy="${point.y}" r="4.1" fill="${color}" stroke="${participationColors.surface}" stroke-width="1.3"><title>${point.row.year} 年 · ${label} ${value}</title></circle>`
        + participationText(point.x, point.y - 9, value, { anchor: 'middle', size: 15, fill: color, className: 'chapter-value' });
    }
  });
  years.forEach((row, index) => {
    content += participationText(x(index), bottom + 25, row.year, { anchor: 'middle', size: 15, fill: participationColors.text });
  });

  const summary = years.map((row) => `${row.year} 年 ${participationCount(row.total_records)} 条，双人赛 ${participationPercent(row.double_record_share)}`).join('。');
  return participationSvg(width, height, 'chapter-hk-participation-svg', '香港各年成绩记录总数及双人赛记录占比', summary, content);
}

export function renderMainlandParticipation(events) {
  const bars = events.map((event, index) => {
    const { city, start_date: start, end_date: end, athlete_finishes: total } = event;
    const date = start.replaceAll('-', '.') + (start === end ? '' : '–' + end.slice(-2));
    const doubles = 100 * event.double_finishes / total;
    const team = 100 * (event.double_finishes + event.relay_finishes) / total;
    const relay = team - doubles;
    const teamLabel = participationPercent(team);
    const details = `双人赛 ${participationPercent(doubles)}，接力 ${participationPercent(relay)}，单人赛 ${participationPercent(100 - team)}`;
    return `
      <li class="mainland-event">
        <div class="mainland-event-heading">
          <strong>${escapeParticipation(city)}</strong>
          <span>${escapeParticipation(date)} · n = ${participationCount(total)}</span>
          <strong class="mainland-event-total" aria-label="团体类合计 ${teamLabel}">${teamLabel}</strong>
        </div>
        <div class="mainland-event-track" role="img" aria-label="${details}">
          <div class="mainland-event-team chapter-bar chapter-bar-horizontal" style="width:${team}%;--mark-delay:${index * 45}ms" aria-hidden="true">
            <span class="mainland-event-doubles" style="width:${doubles / team * 100}%">${participationPercent(doubles)}</span>
            <span class="mainland-event-relay">${participationPercent(relay)}</span>
          </div>
        </div>
      </li>`;
  });
  return `
    <ul class="mainland-chart-legend" aria-label="图例">
      <li class="mainland-legend-doubles">双人赛（Doubles＋Pro Doubles）</li>
      <li class="mainland-legend-relay">接力（Relay）</li>
      <li class="mainland-legend-single">单人赛（余下占比）</li>
    </ul>
    <p class="mainland-chart-total-label">团体类合计 / 全部折算参赛人次</p>
    <ol class="mainland-event-list">${bars.join('')}</ol>
    <p class="mainland-chart-total-label">每条完整底条 = 100%</p>`;
}
