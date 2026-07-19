import { supportedDevices, hotasDetails, hotasMap } from './data';
import { groupStyles, categoryStyles, getModifierStyle, modifierColors } from './styles';
import { isRedundantSpecialisation } from './parser/bindings';
import { transKey } from './utils';
import type { PhysicalKey, Modifier, Control } from './types';

const IMG_W = 3840;
const IMG_H = 2160;

function getHotasBox(device: string, index: number, key: string): { Type: string; x: number; y: number; width: number; height?: number } | null {
  const keyWithIndex = `${device}::${index}`;
  const detail = hotasDetails[device] ?? hotasDetails[keyWithIndex] ?? hotasDetails[hotasMap[device]] ?? hotasDetails[`${hotasMap[device]}::${index}`];
  if (!detail) return null;
  const box = detail[key] as { Type: string; x: number; y: number; width: number; height?: number } | undefined;
  if (!box || typeof box !== 'object') return null;
  return box;
}

function styleColor(styling: string, control: Control, modifierNum: number): string {
  if (styling === 'Modifier') return getModifierStyle(modifierNum).Color;
  if (styling === 'Category') return categoryStyles[control.Category ?? 'General']?.Color ?? 'Black';
  return groupStyles[control.Group]?.Color ?? 'Black';
}

function buildLines(physicalKey: PhysicalKey, modifiers: Record<string, Modifier[]>, styling: string, physicalKeySpec: string): { text: string; color: string; bg?: string }[] {
  const lines: { text: string; color: string; bg?: string }[] = [];

  // Modifier labels
  const modifierList = modifiers[physicalKeySpec] ?? [];
  for (const m of modifierList) {
    const color = styling === 'Modifier' ? getModifierStyle(m.Number).Color : (groupStyles.Modifier?.Color ?? 'Black');
    lines.push({ text: `Modifier ${m.Number}`, color });
  }

  if (physicalKeySpec.includes('::Joy')) {
    const pos = physicalKeySpec.replace('::Joy', '::Pos_Joy');
    const neg = physicalKeySpec.replace('::Joy', '::Neg_Joy');
    for (const m of modifiers[pos] ?? []) {
      const color = styling === 'Modifier' ? getModifierStyle(m.Number).Color : (groupStyles.Modifier?.Color ?? 'Black');
      lines.push({ text: `Modifier ${m.Number}`, color });
    }
    for (const m of modifiers[neg] ?? []) {
      const color = styling === 'Modifier' ? getModifierStyle(m.Number).Color : (groupStyles.Modifier?.Color ?? 'Black');
      lines.push({ text: `Modifier ${m.Number}`, color });
    }
  }

  // Unmodified controls
  const unmodified = physicalKey.Binds['Unmodified'];
  if (unmodified) {
    const sorted = Object.entries(unmodified.Controls).sort((a, b) => (a[1].Order ?? 999) - (b[1].Order ?? 999));
    for (const [, control] of sorted) {
      if (isRedundantSpecialisation(control, unmodified)) continue;
      lines.push({ text: control.Name, color: styleColor(styling, control, 0) });
    }
  }

  // Modified controls, sorted by modifier number
  const modified = Object.entries(physicalKey.Binds)
    .filter(([k]) => k !== 'Unmodified')
    .map(([k, bind]) => {
      const ms = modifiers[k] ?? [];
      const num = ms.find(m => m.ModifierKey === k)?.Number ?? 0;
      return { modifierKey: k, bind, num };
    })
    .sort((a, b) => a.num - b.num);

  for (const { modifierKey, bind, num } of modified) {
    const sorted = Object.entries(bind.Controls).sort((a, b) => (a[1].Order ?? 999) - (b[1].Order ?? 999));
    for (const [, control] of sorted) {
      if (isRedundantSpecialisation(control, bind)) continue;
      const label = styling === 'Modifier' ? control.Name : `${control.Name}[${num}]`;
      lines.push({ text: label, color: styleColor(styling, control, num) });
    }
  }

  return lines;
}

function computeBaseFont(lines: string[], boxWidth: number, boxHeight: number, max = 26): number {
  const totalChars = lines.reduce((sum, l) => sum + l.length, 0);
  const longest = Math.max(0, ...lines.map(l => l.length));
  if (totalChars === 0 || boxWidth <= 0 || boxHeight <= 0) return max;
  const availableHeight = Math.max(1, boxHeight - 4);

  for (let size = max; size >= 6; size--) {
    const charWidth = size * 0.55;
    const totalWidth = totalChars * charWidth;
    const longestRows = Math.max(1, Math.ceil((longest * charWidth) / boxWidth));
    const rowsNeeded = Math.max(longestRows, Math.ceil(totalWidth / boxWidth));
    const usedHeight = rowsNeeded * size * 1.5;
    if (usedHeight <= availableHeight) return size;
  }
  return 6;
}

