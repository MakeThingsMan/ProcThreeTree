import { emit, firstSignal } from './compiler.js'

// Timers, states and events follow scene-blueprints-runtime.js step for step: the same
// order, the same work limit and the same random sequence. Signals wait in a queue until
// the sending chain ends, so a loop of events cannot grow the call stack.
const shared = (cpp) => {
  const size = cpp ? '(int)Queue.size()' : 'Queue.Count'
  const u32 = cpp ? 'uint32_t' : 'uint'
  const find = (body) =>
    cpp
      ? `auto& timers = Actors[who].Timers;
        for (size_t i = 0; i < timers.size(); i++) if (timers[i].Name == name) { ${body} }`
      : `var timers = Actors[who].Timers;
        for (int i = 0; i < timers.Count; i++) if (timers[i].Name == name) { ${body} }`
  const erase = cpp ? 'timers.erase(timers.begin() + i);' : 'timers.RemoveAt(i);'
  const wrap = (code) => (cpp ? code : `unchecked {\n${code}\n        }`)
  return `    bool Armed(int who, int name) {
        ${find('return true;')}
        return false;
    }
    int Disarm(int who, int name, int next) {
        ${find(`${erase} break;`)}
        return next;
    }
    int Arm(int who, int name, double seconds, int repeat, int next) {
        if (Budget < 0) return -1;
        if (!(seconds > 0)) return Disarm(who, name, next);
        ${find('timers[i].Duration = timers[i].Remaining = seconds; timers[i].Repeat = repeat != 0; return next;')}
        ${
          cpp
            ? 'timers.push_back({name, seconds, seconds, repeat != 0});'
            : 'timers.Add(new Timer { Name = name, Duration = seconds, Remaining = seconds, Repeat = repeat != 0 });'
        }
        return next;
    }
    void Post(int who, int kind, int signal, double value) {
        if (Budget > 0) Queue.${
          cpp
            ? 'push_back({who, kind, signal, value});'
            : 'Add(new Message { Who = who, Kind = kind, Signal = signal, Value = value });'
        }
    }
    int Send(int who, int signal, double value, int next) {
        Post(who, 8, signal, value);
        return next;
    }
    bool InState(int who, int machine, int state) {
        ${
          cpp
            ? 'auto it = Actors[who].Modes.find(machine); return it != Actors[who].Modes.end() && it->second == state;'
            : 'int mode; return Actors[who].Modes.TryGetValue(machine, out mode) && mode == state;'
        }
    }
    int Shift(int who, int machine, int state, int next) {
        if (InState(who, machine, state)) return next;
        ${
          cpp
            ? 'auto it = Actors[who].Modes.find(machine); int mode = it == Actors[who].Modes.end() ? -1 : it->second;'
            : 'int mode; if (!Actors[who].Modes.TryGetValue(machine, out mode)) mode = -1;'
        }
        Actors[who].Modes[machine] = state;
        if (mode >= 0) Post(who, 7, mode, 0);
        Post(who, 6, state, 0);
        return next;
    }
    double Draw(int who, int node, int seed, int shared, double min, double max) {
${wrap(`            ${u32} n;
            ${
              cpp
                ? 'auto it = Actors[who].Streams.find(node); if (it != Actors[who].Streams.end()) n = it->second;'
                : 'if (Actors[who].Streams.TryGetValue(node, out n)) { }'
            }
            else {
                n = (${u32})seed;
                if (shared == 0) ${
                  cpp
                    ? 'for (char c : Actors[who].Id) n = (n ^ (uint32_t)(unsigned char)c) * 16777619u;'
                    : 'foreach (char c in Actors[who].Id) n = (n ^ c) * 16777619u;'
                }
            }
            n += 0x6d2b79f5u;
            Actors[who].Streams[node] = n;
            n = (n ^ (n >> 15)) * (n | 1u);
            n ^= n + (n ^ (n >> 7)) * (n | 61u);
            return min + (n ^ (n >> 14)) / 4294967296.0 * (max - min);`)}
    }
    void Flush() {
        for (int i = 0; i < ${size} && Budget > 0; i++) {
            Message m = Queue[i];
            Payload = m.Value;
            Handle(m.Who, m.Kind, m.Signal);
        }
        Queue.${cpp ? 'clear()' : 'Clear()'};
        Payload = 0;
    }
    void AdvanceTimers() {
        for (int who = 0; who < ${cpp ? '(int)Actors.size()' : 'Actors.Length'}; who++) {
            auto& timers = Actors[who].Timers;
            for (int i = 0; i < ${cpp ? '(int)timers.size()' : 'timers.Count'}; i++) {
                if (--Budget < 0) return;
                auto& t = timers[i];
                int name = t.Name;
                t.Remaining -= Delta;
                if (t.Remaining > 1e-12 || Delta <= 0) continue;
                // One trigger per frame, keeping the phase of the next deadline.
                if (t.Repeat) {
                    double late = t.Remaining < 0 ? t.Remaining : 0;
                    t.Remaining = t.Duration + ${cpp ? 'std::fmod(late, t.Duration)' : 'late % t.Duration'};
                    if (t.Remaining < 1e-12) t.Remaining = t.Duration;
                } else {
                    ${cpp ? 'timers.erase(timers.begin() + i);' : 'timers.RemoveAt(i);'}
                    i--;
                }
                Post(who, 5, name, 0);
            }
        }
        Flush();
    }`.replaceAll('auto& ', cpp ? 'auto& ' : 'var ')
}
const signalsCpp = shared(true)
const signalsCs = shared(false)

