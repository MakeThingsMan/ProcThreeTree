# Build the level the first time this project opens. Unreal then keeps it as an
# ordinary .umap with native assets, and this script does nothing.
from pathlib import Path

import unreal as ue

project = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir()))
level = "/Game/TreeGrove/Grove"
ready = {"ticks": 0}


def build(_):
    ready["ticks"] += 1
    if ready["ticks"] < 10 or ue.AssetRegistryHelpers.get_asset_registry().is_loading_assets():
        return
    ue.unregister_slate_post_tick_callback(ready["handle"])
    if ue.EditorAssetLibrary.does_asset_exist(level):
        return
    script = project / "TreeGenScene" / "import_level.py"
    ue.log("Building the TreeGen level. This only happens once.")
    with ue.ScopedSlowTask(1, "Building the TreeGen level") as task:
        task.make_dialog(False)
        exec(compile(script.read_text(encoding="utf8"), str(script), "exec"),
             {"__file__": str(script), "__name__": "__main__"})


if not (project / "Content" / "TreeGrove" / "Grove.umap").exists():
    ready["handle"] = ue.register_slate_post_tick_callback(build)
