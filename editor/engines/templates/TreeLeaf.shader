// Tree leaves for URP with Studio's flutter and the sun shining through them. UV1 holds the
// weight from stem to tip and the phase of each leaf. UV2 holds its flexibility and length in
// metres. glTFast flips V on every UV set. Property names match its material.
Shader "TreeGen/Scene Leaf"
{
    Properties
    {
        [MainTexture] baseColorTexture ("Leaf", 2D) = "white" {}
        [MainColor] baseColorFactor ("Tint", Color) = (1,1,1,1)
        [Normal] normalTexture ("Normal", 2D) = "bump" {}
        metallicRoughnessTexture ("Occlusion, roughness, metallic", 2D) = "white" {}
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
        TEXTURE2D(baseColorTexture); SAMPLER(sampler_baseColorTexture);
        TEXTURE2D(normalTexture); SAMPLER(sampler_normalTexture);
        TEXTURE2D(metallicRoughnessTexture); SAMPLER(sampler_metallicRoughnessTexture);
        CBUFFER_START(UnityPerMaterial)
        float4 baseColorFactor;
        float _Cutoff;
        CBUFFER_END
        float4 _TreeGrassZones[8], _TreeGrassGusts[8];
        float _TreeGrassTime;
        float _TreeGrassCount;
        float3 _LightDirection, _LightPosition;

        struct Leaf
        {
            float4 position : POSITION;
            float3 normal : NORMAL;
            float4 tangent : TANGENT;
            half4 color : COLOR;
            float2 uv : TEXCOORD0;
            float2 blade : TEXCOORD1;
            float2 build : TEXCOORD2;
        };
        struct Point
        {
            float4 clip : SV_POSITION;
            float2 uv : TEXCOORD0;
            float3 world : TEXCOORD1;
            float3 normal : TEXCOORD2;
            float4 tangent : TEXCOORD3;
            half3 color : TEXCOORD4;
        };
        float3 Flutter(Leaf v, float3 world, float3 normal)
        {
            // Zones use Studio coordinates, which mirror X.
            float3 origin = TransformObjectToWorld(float3(0, 0, 0));
            origin.x = -origin.x;
            float offset = origin.x * .17 + origin.z * .11, loose = 0;
            float2 flow = 0;
            for (int i = 0; i < 8 && i < _TreeGrassCount; i++)
            {
                float4 zone = _TreeGrassZones[i], gust = _TreeGrassGusts[i];
                float force = zone.w > 0 ? 1 - smoothstep(0, zone.w, distance(zone.xyz, origin)) : 1;
                force *= 1 + .24 * sin(_TreeGrassTime * gust.w + offset);
                flow += gust.xy * force;
                loose += gust.z * length(gust.xy) * force;
            }
            float speed = length(flow);
            if (speed < .00001) return world;
            float weight = v.blade.x, flex = v.build.x, span = 1 - v.build.y;
            float phase = 6.283185 * (1 - v.blade.y) + offset, turn = _TreeGrassTime * (8 + flex * 7);
            float tip = weight * weight * span * min(2, speed) * min(2, loose / speed) * (.055 + .13 * flex);
            float wave = sin(turn + phase) + .34 * sin(turn * 1.71 + 2.71 * phase);
            float gusting = .78 + .27 * sin(_TreeGrassTime * 1.72 + offset + dot(v.position.xz, float2(-.35, .22)));
            float2 way = flow / speed;
            return world + tip * gusting * (normal * wave + float3(-way.x, .35, way.y) * .48 * cos(turn + phase));
        }
        Point Grow(Leaf v)
        {
            Point o;
            o.normal = TransformObjectToWorldNormal(v.normal);
            o.tangent = float4(TransformObjectToWorldDir(v.tangent.xyz), v.tangent.w * GetOddNegativeScale());
            o.world = Flutter(v, TransformObjectToWorld(v.position.xyz), o.normal);
            o.clip = TransformWorldToHClip(o.world);
            o.uv = v.uv;
            o.color = v.color.rgb;
            return o;
        }
        half4 Cut(float2 uv)
        {
            half4 base = SAMPLE_TEXTURE2D(baseColorTexture, sampler_baseColorTexture, uv) * baseColorFactor;
            clip(base.a - _Cutoff);
            return base;
        }
        float3 Facing(Point i, float face)
        {
            float3 bump = UnpackNormal(SAMPLE_TEXTURE2D(normalTexture, sampler_normalTexture, i.uv));
            float3 normal = normalize(i.normal), tangent = normalize(i.tangent.xyz);
            float3 side = cross(normal, tangent) * i.tangent.w;
            return normalize(bump.x * tangent + bump.y * side + bump.z * normal) * (face > 0 ? 1 : -1);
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
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            half3 Through(Light light, half3 albedo, float3 normal)
            {
                return albedo * light.color * (light.shadowAttenuation * light.distanceAttenuation *
                    .31 * saturate(-dot(normal, light.direction)));
            }
            half4 Lit(Point i, float face : VFACE) : SV_Target
            {
                half3 albedo = Cut(i.uv).rgb * i.color;
                half3 orm = SAMPLE_TEXTURE2D(metallicRoughnessTexture, sampler_metallicRoughnessTexture, i.uv).rgb;
                SurfaceData s = (SurfaceData)0;
                s.albedo = albedo;
                s.normalTS = half3(0, 0, 1);
                s.occlusion = orm.r;
                s.smoothness = 1 - orm.g;
                s.metallic = orm.b;
                s.alpha = 1;
                InputData data = (InputData)0;
                data.positionWS = i.world;
                data.positionCS = i.clip;
                data.normalWS = Facing(i, face);
                data.viewDirectionWS = GetWorldSpaceNormalizeViewDir(i.world);
                data.bakedGI = SampleSH(data.normalWS);
                data.shadowCoord = TransformWorldToShadowCoord(i.world);
                data.shadowMask = 1;
                data.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(i.clip);
                half4 color = UniversalFragmentPBR(data, s);
                // Thin leaves let some of the sun through.
                color.rgb += Through(GetMainLight(data.shadowCoord), albedo, data.normalWS);
                #if defined(_ADDITIONAL_LIGHTS)
                InputData inputData = data;
                uint pixelLightCount = GetAdditionalLightsCount();
                #if USE_CLUSTER_LIGHT_LOOP
                for (uint n = 0; n < min(URP_FP_DIRECTIONAL_LIGHTS_COUNT, MAX_VISIBLE_LIGHTS); n++)
                    color.rgb += Through(GetAdditionalLight(n, i.world, half4(1, 1, 1, 1)), albedo, data.normalWS);
                #endif
                LIGHT_LOOP_BEGIN(pixelLightCount)
                    color.rgb += Through(GetAdditionalLight(lightIndex, i.world, half4(1, 1, 1, 1)), albedo, data.normalWS);
                LIGHT_LOOP_END
                #endif
                color.rgb = MixFog(color.rgb, ComputeFogFactor(TransformWorldToHClip(i.world).z));
                return half4(color.rgb, 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode"="ShadowCaster" }
            ColorMask 0
            HLSLPROGRAM
            #pragma vertex Cast
            #pragma fragment Depth
            #pragma multi_compile_vertex _ _CASTING_PUNCTUAL_LIGHT_SHADOW
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            Point Cast(Leaf v)
            {
                Point o = Grow(v);
                #if _CASTING_PUNCTUAL_LIGHT_SHADOW
                float3 way = normalize(_LightPosition - o.world);
                #else
                float3 way = _LightDirection;
                #endif
                o.clip = ApplyShadowClamping(TransformWorldToHClip(ApplyShadowBias(o.world, o.normal, way)));
                return o;
            }
            half4 Depth(Point i) : SV_Target { Cut(i.uv); return 0; }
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
            half4 Normals(Point i, float face : VFACE) : SV_Target { Cut(i.uv); return half4(Facing(i, face), 0); }
            ENDHLSL
        }
    }
}
