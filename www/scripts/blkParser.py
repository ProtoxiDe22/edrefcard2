#!/usr/bin/env python3

__version__ = '0.1'

import re
import html
import sys
from collections import OrderedDict


def isWarThunderFile(text):
    """Detect whether the input text is a War Thunder .blk file."""
    if text is None:
        return False
    stripped = text.lstrip()
    return stripped.startswith('controls{') or stripped.startswith('controls {')

# Alias for testing without importing bindings.py
_isWarThunderFileImpl = isWarThunderFile

try:
    from .bindingsData import supportedDevices, hotasDetails, keymap
except: # pragma: no cover
    from bindingsData import supportedDevices, hotasDetails, keymap

try:
    from .wtControlsData import wtControls
except: # pragma: no cover
    from wtControlsData import wtControls

# DIK scan codes (decimal) to ED-style Key_* names
# These work with the existing transKey() function and keymap in bindingsData.py
dikToKeyName = {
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
    156: 'Key_Enter',  # Numpad Enter (extended)
    157: 'Key_RightControl',
    181: 'Key_Numpad_Divide',
    183: 'Key_SysRq',  # Print Screen / SysRq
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
}

# DirectInput axis index to ED-style Joy_*Axis name
axisIndexToName = {
    0: 'Joy_XAxis',
    1: 'Joy_YAxis',
    2: 'Joy_ZAxis',
    3: 'Joy_RXAxis',
    4: 'Joy_RYAxis',
    5: 'Joy_RZAxis',
    6: 'Joy_UAxis',
    7: 'Joy_VAxis',
}

axisNamesByDevice = {
    '07382221': {
        2: 'Joy_RZAxis',
    },
}


class BlkParseError(Exception):
    pass


def parseBlk(text):
    """Parse War Thunder .blk text format into a nested OrderedDict structure.

    Format:
      blockName{
        key:type=value
        nestedBlock{
          ...
        }
      }

    Types: i (int), r (real/float), b (bool), t (string)

    Returns an OrderedDict of the top-level block.
    """
    # Remove comments and strip whitespace
    lines = text.split('\n')

    # Tokenize: we need to handle braces, key=value pairs
    # Simple recursive descent parser
    pos = [0]
    tokens = _tokenizeBlk(text)

    result = OrderedDict()
    _parseBlkBlock(tokens, pos, result)
    return result


def _tokenizeBlk(text):
    """Tokenize .blk text into a list of tokens."""
    tokens = []
    i = 0
    n = len(text)
    while i < n:
        c = text[i]
        if c in ' \t\r\n':
            i += 1
        elif c == '{':
            tokens.append(('LBRACE', '{'))
            i += 1
        elif c == '}':
            tokens.append(('RBRACE', '}'))
            i += 1
        elif c == '/' and i + 1 < n and text[i+1] == '/':
            # Line comment
            while i < n and text[i] != '\n':
                i += 1
        elif c == '/' and i + 1 < n and text[i+1] == '*':
            # Block comment
            i += 2
            while i < n - 1 and not (text[i] == '*' and text[i+1] == '/'):
                i += 1
            i += 2
        else:
            # Read a word (identifier or key:type=value)
            start = i
            while i < n and text[i] not in ' \t\r\n{}':
                # Handle // comments inside words
                if text[i] == '/' and i + 1 < n and text[i+1] == '/':
                    break
                i += 1
            word = text[start:i]
            if word:
                tokens.append(('WORD', word))
    return tokens


