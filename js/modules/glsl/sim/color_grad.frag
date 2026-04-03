precision highp float;

uniform sampler2D density;
varying vec2 uv;

void main() {
    float den = texture2D(density, uv).x;

    float hardness = 0.4;
    float value = 1.0 - exp(-den * hardness);
    float alpha = smoothstep(0.01, 0.8, den);
    alpha = pow(alpha, 0.9);

    // Deep ocean to aurora palette
    vec3 colorA = vec3(0.08, 0.04, 0.22);   // Deep indigo
    vec3 colorB = vec3(0.15, 0.25, 0.65);   // Ocean blue
    vec3 colorC = vec3(0.20, 0.70, 0.75);   // Teal
    vec3 colorD = vec3(0.85, 0.95, 1.0);    // Ice white

    vec3 finalColor;
    finalColor = mix(colorA, colorB, smoothstep(0.0, 0.35, value));
    finalColor = mix(finalColor, colorC, smoothstep(0.35, 0.65, value));
    finalColor = mix(finalColor, colorD, smoothstep(0.65, 1.0, value));

    gl_FragColor = vec4(finalColor, alpha);
}
