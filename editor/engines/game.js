import { emit } from './compiler.js'

// The two component targets share the frame driver and generated instruction
// methods. Engine adapters supply poses in Studio coordinates and consume writes.
export function gameCode(programs, platform) {
  const cpp = platform === 'unreal'
  const triggers = programs.map(({ triggers }, graph) => {
    const calls = triggers.map(({ event, key, pc }) => {
      const condition = ['', '', ` && Down[${key}]`, ` && Up[${key}]`, ` && Held(${key})`][event]
      return `            if (${event === 0 ? 'starting' : '!starting'} && --Budget >= 0${condition}) Run(who, ${pc});`
    })
    return `        case ${graph}:\n${calls.join('\n')}\n            break;`
  })
  const count = cpp ? '(int)Actors.size()' : 'Actors.Length'
  const mod = cpp ? 'std::fmod(value, 6.283185307179586)' : 'value % (System.Math.PI * 2)'
  const setup = cpp
    ? `#pragma once
#include <algorithm>
#include <cmath>
#include <vector>
#include <unordered_map>
struct FTreeProgram {
    struct State {
        double Pose[10]{};
        int Program = -1;
        bool Dirty = false;
        std::unordered_map<int, double> Vars;
    };
    std::vector<State> Actors;
    bool Down[64]{}, Up[64]{}, Keys[64]{};
    double Cache[128]{};
    bool Seen[128]{};
    double Clock = 0, Delta = 0;
    int Budget = 0;`
    : `using System.Collections.Generic;
public sealed class TreeProgram {
    public sealed class State {
        public double[] Pose;
        public int Program;
        public bool Dirty;
        public Dictionary<int, double> Vars = new Dictionary<int, double>();
    }
    public State[] Actors;
    public bool[] Down = new bool[64], Up = new bool[64], Keys = new bool[64];
    double[] Cache = new double[128];
    bool[] Seen = new bool[128];
    public double Clock;
    double Delta;
    int Budget;`
  return `${setup}
    bool First = true;
    int Graph(int who) { return Actors[who].Program; }
    bool Held(int key) { return Keys[key]; }
    double Read(int who, int channel) { return Actors[who].Pose[channel]; }
    double Variable(int who, int slot) {
        ${cpp ? 'return Actors[who].Vars[slot];' : 'double value; Actors[who].Vars.TryGetValue(slot, out value); return value;'}
    }
    int Store(int who, int slot, double value, int next) {
        if (Budget >= 0) Actors[who].Vars[slot] = value;
        return next;
    }
    int Write(int who, int channel, double value, int add, int next) {
        if (Budget < 0) return -1;
        if (add != 0) value += Read(who, channel);
        if (channel == 9) value = value != 0 ? 1 : 0;
        else if (channel >= 6) value = value < 0.01 ? 0.01 : value > 100 ? 100 : value;
        else if (channel >= 3) value = ${mod};
        else value = value < -16384 ? -16384 : value > 16384 ? 16384 : value;
        Actors[who].Pose[channel] = value;
        Actors[who].Dirty = true;
        return next;
    }
    double V(int who, int pc) {
        if (!Seen[pc]) {
            if (--Budget < 0) return 0;
            double value = Step(who, pc);
            Cache[pc] = value >= -1e9 && value <= 1e9 ? value : 0;
            Seen[pc] = true;
        }
        return Cache[pc];
    }
    void Run(int who, int pc) {
        while (pc >= 0 && --Budget >= 0) {
            for (int i = 0; i < 128; i++) Seen[i] = false;
            pc = (int)Step(who, pc);
        }
    }
    void Dispatch(bool starting) {
        for (int who = 0; who < ${count} && Budget >= 0; who++) {
            switch (Graph(who)) {
${triggers.join('\n')}
            default: break;
            }
        }
    }
    ${cpp ? '' : 'public '}void Advance(double dt) {
        Delta = dt > 0.1 ? 0.1 : dt;
        Clock += Delta;
        Budget = 200000;
        if (First) Dispatch(true);
        First = false;
        Dispatch(false);
    }
${emit(programs, platform)}
}${cpp ? ';' : ''}
`
}

export function unreal({ data, programs }, templates) {
  const digits = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
  const keys = data.keys.map(
    (key) =>
      'EKeys::' +
      (key === 'Space'
        ? 'SpaceBar'
        : key.startsWith('Digit')
          ? digits[+key.at(-1)]
          : key.replace(/^(Arrow|Key)/, '')),
  )
  const module = 'TreeGrove/Source/TreeGrove/'
  return {
    'TreeGrove/TreeGrove.uplugin': JSON.stringify(
      {
        FileVersion: 3,
        Version: 1,
        VersionName: '1.0',
        FriendlyName: 'TreeGen Grove',
        EnabledByDefault: true,
        Modules: [{ Name: 'TreeGrove', Type: 'Runtime', LoadingPhase: 'Default' }],
      },
      null,
      2,
    ),
    [module + 'TreeGrove.Build.cs']: templates['TreeGrove.Build.cs'],
    [module + 'TreeGrove.h']: templates['TreeGrove.h'],
    [module + 'TreeGrove.cpp']: templates['TreeGrove.cpp']
      .replace('KEY_CODES', keys.join(', '))
      .replace('TREEGEN_COUNT', data.items.length + 1),
    [module + 'TreeProgram.h']: gameCode(programs, 'unreal'),
    'import_level.py': templates['import_level.py'],
    'README.txt': `Experimental Unreal 5.5+ C++ target. Copy TreeGrove into the project's Plugins folder,
regenerate project files and build the Editor. Enable Python Editor Script Plugin and
Interchange glTF. Save your work and run import_level.py via Execute Python Script
from the extracted folder. This creates a fresh level under /Game/TreeGrove.
Generated TreeGroveLogic runs in Play; Advance is Blueprint-callable, not an editable graph.
Disable component tick before stepping manually. One generated plug-in per project.
Uses centimetres, vertical camera FOV converted at 16:9 and default Interchange axes.
Terrain tiles and multi-part models become separate actors driven together.
For foliage tint, multiply the leaf material base colour by Custom Primitive Data
floats 0–2 (default 1). Interchange must preserve the leaf material name.
Wind approximates whole-tree sway. Leaf movement requires a custom material.`,
  }
}

export function unity({ data, programs }, templates) {
  const keys = data.keys.map(
    (key) =>
      'KeyCode.' +
      (key === 'Enter'
        ? 'Return'
        : key
            .replace(/^Key/, '')
            .replace(/^Digit/, 'Alpha')
            .replace(/^Arrow(.+)$/, '$1Arrow')),
  )
  return {
    'TreeProgram.cs': gameCode(programs, 'unity'),
    'TreeScene.cs': templates['TreeScene.cs'].replace('KEY_CODES', keys.join(', ')),
    'Editor/TreeSceneImporter.cs': templates['TreeSceneImporter.cs'],
    'README.txt': `Unity 2022.3+ with Unity glTFast installed (com.unity.cloud.gltfast).
Extract into a new Assets/TreeGenScene folder. Let Unity import the GLBs as prefabs.
Run Tools > TreeGen > Create Grove. This adds a scene and saves a new .unity asset.
Open that scene alone for Play. Input requires Active Input Handling set to Both or
Input Manager (Old). Directional/spherical wind approximates whole-tree sway.
Keep one generated package per project; generated class names are shared.`,
  }
}
