const svgNamespace = 'http://www.w3.org/2000/svg';
const plot = { left: 47, right: 609, top: 19, bottom: 198 };
const partialMonth = '2026-11';
const isActiveClass = 'trend-inspectable';

function svgElement(name, attributes) {
  const element = document.createElementNS(svgNamespace, name);
  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, value);
  }
  return element;
}

function monthLabel(month) {
  const [year, monthNumber] = month.split('-');
  return `${year} 年 ${Number(monthNumber)} 月`;
}

export function initOpeningTrendTooltip(figure, points) {
  const svg = figure?.querySelector('.opening-trend-svg');
  const clip = svg?.querySelector('#opening-trend-clip');
  if (!svg || !clip || !points?.length) return;

  const months = [...points].sort((a, b) => a.x - b.x);
  const cursor = svgElement('line', {
    class: 'opening-trend-cursor', y1: plot.top, y2: plot.bottom,
    'vector-effect': 'non-scaling-stroke',
  });
  const dot = svgElement('circle', { class: 'opening-trend-dot', r: 4.5 });
  const focus = svgElement('g', {
    class: 'opening-trend-focus', 'aria-hidden': 'true', 'pointer-events': 'none', display: 'none',
  });
  focus.append(cursor, dot);
  const probe = svgElement('rect', {
    class: 'opening-trend-probe',
    x: plot.left, y: plot.top, width: plot.right - plot.left, height: plot.bottom - plot.top,
    fill: 'transparent', 'pointer-events': 'none', 'aria-hidden': 'true',
  });
  svg.append(focus, probe);

  const readout = document.createElement('div');
  readout.className = 'opening-trend-tooltip';
  readout.hidden = true;
  readout.setAttribute('aria-hidden', 'true');
  const date = document.createElement('strong');
  date.className = 'opening-trend-tooltip-date';
  const value = document.createElement('span');
  value.className = 'opening-trend-tooltip-value';
  const partial = document.createElement('span');
  partial.className = 'opening-trend-tooltip-note';
  partial.textContent = '数据截至 27 日';
  readout.append(date, value, partial);

  const keyboard = document.createElement('div');
  keyboard.className = 'opening-trend-keyboard sr-only';
  keyboard.setAttribute('role', 'slider');
  keyboard.setAttribute('aria-label', '全球月度搜索热度，按左右方向键查看月份');
  keyboard.setAttribute('aria-valuemin', '1');
  keyboard.tabIndex = -1;
  figure.append(keyboard, readout);
  let selected;
  let keyboardMode = false;

  function active() {
    return figure.classList.contains(isActiveClass);
  }

  function visibleMonths() {
    const edge = Number(clip.getAttribute('x')) + Number(clip.getAttribute('width'));
    return months.filter((point) => point.x <= edge + .01);
  }

  function coordinates(x, y, matrix) {
    const point = svg.createSVGPoint();
    point.x = x;
    point.y = y;
    return point.matrixTransform(matrix);
  }

  function positionReadout() {
    if (!selected || !active()) return;
    const matrix = svg.getScreenCTM();
    const bounds = figure.getBoundingClientRect();
    if (!matrix || !bounds.width || !bounds.height) return;
    const point = coordinates(selected.x, selected.y, matrix);
    const graphTop = coordinates(plot.left, plot.top, matrix).y;
    const scaleX = figure.clientWidth / bounds.width;
    const scaleY = figure.clientHeight / bounds.height;
    const localX = (point.x - bounds.left) * scaleX;
    const localY = (point.y - bounds.top) * scaleY;
    const tooltipWidth = readout.offsetWidth;
    const tooltipHeight = readout.offsetHeight;
    const maxLeft = Math.max(4, figure.clientWidth - tooltipWidth - 4);
    const left = Math.max(4, Math.min(maxLeft, localX - tooltipWidth / 2));
    const top = point.y - graphTop >= (tooltipHeight + 10) / scaleY
      ? localY - tooltipHeight - 10
      : localY + 10;
    readout.style.left = `${left}px`;
    readout.style.top = `${top}px`;
  }

  function updateKeyboard(point, visible) {
    keyboard.setAttribute('aria-valuemax', String(Math.max(1, visible.length)));
    if (!point) return;
    keyboard.setAttribute('aria-valuenow', String(visible.indexOf(point) + 1));
    const partialText = point.month === partialMonth ? '，数据截至 27 日' : '';
    keyboard.setAttribute('aria-valuetext', `${monthLabel(point.month)}，热度指数 ${point.value}${partialText}`);
  }

  function inspect(point, visible) {
    if (!point || !active()) return;
    const isPartial = point.month === partialMonth;
    selected = point;
    cursor.setAttribute('x1', point.x);
    cursor.setAttribute('x2', point.x);
    dot.setAttribute('cx', point.x);
    dot.setAttribute('cy', point.y);
    focus.removeAttribute('display');
    date.textContent = monthLabel(point.month);
    value.textContent = `热度指数 ${point.value}`;
    partial.hidden = !isPartial;
    readout.hidden = false;
    updateKeyboard(point, visible);
    positionReadout();
  }

  function close() {
    selected = undefined;
    focus.setAttribute('display', 'none');
    readout.hidden = true;
  }

  function syncActive() {
    const visible = visibleMonths();
    const inspectable = active() && visible.length > 0;
    probe.setAttribute('pointer-events', inspectable ? 'all' : 'none');
    keyboard.tabIndex = inspectable ? 0 : -1;
    if (inspectable) {
      if (selected && !visible.includes(selected)) close();
      updateKeyboard(selected ?? visible[0], visible);
    } else {
      if (document.activeElement === keyboard) keyboard.blur();
      close();
    }
  }

  function inspectPointer(event) {
    if (!active()) return;
    const matrix = svg.getScreenCTM();
    const visible = visibleMonths();
    if (!matrix || !visible.length) return;
    const x = coordinates(event.clientX, event.clientY, matrix.inverse()).x;
    const closest = visible.reduce((best, point) => (
      Math.abs(point.x - x) < Math.abs(best.x - x) ? point : best
    ));
    keyboardMode = false;
    inspect(closest, visible);
  }

  probe.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch') inspectPointer(event);
  });
  probe.addEventListener('click', inspectPointer);
  probe.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'touch' && !keyboardMode) close();
  });
  document.addEventListener('pointerdown', (event) => {
    if (selected && !figure.contains(event.target)) close();
  }, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && selected && active()) close();
  });

  keyboard.addEventListener('focus', () => {
    keyboardMode = true;
    const visible = visibleMonths();
    inspect(selected ?? visible[0], visible);
  });
  keyboard.addEventListener('blur', () => {
    keyboardMode = false;
    close();
  });
  keyboard.addEventListener('keydown', (event) => {
    if (!active()) return;
    const visible = visibleMonths();
    const current = Number(keyboard.getAttribute('aria-valuenow')) - 1;
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = current - 1; break;
      case 'ArrowRight': next = current + 1; break;
      case 'Home': next = 0; break;
      case 'End': next = visible.length - 1; break;
      default: return;
    }
    event.preventDefault();
    keyboardMode = true;
    inspect(visible[Math.max(0, Math.min(next, visible.length - 1))], visible);
  });

  const activityObserver = new MutationObserver(syncActive);
  activityObserver.observe(figure, { attributes: true, attributeFilter: ['class'] });
  activityObserver.observe(clip, { attributes: true, attributeFilter: ['width'] });
  new ResizeObserver(positionReadout).observe(svg);
  syncActive();
  return { close };
}
