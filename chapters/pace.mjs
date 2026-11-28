const palette = {
  lime: '#b9ef5c',
  mint: '#8edcc1',
  olive: '#788b72',
  text: '#eaf0e5',
  muted: '#a9b9a4',
  grid: '#2b3d2e',
  background: '#111810',
};

const divisions = {
  open: 'Open',
  pro: 'Pro',
  doubles: 'Doubles',
  pro_doubles: 'Pro Doubles',
  relay: 'Relay',
};

const genders = [
  { key: 'male', label: '男子', color: palette.lime },
  { key: 'female', label: '女子', color: palette.mint },
];

const gapComponents = [
  { key: 'running', label: '跑步', color: palette.lime },
  { key: 'workout', label: '器械', color: palette.mint },
  { key: 'roxzone', label: 'Roxzone', color: palette.olive },
];

const finite = (value) => Number.isFinite(value) && value >= 0;
const count = (value) => value.toLocaleString('en-US');
const minutes = (value) => value.toFixed(2);
const relative = (value) => value === 0 ? '0%' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
const escapeText = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function label(x, y, value, { anchor = 'start', size = 13, fill = palette.muted, valueLabel = false } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${fill}"${valueLabel ? ' class="chapter-value"' : ''}>${escapeText(value)}</text>`;
}

function line(x1, y1, x2, y2, { stroke = palette.grid, weight = 1 } = {}) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${weight}" vector-effect="non-scaling-stroke"/>`;
}

function chart(width, height, chartClass, title, description, content) {
  return `<svg class="chapter-chart-svg ${chartClass}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="display:block;width:100%;height:auto" role="img"><title>${escapeText(title)}</title><desc>${escapeText(description)}</desc>${content}</svg>`;
}

function legend(x, y, title, color, drawLine = false) {
  const swatch = drawLine
    ? `<path d="M${x},${y - 4}h16" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/><circle cx="${x + 8}" cy="${y - 4}" r="3" fill="${color}"/>`
    : `<rect x="${x}" y="${y - 10}" width="15" height="9" rx="2" fill="${color}"/>`;
  return swatch + label(x + 22, y, title, { fill: palette.text, size: 14 });
}

export function renderRoxzoneDistribution(roxzone) {
  const groups = (roxzone?.groups ?? []).filter((group) => (
    divisions[group.division] && [
      group.lower_whisker_minutes, group.q1_minutes, group.median_minutes,
      group.q3_minutes, group.upper_whisker_minutes, group.valid_records,
    ].every(finite)
  ));
  if (!groups.length) return '';

  const width = 432;
  const left = 100;
  const right = 366;
  const top = 68;
  const rowHeight = 43;
  const bottom = top + groups.length * rowHeight;
  const maximum = Math.max(20, Math.ceil(Math.max(...groups.map((group) => group.upper_whisker_minutes)) / 5) * 5);
  const x = (value) => left + value / maximum * (right - left);

  let content = label(left, 20, '箱体为中间 50% · 竖线为中位数', { size: 14, fill: palette.text })
    + label(left, 42, '用时（分钟）')
    + label(427, 57, '中位数', { anchor: 'end' });
  for (let tick = 0; tick <= maximum; tick += 5) {
    const position = x(tick);
    content += line(position, top, position, bottom)
      + label(position, 58, tick, { anchor: 'middle' });
  }

  const summaries = [];
  groups.forEach((group, index) => {
    const {
      division, valid_records: n, lower_whisker_minutes: lower, upper_whisker_minutes: upper,
      q1_minutes: q1, q3_minutes: q3, median_minutes: median,
    } = group;
    const name = divisions[division];
    const y = top + (index + .5) * rowHeight;
    const mainGroup = division === 'open' || division === 'doubles';
    const color = mainGroup ? palette.lime : palette.mint;
    const description = `${name}，${count(n)} 条。中位数 ${minutes(median)} 分钟，中间一半为 ${minutes(q1)}–${minutes(q3)} 分钟，须端为 ${minutes(lower)}–${minutes(upper)} 分钟。`;
    summaries.push(description);

    content += label(left - 10, y - 1, name, { anchor: 'end', size: 14, fill: palette.text })
      + label(left - 10, y + 13, `n = ${count(n)}`, { anchor: 'end', size: 11.5 })
      + `<g tabindex="0" aria-label="${escapeText(description)}"><title>${escapeText(description)}</title>`
      + line(x(lower), y, x(upper), y, { stroke: palette.muted })
      + line(x(lower), y - 5, x(lower), y + 5, { stroke: palette.muted })
      + line(x(upper), y - 5, x(upper), y + 5, { stroke: palette.muted })
      + `<rect class="chapter-mark chapter-bar chapter-bar-horizontal" style="--mark-delay:${index * 42}ms" x="${x(q1)}" y="${y - 10}" width="${x(q3) - x(q1)}" height="20" rx="2" fill="${color}"/>`
      + line(x(median), y - 10, x(median), y + 10, { stroke: palette.background, weight: 2 })
      + label(427, y + 4, minutes(median), { anchor: 'end', size: 15, fill: color, valueLabel: true })
      + '</g>';
  });
  return chart(width, bottom + 11, 'chapter-roxzone-svg', '五类组别的 Roxzone 用时分布', summaries.join(' '), content);
}