def _parseBlkBlock(tokens, pos, result):
    """Parse contents of a block (until RBRACE or end of tokens)."""
    while pos[0] < len(tokens):
        tokenType, tokenVal = tokens[pos[0]]
        if tokenType == 'RBRACE':
            pos[0] += 1
            return
        elif tokenType == 'WORD':
            word = tokenVal
            pos[0] += 1
            if pos[0] >= len(tokens):
                # End of tokens - try to parse as key=value, otherwise store as flag
                parsed = _parseBlkKeyValue(word)
                if parsed:
                    key, valType, value = parsed
                    if key in result:
                        if isinstance(result[key], list):
                            result[key].append(value)
                        else:
                            result[key] = [result[key], value]
                    else:
                        result[key] = value
                else:
                    result[word] = True
                return
            nextType, nextVal = tokens[pos[0]]
            if nextType == 'LBRACE':
                # Nested block
                pos[0] += 1
                child = OrderedDict()
                _parseBlkBlock(tokens, pos, child)
                # Multiple blocks with same name: merge or list
                if word in result:
                    if isinstance(result[word], list):
                        result[word].append(child)
                    else:
                        result[word] = [result[word], child]
                else:
                    result[word] = child
            else:
                # Key=value pair (next token is RBRACE, WORD, or LBRACE - doesn't matter)
                parsed = _parseBlkKeyValue(word)
                if parsed:
                    key, valType, value = parsed
                    if key in result:
                        if isinstance(result[key], list):
                            result[key].append(value)
                        else:
                            result[key] = [result[key], value]
                    else:
                        result[key] = value
                else:
                    # Not a valid key=value, store as flag
                    result[word] = True
        else:
            # Unexpected LBRACE (shouldn't happen at this point)
            pos[0] += 1


def _parseBlkKeyValue(word):
    """Parse a key:type=value token into (key, type, value)."""
    # Match patterns like: key:i=123, key:r=0.5, key:b=yes, key:t="hello"
    m = re.match(r'^([^:]+):([irbt])=(.*)$', word)
    if not m:
        return None
    key = m.group(1)
    valType = m.group(2)
    rawValue = m.group(3)
    if valType == 'i':
        try:
            return (key, valType, int(rawValue))
        except ValueError:
            return (key, valType, rawValue)
    elif valType == 'r':
        try:
            return (key, valType, float(rawValue))
        except ValueError:
            return (key, valType, rawValue)
    elif valType == 'b':
        return (key, valType, rawValue == 'yes' or rawValue == 'true')
    elif valType == 't':
        # Strip quotes
        val = rawValue.strip('"')
        return (key, valType, val)
    return None


def _getBlkChildren(block, name):
    """Get all children with the given name from a block, handling lists."""
    if name not in block:
        return []
    val = block[name]
    if isinstance(val, list):
        return val
    return [val]


def _dikToKeyName(dikCode):
    """Convert a DIK scan code to an ED-style Key_* name."""
    return dikToKeyName.get(dikCode, 'Key_%d' % dikCode)


def _axisIdToJoyAxis(axisId, axesOffset):
    """Convert a WT axisId (with axesOffset) to a Joy_*Axis name."""
    localAxis = axisId - axesOffset
    return axisIndexToName.get(localAxis)


def _findDeviceForJoyButton(joyButton, deviceMappings):
    """Find which device a joyButton belongs to, based on buttonsOffset.

    War Thunder uses 0-based button indices, but the device templates use
    1-based Joy_N naming (Joy_1 = first button). We add 1 to convert.

    Returns (deviceId, localButtonNumber) or (None, None).
    """
    bestDevice = None
    bestOffset = -1
    for dm in deviceMappings:
        buttonsOffset = dm.get('buttonsOffset', 0)
        if buttonsOffset <= joyButton and buttonsOffset > bestOffset:
            bestOffset = buttonsOffset
            bestDevice = dm
    if bestDevice is None:
        return (None, None)
    localButton = joyButton - bestDevice.get('buttonsOffset', 0) + 1
    devId = bestDevice.get('devId', '').replace(':', '')
    return (devId, localButton)


def _findDeviceForAxisId(axisId, deviceMappings):
    """Find which device an axisId belongs to, based on axesOffset.

    Returns (deviceId, localAxisIndex) or (None, None).
    """
    bestDevice = None
    bestOffset = -1
    for dm in deviceMappings:
        axesOffset = dm.get('axesOffset', 0)
        if axesOffset <= axisId and axesOffset > bestOffset:
            bestOffset = axesOffset
            bestDevice = dm
    if bestDevice is None:
        return (None, None)
    localAxis = axisId - bestDevice.get('axesOffset', 0)
    devId = bestDevice.get('devId', '').replace(':', '')
    return (devId, localAxis)


