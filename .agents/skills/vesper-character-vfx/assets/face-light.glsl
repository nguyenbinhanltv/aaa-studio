// Fragment stage, highp float. All RGB inputs are linear.
// RG = left/right directional thresholds, B = fringe occlusion, A = rim permission.
// Head space is +X right, +Y up, +Z face forward. L points toward the light.
vec3 shadeVesperFace(vec3 albedo, vec4 mask, vec3 lightHead, vec3 normalView,
                     vec3 eyeView, vec3 shadowTint, vec3 rimColor,
                     float softness, float fringeStrength) {
    vec3 L = lightHead / max(length(lightHead), 1e-5);
    float horizon = length(L.xz);
    float az = atan(abs(L.x), horizon < 1e-5 ? 1.0 : L.z) / 3.14159265;
    float side = smoothstep(-0.045, 0.045, L.x);
    float threshold = mix(mask.r, mask.g, side);
    float d = threshold - az;
    float aa = max(max(0.001, softness), 0.5 * fwidth(d));
    float front = smoothstep(-aa, aa, d);
    float top = smoothstep(-0.25, 0.8, L.y);
    float lit = mix(top, front, smoothstep(0.02, 0.35, horizon));
    lit *= 1.0 - clamp(mask.b * fringeStrength * top, 0.0, 1.0);
    float edge = 1.0 - clamp(dot(normalize(normalView),normalize(eyeView)), 0.0, 1.0);
    float rim = smoothstep(0.5, 0.94, edge) * mask.a * (1.0-lit);
    return albedo * mix(shadowTint, vec3(1.0), lit) + rimColor * rim;
}