function renderDevice(
  parent: HTMLElement,
  supportedDeviceKey: string,
  supportedDevice: { Template: string; HandledDevices: string[]; KeyDevices?: string[] },
  deviceIndex: number,
  physicalKeys: Record<string, PhysicalKey>,
  modifiers: Record<string, Modifier[]>,
  styling: string
): void {
  const template = supportedDevice.Template;
  const keyDevices = supportedDevice.KeyDevices ?? supportedDevice.HandledDevices;

  const matching: { spec: string; physicalKey: PhysicalKey; box: { Type: string; x: number; y: number; width: number; height?: number } }[] = [];
  for (const [spec, physicalKey] of Object.entries(physicalKeys)) {
    const itemDevice = physicalKey.Device;
    const itemIndex = Number(physicalKey.DeviceIndex);
    const itemKey = physicalKey.Key;
    const itemDeviceKey = `${itemDevice}::${itemIndex}`;
    if (itemIndex !== deviceIndex) continue;
    if (!keyDevices.includes(itemDevice) && !keyDevices.includes(itemDeviceKey)) continue;
    const box = getHotasBox(itemDevice, itemIndex, itemKey);
    if (!box) {
      console.warn(`No box for ${spec}`);
      continue;
    }
    matching.push({ spec, physicalKey, box });
  }

  if (matching.length === 0) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'device-wrapper';
  wrapper.style.position = 'relative';
  wrapper.style.width = '100%';
  wrapper.style.maxWidth = `${IMG_W}px`;
  wrapper.style.marginBottom = '1rem';

  const img = document.createElement('img');
  img.src = `/res/${template}.jpg`;
  img.alt = supportedDeviceKey;
  img.style.width = '100%';
  img.style.display = 'block';
  wrapper.appendChild(img);

  const title = document.createElement('h3');
  title.textContent = deviceIndex === 0 ? supportedDeviceKey : `${supportedDeviceKey} (${deviceIndex + 1})`;
  parent.appendChild(title);
  parent.appendChild(wrapper);

  const updateScale = () => {
    const scale = wrapper.offsetWidth / IMG_W;
    wrapper.style.setProperty('--scale', String(scale));
  };
  updateScale();
  new ResizeObserver(updateScale).observe(wrapper);

  for (const { spec, physicalKey, box } of matching) {
    const lines = buildLines(physicalKey, modifiers, styling, spec);
    if (lines.length === 0) continue;

    const leftPct = (box.x / IMG_W) * 100;
    const topPct = (box.y / IMG_H) * 100;
    const widthPct = (box.width / IMG_W) * 100;
    const heightPct = ((box.height ?? 54) / IMG_H) * 100;

    const el = document.createElement('div');
    el.className = 'device-label';
    el.style.position = 'absolute';
    el.style.left = `${leftPct}%`;
    el.style.top = `${topPct}%`;
    el.style.width = `${widthPct}%`;
    el.style.height = `${heightPct}%`;
    el.style.boxSizing = 'border-box';
    el.style.border = '1px solid rgba(255,0,0,0.8)';
    el.style.background = 'rgba(144,238,144,0.7)';
    el.style.display = 'flex';
    el.style.flexWrap = 'wrap';
    el.style.alignContent = 'center';
    el.style.justifyContent = 'center';
    el.style.alignItems = 'center';
    el.style.overflow = 'hidden';
    el.style.padding = '1px';
    el.title = lines.map(l => l.text).join('\n');

    const base = computeBaseFont(lines.map(l => l.text), box.width, box.height ?? 54);
    el.style.setProperty('--base', String(base));

    for (const line of lines) {
      const span = document.createElement('span');
      span.textContent = line.text;
      span.style.color = line.color;
      el.appendChild(span);
    }
    wrapper.appendChild(el);
  }
}

function legendItem(name: string, color: string): HTMLElement {
  const item = document.createElement('span');
  item.style.background = color;
  item.style.color = color.toLowerCase() === 'black' ? '#fff' : '#000';
  item.style.padding = '2px 6px';
  item.style.borderRadius = '4px';
  item.style.fontSize = '0.85rem';
  item.style.whiteSpace = 'nowrap';
  item.textContent = name;
  return item;
}

function renderLegend(parent: HTMLElement, styling: string): void {
  const legend = document.createElement('div');
  legend.className = 'legend';
  const heading = document.createElement('h3');
  heading.textContent = 'Legend';
  legend.appendChild(heading);

  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexWrap = 'wrap';
  wrap.style.gap = '0.5rem';

  if (styling === 'Category') {
    for (const [name, style] of Object.entries(categoryStyles)) {
      wrap.appendChild(legendItem(name, style.Color));
    }
  } else if (styling === 'Modifier') {
    for (let i = 0; i < modifierColors.length; i++) {
      wrap.appendChild(legendItem(`Modifier ${i}`, modifierColors[i]));
    }
  } else {
    for (const [name, style] of Object.entries(groupStyles)) {
      wrap.appendChild(legendItem(name, style.Color));
    }
  }

  legend.appendChild(wrap);
  parent.appendChild(legend);
}