def _getWtControl(controlName, controlsDict):
    """Look up a control in wtControls, handling rangeMin/rangeMax/rangeSet variants."""
    control = controlsDict.get(controlName)
    if control is not None:
        return control
    # Handle axis range variants: e.g. brake_left_rangeMax -> "Brake Left (Max)"
    for suffix, label in [('_rangeMax', 'Max'), ('_rangeMin', 'Min'), ('_rangeSet', 'Set')]:
        if controlName.endswith(suffix):
            baseName = controlName[:-len(suffix)]
            baseControl = controlsDict.get(baseName)
            if baseControl is not None:
                control = dict(baseControl)
                control['Name'] = '%s (%s)' % (baseControl['Name'], label)
                control['Type'] = 'Digital'
                return control
    return None


def parseBlkBindings(runId, text, displayGroups, errors):
    """Parse War Thunder .blk bindings and return (physicalKeys, modifiers, devices).

    This produces the same data structure as parseBindings() in bindings.py,
    allowing the existing rendering pipeline to generate reference cards.
    """
    controls = wtControls

    try:
        blk = parseBlk(text)
    except Exception as e:
        errors.errors = '''<h3>There was a problem parsing the War Thunder .blk file you supplied.</h3>
        <p>%s.</p>
        <p>Possibly you submitted the wrong file, or hand-edited it and made a mistake.</p>''' % html.escape(str(e), quote=True)
        return ({}, {}, {})

    # Validate that this looks like a War Thunder controls file
    controlsBlk = blk.get('controls', blk)
    if 'controls' not in blk and 'hotkeys' not in controlsBlk and 'axes' not in controlsBlk:
        errors.errors = '''<h3>There was a problem parsing the War Thunder .blk file you supplied.</h3>
        <p>The file does not appear to be a valid War Thunder controls file (no 'controls', 'hotkeys', or 'axes' block found).</p>'''
        return ({}, {}, {})

    # Parse device mappings
    deviceMappings = []
    deviceMappingBlk = controlsBlk.get('deviceMapping', {})
    for joyBlock in _getBlkChildren(deviceMappingBlk, 'joystick'):
        dm = {
            'devId': joyBlock.get('devId', ''),
            'name': joyBlock.get('name', ''),
            'buttonsOffset': joyBlock.get('buttonsOffset', 0),
            'buttonsCount': joyBlock.get('buttonsCount', 0),
            'axesOffset': joyBlock.get('axesOffset', 0),
            'axesCount': joyBlock.get('axesCount', 0),
        }
        deviceMappings.append(dm)

    physicalKeys = {}
    modifiers = {}
    devices = {}

    # Parse hotkeys (digital bindings)
    hotkeysBlk = controlsBlk.get('hotkeys', {})
    for controlName, controlBlocks in _iterBlkEntries(hotkeysBlk):
        control = _getWtControl(controlName, controls)
        if control is None:
            sys.stderr.write("EDRefCard: %s: No WT control for %s\n" % (runId, controlName))
            control = {
                'Group': 'General',
                'Name': controlName.replace('ID_', '').replace('_', ' '),
                'Order': 999,
                'HideIfSameAs': [],
                'Type': 'Digital',
            }
        if control['Group'] not in displayGroups:
            continue

        for controlBlock in controlBlocks:
            _processHotkeyBlock(controlName, control, controlBlock,
                               deviceMappings, physicalKeys, modifiers, devices,
                               runId)

    # Parse axes (analogue bindings)
    axesBlk = controlsBlk.get('axes', {})
    for axisName, axisBlocks in _iterBlkEntries(axesBlk):
        control = _getWtControl(axisName, controls)
        if control is None:
            sys.stderr.write("EDRefCard: %s: No WT control for axis %s\n" % (runId, axisName))
            control = {
                'Group': 'Flight',
                'Name': axisName.replace('_', ' ').title(),
                'Order': 999,
                'HideIfSameAs': [],
                'Type': 'Analogue',
            }
        if control['Group'] not in displayGroups:
            continue

        for axisBlock in axisBlocks:
            _processAxisBlock(axisName, control, axisBlock,
                             deviceMappings, physicalKeys, modifiers, devices,
                             runId)

    return (physicalKeys, modifiers, devices)


