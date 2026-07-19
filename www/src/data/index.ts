import type { Control, HotasDetail, SupportedDevice } from '../types';
import bindingsData from './bindingsData.json';
import controlsData from './controlsData.json';
import wtControlsData from './wtControlsData.json';

export const { supportedDevices, hotasMap, hotasDetails, keymap } = (bindingsData as unknown) as {
  supportedDevices: Record<string, SupportedDevice>;
  hotasMap: Record<string, string>;
  hotasDetails: Record<string, HotasDetail>;
  keymap: Record<string, string>;
};
export const controls = (controlsData as unknown) as Record<string, Control>;
export const wtControls = (wtControlsData as unknown) as Record<string, Control>;
