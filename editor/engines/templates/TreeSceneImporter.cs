using UnityEngine;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine.SceneManagement;

public static class TreeSceneImporter
{
    const string Folder = "Assets/TreeGenScene/";
    static GameObject Model(string name)
    {
        var asset = AssetDatabase.LoadAssetAtPath<GameObject>(Folder + "models/" + name + ".glb");
        if (!asset) throw new System.InvalidOperationException("Install glTFast and reimport " + name);
        return asset;
    }

    static Camera Lens(GameObject node, TreeScene.Lens lens)
    {
        var camera = node.AddComponent<Camera>();
        camera.orthographic = lens.projection == "orthographic";
        camera.orthographicSize = lens.height / 2;
        camera.fieldOfView = lens.fov;
        camera.nearClipPlane = lens.near;
        camera.farClipPlane = lens.far;
        return camera;
    }

    [MenuItem("Tools/TreeGen/Create Grove")]
    static void Create()
    {
        var source = AssetDatabase.LoadAssetAtPath<TextAsset>(Folder + "manifest.json");
        if (!source) throw new System.InvalidOperationException("Expected export in " + Folder);
        var doc = JsonUtility.FromJson<TreeScene.Document>(source.text);
        var ground = Model("Ground");
        foreach (var item in doc.items)
            if (!string.IsNullOrEmpty(item.model)) Model(item.model);
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Additive);
        SceneManager.SetActiveScene(scene);
        var root = new GameObject("Grove").AddComponent<TreeScene>();
        root.manifest = source;
        root.nodes = new Transform[doc.items.Length];
        PrefabUtility.InstantiatePrefab(ground, root.transform);
        var sun = new GameObject("Sun").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.intensity = doc.environment.sun;
        sun.shadows = doc.environment.shadows && doc.shadows > 0 ? LightShadows.Soft : LightShadows.None;
        sun.transform.rotation = Quaternion.LookRotation(new Vector3(doc.sun[0], -doc.sun[1], -doc.sun[2]));
        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
        RenderSettings.ambientLight = Color.white * (doc.environment.sky / Mathf.PI);
        for (int i = 0; i < doc.items.Length; i++) {
            var item = doc.items[i];
            var node = new GameObject(item.name);
            node.transform.SetParent(root.transform, false);
            root.nodes[i] = node.transform;
            if (item.lod?.models?.Length == 3) {
                var group = new GameObject("Model");
                group.transform.SetParent(node.transform, false);
                foreach (var name in item.lod.models) {
                    var level = (GameObject)PrefabUtility.InstantiatePrefab(Model(name), group.transform);
                    level.SetActive(group.transform.childCount == 1);
                }
            } else if (!string.IsNullOrEmpty(item.model))
                PrefabUtility.InstantiatePrefab(Model(item.model), node.transform);
            if (item.kind == "camera") Lens(node, item.camera).enabled = i == doc.camera;
            if (item.kind == "point" || item.kind == "directional" || item.kind == "spot") {
                var light = node.AddComponent<Light>();
                light.type = item.kind == "point" ? LightType.Point :
                    item.kind == "spot" ? LightType.Spot : LightType.Directional;
                light.intensity = item.light.intensity;
                light.range = item.light.range;
                light.spotAngle = item.light.angle;
                light.innerSpotAngle = item.light.angle * (1 - item.light.penumbra);
                if (ColorUtility.TryParseHtmlString(item.light.color, out Color color)) light.color = color;
                if (item.light.shadows && doc.shadows > 0) light.shadows = LightShadows.Soft;
            }
            TreeScene.Apply(node.transform, item.pose, item.kind);
        }
        root.editorView = Lens(new GameObject("EditorView"), doc.fallback.camera);
        TreeScene.Apply(root.editorView.transform, doc.fallback.pose, "camera");
        root.editorView.enabled = doc.camera < 0 || !root.nodes[doc.camera].gameObject.activeSelf;
        EditorSceneManager.SaveScene(scene, AssetDatabase.GenerateUniqueAssetPath(Folder + "Grove.unity"));
    }
}
