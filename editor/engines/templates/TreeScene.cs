using System;
using UnityEngine;
#if !ENABLE_LEGACY_INPUT_MANAGER && ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

public sealed class TreeScene : MonoBehaviour
{
    [Serializable] public class Lens { public string projection; public float fov, height, near, far; }
    [Serializable] public class Lamp { public string color; public float intensity, range, angle, penumbra; public bool shadows; }
    [Serializable] public class Zone { public string mode; public float radius, strength, flutter, pulse; }
    [Serializable] public class Levels { public string[] models; public float high, low, height, hysteresis; }
    [Serializable] public class Item {
        public string id, name, model, kind;
        public int graph;
        public double[] pose;
        public Lens camera;
        public Lamp light;
        public Zone wind;
        public Levels lod;
        public float[] tint;
    }
    [Serializable] public class Sky { public float sun, sky, density; public bool shadows, fog; public string fogColor; }
    [Serializable] public class Document {
        public Item[] items;
        public int camera, shadows;
        public Item fallback;
        public float[] sun;
        public Sky environment;
    }
    public TextAsset manifest;
    public Transform[] nodes;
    public Camera editorView;
    readonly KeyCode[] codes = new KeyCode[] { KEY_CODES };
    readonly TreeProgram game = new TreeProgram();
    Document doc;
    int[] zones;
    readonly Vector4[] sites = new Vector4[8], gusts = new Vector4[8];

    public static void Apply(Transform node, double[] p, string kind)
    {
        // glTFast reflects X. Camera and light forward is +Z in Unity.
        node.localPosition = new Vector3(-(float)p[0], (float)p[1], (float)p[2]);
        Quaternion q = Quaternion.AngleAxis((float)p[3] * Mathf.Rad2Deg, Vector3.right)
            * Quaternion.AngleAxis(-(float)p[4] * Mathf.Rad2Deg, Vector3.up)
            * Quaternion.AngleAxis(-(float)p[5] * Mathf.Rad2Deg, Vector3.forward);
        if (kind == "tree" || kind == "prop" || kind == "wind" || kind == "empty")
            node.localScale = new Vector3((float)p[6], (float)p[7], (float)p[8]);
        else q *= Quaternion.AngleAxis(180, Vector3.up);
        node.localRotation = q;
        node.gameObject.SetActive(p[9] != 0);
    }

    void Awake()
    {
        doc = JsonUtility.FromJson<Document>(manifest.text);
        game.Actors = Array.ConvertAll(doc.items, item =>
            new TreeProgram.State { Id = item.id, Pose = item.pose, Program = item.graph });
        zones = new int[8];
        for (int i = 0; i < nodes.Length; i++) {
            var tint = doc.items[i].tint;
            if (!nodes[i] || tint == null || tint.Length != 3) continue;
            foreach (var mesh in nodes[i].GetComponentsInChildren<MeshRenderer>(true)) {
                if (!mesh.name.EndsWith(" leaf") || !mesh.sharedMaterial) continue;
                var block = new MaterialPropertyBlock();
                foreach (string key in new[] {"baseColorFactor", "_BaseColorFactor", "_BaseColor", "_Color"})
                    if (mesh.sharedMaterial.HasProperty(key))
                        // Tints are linear. Unity converts colour properties from gamma.
                        block.SetColor(key, (mesh.sharedMaterial.GetColor(key).linear * new Color(tint[0], tint[1], tint[2])).gamma);
                mesh.SetPropertyBlock(block);
            }
        }
    }

#if ENABLE_LEGACY_INPUT_MANAGER
    void ReadKeys()
    {
        for (int k = 0; k < codes.Length; k++) {
            game.Down[k] = Input.GetKeyDown(codes[k]);
            game.Up[k] = Input.GetKeyUp(codes[k]);
            game.Keys[k] = Input.GetKey(codes[k]);
        }
    }
#elif ENABLE_INPUT_SYSTEM
    Key[] keys;
    void ReadKeys()
    {
        var board = Keyboard.current;
        if (board == null) return;
        keys = keys ?? Array.ConvertAll(codes, code => (Key)Enum.Parse(typeof(Key),
            code.ToString().Replace("Alpha", "Digit").Replace("Return", "Enter")));
        for (int k = 0; k < keys.Length; k++) {
            var key = board[keys[k]];
            game.Down[k] = key.wasPressedThisFrame;
            game.Up[k] = key.wasReleasedThisFrame;
            game.Keys[k] = key.isPressed;
        }
    }
#else
    void ReadKeys() {}
#endif

