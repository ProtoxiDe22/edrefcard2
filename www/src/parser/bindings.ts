import { controls as controlsData, supportedDevices, keymap } from '../data';
import { transKey, isWarThunderFile } from '../utils';
import { Control, PhysicalKey, Bind, Modifier, Errors, HotasBox } from '../types';

export { isWarThunderFile };

function isParseError(doc: Document): boolean {
  const root = doc.documentElement;
  if (!root) return true;
  const tag = root.tagName.toLowerCase();
  return tag === 'parsererror' || tag.includes('parsererror');
}

export function parseBindings(
  runId: string,
  xml: string,
  displayGroups: string[],
  errors: Errors
): { physicalKeys: Record<string, PhysicalKey>; modifiers: Record<string, Modifier[]>; devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null> } {
  const parser = new DOMParser();
  let tree: Document;
  try {
    tree = parser.parseFromString(xml, 'application/xml');
    if (isParseError(tree)) {
      throw new Error('XML parse error');
    }
  } catch (e) {
    errors.errors = `<h3>There was a problem parsing the file you supplied.</h3>
        <p>${String(e)}</p>
        <p>Possibly you submitted the wrong file, or hand-edited it and made a mistake.</p>`;
    tree = parser.parseFromString('<root></root>', 'application/xml');
  }

  const physicalKeys: Record<string, PhysicalKey> = {};
  const modifiers: Record<string, Modifier[]> = {};
  const devices: Record<string, { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null> = {};

  let hotasModifierNum = 1;
  let keyboardModifierNum = 101;

  const hasT16000MThrottle = tree.querySelectorAll("[Device='T16000MTHROTTLE']").length > 0;
  let vpcCM3Throttle32buttonmode = false;
  if (tree.querySelectorAll("[Device='33448197']").length > 0) {
    if (tree.querySelectorAll("[DeviceIndex='2']").length > 0) vpcCM3Throttle32buttonmode = true;
  }
  if (tree.querySelectorAll("[Device='33440197']").length > 0) {
    if (tree.querySelectorAll("[DeviceIndex='1']").length > 0) vpcCM3Throttle32buttonmode = true;
  }

  const xmlBindings = Array.from(tree.querySelectorAll('Binding, Primary, Secondary'));

  for (const xmlBinding of xmlBindings) {
    const parent = xmlBinding.parentElement;
    const controlName = parent ? parent.tagName : '';

    let hasHoldModifier = xmlBinding.querySelector('Hold') !== null;

    let device = xmlBinding.getAttribute('Device');
    if (device === '{NoDevice}') continue;

    if (device === 'T16000M' && hasT16000MThrottle) {
      device = 'T16000MFCS';
    }

    let deviceIndex: string | number = xmlBinding.getAttribute('DeviceIndex') ?? 0;

    if (device === '33448197' && vpcCM3Throttle32buttonmode) {
      if (deviceIndex === '0') device = 'VPC-MongoosT-50CM3-Throttle-32B0';
      if (deviceIndex === '1') device = 'VPC-MongoosT-50CM3-Throttle-32B1';
      if (deviceIndex === '2') device = 'VPC-MongoosT-50CM3-Throttle-32B2';
      deviceIndex = '0';
    }

    if (device === '33448198') {
      if (deviceIndex === '0') device = 'VPC-MongoosT-50CM3-Throttle-32B-NS0';
      if (deviceIndex === '1') device = 'VPC-MongoosT-50CM3-Throttle-32B-NS1';
      deviceIndex = '0';
    }

    if (device === '33440197' && vpcCM3Throttle32buttonmode) {
      if (deviceIndex === '0') device = 'VPC-MongoosT-50CM3-Throttle-32B1';
      if (deviceIndex === '1') device = 'VPC-MongoosT-50CM3-Throttle-32B0';
      if (deviceIndex === '2') device = 'VPC-MongoosT-50CM3-Throttle-32B2';
      deviceIndex = '0';
    }

    let key = xmlBinding.getAttribute('Key');
    if (key != null) {
      if (key.startsWith('Neg_')) key = key.replace('Neg_', '');
      if (key.startsWith('Pos_')) key = key.replace('Pos_', '');
    }

    function modifierSortKey(modifierInfo: Element): string {
      let modifierDevice = modifierInfo.getAttribute('Device');
      if (modifierDevice === 'T16000M' && hasT16000MThrottle) {
        modifierDevice = 'T16000MFCS';
      }
      const modIndex = modifierInfo.getAttribute('DeviceIndex') ?? 0;
      const modKey = modifierInfo.getAttribute('Key');
      return `${modifierDevice}::${modIndex}::${modKey}`;
    }

    if (hasHoldModifier && device != null && deviceIndex != null) {
      const fake = tree.createElement('Modifier');
      fake.setAttribute('Device', device);
      fake.setAttribute('DeviceIndex', String(deviceIndex));
      fake.setAttribute('Key', 'HOLD');
      xmlBinding.appendChild(fake);
    }

    const modifiersInfo = Array.from(xmlBinding.querySelectorAll('Modifier'));
    modifiersInfo.sort((a, b) => modifierSortKey(a).localeCompare(modifierSortKey(b)));

    let modifiersKey = 'Unmodified';

    if (modifiersInfo.length > 0) {
      modifiersKey = modifiersInfo.map(modifierSortKey).join('/');
      let foundKeyModifier = false;
      const keyModifiers = modifiers[modifiersKey] ?? [];
      modifiers[modifiersKey] = keyModifiers;
      for (const km of keyModifiers) {
        if (km.ModifierKey === modifiersKey) {
          foundKeyModifier = true;
          break;
        }
      }
      if (!foundKeyModifier) {
        for (const modifierInfo of modifiersInfo) {
          let modifierDevice = modifierInfo.getAttribute('Device');
          if (modifierDevice === 'T16000M' && hasT16000MThrottle) modifierDevice = 'T16000MFCS';
          const modifier: Modifier = {
            ModifierKey: modifiersKey,
            Number: 0,
            Device: modifierDevice ?? '',
            DeviceIndex: modifierInfo.getAttribute('DeviceIndex') ?? 0,
            Key: modifierInfo.getAttribute('Key') ?? '',
          };
          if (modifier.Device === 'Keyboard') modifier.Number = keyboardModifierNum;
          else modifier.Number = hotasModifierNum;

          const modifierKey = `${modifier.Device}::${modifier.DeviceIndex}::${modifier.Key}`;
          const updatedModifiers = modifiers[modifierKey] ?? [];
          updatedModifiers.push(modifier);
          modifiers[modifierKey] = updatedModifiers;
        }
        const lastModifierInfo = modifiersInfo[modifiersInfo.length - 1];
        let lastModifierDevice = lastModifierInfo.getAttribute('Device');
        if (lastModifierDevice === 'T16000M' && hasT16000MThrottle) lastModifierDevice = 'T16000MFCS';
        if (modifiersKey.includes('/')) {
          const composite: Modifier = {
            ModifierKey: modifiersKey,
            Number: 0,
            Device: lastModifierDevice ?? '',
            DeviceIndex: lastModifierInfo.getAttribute('DeviceIndex') ?? 0,
            Key: lastModifierInfo.getAttribute('Key') ?? '',
          };
          if (composite.Device === 'Keyboard') composite.Number = keyboardModifierNum;
          else composite.Number = hotasModifierNum;
          keyModifiers.push(composite);
        }
        if (lastModifierInfo.getAttribute('Device') === 'Keyboard') keyboardModifierNum++;
        else hotasModifierNum++;
      }
    }

    let control = controlsData[controlName] as Control | undefined;
    if (control === undefined) {
      console.error(`${runId}: No control for ${controlName}`);
      control = { Group: 'General', Name: controlName, Order: 999, HideIfSameAs: [], Type: 'Digital' };
    }
    if (!displayGroups.includes(control.Group)) continue;

    const itemKey = `${device}::${deviceIndex}::${key}`;
    const deviceKey = `${device}::${deviceIndex}`;

    let thisDevice: { Template: string; HandledDevices: string[]; KeyDevices?: string[] } | null = null;
    for (const supportedDevice of Object.values(supportedDevices)) {
      const hd = supportedDevice.HandledDevices;
      if (hd.includes(deviceKey)) {
        thisDevice = supportedDevice;
        break;
      }
      if (device != null && hd.includes(device)) {
        thisDevice = supportedDevice;
        break;
      }
    }
    devices[deviceKey] = thisDevice;

    let physicalKey = physicalKeys[itemKey];
    if (physicalKey === undefined) {
      physicalKey = {
        Device: device ?? '',
        DeviceIndex: deviceIndex,
        BaseKey: xmlBinding.getAttribute('Key') ?? undefined,
        Key: key ?? '',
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

  return { physicalKeys, modifiers, devices };
}

export function parseForm(form: FormData): { displayGroups: string[]; styling: string } {
  const displayGroups: string[] = [];
  // Elite: Dangerous groups
  if (form.get('showgalaxymap')) displayGroups.push('Galaxy map');
  if (form.get('showheadlook')) displayGroups.push('Head look');
  if (form.get('showsrv')) displayGroups.push('SRV');
  if (form.get('showscanners')) displayGroups.push('Scanners');
  if (form.get('showship')) displayGroups.push('Ship');
  if (form.get('showui')) displayGroups.push('UI');
  if (form.get('showfighter')) displayGroups.push('Fighter');
  if (form.get('showonfoot')) displayGroups.push('OnFoot');
  if (form.get('showmulticrew')) displayGroups.push('Multicrew');
  if (form.get('showcamera')) displayGroups.push('Camera');
  if (form.get('showcommandercreator')) displayGroups.push('Holo-Me');
  if (form.get('showmisc')) displayGroups.push('Misc');
  // War Thunder groups
  if (form.get('showcombat')) displayGroups.push('Combat');
  if (form.get('showflight')) displayGroups.push('Flight');
  if (form.get('showcamerawt')) displayGroups.push('Camera');
  if (form.get('showsystems')) displayGroups.push('Systems');
  if (form.get('showuiwt')) displayGroups.push('UI');
  if (form.get('showcommunications')) displayGroups.push('Communications');

  let styling = 'None';
  const styleVal = form.get('styling');
  if (styleVal === 'group') styling = 'Group';
  if (styleVal === 'category') styling = 'Category';
  if (styleVal === 'modifier') styling = 'Modifier';

  return { displayGroups, styling };
}

export function isRedundantSpecialisation(control: Control, bind: Bind): boolean {
  const moreGeneralControls = control.HideIfSameAs;
  if (moreGeneralControls.length === 0) return false;
  for (const moreGeneralMatch of Object.keys(bind.Controls)) {
    if (moreGeneralControls.includes(moreGeneralMatch)) return true;
  }
  return false;
}

export { transKey };
