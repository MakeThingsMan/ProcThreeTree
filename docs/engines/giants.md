# Use a tree in GIANTS Engine (Farming Simulator 25)

`plugins/giants/treegen_giants.py` converts a `.treegen` engine file into a GIANTS `.i3d` with mesh LODs, a static collision shape and DDS textures. It needs Python 3.9+ with numpy, or Blender 4.3 or newer, which ships both. Tested with Blender 5.3 and GIANTS Editor 10.0.14, and validated against the GIANTS I3D 1.6 schema.

## Convert a file

1. In Studio, choose a tree. Under **LODs**, pick the **Game** or **Mobile · low poly** profile and set **Collision** to **Trunk** or **Trunk + limbs**. Then use **Export → Engine plugins**.
2. Convert the `.treegen`:

   ```sh
   python plugins/giants/treegen_giants.py "Salmon Gum.treegen" salmonGum_fs25
   ```

   Or install `treegen_giants.py` in Blender with **Install from Disk** and use **File → Import → TreeGen to GIANTS (.i3d)**. The result goes to a `_fs25` folder beside the file.
3. In GIANTS Editor, use **File → Import** and select the `.i3d`.

With the [live bridge](live-bridge.md) running, open **3D View → Sidebar → TreeGen → GIANTS (FS25)**, set an output folder and choose **Current tree to GIANTS (.i3d)**.

## Binary shapes

GIANTS Editor keeps XML meshes as XML when it saves, and warns about them on load. The converter therefore runs GIANTS' own `i3dConverter.exe`, which moves the meshes into a binary `.i3d.shapes` file. It finds the converter that ships with the GIANTS Blender exporter, or takes `--i3d-converter`. The game folder must be known, because the converter resolves the `$data/shaders` path through it. Without either, the `.i3d` keeps its meshes as XML and still loads. Use `--no-binary` to skip this step.

## What you get

```text
salmonGum_fs25/
  salmonGum.i3d
  salmonGum.i3d.shapes
  textures/salmonGum_bark_diffuse.dds   BC1
  textures/salmonGum_bark_normal.dds    BC1
  textures/salmonGum_bark_specular.dds  BC1
  textures/salmonGum_leaf_diffuse.dds   BC1
  textures/salmonGum_leaf_alpha.dds     BC1, leaf cutout mask
  textures/salmonGum_leaf_normal.dds    BC1
  textures/salmonGum_leaf_specular.dds  BC1
  TreeGen-LICENSE.txt
```

| Node | Contents |
| --- | --- |
| `salmonGum` | Root with `clipDistance` (default 1000 m) |
| `lod` | One child per mesh level with `lodDistance` in metres |
| `LOD0_bark`, `LOD0_leaf` … | Shapes with shadows. Leaves are `doubleSided` |
| `collision` | Non-rendered static mesh built from the collision capsules |

- **Leaves.** Leaves use the game's `$data/shaders/treeBranchShader.xml` with the `ALPHA_MAP` variation, as the base game does for cut-out foliage. The cutout comes from a separate alpha map. Each leaf vertex carries its distance to the trunk in the `generic` attribute, which the shader reads for branch wind. Use `--leaf-shader default` for a plain material that keeps the cutout in the diffuse alpha.
- **LOD distances.** Studio switches levels by screen height. The converter turns that into metres for a 60° vertical field of view. Use `--fov` or `--lod-scale` to move the switch points.
- **Collision.** When the file has no capsules, a trunk capsule is estimated from the bark. The group and mask come from the game's `shared/collisionMaskFlags.xml`, using the `TREE` preset, else `STATIC_OBJECT`. In Farming Simulator 25 this gives group `0x830` and mask `0xfe3ffb83`, the same as the base game trees. Point `--game-dir` at your Farming Simulator 25 folder or choose another preset with `--preset`. If the file is not found, set the preset in GIANTS Editor.
- **Textures.** Mip levels keep the leaf cutout coverage, so distant crowns do not thin out. The specular map holds gloss (1 − roughness) in red, ambient occlusion in green and metallic in blue. GIANTS tree shaders read blue as snow, and TreeGen trees have none.

## Options

| Option | Default | Effect |
| --- | --- | --- |
| `--name` | species in lowerCamelCase | Node and file names |
| `--game-dir` | Steam install path | Folder used for collision presets and `$data` |
| `--preset` | `TREE`, else `STATIC_OBJECT` | Collision preset name |
| `--leaf-shader` | `branch` | `branch` for the GIANTS tree branch shader, `default` for a plain material |
| `--fov` | 60 | Vertical field of view for LOD distances |
| `--lod-scale` | 1 | Multiplies every LOD distance |
| `--clip` | 1000 | `clipDistance` in metres |
| `--no-collision` | off | Write no collision shape |
| `--no-binary` | off | Keep the meshes as XML |
| `--i3d-converter` | from the GIANTS Blender exporter | Path to `i3dConverter.exe` |

## Limits

These trees are static scenery. They cannot be cut with a chainsaw, because felling needs split shapes and tree type registration that the converter does not write. Shapes with more than 65,535 vertices print a warning. Use the Game or Mobile profile for map trees.

## Check the converter

```sh
python plugins/giants/test_treegen_giants.py path/to/i3d-1.6.xsd
```

The schema path is optional. Without it, the schema test is skipped.
