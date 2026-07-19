import { supportedDevices, hotasDetails, keymap, wtControls } from '../data';
import { isWarThunderFile, transKey } from '../utils';
import type { Control, PhysicalKey, Modifier, Errors } from '../types';

export { isWarThunderFile };

export type BlkValue = string | number | boolean;
export interface BlkBlock extends Record<string, BlkValue | BlkBlock | BlkBlock[] | undefined> {}

const dikToKeyName: Record<number, string> = {
  1: 'Key_Escape',
  2: 'Key_1', 3: 'Key_2', 4: 'Key_3', 5: 'Key_4', 6: 'Key_5',
  7: 'Key_6', 8: 'Key_7', 9: 'Key_8', 10: 'Key_9', 11: 'Key_0',
  12: 'Key_Minus', 13: 'Key_Equals', 14: 'Key_Backspace',
  15: 'Key_Tab',
  16: 'Key_Q', 17: 'Key_W', 18: 'Key_E', 19: 'Key_R', 20: 'Key_T',
  21: 'Key_Y', 22: 'Key_U', 23: 'Key_I', 24: 'Key_O', 25: 'Key_P',
  26: 'Key_LeftBracket', 27: 'Key_RightBracket', 28: 'Key_Enter',
  29: 'Key_LeftControl',
  30: 'Key_A', 31: 'Key_S', 32: 'Key_D', 33: 'Key_F',
  34: 'Key_G', 35: 'Key_H', 36: 'Key_J', 37: 'Key_K', 38: 'Key_L',
  39: 'Key_SemiColon', 40: 'Key_Apostrophe', 41: 'Key_Grave',
  42: 'Key_LeftShift',
  43: 'Key_BackSlash',
  44: 'Key_Z', 45: 'Key_X', 46: 'Key_C', 47: 'Key_V',
  48: 'Key_B', 49: 'Key_N', 50: 'Key_M',
  51: 'Key_Comma', 52: 'Key_Period', 53: 'Key_Slash',
  54: 'Key_RightShift',
  55: 'Key_Numpad_Multiply', 56: 'Key_LeftAlt', 57: 'Key_Space',
  58: 'Key_CapsLock',
  59: 'Key_F1', 60: 'Key_F2', 61: 'Key_F3', 62: 'Key_F4',
  63: 'Key_F5', 64: 'Key_F6', 65: 'Key_F7', 66: 'Key_F8',
  67: 'Key_F9', 68: 'Key_F10',
  71: 'Key_Numpad_7', 72: 'Key_Numpad_8', 73: 'Key_Numpad_9',
  74: 'Key_Numpad_Subtract', 75: 'Key_Numpad_4', 76: 'Key_Numpad_5', 77: 'Key_Numpad_6',
  78: 'Key_Numpad_Add', 79: 'Key_Numpad_1', 80: 'Key_Numpad_2', 81: 'Key_Numpad_3',
  82: 'Key_Numpad_0', 83: 'Key_Numpad_Decimal',
  87: 'Key_F11', 88: 'Key_F12',
  156: 'Key_Enter',
  157: 'Key_RightControl',
  181: 'Key_Numpad_Divide',
  183: 'Key_SysRq',
  199: 'Key_Home',
  200: 'Key_UpArrow',
  201: 'Key_PageUp',
  203: 'Key_LeftArrow',
  205: 'Key_RightArrow',
  207: 'Key_End',
  208: 'Key_DownArrow',
  209: 'Key_PageDown',
  210: 'Key_Insert',
  211: 'Key_Delete',
  219: 'Key_LWin',
  220: 'Key_RWin',
  221: 'Key_Menu',
};

const axisIndexToName: Record<number, string> = {
  0: 'Joy_XAxis',
  1: 'Joy_YAxis',
  2: 'Joy_ZAxis',
  3: 'Joy_RXAxis',
  4: 'Joy_RYAxis',
  5: 'Joy_RZAxis',
  6: 'Joy_UAxis',
  7: 'Joy_VAxis',
};

const axisNamesByDevice: Record<string, Record<number, string>> = {
  '07382221': { 2: 'Joy_RZAxis' },
};

interface DeviceMapping {
  devId: string;
  name: string;
  buttonsOffset: number;
  buttonsCount: number;
  axesOffset: number;
  axesCount: number;
}

