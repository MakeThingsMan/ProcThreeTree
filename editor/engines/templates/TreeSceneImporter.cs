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
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = RenderSettings.fogColor;
        camera.orthographic = lens.projection == "orthographic";
        camera.orthographicSize = lens.height / 2;
        camera.fieldOfView = lens.fov;
        camera.nearClipPlane = lens.near;
        camera.farClipPlane = lens.far;
        return camera;
    }

    // Unity converts these colours from gamma, so mix the light in linear space first.
    static Color Ambient(float up, float sky)
    {
        Color ground = new Color32(0x64, 0x77, 0x55, 255), top = new Color32(0xf2, 0xf7, 0xff, 255);
        return (Color.LerpUnclamped(ground.linear, top.linear, up) * (sky / Mathf.PI)).gamma;
    }

    // Painted grass arrives as cutouts. The shader adds Studio's wind and soil blend.
    static void PlantGrass(GameObject ground)
    {
        var shader = AssetDatabase.LoadAssetAtPath<Shader>(Folder + "TreeGrass.shader");
        var planted = new System.Collections.Generic.Dictionary<Texture, Material>();
        foreach (var mesh in ground.GetComponentsInChildren<MeshRenderer>()) {
            if (!mesh.name.StartsWith("Grass ")) continue;
            mesh.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            var source = mesh.sharedMaterial;
            var texture = source && source.HasProperty("baseColorTexture") ? source.GetTexture("baseColorTexture") : null;
            // The shader needs URP. Other pipelines keep the imported cutout.
            if (!texture || !shader || !shader.isSupported || !UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline) continue;
            if (!planted.TryGetValue(texture, out Material material)) {
                if (!AssetDatabase.IsValidFolder(Folder + "Materials"))
                    AssetDatabase.CreateFolder(Folder.TrimEnd('/'), "Materials");
                material = new Material(shader);
                material.SetTexture("_MainTex", texture);
                AssetDatabase.CreateAsset(material, Folder + "Materials/Grass" + planted.Count + ".mat");
                planted.Add(texture, material);
            }
            mesh.sharedMaterial = material;
        }
    }

    // Leaves flutter in a URP shader. Other pipelines keep the imported material.
    static void DressLeaves(GameObject root)
    {
        var shader = AssetDatabase.LoadAssetAtPath<Shader>(Folder + "TreeLeaf.shader");
        if (!shader || !shader.isSupported || !UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline) return;
        var dressed = new System.Collections.Generic.Dictionary<Material, Material>();
        foreach (var mesh in root.GetComponentsInChildren<MeshRenderer>(true)) {
            var source = mesh.sharedMaterial;
            if (!mesh.name.EndsWith(" leaf") || !source || !source.HasProperty("baseColorTexture")) continue;
            if (!dressed.TryGetValue(source, out Material material)) {
                if (!AssetDatabase.IsValidFolder(Folder + "Materials"))
                    AssetDatabase.CreateFolder(Folder.TrimEnd('/'), "Materials");
                material = new Material(shader);
                foreach (string key in new[] {"baseColorTexture", "normalTexture", "metallicRoughnessTexture"})
                    if (source.HasProperty(key)) material.SetTexture(key, source.GetTexture(key));
                if (source.HasProperty("baseColorFactor"))
                    material.SetColor("baseColorFactor", source.GetColor("baseColorFactor"));
                AssetDatabase.CreateAsset(material, Folder + "Materials/Leaf" + dressed.Count + ".mat");
                dressed.Add(source, material);
            }
            mesh.sharedMaterial = material;
        }
    }

    [MenuItem("Tools/TreeGen/Create Grove")]
    public static void Create()
    {
        var source = AssetDatabase.LoadAssetAtPath<TextAsset>(Folder + "manifest.json");
        if (!source) throw new System.InvalidOperationException("Expected export in " + Folder);
        var doc = JsonUtility.FromJson<TreeScene.Document>(source.text);
        var ground = Model("Ground");
        foreach (var item in doc.items)
            if (!string.IsNullOrEmpty(item.model)) Model(item.model);
        // Unity cannot add a scene beside an untitled one, such as in a new project.
        bool untitled = false;
        for (int i = 0; i < SceneManager.sceneCount; i++)
            untitled |= string.IsNullOrEmpty(SceneManager.GetSceneAt(i).path);
        if (untitled && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,
            untitled ? NewSceneMode.Single : NewSceneMode.Additive);
        SceneManager.SetActiveScene(scene);
        var root = new GameObject("Grove").AddComponent<TreeScene>();
        root.manifest = source;
        root.nodes = new Transform[doc.items.Length];
        PlantGrass((GameObject)PrefabUtility.InstantiatePrefab(ground, root.transform));
        var sun = new GameObject("Sun").AddComponent<Light>();
        sun.type = LightType.Directional;
        // Studio divides diffuse light by pi. Unity's light intensities already include it.
        sun.intensity = doc.environment.sun / Mathf.PI;
        sun.shadows = doc.environment.shadows && doc.shadows > 0 ? LightShadows.Soft : LightShadows.None;
        sun.transform.rotation = Quaternion.LookRotation(new Vector3(doc.sun[0], -doc.sun[1], -doc.sun[2]));
        // Match Studio's hemisphere light. It has no sky reflections, which otherwise
        // cover the leaves in a blue sheen.
        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = Ambient(1, doc.environment.sky);
        RenderSettings.ambientEquatorColor = Ambient(.5f, doc.environment.sky);
        RenderSettings.ambientGroundColor = Ambient(0, doc.environment.sky);
        RenderSettings.reflectionIntensity = 0;
        if (ColorUtility.TryParseHtmlString(doc.environment.fogColor, out Color haze)) {
            RenderSettings.skybox = null;
            RenderSettings.fog = doc.environment.fog;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = haze;
            // Studio blends fog into display colours and Unity into linear light, where the
            // same amount looks heavier on dark foliage.
            RenderSettings.fogDensity = doc.environment.density * .68f;
        }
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
                light.intensity = item.light.intensity / Mathf.PI;
                light.range = item.light.range;
                light.spotAngle = item.light.angle;
                light.innerSpotAngle = item.light.angle * (1 - item.light.penumbra);
                if (ColorUtility.TryParseHtmlString(item.light.color, out Color color)) light.color = color;
                if (item.light.shadows && doc.shadows > 0) light.shadows = LightShadows.Soft;
            }
            TreeScene.Apply(node.transform, item.pose, item.kind);
        }
        DressLeaves(root.gameObject);
        root.editorView = Lens(new GameObject("EditorView"), doc.fallback.camera);
        TreeScene.Apply(root.editorView.transform, doc.fallback.pose, "camera");
        root.editorView.enabled = doc.camera < 0 || !root.nodes[doc.camera].gameObject.activeSelf;
        EditorSceneManager.SaveScene(scene, AssetDatabase.GenerateUniqueAssetPath(Folder + "Grove.unity"));
    }
}
