export interface Control {
  Group: string;
  Category?: string;
  Order: number;
  Name: string;
  Type: 'Digital' | 'Analogue';
  HasAnalogue?: boolean;
  HideIfSameAs: string[];
}

export interface Bind {
  Controls: Record<string, Control>;
}

export interface PhysicalKey {
  Device: string;
  DeviceIndex: string | number;
  BaseKey?: string;
  Key: string;
  Binds: Record<string, Bind>;
}

export interface Modifier {
  ModifierKey: string;
  Number: number;
  Device: string;
  DeviceIndex: string | number;
  Key: string;
}

export interface SupportedDevice {
  Template: string;
  HandledDevices: string[];
  KeyDevices?: string[];
}

export type HotasDetail = Record<string, HotasBox | string> & { displayName?: string };

export interface HotasBox {
  Type: string;
  x: number;
  y: number;
  width: number;
  height?: number;
}

export interface Errors {
  errors: string;
  misconfigurationWarnings: string;
  unhandledDevicesWarnings: string;
  deviceWarnings: string;
}

export interface ParseResult {
  physicalKeys: Record<string, PhysicalKey>;
  modifiers: Record<string, Modifier[]>;
  devices: Record<string, SupportedDevice | null>;
  errors: Errors;
  isWarThunder: boolean;
  displayGroups: string[];
  styling: string;
}