export function parseBlk(text: string): BlkBlock {
  const pos = { i: 0 };
  const tokens = _tokenizeBlk(text);
  const result: BlkBlock = {};
  _parseBlkBlock(tokens, pos, result);
  return result;
}

type Token = [string, string];

function _tokenizeBlk(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (' \t\r\n'.includes(c)) {
      i++;
    } else if (c === '{') {
      tokens.push(['LBRACE', '{']);
      i++;
    } else if (c === '}') {
      tokens.push(['RBRACE', '}']);
      i++;
    } else if (c === '/' && i + 1 < n && text[i + 1] === '/') {
      while (i < n && text[i] !== '\n') i++;
    } else if (c === '/' && i + 1 < n && text[i + 1] === '*') {
      i += 2;
      while (i < n - 1 && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
    } else {
      const start = i;
      while (i < n && !' \t\r\n{}'.includes(text[i])) {
        if (text[i] === '/' && i + 1 < n && text[i + 1] === '/') break;
        i++;
      }
      const word = text.slice(start, i);
      if (word) tokens.push(['WORD', word]);
    }
  }
  return tokens;
}

function _parseBlkBlock(tokens: Token[], pos: { i: number }, result: BlkBlock): void {
  while (pos.i < tokens.length) {
    const [tokenType, tokenVal] = tokens[pos.i];
    if (tokenType === 'RBRACE') {
      pos.i++;
      return;
    } else if (tokenType === 'WORD') {
      const word = tokenVal;
      pos.i++;
      if (pos.i >= tokens.length) {
        const parsed = _parseBlkKeyValue(word);
        if (parsed) {
          const [key, , value] = parsed;
          _addBlkValue(result, key, value);
        } else {
          result[word] = true as any;
        }
        return;
      }
      const [nextType] = tokens[pos.i];
      if (nextType === 'LBRACE') {
        pos.i++;
        const child: BlkBlock = {};
        _parseBlkBlock(tokens, pos, child);
        _addBlkValue(result, word, child);
      } else {
        const parsed = _parseBlkKeyValue(word);
        if (parsed) {
          const [key, , value] = parsed;
          _addBlkValue(result, key, value);
        } else {
          result[word] = true as any;
        }
      }
    } else {
      pos.i++;
    }
  }
}

function _addBlkValue(result: BlkBlock, key: string, value: BlkValue | BlkBlock): void {
  const existing = result[key];
  if (existing === undefined) {
    result[key] = value as any;
  } else if (Array.isArray(existing)) {
    (existing as any[]).push(value);
  } else {
    result[key] = [existing as any, value as any];
  }
}

function _parseBlkKeyValue(word: string): [string, string, BlkValue] | null {
  const m = /^([^:]+):([irbt])=(.*)$/.exec(word);
  if (!m) return null;
  const key = m[1];
  const valType = m[2];
  const rawValue = m[3];
  if (valType === 'i') {
    const n = parseInt(rawValue, 10);
    return [key, valType, isNaN(n) ? rawValue : n];
  }
  if (valType === 'r') {
    const n = parseFloat(rawValue);
    return [key, valType, isNaN(n) ? rawValue : n];
  }
  if (valType === 'b') {
    return [key, valType, rawValue === 'yes' || rawValue === 'true'];
  }
  if (valType === 't') {
    return [key, valType, rawValue.replace(/^"|"$/g, '')];
  }
  return null;
}

function _getBlkChildren(block: BlkBlock, name: string): BlkBlock[] {
  const val = block[name];
  if (val === undefined) return [];
  if (Array.isArray(val)) return val as BlkBlock[];
  return [val as BlkBlock];
}

function _dikToKeyName(dikCode: number): string {
  return dikToKeyName[dikCode] ?? `Key_${dikCode}`;
}

function _axisIdToJoyAxis(axisId: number, axesOffset: number): string | undefined {
  const localAxis = axisId - axesOffset;
  return axisIndexToName[localAxis];
}

function _findDeviceForJoyButton(joyButton: number, deviceMappings: DeviceMapping[]): [string | null, number | null] {
  let bestDevice: DeviceMapping | null = null;
  let bestOffset = -1;
  for (const dm of deviceMappings) {
    const buttonsOffset = dm.buttonsOffset ?? 0;
    if (buttonsOffset <= joyButton && buttonsOffset > bestOffset) {
      bestOffset = buttonsOffset;
      bestDevice = dm;
    }
  }
  if (bestDevice === null) return [null, null];
  const localButton = joyButton - (bestDevice.buttonsOffset ?? 0) + 1;
  const devId = (bestDevice.devId ?? '').replace(/:/g, '');
  return [devId, localButton];
}

