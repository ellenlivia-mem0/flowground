precision highp float;

// --- Source positions ---
uniform vec2 pointPositions[MAX_TOTAL_PARTS];
uniform vec2 linePositions[MAX_TOTAL_PARTS*2];
uniform int lineCount; // Number of valid lines
uniform int pointCount; // Number of valid points

// --- Input density ---
// (Reads the texture after Advection and Diffuse are complete)
uniform sampler2D density;

// --- Source settings ---
uniform float radius;    // Sourcing radius
uniform float strength;  // Density increase amount

// --- Helper uniforms ---
varying vec2 uv;
uniform vec2 px;
uniform vec2 fboSize; // (used only in helper functions)

// ------------------------------------
// Helper functions (for Sourcing)
// ------------------------------------

// Common falloff function
float falloff(float d, float radius) {
    return pow(1.0 - smoothstep(0.0, radius, d), 2.0);
}

// Aspect ratio correction function
vec2 normalizeToAspect(vec2 v) {
    vec2 scale = max(px.x, px.y) / px;
    return v * scale;
}

// Point falloff (considering aspect ratio)
float computeFalloff(vec2 p, vec2 center, float radius) {
    float scale = max(px.x, px.y);
    radius *= scale; // px unit -> uv unit

    vec2 np = normalizeToAspect(p);
    vec2 nc = normalizeToAspect(center);
    float d = distance(np, nc);

    return falloff(d, radius);
}

// Line distance calculation (SDF-based)
float sdLine(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
}

// Line falloff (considering aspect ratio)
float sdfLineFalloff(vec2 p, vec2 a, vec2 b, float radius) {
    float scale = max(px.x, px.y);
    radius *= scale;

    vec2 np = normalizeToAspect(p);
    vec2 na = normalizeToAspect(a);
    vec2 nb = normalizeToAspect(b);

    float d = sdLine(np, na, nb);
    return falloff(d, radius);
}

// ------------------------------------
// Main function
// ------------------------------------
void main() {

    // --- 1. Smoke Sourcing ---
    float source = 0.0;

    // 1-1. Point source calculation
    for (int i = 0; i < MAX_TOTAL_PARTS; i++) {
        if (i >= pointCount) break;
        vec2 p = pointPositions[i];
        if (p.x < 0.0 || p.y < 0.0) continue;
        source += strength * computeFalloff(uv, pointPositions[i], radius) * 0.3;
    }

    // 1-2. Line source calculation
    for (int i = 0; i < MAX_TOTAL_PARTS ; i++) {
        if (i >= lineCount) break;
        vec2 p1 = linePositions[i * 2];
        vec2 p2 = linePositions[i * 2 + 1];
        source += strength * sdfLineFalloff(uv, p1, p2, radius * 0.7) * 0.2;
    }

    // --- 2. Dissipation ---
    // Since Advection is removed, read density from 'uv' (current pixel).
    float prevDensity = texture2D(density, uv).x;

    // Dissipation coefficient (slower decay for longer trails)
    float lambda = 0.985;
    float dv = lambda * prevDensity; // Apply dissipation to the read value

    // --- 3. Final density = dissipated density + new source ---
    float finalDensity = dv + source;

    // Store density as r=g=b=a
    gl_FragColor = vec4(finalDensity, 0.0, 0.0, 1.0);
}