// The two component targets share the frame driver and generated instruction
// methods. Engine adapters supply poses in Studio coordinates and consume writes.
export function gameCode(programs, platform) {
  const cpp = platform === 'unreal'
  const triggers = programs.map(({ triggers }, graph) => {
    const frame = triggers.filter(({ event }) => event < firstSignal)
    const calls = frame.map(({ event, key, pc }) => {
      const condition = ['', '', ` && Down[${key}]`, ` && Up[${key}]`, ` && Held(${key})`][event]
      return `            if (${event === 0 ? 'starting' : '!starting'} && --Budget >= 0${condition}) Start(who, ${pc});`
    })
    return `        case ${graph}:\n${calls.join('\n')}\n            break;`
  })
  const handlers = programs.map(({ triggers }, graph) => {
    const calls = triggers
      .filter(({ event }) => event >= firstSignal)
      .map(
        ({ event, signal, pc }) =>
          `            if (kind == ${event} && signal == ${signal} && Budget > 0) Run(who, ${pc});`,
      )
    return `        case ${graph}:\n${calls.join('\n')}\n            break;`
  })
  const count = cpp ? '(int)Actors.size()' : 'Actors.Length'
  const mod = cpp ? 'std::fmod(value, 6.283185307179586)' : 'value % (System.Math.PI * 2)'
  const setup = cpp
    ? `#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>
#include <unordered_map>
struct FTreeProgram {
    struct Timer { int Name; double Duration, Remaining; bool Repeat; };
    struct Message { int Who, Kind, Signal; double Value; };
    struct State {
        std::string Id;
        std::vector<Timer> Timers;
        std::unordered_map<int, int> Modes;
        std::unordered_map<int, uint32_t> Streams;
        double Pose[10]{};
        int Program = -1;
        bool Dirty = false;
        std::unordered_map<int, double> Vars;
    };
    std::vector<State> Actors;
    std::vector<Message> Queue;
    double Payload = 0;
    bool Down[64]{}, Up[64]{}, Keys[64]{};
    double Cache[128]{};
    bool Seen[128]{};
    double Clock = 0, Delta = 0;
    int Budget = 0;`
    : `using System.Collections.Generic;
public sealed class TreeProgram {
    internal sealed class Timer { public int Name; public double Duration, Remaining; public bool Repeat; }
    struct Message { public int Who, Kind, Signal; public double Value; }
    public sealed class State {
        public string Id = "";
        internal readonly List<Timer> Timers = new List<Timer>();
        internal readonly Dictionary<int, int> Modes = new Dictionary<int, int>();
        internal readonly Dictionary<int, uint> Streams = new Dictionary<int, uint>();
        public double[] Pose;
        public int Program;
        public bool Dirty;
        public Dictionary<int, double> Vars = new Dictionary<int, double>();
    }
    public State[] Actors;
    readonly List<Message> Queue = new List<Message>();
    double Payload;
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
${cpp ? signalsCpp : signalsCs}
    void Handle(int who, int kind, int signal) {
        switch (Graph(who)) {
${handlers.join('\n')}
        case -1: default: break;
        }
    }
    void Start(int who, int pc) {
        Run(who, pc);
        Flush();
    }
    void Dispatch(bool starting) {
        for (int who = 0; who < ${count} && Budget >= 0; who++) {
            switch (Graph(who)) {
${triggers.join('\n')}
            case -1: default: break;
            }
        }
    }
    ${cpp ? '' : 'public '}void Advance(double dt) {
        Delta = dt > 0.1 ? 0.1 : dt;
        Clock += Delta;
        Budget = 200000;
        if (First) Dispatch(true);
        First = false;
        AdvanceTimers();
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
  // A still scene opens without a C++ compiler.
  const logic = data.items.some(({ graph, kind, lod }) => graph >= 0 || kind === 'wind' || lod)
  const plugin = 'Plugins/TreeGrove/'
  const module = plugin + 'Source/TreeGrove/'
  const project = {
    'TreeGenScene.uproject': JSON.stringify(
      {
        FileVersion: 3,
        EngineAssociation: '5.9',
        ...(logic && { Modules: [{ Name: 'TreeGenScene', Type: 'Runtime', LoadingPhase: 'Default' }] }),
        Plugins: [
          { Name: 'PythonScriptPlugin', Enabled: true },
          { Name: 'Interchange', Enabled: true },
          // The level does not use Fab, and Unreal will not start if its module is missing.
          { Name: 'Fab', Enabled: false, Optional: true },
        ],
      },
      null,
      2,
    ),
    'Config/DefaultEngine.ini': `[/Script/EngineSettings.GameMapsSettings]
EditorStartupMap=/Game/TreeGrove/Grove
GameDefaultMap=/Game/TreeGrove/Grove

[/Script/Engine.RendererSettings]
r.GenerateMeshDistanceFields=True
r.DynamicGlobalIlluminationMethod=1
r.ReflectionMethod=1
r.Shadow.Virtual.Enable=1
r.Lumen.TraceMeshSDFs=1
r.AntiAliasingMethod=4

[/Script/WindowsTargetPlatform.WindowsTargetSettings]
DefaultGraphicsRHI=DefaultGraphicsRHI_DX12
-D3D12TargetedShaderFormats=PCD3D_SM5
+D3D12TargetedShaderFormats=PCD3D_SM6
`,
    'Content/Python/init_unreal.py': templates['init_unreal.py'],
    [sceneFolders.Unreal + 'import_level.py']: templates['import_level.py'],
  }
  const code = {
    ...Object.fromEntries(
      ['Game', 'Editor'].map((type) => {
        const name = 'TreeGenScene' + (type === 'Editor' ? type : '')
        return [
          `Source/${name}.Target.cs`,
          `using UnrealBuildTool;

public class ${name}Target : TargetRules
{
    public ${name}Target(TargetInfo target) : base(target)
    {
        Type = TargetType.${type};
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("TreeGenScene");
    }
}
`,
        ]
      }),
    ),
    'Source/TreeGenScene/TreeGenScene.Build.cs': `using UnrealBuildTool;

public class TreeGenScene : ModuleRules
{
    public TreeGenScene(ReadOnlyTargetRules target) : base(target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine" });
    }
}
`,
    'Source/TreeGenScene/TreeGenScene.cpp': `#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, TreeGenScene, "TreeGenScene");
`,
    [plugin + 'TreeGrove.uplugin']: JSON.stringify(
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
  }
  return {
    ...project,
    ...(logic && code),
    'README.txt': `Unreal project. Extract the whole ZIP and open TreeGenScene.uproject.
The first launch builds the level and saves it as /Game/TreeGrove/Grove. Later launches
open it straight away. Tested with Unreal 5.9.
${
  logic
    ? `This scene uses wind, Blueprints or runtime LODs, so Unreal asks to build the C++ modules first. Choose Yes.
That needs Visual Studio with the C++ game development tools.`
    : 'This scene needs no C++ compiler.'
}

To add the scene to your own project instead, copy ${logic ? 'Plugins/TreeGrove into its Plugins folder, build\nthe Editor, ' : ''}enable Python Editor Script Plugin and Interchange, then run
TreeGenScene/import_level.py with Execute Python Script.

Generated TreeGroveLogic runs in Play; Advance is Blueprint-callable, not an editable graph.
Disable component tick before stepping manually. One generated plug-in per project.
Uses centimetres, vertical camera FOV converted at 16:9 and default Interchange axes.
Terrain tiles and multi-part models become separate actors driven together.
For foliage tint, multiply the leaf material base colour by Custom Primitive Data
floats 0–2 (default 1). Interchange must preserve the leaf material name.
Wind approximates whole-tree sway. Leaf movement requires a custom material.`,
  }
}

// Where the models, manifest and importer live inside each engine's project.
export const sceneFolders = { Unity: 'Assets/TreeGenScene/', Unreal: 'TreeGenScene/' }

function settingsAsset(name, guid, templates) {
  const path = `Assets/Settings/${name}.asset`
  return {
    [path]: templates[`unity-${name}.asset`],
    [path + '.meta']: `fileFormatVersion: 2
guid: ${guid}
NativeFormatImporter:
  externalObjects: {}
  mainObjectFileID: 11400000
`,
  }
}

export function unity({ data, programs }, templates) {
  const folder = sceneFolders.Unity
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
    'Packages/manifest.json': JSON.stringify(
      {
        dependencies: {
          'com.unity.cloud.gltfast': '6.22.0',
          'com.unity.inputsystem': '1.14.0',
          'com.unity.render-pipelines.universal': '17.0.3',
          'com.unity.ugui': '2.0.0',
          'com.unity.modules.physics': '1.0.0',
        },
      },
      null,
      2,
    ),
    'ProjectSettings/ProjectVersion.txt': 'm_EditorVersion: 6000.0.0f1\n',
    // Linear colour and the Input System, as in Unity's own URP template.
    'ProjectSettings/ProjectSettings.asset': `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!129 &1
PlayerSettings:
  productName: TreeGenScene
  m_ActiveColorSpace: 1
  activeInputHandler: 1
`,
    'Assets/Editor/TreeGenProject.cs': templates['TreeGenProject.cs'],
    'ProjectSettings/GraphicsSettings.asset': templates['unity-GraphicsSettings.asset'],
    // Fixed IDs link the settings, pipeline and renderer before Unity imports any model.
    ...settingsAsset('Pipeline', '7ee9e7a1d5c34b0f9d2f4c6a8b0e1d23', templates),
    ...settingsAsset('Renderer', '3c5b1f0e8a7d46c29b6e0d4f2a9c8e17', templates),
    [folder + 'TreeProgram.cs']: gameCode(programs, 'unity'),
    [folder + 'TreeGrass.shader']: templates['TreeGrass.shader'],
    [folder + 'TreeLeaf.shader']: templates['TreeLeaf.shader'],
    [folder + 'TreeScene.cs']: templates['TreeScene.cs'].replace('KEY_CODES', keys.join(', ')),
    [folder + 'Editor/TreeSceneImporter.cs']: templates['TreeSceneImporter.cs'],
    'README.txt': `Unity project. Extract the whole ZIP, then in Unity Hub choose Add > Add project from disk.
The first launch downloads the packages, builds the scene and saves it as
Assets/TreeGenScene/Grove.unity. Press Play. Needs Unity 6 (tested with 6000.6).

To add the scene to your own project instead (Unity 2022.3+), install Unity glTFast
(com.unity.cloud.gltfast), copy only Assets/TreeGenScene into its Assets folder and run
Tools > TreeGen > Create Grove.

Keyboard controls work with the Input System package or
the old Input Manager. Directional/spherical wind approximates whole-tree sway.
Keep one generated package per project; generated class names are shared.`,
  }
}