function _findDeviceForAxisId(axisId: number, deviceMappings: DeviceMapping[]): [string | null, number | null] {
  let bestDevice: DeviceMapping | null = null;
  let bestOffset = -1;
  for (const dm of deviceMappings) {
    const axesOffset = dm.axesOffset ?? 0;
    if (axesOffset <= axisId && axesOffset > bestOffset) {
      bestOffset = axesOffset;
      bestDevice = dm;
    }
  }
  if (bestDevice === null) return [null, null];
  const localAxis = axisId - (bestDevice.axesOffset ?? 0);
  const devId = (bestDevice.devId ?? '').replace(/:/g, '');
  return [devId, localAxis];
}

export function _getWtControl(controlName: string, controlsDict: Record<string, Control>): Control | null {
  const control = controlsDict[controlName];
  if (control !== undefined) return control;
  for (const [suffix, label] of [
    ['_rangeMax', 'Max'],
    ['_rangeMin', 'Min'],
    ['_rangeSet', 'Set'],
  ] as [string, string][]) {
    if (controlName.endsWith(suffix)) {
      const baseName = controlName.slice(0, -suffix.length);
      const baseControl = controlsDict[baseName];
      if (baseControl !== undefined) {
        return { ...baseControl, Name: `${baseControl.Name} (${label})`, Type: 'Digital' };
      }
    }
  }
  return null;
}

function _resolveInput(inputType: string, inputValue: any, deviceMappings: DeviceMapping[]): [string | null, number | null, string | null] {
  if (inputType === 'keyboard') {
    const keyName = _dikToKeyName(inputValue as number);
    return ['Keyboard', 0, keyName];
  } else if (inputType === 'joy') {
    const [devId, localButton] = _findDeviceForJoyButton(inputValue as number, deviceMappings);
    if (devId === null) return [null, null, null];
    return [devId, 0, `Joy_${localButton}`];
  } else if (inputType === 'mouse') {
    return ['Mouse', 0, `Mouse_${inputValue}`];
  }
  return [null, null, null];
}

