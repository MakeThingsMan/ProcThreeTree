using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

// Build the scene the first time this project opens. Unity then keeps it as an
// ordinary Grove.unity, and this script does nothing. Not needed in other projects.
static class TreeGenProject
{
    const string Scene = "Assets/TreeGenScene/Grove.unity";

    [InitializeOnLoadMethod]
    static void Queue()
    {
        if (!File.Exists(Scene)) EditorApplication.delayCall += Build;
    }

    static void Build()
    {
        if (File.Exists(Scene)) return;
        if (EditorApplication.isCompiling || EditorApplication.isUpdating) {
            EditorApplication.delayCall += Build;
            return;
        }
        TreeSceneImporter.Create();
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(Scene, true) };
        EditorSceneManager.OpenScene(Scene);
        Debug.Log("TreeGen scene ready: " + Scene);
    }
}
