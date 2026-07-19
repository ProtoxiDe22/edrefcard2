#!/usr/bin/env python3
"""Convert Python data modules to JSON/TypeScript wrappers for the static site."""
import importlib.util
import json
import os
from pathlib import Path


def to_json(obj):
    """Recursively convert OrderedDict/tuple to plain dict/list."""
    if isinstance(obj, dict):
        return {k: to_json(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [to_json(v) for v in obj]
    return obj


def load_module(file_path, name):
    spec = importlib.util.spec_from_file_location(name, file_path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


root = Path(__file__).parent.resolve()
out_dir = root / 'www' / 'src' / 'data'
out_dir.mkdir(parents=True, exist_ok=True)

bindings = load_module(root / 'www' / 'scripts' / 'bindingsData.py', 'bindingsData')
controls = load_module(root / 'www' / 'scripts' / 'controlsData.py', 'controlsData')
wt_controls = load_module(root / 'www' / 'scripts' / 'wtControlsData.py', 'wtControlsData')

bindings_json = {
    'supportedDevices': to_json(bindings.supportedDevices),
    'hotasMap': to_json(bindings.hotasMap),
    'hotasDetails': to_json(bindings.hotasDetails),
    'keymap': to_json(bindings.keymap),
}

with open(out_dir / 'bindingsData.json', 'w', encoding='utf-8') as f:
    json.dump(bindings_json, f, ensure_ascii=False, indent=2)

with open(out_dir / 'controlsData.json', 'w', encoding='utf-8') as f:
    json.dump(to_json(controls.controls), f, ensure_ascii=False, indent=2)

with open(out_dir / 'wtControlsData.json', 'w', encoding='utf-8') as f:
    json.dump(to_json(wt_controls.wtControls), f, ensure_ascii=False, indent=2)

index_ts = '''import bindingsData from './bindingsData.json';
import controlsData from './controlsData.json';
import wtControlsData from './wtControlsData.json';

export const { supportedDevices, hotasMap, hotasDetails, keymap } = bindingsData;
export const controls = controlsData;
export const wtControls = wtControlsData;
'''
with open(out_dir / 'index.ts', 'w', encoding='utf-8') as f:
    f.write(index_ts)

print('Data converted to', out_dir)