export function renderQuartileGaps(quartileGaps) {
  const groups = (quartileGaps?.groups ?? []).filter((group) => (
    divisions[group.division] && finite(group.total) && gapComponents.every(({ key }) => finite(group[key]))
  ));
  if (!groups.length) return '';

  const width = 432;
  const left = 84;
  const right = 367;
  const top = 63;
  const rowHeight = 61;
  const bottom = top + groups.length * rowHeight;
  const maximum = Math.max(60, Math.ceil(Math.max(...groups.map((group) => group.total)) / 10) * 10);
  const x = (value) => left + value / maximum * (right - left);

  let content = legend(left, 19, '跑步', palette.lime)
    + legend(left + 69, 19, '器械', palette.mint)
    + legend(left + 138, 19, 'Roxzone', palette.olive)
    + label(426, 19, '分钟', { anchor: 'end' })
    + label(426, 53, '总差', { anchor: 'end' });
  for (let tick = 0; tick <= maximum; tick += 10) {
    const position = x(tick);
    content += line(position, top, position, bottom)
      + label(position, 53, tick, { anchor: 'middle' });
  }

  const summaries = [];
  groups.forEach((group, index) => {
    const gender = genders.find(({ key }) => key === group.gender)?.label ?? '';
    const name = divisions[group.division];
    const y = top + (index + .5) * rowHeight;
    const description = `${gender} ${name}，总差约 ${minutes(group.total)} 分钟。${gapComponents.map(({ key, label: component }) => `${component} ${minutes(group[key])} 分钟`).join('，')}。`;
    summaries.push(description);

    content += label(left - 9, y - 4, gender, { anchor: 'end' })
      + label(left - 9, y + 13, name, { anchor: 'end', size: 14, fill: palette.text });
    let offset = 0;
    gapComponents.forEach(({ key, label: component, color }, part) => {
      const value = group[key];
      const barLeft = x(offset);
      const barWidth = x(offset + value) - barLeft;
      const title = `${gender} ${name} · ${component}差 ${minutes(value)} 分钟`;
      content += `<rect class="chapter-mark chapter-bar chapter-bar-horizontal" style="--mark-delay:${(index * 3 + part) * 42}ms" x="${barLeft}" y="${y - 13}" width="${barWidth}" height="26" fill="${color}" tabindex="0" aria-label="${escapeText(title)}"><title>${escapeText(title)}</title></rect>`;
      if (barWidth >= 23) {
        content += label(barLeft + barWidth / 2, y + 4, minutes(value), {
          anchor: 'middle', size: barWidth < 34 ? 10.5 : 13, fill: palette.background, valueLabel: true,
        });
      }
      offset += value;
    });
    content += label(426, y + 5, minutes(group.total), {
      anchor: 'end', size: 16, fill: palette.text, valueLabel: true,
    });
  });

  return chart(width, bottom + 9, 'chapter-gaps-svg', '最快与最慢四分位之间的用时差距从何而来', summaries.join(' '), content);
}

