precision highp float;
uniform vec2 fboSize;
uniform float u_time;
uniform float strength;
// uniform vec2 px;
varying vec2 uv;

// --- 2D Simplex Noise function ---
// A 2D version simplified from the 3D snoise in update_vs.glsl.
// Takes a point (v) in 2D space as input and returns a smooth noise value between -1 and 1.
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
    // --- Constant definitions ---
    // Mathematical constants used in simplex noise calculation to skew and unskew space.
    const vec4 C = vec4(0.211324865405187,  // (3.0-sqrt(3.0))/6.0
                        0.366025403784439,  // 0.5*(sqrt(3.0)-1.0)
                       -0.577350269189626,  // -1.0 + 2.0 * C.x
                        0.024390243902439); // 1.0 / 41.0

    // --- Step 1: Space skewing and finding base vertices ---
    // Transform (skew) the square grid into a triangular grid to simplify computation.
    // i: base vertex (integer coordinates) of the triangular grid cell that v belongs to
    vec2 i  = floor(v + dot(v, C.yy));
    // x0: relative position vector from the base vertex to the current point v
    vec2 x0 = v -   i + dot(i, C.xx);

    // --- Step 2: Finding the remaining two vertices ---
    // Determine the relative positions (i1) of the remaining two vertices of the triangle
    // by checking which side of the base vertex the current point is on (x0.x > x0.y).
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    // x1, x2: relative position vectors from the remaining two vertices to the current point v
    vec2 x1 = x0.xy + C.xx - i1;
    vec2 x2 = x0.xy + C.zz;

    // --- Step 3: Assigning randomness to vertices (hashing/permutation) ---
    // Feed the integer coordinates of each vertex into a hash function (permute) to shuffle them.
    // This assigns a unique and consistent (pseudo-)random value to each vertex.
    i = mod289(i);
    // p: vector storing hash values of 3 vertices in the x, y, z channels respectively.
    // (Uses vec3 for GPU optimization)
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
        + i.x + vec3(0.0, i1.x, 1.0 ));

    // --- Step 4: Calculate influence (weight) of each vertex ---
    // m: weight value that smoothly approaches 0 as distance from each vertex increases.
    // dot(x,x) represents the squared distance; the closer the point, the larger the m value.
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x1,x1), dot(x2,x2)), 0.0);
    // Square multiple times to make the weight curve smoother.
    m = m*m;
    m = m*m;

    // --- Step 5: Gradient calculation and final value blending ---
    // x: calculate the base value of the gradient vector assigned to each vertex using hash value p.
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;

    // Multiply the previously computed weight (m) by the gradient magnitude to adjust final influence.
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );

    // g: result of dot product between the gradient and distance vector for each vertex.
    // This represents how much each vertex contributes to the final noise value.
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * vec2(x1.x,x2.x) + h.yz * vec2(x1.y,x2.y);

    // --- Final return ---
    // Sum the final contributions (g) and weights (m) of all 3 vertices using dot product.
    return dot(m, g);
}

// --- Curl Noise calculation function ---

// 1. Potential (ψ) calculation
// In 2D, the potential is simply the noise value itself.
float getPotential(vec2 p) {
    float scale = 8.0;
    float time = mod(u_time, 289.0)* 0.3;
    vec2 offset_p = p * scale - vec2(0.0 , time);
    return snoise(offset_p);
}

// 2. 2D Curl calculation
// v = (∂ψ/∂y, -∂ψ/∂x)
vec2 computeCurl(vec2 p) {
    float e = 0.001; // Very small distance for differentiation

    // Partial derivative with respect to y (∂ψ/∂y)
    float potentialY1 = getPotential(vec2(p.x, p.y + e));
    float potentialY2 = getPotential(vec2(p.x, p.y - e));
    float dPsiDy = (potentialY1 - potentialY2) / (2.0 * e);

    // Partial derivative with respect to x (∂ψ/∂x)
    float potentialX1 = getPotential(vec2(p.x + e, p.y));
    float potentialX2 = getPotential(vec2(p.x - e, p.y));
    float dPsiDx = (potentialX1 - potentialX2) / (2.0 * e);

    return vec2(dPsiDy, -dPsiDx);
}

// --- Main function ---
void main() {
    // Normalize current pixel coordinates to the -1.0 ~ 1.0 range.
    // Multiply by u_resolution.y / u_resolution.x to correct for screen aspect ratio.
    // vec2 uv = (gl_FragCoord.xy * 2.0 - fboSize.xy) / fboSize.y;
    vec2 ratio = max(fboSize.x, fboSize.y) / fboSize;
    // vec2 vel = texture2D(velocity, uv).xy;

    // Add u_time to uv coordinates so it flows over time.
    vec2 p = uv;// - vel * dt * ratio;

    // Calculate the curl noise velocity vector at the current position (p).
    vec2 curl = computeCurl(p);

    // Visualize the velocity vector.
    // Map x-axis velocity to R (red) channel, y-axis velocity to G (green) channel.
    gl_FragColor = vec4( curl * 0.01 * strength , 0.0, 1.0);
}
