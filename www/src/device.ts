import '../ed.css';
import './fonts.css';
import { supportedDevices, hotasDetails, hotasMap } from './data';
import type { HotasBox } from './types';

const IMG_W = 3840;
const IMG_H = 2160;

function getDeviceDetail(name: string): (Record<string, HotasBox | string> & { displayName?: string }) | null {
  return (hotasDetails[name] ?? hotasDetails[hotasMap[name]] ?? null) as any;
}

function renderPreview(name: string): void {
  const supported = supportedDevices[name];
  const title = document.getElementById('device-title');
  const preview = document.getElementById('preview');
  if (!supported || !preview) {
    if (title) title.textContent = 'Unknown device';
    return;
  }
  if (title) title.textContent = name;

  const imageDevices = supported.KeyDevices ?? supported.HandledDevices;

  for (const imageDevice of imageDevices) {
    const parts = imageDevice.includes('::') ? imageDevice.split('::') : [imageDevice, '0'];
    const [device,] = parts;
    const detail = getDeviceDetail(device);
    if (!detail) continue;

    const wrapper = document.createElement('div');
    wrapper.className = 'device-wrapper';
    wrapper.style.position = 'relative';
    wrapper.style.width = '100%';
    wrapper.style.maxWidth = `${IMG_W}px`;
    wrapper.style.marginBottom = '1rem';

    const img = document.createElement('img');
    img.src = `/res/${supported.Template}.jpg`;
    img.alt = name;
    img.style.width = '100%';
    img.style.display = 'block';
    wrapper.appendChild(img);
    preview.appendChild(wrapper);

    const updateScale = () => wrapper.style.setProperty('--scale', String(wrapper.offsetWidth / IMG_W));
    updateScale();
    new ResizeObserver(updateScale).observe(wrapper);

    for (const [key, boxRaw] of Object.entries(detail)) {
      if (key === 'displayName') continue;
      const box = boxRaw as HotasBox | undefined;
      if (!box || typeof box !== 'object' || box.x == null) continue;

      const leftPct = (box.x / IMG_W) * 100;
      const topPct = (box.y / IMG_H) * 100;
      const widthPct = (box.width / IMG_W) * 100;
      const heightPct = ((box.height ?? 54) / IMG_H) * 100;

      const longest = key.length;
      const base = Math.max(6, Math.min(40, box.width / (longest * 0.55), (box.height ?? 54) / 1.4));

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
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.textAlign = 'center';
      el.style.overflow = 'hidden';
      el.style.setProperty('--base', String(base));
      el.textContent = key;
      wrapper.appendChild(el);
    }
  }
}

const params = new URLSearchParams(window.location.search);
const name = params.get('name') ?? '';
renderPreview(name);