export function renderRunComparison(runSplits) {
  const rows = (runSplits?.points ?? []).filter((point) => (
    Number.isInteger(point.run) && Number.isFinite(point.relative_to_own_run2_percent)
  ));
  if (!rows.length) return '';

  const runs = [...new Set(rows.map(({ run }) => run))].sort((a, b) => a - b);
  const width = 432;
  const left = 44;
  const right = 410;
  const top = 64;
  const bottom = 267;
  const minimum = Math.min(0, Math.floor(Math.min(...rows.map((row) => row.relative_to_own_run2_percent)) / 10) * 10);
  const maximum = Math.max(60, Math.ceil(Math.max(...rows.map((row) => row.relative_to_own_run2_percent)) / 10) * 10);
  const x = (run) => left + 10 + (right - left - 28) * (runs.length > 1 ? runs.indexOf(run) / (runs.length - 1) : .5);
  const y = (value) => bottom - (value - minimum) / (maximum - minimum) * (bottom - top);

  let content = legend(left, 19, '男子 Open', palette.lime, true)
    + legend(left + 117, 19, '女子 Open', palette.mint, true)
    + label(left, 44, '较个人 Run 2 用时变化', { size: 14 });
  for (let tick = minimum; tick <= maximum; tick += 10) {
    const position = y(tick);
    content += line(left, position, right, position)
      + label(left - 7, position + 4, `${tick > 0 ? '+' : ''}${tick}%`, { anchor: 'end' });
  }
  runs.forEach((run) => {
    content += label(x(run), bottom + 33, `Run ${run}`, { anchor: 'middle', size: 13, fill: palette.text });
  });

  const summaries = [];
  const marks = [];
  genders.forEach(({ key, label: name, color }, index) => {
    const points = rows.filter((row) => row.gender === key).sort((a, b) => a.run - b.run);
    if (!points.length) return;
    const positions = points.map((point) => ({
      x: x(point.run), y: y(point.relative_to_own_run2_percent), row: point,
    }));
    const path = positions.map((point, pointIndex) => `${pointIndex === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
    content += `<path class="chapter-line" style="--mark-delay:${index * 80}ms" d="${path}" pathLength="1" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
    summaries.push(`${name} Open：${points.map((point) => `Run ${point.run} ${relative(point.relative_to_own_run2_percent)}`).join('，')}。`);
    positions.forEach((point) => {
      const { run, records, median_minutes: median, relative_to_own_run2_percent: percent } = point.row;
      const isBaseline = run === 2 && percent === 0;
      if (isBaseline && index > 0) return;
      const title = isBaseline
        ? 'Run 2 · 男女基准 0%'
        : `${name} Open · Run ${run} · 较个人 Run 2 ${relative(percent)} · 用时中位数 ${minutes(median)} 分钟 · ${count(records)} 条`;
      marks.push(`<circle class="chapter-value" cx="${point.x}" cy="${point.y}" r="4.1" fill="${isBaseline ? palette.text : color}" stroke="${palette.background}" stroke-width="1.2" tabindex="0" aria-label="${escapeText(title)}"><title>${escapeText(title)}</title></circle>`);
      marks.push(label(point.x, point.y + (index === 0 ? -11 : 17), relative(percent), {
        anchor: 'middle', size: 13, fill: isBaseline ? palette.text : color, valueLabel: true,
      }));
    });
  });

  return chart(width, bottom + 47, 'chapter-run-svg', '2026 年香港站 Open 组 Run 2 至 Run 8 用时走势', summaries.join(' '), content + marks.join(''));
}
