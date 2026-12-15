// Painted Scene Designer grass for URP: the wind, soil blend and view-biased light of
// Studio's grass on the cutouts baked into Ground.glb. UV1 holds height in metres and
// soil red. UV2 holds soil green and blue. glTFast flips V on every UV set.
Shader "TreeGen/Scene Grass"
{
    Properties
    {
        [MainTexture] _MainTex ("Grass", 2D) = "white" {}
        _Cutoff ("Alpha cutoff", Range(0,1)) = 0.43
    }
    SubShader
    {
        PackageRequirements { "com.unity.render-pipelines.universal": "14.0" }
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="AlphaTest" "RenderType"="TransparentCutout" }
        Cull Off
        HLSLINCLUDE
        #pragma target 3.5
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
        TEXTURE2D(_MainTex); SAMPLER(sampler_MainTex);
        CBUFFER_START(UnityPerMaterial)
        float4 _MainTex_ST, _MainTex_TexelSize;
        float _Cutoff;
        CBUFFER_END
        float4 _TreeGrassZones[8], _TreeGrassGusts[8];
        float _TreeGrassTime;
        float _TreeGrassCount;

        struct Blade
        {
            float4 position : POSITION;
            float3 normal : NORMAL;
            half4 color : COLOR;
            float2 uv : TEXCOORD0;
            float2 rise : TEXCOORD1;
            float2 soil : TEXCOORD2;
        };
        struct Point
        {
            float4 clip : SV_POSITION;
            float2 uv : TEXCOORD0;
            float3 world : TEXCOORD1;
            float3 normal : TEXCOORD2;
            half4 color : TEXCOORD3;
            half3 soil : TEXCOORD4;
        };
        Point Grow(Blade v)
        {
            Point o;
            float3 world = TransformObjectToWorld(v.position.xyz);
            // Zones use Studio coordinates, which mirror X.
            float3 site = float3(-world.x, world.y, world.z);
            for (int i = 0; i < 8 && i < _TreeGrassCount; i++)
            {
                float4 zone = _TreeGrassZones[i], gust = _TreeGrassGusts[i];
                float3 offset = site - zone.xyz;
                float weight = zone.w > 0 ? max(0, 1 - length(offset) / zone.w) : 1;
                float2 wind = zone.w > 0 ? normalize(offset.xz + .0001) * length(gust.xy) : gust.xy;
                float pulse = sin(dot(site.xz, float2(.83, .41)) + _TreeGrassTime * gust.w * 2);
                float flutter = sin(7 * _TreeGrassTime + site.z * 12) * gust.z;
                wind *= weight * v.rise.x * (.11 + .06 * pulse + .016 * flutter);
                world.xz += float2(-wind.x, wind.y);
            }
            o.world = world;
            o.clip = TransformWorldToHClip(world);
            o.uv = v.uv;
            o.normal = TransformObjectToWorldNormal(v.normal);
            o.color = half4(v.color.rgb, v.rise.x > 0 ? 1 : 0);
            o.soil = half3(1 - v.rise.y, v.soil.x, 1 - v.soil.y);
            return o;
        }
        half4 Cut(float2 uv)
        {
            half4 base = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv);
            // Averaged mips thin the blades out. Restore their coverage with distance.
            float2 dx = ddx(uv * _MainTex_TexelSize.zw), dy = ddy(uv * _MainTex_TexelSize.zw);
            float level = max(0, .5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-8));
            clip(base.a * (1 + level * .25) - _Cutoff);
            // Transparent texels are black in the PNG, and mips average them in. Divide them out.
            // The exponent is measured against Studio. Unity's imported mips lose more than alpha alone.
            base.rgb /= pow(max(base.a, .05), 1.45);
            return base;
        }
        // The same normal on both faces, leaning towards the viewer.
        float3 Facing(Point i)
        {
            return normalize(lerp(normalize(i.normal), GetWorldSpaceNormalizeViewDir(i.world), .23));
        }
        ENDHLSL
        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma vertex Grow
            #pragma fragment Lit
            #pragma multi_compile_fog
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile _ _ADDITIONAL_LIGHTS
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #pragma multi_compile_fragment _ _ADDITIONAL_LIGHT_SHADOWS
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            half4 Lit(Point i) : SV_Target
            {
                float rise = i.color.a;
                half3 albedo = Cut(i.uv).rgb * i.color.rgb;
                // Blades grow out of the colour of the ground and melt back into it with distance.
                float up = saturate(rise);
                float far = smoothstep(14, 90, distance(i.world, GetCameraPositionWS()));
                albedo = lerp(albedo, i.soil * .8, .82 * pow(1 - up, 1.5) * (1 - far));
                albedo = lerp(albedo, i.soil * lerp(.62, 1.02, up), .34 * far);
                SurfaceData s = (SurfaceData)0;
                s.albedo = albedo;
                s.normalTS = half3(0, 0, 1);
                s.occlusion = 1;
                s.smoothness = .06;
                s.alpha = 1;
                InputData data = (InputData)0;
                data.positionWS = i.world;
                data.positionCS = i.clip;
                data.normalWS = Facing(i);
                data.viewDirectionWS = GetWorldSpaceNormalizeViewDir(i.world);
                data.bakedGI = SampleSH(data.normalWS);
                data.shadowCoord = TransformWorldToShadowCoord(i.world);
                data.shadowMask = 1;
                // No ambient occlusion keyword: it reads a dense field of cards as one dark hole.
                data.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(i.clip);
                half4 color = UniversalFragmentPBR(data, s);
                Light sun = GetMainLight(data.shadowCoord);
                float through = pow(saturate(dot(-data.viewDirectionWS, sun.direction)), 3);
                color.rgb += albedo * sun.color * saturate(dot(data.normalWS, sun.direction)) *
                    sun.shadowAttenuation * half3(.72, .53, .22) * rise * through;
                color.rgb = MixFog(color.rgb, ComputeFogFactor(TransformWorldToHClip(i.world).z));
                return half4(color.rgb, 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode"="DepthOnly" }
            ColorMask R
            HLSLPROGRAM
            #pragma vertex Grow
            #pragma fragment Depth
            half4 Depth(Point i) : SV_Target { Cut(i.uv); return i.clip.z; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode"="DepthNormalsOnly" }
            HLSLPROGRAM
            #pragma vertex Grow
            #pragma fragment Normals
            half4 Normals(Point i) : SV_Target { Cut(i.uv); return half4(Facing(i), 0); }
            ENDHLSL
        }
    }
    FallBack Off
}