def _iterBlkEntries(blkBlock):
    """Iterate over entries in a BLK block, yielding (name, [list of child blocks]).

    Multiple entries with the same name are grouped together.
    """
    grouped = OrderedDict()
    for key, val in blkBlock.items():
        if isinstance(val, list):
            blocks = val
        elif isinstance(val, OrderedDict):
            blocks = [val]
        else:
            # Skip key-value pairs (not blocks)
            continue
        if key not in grouped:
            grouped[key] = []
        grouped[key].extend(blocks)
    for key, blocks in grouped.items():
        yield (key, blocks)


def _processHotkeyBlock(controlName, control, controlBlock,
                        deviceMappings, physicalKeys, modifiers, devices,
                        runId):
    """Process a single hotkey block and add bindings to physicalKeys."""
    # Collect all inputs in this block
    keyboardKeys = []
    joyButtons = []
    mouseButtons = []

    if isinstance(controlBlock, OrderedDict):
        for key, val in controlBlock.items():
            if key == 'keyboardKey':
                if isinstance(val, list):
                    keyboardKeys.extend(val)
                else:
                    keyboardKeys.append(val)
            elif key == 'joyButton':
                if isinstance(val, list):
                    joyButtons.extend(val)
                else:
                    joyButtons.append(val)
            elif key == 'mouseButton':
                if isinstance(val, list):
                    mouseButtons.extend(val)
                else:
                    mouseButtons.append(val)

    # Handle combos (multiple inputs in one block)
    # All inputs except the last are treated as modifiers
    allInputs = []
    for kb in keyboardKeys:
        allInputs.append(('keyboard', kb))
    for jb in joyButtons:
        allInputs.append(('joy', jb))
    for mb in mouseButtons:
        allInputs.append(('mouse', mb))

    if not allInputs:
        return

    if len(allInputs) == 1:
        # Single binding, no modifier
        inputType, inputValue = allInputs[0]
        _addBinding(inputType, inputValue, controlName, control,
                   'Unmodified', None, deviceMappings,
                   physicalKeys, modifiers, devices, runId)
    else:
        # Combo: first input is the main key, rest are modifiers
        mainInputType, mainInputValue = allInputs[0]
        modifierInputs = allInputs[1:]

        # Build modifier key string
        modifierSpecs = []
        for modType, modValue in modifierInputs:
            modDevice, modDeviceIndex, modKey = _resolveInput(modType, modValue, deviceMappings)
            if modKey is None:
                continue
            modifierSpecs.append((modDevice, modDeviceIndex, modKey))

        if not modifierSpecs:
            # No valid modifiers, treat as single binding
            _addBinding(mainInputType, mainInputValue, controlName, control,
                       'Unmodified', None, deviceMappings,
                       physicalKeys, modifiers, devices, runId)
            return

        # Build modifier key string
        modifiersKey = '/'.join('%s::%s::%s' % (d, di, k) for d, di, k in modifierSpecs)

        # Register modifiers
        for modDevice, modDeviceIndex, modKey in modifierSpecs:
            modKeyFull = '%s::%s::%s' % (modDevice, modDeviceIndex, modKey)
            if modKeyFull not in modifiers:
                modifiers[modKeyFull] = []
            # Check if this modifier already exists
            found = False
            for existingMod in modifiers[modKeyFull]:
                if existingMod.get('ModifierKey') == modifiersKey:
                    found = True
                    break
            if not found:
                modifier = {
                    'ModifierKey': modifiersKey,
                    'Number': 1,  # Will be styled by index
                    'Device': modDevice,
                    'DeviceIndex': modDeviceIndex,
                    'Key': modKey,
                }
                modifiers[modKeyFull].append(modifier)

        # Add the main binding with the modifier
        _addBinding(mainInputType, mainInputValue, controlName, control,
                   modifiersKey, modifierSpecs, deviceMappings,
                   physicalKeys, modifiers, devices, runId)


