#!/usr/bin/env python3

from unittest import TestCase, main as testmain
from collections import OrderedDict
from pathlib import Path
import os
import sys

# Add scripts to path so we can import blkParser without importing bindings.py
# (which requires wand/ImageMagick)
scriptsPath = Path(__file__).parent / 'www' / 'scripts'
sys.path.insert(0, str(scriptsPath))

import blkParser
import wtControlsData


class BlkTokenizerTests(TestCase):

    def testSimpleBlock(self):
        text = 'controls{ version:i=5 }'
        result = blkParser.parseBlk(text)
        self.assertIn('controls', result)
        self.assertEqual(result['controls']['version'], 5)

    def testNestedBlock(self):
        text = 'controls{ hotkeys{ ID_FIRE{ joyButton:i=36 } } }'
        result = blkParser.parseBlk(text)
        hotkeys = result['controls']['hotkeys']
        self.assertIn('ID_FIRE', hotkeys)
        self.assertEqual(hotkeys['ID_FIRE']['joyButton'], 36)

    def testMultipleSameNameBlocks(self):
        text = 'controls{ hotkeys{ ID_AIR_BRAKE{ keyboardKey:i=76 } ID_AIR_BRAKE{ joyButton:i=2 } } }'
        result = blkParser.parseBlk(text)
        hotkeys = result['controls']['hotkeys']
        airBrake = hotkeys['ID_AIR_BRAKE']
        self.assertIsInstance(airBrake, list)
        self.assertEqual(len(airBrake), 2)
        self.assertEqual(airBrake[0]['keyboardKey'], 76)
        self.assertEqual(airBrake[1]['joyButton'], 2)

    def testTypedValues(self):
        text = 'block{ intVal:i=42 realVal:r=0.5 boolVal:b=yes strVal:t="hello" }'
        result = blkParser.parseBlk(text)
        block = result['block']
        self.assertEqual(block['intVal'], 42)
        self.assertEqual(block['realVal'], 0.5)
        self.assertTrue(block['boolVal'])
        self.assertEqual(block['strVal'], 'hello')

    def testComments(self):
        text = '''controls{
  // This is a comment
  version:i=5
  /* block comment */
  hotkeys{
    ID_FIRE{ joyButton:i=36 }
  }
}'''
        result = blkParser.parseBlk(text)
        self.assertEqual(result['controls']['version'], 5)
        self.assertEqual(result['controls']['hotkeys']['ID_FIRE']['joyButton'], 36)

    def testEmptyBlock(self):
        text = 'controls{ hotkeys{ ID_BAILOUT{} } }'
        result = blkParser.parseBlk(text)
        bailout = result['controls']['hotkeys']['ID_BAILOUT']
        self.assertIsInstance(bailout, OrderedDict)


