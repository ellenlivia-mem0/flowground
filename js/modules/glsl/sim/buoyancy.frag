precision highp float;

uniform sampler2D density;
uniform float dt;
uniform float buoyancy; // Buoyancy strength (e.g. 1.0)
uniform vec2 gravity;   // Upward direction (e.g. 0.0, 1.0)

varying vec2 uv;

void main() {
    // 1. Read density (smoke) value at current position
    float dens = texture2D(density, uv).r;

    // 2. Calculate force only when density is greater than 0
    if (dens > 0.01) {
        // 3. Calculate 'upward force' proportional to density
        vec2 force = gravity * buoyancy * dens * dt;

        // 4. Output only the 'force' (AdditiveBlending adds it)
        gl_FragColor = vec4(force, 0.0, 1.0);
    } else {
        // 5. If no density, add no force
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
    }
}