export function renderKeyboard(
  parent: HTMLElement,
  physicalKeys: Record<string, PhysicalKey>,
  displayGroups: string[]
): void {
  const section = document.createElement('div');
  section.className = 'keyboard-list';

  const byGroup: Record<string, { key: string; controls: string[]; order: number }[]> = {};
  for (const [spec, physicalKey] of Object.entries(physicalKeys)) {
    if (physicalKey.Device !== 'Keyboard') continue;
    for (const [modKey, bind] of Object.entries(physicalKey.Binds)) {
      const controls = Object.values(bind.Controls)
        .filter(c => displayGroups.includes(c.Group))
        .sort((a, b) => (a.Order ?? 999) - (b.Order ?? 999));
      if (controls.length === 0) continue;
      for (const control of controls) {
        if (!displayGroups.includes(control.Group)) continue;
        if (!byGroup[control.Group]) byGroup[control.Group] = [];
        const displayKey = modKey === 'Unmodified' ? transKey(physicalKey.Key) ?? physicalKey.Key : `${transKey(physicalKey.Key)} (${modKey})`;
        const existing = byGroup[control.Group].find(e => e.key === displayKey);
        if (existing) {
          existing.controls.push(control.Name);
          existing.order = Math.min(existing.order, control.Order ?? 999);
        } else {
          byGroup[control.Group].push({ key: displayKey, controls: [control.Name], order: control.Order ?? 999 });
        }
      }
    }
  }

  const grid = document.createElement('div');
  grid.className = 'keyboard-grid';

  for (const group of displayGroups) {
    const entries = byGroup[group];
    if (!entries || entries.length === 0) continue;
    entries.sort((a, b) => a.order - b.order);

    const header = document.createElement('div');
    header.className = 'keyboard-group-header';
    header.textContent = group;
    const color = (groupStyles[group] ?? categoryStyles[group] ?? { Color: 'Black' }).Color;
    header.style.color = color;
    header.style.borderBottom = `2px solid ${color}`;
    grid.appendChild(header);

    for (const entry of entries) {
      const cell = document.createElement('div');
      cell.className = 'keyboard-cell';
      const key = document.createElement('div');
      key.className = 'kbd-key';
      key.textContent = entry.key;
      const action = document.createElement('div');
      action.className = 'kbd-action';
      action.textContent = entry.controls.join('; ');
      cell.appendChild(key);
      cell.appendChild(action);
      grid.appendChild(cell);
    }
  }

  if (grid.childElementCount === 0) {
    section.innerHTML = '<p>No keyboard bindings for the selected groups.</p>';
  } else {
    const h = document.createElement('h3');
    h.textContent = 'Keyboard Bindings';
    section.appendChild(h);
    section.appendChild(grid);
  }
  parent.appendChild(section);
}

export function renderRefCard(
  container: HTMLElement,
  physicalKeys: Record<string, PhysicalKey>,
  modifiers: Record<string, Modifier[]>,
  devices: Record<string, any>,
  displayGroups: string[],
  styling: string
): void {
  container.innerHTML = '';
  renderLegend(container, styling);

  const alreadyHandled = new Set<string>();
  let anyDevice = false;

  for (const [supportedDeviceKey, supportedDevice] of Object.entries(supportedDevices)) {
    if (supportedDeviceKey === 'Keyboard') continue;
    for (const deviceIndex of [0, 1]) {
      const imageDevices = supportedDevice.KeyDevices ?? supportedDevice.HandledDevices;
      let handled = false;
      for (const handledDevice of imageDevices) {
        if (handledDevice.includes('::')) {
          const parts = handledDevice.split('::');
          const idx = Number(parts[1]);
          if (deviceIndex === idx && devices[handledDevice]) { handled = true; break; }
        } else if (devices[`${handledDevice}::${deviceIndex}`]) {
          handled = true;
          break;
        }
      }
      if (!handled) continue;

      let hasNewBindings = false;
      for (const handledDevice of supportedDevice.HandledDevices) {
        const key = handledDevice.includes('::') ? handledDevice : `${handledDevice}::${deviceIndex}`;
        if (!alreadyHandled.has(key)) {
          hasNewBindings = true;
          break;
        }
      }
      if (!hasNewBindings) continue;

      renderDevice(container, supportedDeviceKey, supportedDevice, deviceIndex, physicalKeys, modifiers, styling);
      anyDevice = true;
      for (const handledDevice of supportedDevice.HandledDevices) {
        const key = handledDevice.includes('::') ? handledDevice : `${handledDevice}::${deviceIndex}`;
        alreadyHandled.add(key);
      }
    }
  }

  if (devices['Keyboard::0'] || devices['Keyboard']) {
    renderKeyboard(container, physicalKeys, displayGroups);
    anyDevice = true;
  }

  if (!anyDevice) {
    container.innerHTML = '<h2>No supported devices or keyboard bindings found in this file.</h2>';
  }
}