def _resolveInput(inputType, inputValue, deviceMappings):
    """Resolve an input to (device, deviceIndex, key)."""
    if inputType == 'keyboard':
        keyName = _dikToKeyName(inputValue)
        return ('Keyboard', 0, keyName)
    elif inputType == 'joy':
        devId, localButton = _findDeviceForJoyButton(inputValue, deviceMappings)
        if devId is None:
            return (None, None, None)
        return (devId, 0, 'Joy_%d' % localButton)
    elif inputType == 'mouse':
        return ('Mouse', 0, 'Mouse_%d' % inputValue)
    return (None, None, None)


def _addBinding(inputType, inputValue, controlName, control,
                modifiersKey, modifierSpecs, deviceMappings,
                physicalKeys, modifiers, devices, runId):
    """Add a single binding to the physicalKeys structure."""
    device, deviceIndex, key = _resolveInput(inputType, inputValue, deviceMappings)
    if device is None or key is None:
        return

    itemKey = '%s::%s::%s' % (device, deviceIndex, key)
    deviceKey = '%s::%s' % (device, deviceIndex)

    # Find the supported device
    thisDevice = None
    for supportedDevice in supportedDevices.values():
        if deviceKey in supportedDevice.get('HandledDevices', []):
            thisDevice = supportedDevice
            break
        if device in supportedDevice.get('HandledDevices', []):
            thisDevice = supportedDevice
            break
    devices[deviceKey] = thisDevice

    physicalKey = physicalKeys.get(itemKey)
    if physicalKey is None:
        physicalKey = {
            'Device': device,
            'DeviceIndex': deviceIndex,
            'BaseKey': key,
            'Key': key,
            'Binds': {},
        }
        physicalKeys[itemKey] = physicalKey

    bind = physicalKey['Binds'].get(modifiersKey)
    if bind is None:
        bind = {'Controls': OrderedDict()}
        physicalKey['Binds'][modifiersKey] = bind
    bind['Controls'][controlName] = control


def _processAxisBlock(axisName, control, axisBlock,
                      deviceMappings, physicalKeys, modifiers, devices,
                      runId):
    """Process a single axis block and add analogue binding to physicalKeys."""
    if not isinstance(axisBlock, OrderedDict):
        return

    axisId = axisBlock.get('axisId')
    if axisId is None or axisId < 0:
        # No axis assigned (might be keyboard-only or unbound)
        return

    devId, localAxis = _findDeviceForAxisId(axisId, deviceMappings)
    if devId is None:
        return

    key = axisNamesByDevice.get(devId, {}).get(localAxis, axisIndexToName.get(localAxis))
    if key is None:
        return

    device = devId
    deviceIndex = 0
    itemKey = '%s::%s::%s' % (device, deviceIndex, key)
    deviceKey = '%s::%s' % (device, deviceIndex)

    # Find the supported device
    thisDevice = None
    for supportedDevice in supportedDevices.values():
        if deviceKey in supportedDevice.get('HandledDevices', []):
            thisDevice = supportedDevice
            break
        if device in supportedDevice.get('HandledDevices', []):
            thisDevice = supportedDevice
            break
    devices[deviceKey] = thisDevice

    physicalKey = physicalKeys.get(itemKey)
    if physicalKey is None:
        physicalKey = {
            'Device': device,
            'DeviceIndex': deviceIndex,
            'BaseKey': key,
            'Key': key,
            'Binds': {},
        }
        physicalKeys[itemKey] = physicalKey

    bind = physicalKey['Binds'].get('Unmodified')
    if bind is None:
        bind = {'Controls': OrderedDict()}
        physicalKey['Binds']['Unmodified'] = bind
    bind['Controls'][axisName] = control