class BlkParserBindingTests(TestCase):

    def testParseEmptyBlk(self):
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', 'controls{ }', ['Combat', 'Flight'], errors)
        self.assertEqual(physicalKeys, {})
        self.assertEqual(modifiers, {})
        self.assertEqual(devices, {})

    def testParseInvalidBlk(self):
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', 'this is not valid blk', ['Combat', 'Flight'], errors)
        self.assertTrue(len(errors.errors) > 0)

    def testParseKeyboardBinding(self):
        blkText = '''controls{
  hotkeys{
    ID_AIR_BRAKE{
      keyboardKey:i=76
    }
  }
}'''
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight', 'Systems', 'Camera', 'UI', 'Communications'], errors)
        # keyboardKey 76 = DIK 0x4C = Numpad 5 -> Key_Numpad_5
        key = 'Keyboard::0::Key_Numpad_5'
        self.assertIn(key, physicalKeys)
        pk = physicalKeys[key]
        self.assertEqual(pk['Device'], 'Keyboard')
        self.assertEqual(pk['Key'], 'Key_Numpad_5')
        binds = pk['Binds'].get('Unmodified')
        self.assertIsNotNone(binds)
        self.assertIn('ID_AIR_BRAKE', binds['Controls'])

    def testParseJoyButtonBinding(self):
        blkText = '''controls{
  hotkeys{
    ID_FIRE_PRIMARY{
      joyButton:i=36
    }
  }
  deviceMapping{
    joystick{
      connected:b=yes
      devId:t="0738:A221"
      axesOffset:i=0
      name:t="Saitek Pro Flight X-56 Rhino Throttle"
      buttonsOffset:i=0
      buttonsCount:i=36
      axesCount:i=8
    }
    joystick{
      connected:b=yes
      devId:t="0738:2221"
      axesOffset:i=8
      name:t="Saitek Pro Flight X-56 Rhino Stick"
      buttonsOffset:i=36
      buttonsCount:i=21
      axesCount:i=7
    }
  }
}'''
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight', 'Systems', 'Camera', 'UI', 'Communications'], errors)
        # joyButton 36 (0-based) -> buttonsOffset 36 (stick), local button 36-36+1=1 -> Joy_1
        key = '07382221::0::Joy_1'
        self.assertIn(key, physicalKeys)
        pk = physicalKeys[key]
        self.assertEqual(pk['Device'], '07382221')

    def testParseAxisBinding(self):
        blkText = '''controls{
  axes{
    ailerons{
      axisId:i=9
      innerDeadzone:r=0.05
    }
  }
  deviceMapping{
    joystick{
      connected:b=yes
      devId:t="0738:2221"
      axesOffset:i=8
      name:t="Saitek Pro Flight X-56 Rhino Stick"
      buttonsOffset:i=36
      buttonsCount:i=21
      axesCount:i=7
    }
  }
}'''
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight', 'Systems', 'Camera', 'UI', 'Communications'], errors)
        # axisId 9, axesOffset 8 -> local axis 1 -> Joy_YAxis
        key = '07382221::0::Joy_YAxis'
        self.assertIn(key, physicalKeys)
        pk = physicalKeys[key]
        self.assertEqual(pk['Device'], '07382221')
        binds = pk['Binds'].get('Unmodified')
        self.assertIsNotNone(binds)
        self.assertIn('ailerons', binds['Controls'])

    def testParseX56RudderOnRotationAxis(self):
        blkText = '''controls{
  axes{
    rudder{
      axisId:i=10
    }
  }
  deviceMapping{
    joystick{
      connected:b=yes
      devId:t="0738:2221"
      axesOffset:i=8
      name:t="Saitek Pro Flight X-56 Rhino Stick"
      buttonsOffset:i=36
      buttonsCount:i=21
      axesCount:i=7
    }
  }
}'''
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight'], errors)
        key = '07382221::0::Joy_RZAxis'
        self.assertIn(key, physicalKeys)
        self.assertIn('rudder', physicalKeys[key]['Binds']['Unmodified']['Controls'])

    def testParseComboBinding(self):
        blkText = '''controls{
  hotkeys{
    ID_COMPLEX_ENGINE{
      keyboardKey:i=29
      keyboardKey:i=20
    }
  }
}'''
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight', 'Systems', 'Camera', 'UI', 'Communications'], errors)
        # keyboardKey 29 = Key_LeftControl, keyboardKey 20 = Key_T
        # First key (29 = Key_LeftControl) is the main, 20 = Key_T is modifier
        mainKey = 'Keyboard::0::Key_LeftControl'
        self.assertIn(mainKey, physicalKeys)
        pk = physicalKeys[mainKey]
        # Should have a modifier binding
        modBinds = [k for k in pk['Binds'].keys() if k != 'Unmodified']
        self.assertEqual(len(modBinds), 1)
        modKey = modBinds[0]
        self.assertIn('Key_T', modKey)

    def testParseRangeVariant(self):
        blkText = '''controls{
  hotkeys{
    brake_left_rangeMax{
      joyButton:i=32
    }
  }
  deviceMapping{
    joystick{
      connected:b=yes
      devId:t="0738:A221"
      axesOffset:i=0
      name:t="Saitek Pro Flight X-56 Rhino Throttle"
      buttonsOffset:i=0
      buttonsCount:i=36
      axesCount:i=8
    }
  }
}'''
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight', 'Systems', 'Camera', 'UI', 'Communications'], errors)
        # joyButton 32 (0-based) -> buttonsOffset 0, local button 32+1=33 -> Joy_33
        key = '0738A221::0::Joy_33'
        self.assertIn(key, physicalKeys)
        # Should find brake_left_rangeMax -> mapped to "Brake Left (Max)"
        found = False
        for pk in physicalKeys.values():
            for bind in pk['Binds'].values():
                if 'brake_left_rangeMax' in bind['Controls']:
                    control = bind['Controls']['brake_left_rangeMax']
                    self.assertIn('Max', control['Name'])
                    found = True
        self.assertTrue(found)

    def testParseFullBlkFile(self):
        blkPath = Path(__file__).parent / 'Joystick VTOL (Dual Throttle).blk'
        if not blkPath.exists():
            self.skipTest('Sample .blk file not found')
        with blkPath.open() as f:
            blkText = f.read()
        errors = type('Errors', (), {'errors': ''})()
        (physicalKeys, modifiers, devices) = blkParser.parseBlkBindings(
            'test', blkText, ['Combat', 'Flight', 'Systems', 'Camera', 'UI', 'Communications'], errors)
        # Should have some keyboard bindings
        keyboardKeys = [k for k in physicalKeys.keys() if k.startswith('Keyboard::')]
        self.assertTrue(len(keyboardKeys) > 0)
        # Should have some joystick bindings
        joyKeys = [k for k in physicalKeys.keys() if '0738' in k]
        self.assertTrue(len(joyKeys) > 0)
        # Should have some axis bindings
        axisKeys = [k for k in physicalKeys.keys() if 'Axis' in k]
        self.assertTrue(len(axisKeys) > 0)


class WarThunderDetectionTests(TestCase):

    def testDetectBlkFile(self):
        self.assertTrue(blkParser._isWarThunderFileImpl('controls{\n  version:i=5\n}'))

    def testDetectBlkFileWithWhitespace(self):
        self.assertTrue(blkParser._isWarThunderFileImpl('  controls{\n  version:i=5\n}'))

    def testRejectXmlFile(self):
        self.assertFalse(blkParser._isWarThunderFileImpl('<?xml version="1.0"?><Root></Root>'))

    def testRejectNone(self):
        self.assertFalse(blkParser._isWarThunderFileImpl(None))


class WtControlsDataTests(TestCase):

    def testWtControlsHaveRequiredFields(self):
        for controlName, control in wtControlsData.wtControls.items():
            self.assertIn('Group', control, '%s missing Group' % controlName)
            self.assertIn('Name', control, '%s missing Name' % controlName)
            self.assertIn('Order', control, '%s missing Order' % controlName)
            self.assertIn('Type', control, '%s missing Type' % controlName)
            self.assertIn('HideIfSameAs', control, '%s missing HideIfSameAs' % controlName)

    def testWtGroupsExist(self):
        allGroups = set()
        for control in wtControlsData.wtControls.values():
            allGroups.add(control['Group'])
        # All groups used by controls should be in wtGroups
        for group in allGroups:
            self.assertIn(group, wtControlsData.wtGroups, 'Group %s not in wtGroups' % group)


def main():   # pragma: no cover
    testmain()

if __name__ == '__main__':   # pragma: no cover
    main()

