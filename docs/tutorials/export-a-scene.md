# Export a scene to a game engine

Scene Designer exports a project you can open straight away in Godot, Unity, Unreal or Blender, or a page for the web.

1. Open your scene and press **Stop** if it is playing.
2. Open **Export** in the top bar and choose the scene target: Web, Godot, Unity, Unreal or Blender.
3. Choose **Export ZIP** and extract the whole archive to a new folder.
4. Open it:

| Target | What to open |
| --- | --- |
| Godot 4.5+ | Import `project.godot` and press F5. |
| Unity 6 | Add the folder in Unity Hub, open it and press Play. |
| Unreal 5.9 | Open `TreeGenScene.uproject`. |
| Blender 5.2+ | Open `TreeGenScene.blend` and choose **Allow Execution**. |
| Web | Serve the folder over HTTP and open `index.html`. |

Unity, Unreal and Blender build the scene the first time you open it, then save it in their own format.

## Check the result

Compare the camera view with Studio. Trees, terrain, painted grass, lights and Blueprints come across. Each project opens with its better lighting on: Lumen and Nanite in Unreal, SDFGI with SSIL in Godot, Cycles in Blender, and Forward+ with ambient occlusion in Unity URP.

Keep the archive. It includes `scene.json`, which reopens the scene in Studio.

## Next

- [What each engine supports](../engines/scene-projects.md)
- [Import a single tree instead](../engines/install.md)
