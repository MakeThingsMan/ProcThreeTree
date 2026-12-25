"""Start and stop the Studio bridge from the add-on. No other bridge may be running."""
import sys
import tempfile
import time
from pathlib import Path

import addon_utils

root = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(root/"plugins"/"blender"))
errors = []
addon = addon_utils.enable("treegen", default_set=True, handle_error=errors.append)
assert addon and not errors, errors
import bpy

prefs = addon.preferences()
assert not prefs.auto_start and not addon.bridge_running(), "Close the other bridge first"


def refused(words):
    try:
        addon.start_bridge(prefs)
    except RuntimeError as error:
        assert words in str(error), error
    else:
        raise AssertionError("Expected: "+words)


def up(wanted):
    end = time.time()+10
    while addon.bridge_running() != wanted:
        assert time.time() < end, "Bridge did not "+("start" if wanted else "stop")
        time.sleep(.1)


with tempfile.TemporaryDirectory() as empty:
    prefs.kit = empty
    refused("engine kit")
    (Path(empty)/"scripts").mkdir()
    (Path(empty)/"scripts"/"bridge.js").write_text("throw Error('broken')")
    refused("dist/TreeGen.html")
    (Path(empty)/"dist").mkdir()
    (Path(empty)/"dist"/"TreeGen.html").write_text("")
    refused("broken")
prefs.kit = str(root)
prefs.node = str(root/"missing")
refused("Node.js was not found")
prefs.node = ""
addon.start_with_blender()
assert addon.server is None
prefs.auto_start = True
addon.start_with_blender()
up(True)
first = addon.server
assert bpy.ops.wm.treegen_bridge_start() == {"FINISHED"} and addon.server is first
assert bpy.ops.wm.treegen_bridge_stop() == {"FINISHED"}
up(False)
# Closing the pipe, as an ended Blender does, is enough.
addon.start_bridge(prefs)
up(True)
last = addon.server
last.stdin.close()
assert last.wait(5) == 0
up(False)
addon.start_bridge(prefs)
up(True)
addon_utils.disable("treegen", default_set=True)
assert addon.server is None
print("BRIDGE_OK")
