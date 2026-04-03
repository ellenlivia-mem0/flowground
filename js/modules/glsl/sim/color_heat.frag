precision highp float;

uniform sampler2D density;
uniform float u_time;
varying vec2 uv;

vec3 heatmap(float v, vec2 pos) {
    float hardness = 0.35;
    float value = 1.0 - exp(-v * hardness);

    // Aurora / cosmic palette
    vec3 deepColor   = vec3(0.04, 0.02, 0.12);   // Deep space
    vec3 coolColor   = vec3(0.15, 0.05, 0.45);    // Deep violet
    vec3 midColor    = vec3(0.55, 0.10, 0.60);    // Electric magenta
    vec3 warmColor   = vec3(0.95, 0.35, 0.45);    // Coral pink
    vec3 hotColor    = vec3(1.0, 0.75, 0.30);     // Warm amber
    vec3 brightColor = vec3(1.0, 0.97, 0.90);     // Soft white

    vec3 color = mix(deepColor, coolColor, smoothstep(0.0, 0.15, value));
    color = mix(color, midColor, smoothstep(0.15, 0.35, value));
    color = mix(color, warmColor, smoothstep(0.35, 0.55, value));
    color = mix(color, hotColor, smoothstep(0.55, 0.75, value));
    color = mix(color, brightColor, smoothstep(0.75, 0.99, value));

    return color;
}

void main() {
    float den = texture2D(density, uv).x;

    // Soft alpha with gentle fade-in
    float alpha = smoothstep(0.02, 0.6, den);
    alpha = pow(alpha, 0.85);

    // Logarithmic tone mapping for smoother density spread
    float mapped = log(1.0 + den * 1.5);

    vec3 color = heatmap(mapped, uv);

    // Subtle vignette darkening at edges
    vec2 center = uv - 0.5;
    float vignette = 1.0 - dot(center, center) * 0.3;
    color *= vignette;

    gl_FragColor = vec4(color, alpha);
}
