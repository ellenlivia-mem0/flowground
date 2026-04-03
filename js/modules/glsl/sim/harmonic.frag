precision highp float;

// Receive UV coordinates from Vertex Shader.
varying vec2 uv;

// Uniform variables
uniform vec2 fboSize;  // FBO (screen) resolution

// External force application parameters
uniform vec2 p0;     // Left hand position (0~1)
uniform vec2 p1;     // Right hand position (0~1)
uniform vec2 v0;     // Left hand movement vector
uniform vec2 v1;     // Right hand movement vector

// [Uniform] Noise frequency (higher values produce tighter oscillation)
uniform float noise_frequency; // e.g. 5.0
// [Uniform] Noise strength (0.0: no noise, 1.0: fully random interpolation)
uniform float noise_strength;  // e.g. 0.3 (deviates ~30% from original t)

// --- Harmonic oscillation uniforms ---
// [Uniform] Base oscillation frequency (controls t=0~1 cycle)
uniform float u_osc_frequency; // e.g. 6.28318 (cos(x) oscillates once when t=1.0)
// [Uniform] Oscillation strength
uniform float u_osc_strength;  // e.g. 0.5
uniform float u_time;          // (time) passed from JS (e.g. 1.0, 1.1, ...)
uniform float u_osc_speed;     // (time) movement speed (e.g. 0.1)

// Force magnitude control
uniform float strength; // Overall force strength
uniform float radius;   // Radius of force influence

/**
 * 1. Harmonic Function
 * Returns a complex oscillation value (-1.0 ~ 1.0) based on the t value (x).
 * @param x - Input value (usually t * u_osc_frequency)
 * @return cos(x) * sin(4x) result
 */
float harmonic(float x) {
    // Product of base frequency and 4x frequency
    return (cos(x) * sin(4.0 * x)+2.0)/2.0;
}


// 1D hash function (returns 0.0 ~ 1.0)
float rand(float n) {
    return fract(sin(n) * 43758.5453);
}

// 1D Value Noise function (returns 0.0 ~ 1.0)
float noise(float t) {
    float i = floor(t);
    float f = fract(t);

    float a = rand(i);
    float b = rand(i + 1.0);

    f = f * f * (3.0 - 2.0 * f); // smoothstep(0.0, 1.0, f)

    return mix(a, b, f); // Smoothly interpolated noise value
}

void main() {

    vec2 ratio = max(fboSize.x, fboSize.y) / fboSize;

    // --- 1. Calculate interpolation parameter t ---
    vec2 uv_corr = uv*ratio;
    vec2 p0_uv = p0*ratio;
    vec2 p1_uv = p1*ratio;

    float hands_dist = distance(p0_uv, p1);
    float dist_threshold = 0.1;

    vec2 lineSegment = p1_uv - p0_uv;
    float lineLengthSq = max(0.0001, dot(lineSegment, lineSegment));
    float t = dot(uv_corr - p0_uv, lineSegment) / lineLengthSq;
    t = clamp(t, 0.05, 0.95);

    // 1. Generate smooth noise value between 0.0 ~ 1.0 based on t value
    float noise_val = noise(t * noise_frequency);

    // 2. Interpolate original t with noise value to produce 'noisy_t'
    // If u_noise_strength is 0, noisy_t = t
    // If u_noise_strength is 1, noisy_t = noise_val
    float noisy_t = mix(t, noise_val, noise_strength);

    // --- 2. Calculate linearly interpolated point (linePos) and vector (v_lin) ---
    vec2 linePos = mix(p0_uv, p1_uv, t);
    vec2 v_lin = mix(v0, v1, t); // Base flow
    //vec2 v_lin = mix(v0, v1, noisy_t);

    // --- 3. Calculate weight functions (f, g) ---
    vec2 dir = uv_corr - linePos; // Vector from center line toward pixel
    // vec2 dir = uv - (p0_uv+p1_uv)/2.0;
    float f = 4.0 * t * (1.0 - t); // Maximum at the center of the segment
    float dist = length(dir);
    float g = exp(-pow(dist / radius, 2.0) * 1.0); // Decreases as distance from segment increases

    // --- 5. Calculate Harmonic Oscillation component ---

    // 5-1. Apply spatial frequency
    float spatial_input = t * u_osc_frequency;

    // 5-2. Calculate temporal offset [modified]
    // Use noise() so that the time offset moves irregularly back and forth.
    float time_input = u_time * u_osc_speed;

    // noise() returns 0~1 -> convert to -1~1 range
    float noisy_offset_normalized = noise(time_input) * 2.0 - 1.0;

    // 5-3. Final input = spatial position + time offset
    float harmonic_input = spatial_input + noisy_offset_normalized;

    // 5-4. Call harmonic function
    float osc_val = harmonic(harmonic_input);

    vec2 dir_normalized = vec2(0.0); // Default value to prevent NaN when dir is 0
    float dir_len = length(dir);

    if (dir_len > 0.001) {
        dir_normalized = dir / dir_len;
    }

    // 5-5. Calculate oscillation component vector
    vec2 osc = vec2(0.0); // Default value is 0
    if (hands_dist >= dist_threshold) {
        osc = u_osc_strength * g * dir_normalized * osc_val;
    }

    // --- 6. Final force = linear flow + rotation + oscillation ---
    vec2 force = osc; // + rot


    // Output the final external force as color. (In actual simulation, written to velocity FBO)
    gl_FragColor = vec4( force , 0.0, 1.0);
}
