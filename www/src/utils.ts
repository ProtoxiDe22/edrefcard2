import { keymap } from './data';

export function getFontPath(weight: string, style: string): string {
  if (style === 'Normal') style = '';
  if (weight === 'Regular' && style !== '') weight = '';
  return `/fonts/Exo2.0-${weight}${style}.otf`;
}

export function transKey(key: string | null | undefined, km: Record<string, string> = keymap): string | null {
  if (key == null) return null;
  const trans = km[key];
  if (trans !== undefined) return trans;
  return key.replace('Key_', '');
}

export function isWarThunderFile(text: string | null): boolean {
  if (text == null) return false;
  const stripped = text.trimStart();
  return stripped.startsWith('controls{') || stripped.startsWith('controls {');
}