function _addBinding(
  inputType: string,
  inputValue: any,
  controlName: string,
  control: Control,
  modifiersKey: string,
  modifierSpecs: [string, number, string][] | null,
  deviceMappings: DeviceMapping[],
  physicalKeys: Record<string, PhysicalKey>,
  modifiers: Record<string, Modifier[]>,
  devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null>,
  runId: string
): void {
  const [device, deviceIndex, key] = _resolveInput(inputType, inputValue, deviceMappings);
  if (device === null || deviceIndex === null || key === null) return;

  const itemKey = `${device}::${deviceIndex}::${key}`;
  const deviceKey = `${device}::${deviceIndex}`;

  let thisDevice: { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null = null;
  for (const supportedDevice of Object.values(supportedDevices)) {
    const hd = supportedDevice.HandledDevices;
    if (hd.includes(deviceKey)) { thisDevice = supportedDevice; break; }
    if (hd.includes(device)) { thisDevice = supportedDevice; break; }
  }
  devices[deviceKey] = thisDevice;

  let physicalKey = physicalKeys[itemKey];
  if (physicalKey === undefined) {
    physicalKey = {
      Device: device,
      DeviceIndex: deviceIndex,
      BaseKey: key,
      Key: key,
      Binds: {},
    };
    physicalKeys[itemKey] = physicalKey;
  }

  let bind = physicalKey.Binds[modifiersKey];
  if (bind === undefined) {
    bind = { Controls: {} };
    physicalKey.Binds[modifiersKey] = bind;
  }
  bind.Controls[controlName] = control;
}

function _processHotkeyBlock(
  controlName: string,
  control: Control,
  controlBlock: BlkBlock,
  deviceMappings: DeviceMapping[],
  physicalKeys: Record<string, PhysicalKey>,
  modifiers: Record<string, Modifier[]>,
  devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null>,
  runId: string
): void {
  const keyboardKeys: number[] = [];
  const joyButtons: number[] = [];
  const mouseButtons: number[] = [];

  for (const [key, val] of Object.entries(controlBlock)) {
    const v = val as unknown;
    if (key === 'keyboardKey') {
      if (Array.isArray(v)) keyboardKeys.push(...(v as number[]));
      else keyboardKeys.push(v as number);
    } else if (key === 'joyButton') {
      if (Array.isArray(v)) joyButtons.push(...(v as number[]));
      else joyButtons.push(v as number);
    } else if (key === 'mouseButton') {
      if (Array.isArray(v)) mouseButtons.push(...(v as number[]));
      else mouseButtons.push(v as number);
    }
  }

  const allInputs: [string, number][] = [];
  for (const kb of keyboardKeys) allInputs.push(['keyboard', kb]);
  for (const jb of joyButtons) allInputs.push(['joy', jb]);
  for (const mb of mouseButtons) allInputs.push(['mouse', mb]);

  if (allInputs.length === 0) return;

  if (allInputs.length === 1) {
    const [inputType, inputValue] = allInputs[0];
    _addBinding(inputType, inputValue, controlName, control, 'Unmodified', null, deviceMappings, physicalKeys, modifiers, devices, runId);
  } else {
    const [mainInputType, mainInputValue] = allInputs[0];
    const modifierInputs = allInputs.slice(1);

    const modifierSpecs: [string, number, string][] = [];
    for (const [modType, modValue] of modifierInputs) {
      const [modDevice, modDeviceIndex, modKey] = _resolveInput(modType, modValue, deviceMappings);
      if (modDevice === null || modDeviceIndex === null || modKey === null) continue;
      modifierSpecs.push([modDevice, modDeviceIndex, modKey]);
    }

    if (modifierSpecs.length === 0) {
      _addBinding(mainInputType, mainInputValue, controlName, control, 'Unmodified', null, deviceMappings, physicalKeys, modifiers, devices, runId);
      return;
    }

    const modifiersKey = modifierSpecs.map(([d, di, k]) => `${d}::${di}::${k}`).join('/');

    for (const [modDevice, modDeviceIndex, modKey] of modifierSpecs as [string, number, string][]) {
      const modKeyFull = `${modDevice}::${modDeviceIndex}::${modKey}`;
      if (modifiers[modKeyFull] === undefined) modifiers[modKeyFull] = [];
      let found = false;
      for (const existing of modifiers[modKeyFull]) {
        if (existing.ModifierKey === modifiersKey) { found = true; break; }
      }
      if (!found) {
        modifiers[modKeyFull].push({
          ModifierKey: modifiersKey,
          Number: 1,
          Device: modDevice,
          DeviceIndex: modDeviceIndex,
          Key: modKey,
        });
      }
    }

    _addBinding(mainInputType, mainInputValue, controlName, control, modifiersKey, modifierSpecs, deviceMappings, physicalKeys, modifiers, devices, runId);
  }
}

function _processAxisBlock(
  axisName: string,
  control: Control,
  axisBlock: BlkBlock,
  deviceMappings: DeviceMapping[],
  physicalKeys: Record<string, PhysicalKey>,
  modifiers: Record<string, Modifier[]>,
  devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null>,
  runId: string
): void {
  if (axisBlock === null || typeof axisBlock !== 'object') return;
  const axisId = axisBlock.axisId as number | undefined;
  if (axisId === undefined || axisId < 0) return;

  const [devId, localAxis] = _findDeviceForAxisId(axisId, deviceMappings);
  if (devId === null || localAxis === null) return;

  const key = axisNamesByDevice[devId]?.[localAxis] ?? axisIndexToName[localAxis];
  if (key === undefined) return;

  const device = devId;
  const deviceIndex = 0;
  const itemKey = `${device}::${deviceIndex}::${key}`;
  const deviceKey = `${device}::${deviceIndex}`;

  let thisDevice: { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null = null;
  for (const supportedDevice of Object.values(supportedDevices)) {
    const hd = supportedDevice.HandledDevices;
    if (hd.includes(deviceKey)) { thisDevice = supportedDevice; break; }
    if (hd.includes(device)) { thisDevice = supportedDevice; break; }
  }
  devices[deviceKey] = thisDevice;

  let physicalKey = physicalKeys[itemKey];
  if (physicalKey === undefined) {
    physicalKey = {
      Device: device,
      DeviceIndex: deviceIndex,
      BaseKey: key,
      Key: key,
      Binds: {},
    };
    physicalKeys[itemKey] = physicalKey;
  }

  let bind = physicalKey.Binds['Unmodified'];
  if (bind === undefined) {
    bind = { Controls: {} };
    physicalKey.Binds['Unmodified'] = bind;
  }
  bind.Controls[axisName] = control;
}

function _iterBlkEntries(blkBlock: BlkBlock): [string, BlkBlock[]][] {
  const grouped: Record<string, BlkBlock[]> = {};
  for (const [key, val] of Object.entries(blkBlock)) {
    let blocks: BlkBlock[] = [];
    if (Array.isArray(val)) blocks = val as BlkBlock[];
    else if (val !== null && typeof val === 'object') blocks = [val as BlkBlock];
    else continue;
    if (grouped[key] === undefined) grouped[key] = [];
    grouped[key].push(...blocks);
  }
  return Object.entries(grouped);
}

export function parseBlkBindings(
  runId: string,
  text: string,
  displayGroups: string[],
  errors: Errors
): { physicalKeys: Record<string, PhysicalKey>; modifiers: Record<string, Modifier[]>; devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null> } {
  const controls = wtControls;

  let blk: BlkBlock;
  try {
    blk = parseBlk(text);
  } catch (e) {
    errors.errors = `<h3>There was a problem parsing the War Thunder .blk file you supplied.</h3>
        <p>${String(e)}</p>
        <p>Possibly you submitted the wrong file, or hand-edited it and made a mistake.</p>`;
    return { physicalKeys: {}, modifiers: {}, devices: {} };
  }

  const controlsBlk = (blk['controls'] ?? blk) as BlkBlock;
  if (!('controls' in blk) && !('hotkeys' in controlsBlk) && !('axes' in controlsBlk)) {
    errors.errors = `<h3>There was a problem parsing the War Thunder .blk file you supplied.</h3>
        <p>The file does not appear to be a valid War Thunder controls file (no 'controls', 'hotkeys', or 'axes' block found).</p>`;
    return { physicalKeys: {}, modifiers: {}, devices: {} };
  }

  const deviceMappings: DeviceMapping[] = [];
  const deviceMappingBlk = (controlsBlk['deviceMapping'] ?? {}) as BlkBlock;
  for (const joyBlock of _getBlkChildren(deviceMappingBlk, 'joystick')) {
    deviceMappings.push({
      devId: String(joyBlock.devId ?? ''),
      name: String(joyBlock.name ?? ''),
      buttonsOffset: Number(joyBlock.buttonsOffset ?? 0),
      buttonsCount: Number(joyBlock.buttonsCount ?? 0),
      axesOffset: Number(joyBlock.axesOffset ?? 0),
      axesCount: Number(joyBlock.axesCount ?? 0),
    });
  }

  const physicalKeys: Record<string, PhysicalKey> = {};
  const modifiers: Record<string, Modifier[]> = {};
  const devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null> = {};

  const hotkeysBlk = (controlsBlk['hotkeys'] ?? {}) as BlkBlock;
  for (const [controlName, controlBlocks] of _iterBlkEntries(hotkeysBlk)) {
    let control = _getWtControl(controlName, controls);
    if (control === null) {
      console.error(`EDRefCard: ${runId}: No WT control for ${controlName}`);
      control = {
        Group: 'General',
        Name: controlName.replace('ID_', '').replace(/_/g, ' '),
        Order: 999,
        HideIfSameAs: [],
        Type: 'Digital',
      };
    }
    if (!displayGroups.includes(control.Group)) continue;
    for (const controlBlock of controlBlocks) {
      _processHotkeyBlock(controlName, control, controlBlock, deviceMappings, physicalKeys, modifiers, devices, runId);
    }
  }

  const axesBlk = (controlsBlk['axes'] ?? {}) as BlkBlock;
  for (const [axisName, axisBlocks] of _iterBlkEntries(axesBlk)) {
    let control = _getWtControl(axisName, controls);
    if (control === null) {
      console.error(`EDRefCard: ${runId}: No WT control for axis ${axisName}`);
      control = {
        Group: 'Flight',
        Name: axisName.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        Order: 999,
        HideIfSameAs: [],
        Type: 'Analogue',
      };
    }
    if (!displayGroups.includes(control.Group)) continue;
    for (const axisBlock of axisBlocks) {
      _processAxisBlock(axisName, control, axisBlock, deviceMappings, physicalKeys, modifiers, devices, runId);
    }
  }

  return { physicalKeys, modifiers, devices };
}
