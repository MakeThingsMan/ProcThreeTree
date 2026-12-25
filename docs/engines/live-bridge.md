# Live bridge and local API

The bridge opens Studio in a browser tab and imports a snapshot when your editor asks for one. Run it on a computer you trust: other local programs can call the same tools while it runs.

## Start it

1. Extract the [complete kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.25.0/TreeGen-Engines.zip). With Node.js 20 or newer, open a terminal in the folder that contains `scripts` and `dist`.

   ```sh
   node scripts/bridge.js
   ```

   Blender can [start and stop it for you](blender.md#start-the-bridge-with-blender).

2. Leave it running and use the menu for your editor:

| Editor | Menu | Actions in order |
| --- | --- | --- |
| Unity | Tools → TreeGen | Open Studio → Import current tree |
| Unreal | Tools | Open TreeGen Studio → Import from TreeGen Studio, or Import Nanite from TreeGen Studio |
| Godot | Project → Tools | Open TreeGen Studio → Import from TreeGen Studio |
| Blender | 3D View → Sidebar → TreeGen | Open Studio → Import current tree |

3. Choose a plant, change it and import it in the same editor. Press **Ctrl + C** in the terminal to stop the server.

Keep one Studio tab per editor. The public site and an offline HTML file opened directly do not connect to your editor.

## Call a tool

With the matching tab open, run this in a second terminal to read the model.

```sh
node -e "fetch('http://127.0.0.1:47831/unity/call',{method:'POST',headers:{'X-TreeGen':'1'},body:JSON.stringify({name:'treegen_state',args:{}})}).then(r=>r.text()).then(console.log)"
```

Replace `unity` with `unreal`, `godot` or `blender`. Replace the name and arguments to do something else:

| Action | Name | Arguments |
| --- | --- | --- |
| Read the model | `treegen_state` | `{}` |
| Set the height to 9.3 m | `treegen_edit` | `{height:9.3}` |
| Preview wind | `treegen_wind` | `{strength:0.6,flutterHz:3,enabled:true}` |
| Three LODs and collision | `treegen_lod` | `{profile:'game',count:3,collision:'branches'}` |
| List the tools | `treegen_list` | `{}` |

These return text. `treegen_pack` and `treegen_nanite` return binary data. [Bridge API](plugins.md#local-calls) · [All Studio tools](../reference/webmcp.md)

## If it does not connect

Close duplicate Studio tabs, reopen from the editor menu and wait for the tree to finish. The address should start with `http://127.0.0.1:47831/` and end with your editor’s name. Run one call at a time.
