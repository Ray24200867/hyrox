const colors = {
  lime: '#b9ef5c',
  jade: '#55b994',
  olive: '#748870',
  text: '#eaf0e5',
  muted: '#a9b9a4',
  grid: '#2b3d2e',
};

const genders = [
  { key: 'male', label: '男子', color: colors.lime },
  { key: 'female', label: '女子', color: colors.jade },
];

const divisions = [
  { key: 'open', label: 'Open', color: colors.olive },
  { key: 'doubles', label: 'Doubles', color: colors.lime },
];

const components = [
  { key: 'work_median_minutes', label: '器械' },
  { key: 'roxzone_median_minutes', label: 'Roxzone' },
  { key: 'run_median_minutes', label: '跑步' },
];

const escapeText = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function textAt(x, y, value, { anchor = 'start', size = 13, fill = colors.muted, className = '' } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" class="${className}">${escapeText(value)}</text>`;
}

function gridLine(x1, y1, x2, y2, opacity = 1) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colors.grid}" stroke-opacity="${opacity}" vector-effect="non-scaling-stroke"/>`;
}

function legendItem(x, y, label, color) {
  const swatch = `<rect x="${x}" y="${y - 9}" width="12" height="8" rx="1" fill="${color}" aria-hidden="true"/>`;
  return swatch + textAt(x + 18, y, label);
}

function chartSvg(width, height, title, content, className) {
  return `<svg class="chapter-chart-svg ${className}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="display:block;width:100%;height:auto" role="img"><title>${escapeText(title)}</title>${content}</svg>`;
}

function animatedBar(x, y, width, height, { color, direction, delay, title }) {
  return `<rect class="chapter-mark chapter-bar chapter-bar-${direction}" style="--mark-delay:${delay}ms" x="${x}" y="${y}" width="${width}" height="${height}" rx="1.5" fill="${color}"><title>${escapeText(title)}</title></rect>`;
}

export function renderStationsReduction(rows) {
  const stations = new Map();
  for (const row of rows) {
    const { gender, station, station_label: label, open_median_minutes: open, doubles_median_minutes: doubles } = row;
    if (!Number.isFinite(open) || !Number.isFinite(doubles) || open <= 0 || doubles < 0) continue;
    if (!stations.has(station)) stations.set(station, { label });
    stations.get(station)[gender] = {
      open, doubles, reduction: (1 - doubles / open) * 100, eventCount: row.matched_events,
    };
  }

  const rowsByStation = [...stations.values()];
  if (!rowsByStation.length) return '';

  const values = rowsByStation.flatMap((station) => genders.flatMap(({ key }) => (
    station[key] ? [station[key].reduction] : []
  )));
  const min = Math.min(0, Math.floor(Math.min(...values) / 10) * 10);
  const max = Math.max(50, Math.ceil(Math.max(...values) / 10) * 10);
  const chartWidth = 480;
  const plotLeft = 96;
  const plotRight = 422;
  const plotTop = 50;
  const rowHeight = 42;
  const plotBottom = plotTop + rowHeight * rowsByStation.length;
  const x = (value) => plotLeft + ((value - min) / (max - min)) * (plotRight - plotLeft);

  let content = legendItem(plotLeft, 19, '男子', colors.lime)
    + legendItem(plotLeft + 65, 19, '女子', colors.jade)
    + textAt(plotRight, 19, '用时减少比例', { anchor: 'end' });
  for (let percent = min; percent <= max; percent += 10) {
    const position = x(percent);
    content += gridLine(position, plotTop, position, plotBottom, percent === 0 ? 1 : .75)
      + textAt(position, plotTop - 8, `${percent}%`, { anchor: 'middle', size: 12 });
  }

  rowsByStation.forEach((station, index) => {
    const rowY = plotTop + index * rowHeight;
    content += textAt(plotLeft - 10, rowY + 25, station.label, { anchor: 'end', size: 14, fill: colors.text });
    genders.forEach((gender, genderIndex) => {
      const record = station[gender.key];
      if (!record) return;
      const { open, doubles, reduction, eventCount } = record;
      const y = rowY + 8 + genderIndex * 14;
      const valueX = x(reduction);
      const delay = (index * 2 + genderIndex) * 30;
      const description = `${station.label} · ${gender.label} · 用时减少 ${reduction.toFixed(1)}%。Open ${open.toFixed(2)} 分钟，Doubles ${doubles.toFixed(2)} 分钟，${eventCount} 场赛事等权汇总。`;
      content += animatedBar(Math.min(x(0), valueX), y, Math.abs(valueX - x(0)), 10, {
        color: gender.color, direction: 'horizontal', delay, title: description,
      });
      content += textAt(valueX + (reduction < 0 ? -6 : 6), y + 9, `${reduction.toFixed(1)}%`, {
        anchor: reduction < 0 ? 'end' : 'start', size: 12, fill: gender.color, className: 'chapter-value',
      });
    });
  });

  return chartSvg(chartWidth, plotBottom + 10, '内地与香港赛事，男子和女子双人组相比单人 Open 的八项器械用时减少比例', content, 'chapter-stations-svg');
}