    // Grass bends in its shader, in Studio coordinates.
    void BlowGrass(int count)
    {
        for (int j = 0; j < count; j++) {
            var p = game.Actors[zones[j]].Pose;
            Zone zone = doc.items[zones[j]].wind;
            float yaw = (float)p[4];
            sites[j] = new Vector4((float)p[0], (float)p[1], (float)p[2],
                zone.mode == "sphere" ? zone.radius * (float)p[6] : 0);
            gusts[j] = new Vector4(Mathf.Cos(yaw) * zone.strength, -Mathf.Sin(yaw) * zone.strength, zone.flutter, zone.pulse);
        }
        Shader.SetGlobalVectorArray("_TreeGrassZones", sites);
        Shader.SetGlobalVectorArray("_TreeGrassGusts", gusts);
        Shader.SetGlobalFloat("_TreeGrassCount", count);
        Shader.SetGlobalFloat("_TreeGrassTime", (float)game.Clock);
    }

    void OnDisable() => Shader.SetGlobalFloat("_TreeGrassCount", 0);

    void Update()
    {
        ReadKeys();
        game.Advance(Time.deltaTime);
        int count = 0;
        for (int i = 0; i < nodes.Length; i++) {
            var actor = game.Actors[i];
            if (!nodes[i]) continue;
            if (actor.Dirty) Apply(nodes[i], actor.Pose, doc.items[i].kind);
            actor.Dirty = false;
            if (doc.items[i].kind == "wind" && nodes[i].gameObject.activeSelf && count < 8)
                zones[count++] = i;
        }
        BlowGrass(count);
        editorView.enabled = doc.camera < 0 || !nodes[doc.camera] || !nodes[doc.camera].gameObject.activeSelf;
        Camera view = editorView.enabled ? editorView : nodes[doc.camera].GetComponent<Camera>();
        for (int i = 0; i < nodes.Length; i++) {
            var node = nodes[i];
            if (!node || doc.items[i].kind != "tree" || node.childCount == 0) continue;
            var lod = doc.items[i].lod;
            var group = node.GetChild(0);
            if (view && lod?.models?.Length == 3 && group.childCount >= 3) {
                float depth = Vector3.Dot(node.position - view.transform.position, view.transform.forward);
                float span = view.orthographic ? 2 * view.orthographicSize :
                    2 * Mathf.Max(view.nearClipPlane, depth) * Mathf.Tan(view.fieldOfView * Mathf.Deg2Rad / 2);
                float h = view.pixelHeight * lod.height * node.lossyScale.y / span;
                float band = 1 + lod.hysteresis / 100;
                int level = h >= lod.high * (group.GetChild(0).gameObject.activeSelf ? 1 : band) ? 0 :
                    h >= lod.low * (group.GetChild(2).gameObject.activeSelf ? band : 1) ? 1 : 2;
                for (int j = 0; j < 3; j++) group.GetChild(j).gameObject.SetActive(j == level);
            }
            float t = (float)game.Clock;
            float phase = t * 1.7f - node.position.x * .17f + node.position.z * .11f;
            Vector3 flow = Vector3.zero;
            for (int j = 0; j < count; j++) {
                int z = zones[j];
                Zone zone = doc.items[z].wind;
                float force = zone.strength, yaw = (float)game.Actors[z].Pose[4];
                if (zone.mode == "sphere")
                    force *= Mathf.SmoothStep(1, 0, Vector3.Distance(node.position, nodes[z].position) /
                        (zone.radius * nodes[z].localScale.x));
                if (zone.pulse > 0) force *= 1 + .24f * Mathf.Sin(t * zone.pulse + phase);
                flow += new Vector3(-Mathf.Cos(yaw), 0, -Mathf.Sin(yaw)) * force *
                    (Mathf.Sin(phase) + .1f * zone.flutter * Mathf.Sin(phase * 4));
            }
            node.GetChild(0).localRotation = Quaternion.FromToRotation(Vector3.up,
                Vector3.up + node.InverseTransformDirection(flow) * .025f);
        }
    }
}