export function renderHongKongComponents(rows) {
  const chartWidth = 400;
  const chartHeight = 255;
  const plotLeft = 38;
  const plotRight = 388;
  const plotTop = 54;
  const plotBottom = 224;
  const max = Math.max(50, ...rows.flatMap((row) => components.map(({ key }) => (
    Number.isFinite(row[key]) ? Math.ceil(row[key] / 10) * 10 : 0
  ))));
  const y = (minutes) => plotBottom - (minutes / max) * (plotBottom - plotTop);
  const groupWidth = (plotRight - plotLeft) / components.length;
  const barWidth = 35;
  const barGap = 5;

  const charts = genders.flatMap((gender) => {
    const genderRows = rows.filter((row) => row.gender === gender.key);
    if (!genderRows.length) return [];

    let content = textAt(plotLeft, 22, gender.label, { size: 19, fill: colors.text })
      + legendItem(106, 21, divisions[0].label, divisions[0].color)
      + legendItem(183, 21, divisions[1].label, divisions[1].color)
      + textAt(plotLeft, 43, '用时（分钟）', { size: 11 });

    for (let minutes = 0; minutes <= max; minutes += 10) {
      const position = y(minutes);
      content += gridLine(plotLeft, position, plotRight, position, minutes === 0 ? 1 : .75)
        + textAt(plotLeft - 8, position + 4, minutes, { anchor: 'end', size: 12 });
    }

    components.forEach(({ key, label }, componentIndex) => {
      const center = plotLeft + (componentIndex + .5) * groupWidth;
      content += textAt(center, plotBottom + 22, label, { anchor: 'middle', size: 14, fill: colors.text });

      divisions.forEach((division, divisionIndex) => {
        const record = genderRows.find((row) => row.division === division.key);
        const value = record?.[key];
        if (!Number.isFinite(value) || value < 0) return;
        const barX = center - barGap / 2 + (divisionIndex === 0 ? -barWidth : barGap);
        const barY = y(value);
        const formatted = value.toFixed(2);
        const sampleSize = Number.isFinite(record.valid_records) ? record.valid_records.toLocaleString('en-US') : '–';
        content += animatedBar(barX, barY, barWidth, plotBottom - barY, {
          color: division.color, direction: 'vertical', delay: (componentIndex * 2 + divisionIndex) * 45,
          title: `${gender.label} ${division.label} · ${label} · 中位数 ${formatted} 分钟 · ${sampleSize} 条有效记录`,
        });
        content += textAt(barX + barWidth / 2, barY - 7, formatted, {
          anchor: 'middle', size: 12, fill: divisionIndex === 0 ? colors.text : colors.lime, className: 'chapter-value',
        });
      });
    });

    return chartSvg(chartWidth, chartHeight, `2026 年香港站，${gender.label} Open 与 Doubles 的器械、Roxzone 及跑步中位用时`, content, 'chapter-components-svg');
  });

  return `<div class="chapter-chart-pairs">${charts.join('')}</div>`;
}
