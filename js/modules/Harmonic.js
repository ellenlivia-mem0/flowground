import * as THREE from 'three';
import ShaderPass from "./ShaderPass";
import face_vert from "./glsl/sim/face.vert";
import harmonic_frag from './glsl/sim/harmonic.frag';

export default class Harmonic extends ShaderPass {
    /**
     * @param {object} simProps - Properties required for the simulation
     */
    constructor(simProps) {
        super({
            material: {
                vertexShader: face_vert,
                fragmentShader: harmonic_frag,
                blending: THREE.AdditiveBlending,
                uniforms: {
                    fboSize: { value : simProps.fboSize },
                    // Uniform variables to pass to the GLSL shader
                    p0: { value: new THREE.Vector2() },     // Left hand position
                    p1: { value: new THREE.Vector2() },     // Right hand position
                    v0: { value: new THREE.Vector2() },     // Left hand movement vector
                    v1: { value: new THREE.Vector2() },     // Right hand movement vector
                    strength: { value: 1.0 },
                    radius: { value: 10.0 },
                    u_osc_frequency: { value: 3.141592*0.7},
                    u_osc_strength: { value: simProps.strength || 0.1 },
                    u_time: { value: simProps.timeSeed }, // Base time seed + accumulated dt
                    u_osc_speed: { value: 0.2  }
                }
            },
            output: simProps.dst
        });

        this.init();
    }

    /**
     * Called every frame to update uniform values for the vortex effect.
     * @param {object} props - Properties passed from outside.
     * @param {object} props.left - Left tracking data.
     * @param {object} props.right - Right tracking data.
     * @param {Vector} cellScale - 1/width, 1/height.
     * @param {number} cursor_size - Cursor size adjustment parameter, clipping
     * @param {number} mouse_force - External force magnitude adjustment parameter
     * @param {number} osc_strength - Oscillation strength */
    update(props) {
        const { left, right, cursor_size, dt, cellScale, mouse_force, osc_strength } = props;

        // Validate that input data is valid.
        if (!left || !right) return;
        let p0 = left.coords.clone().multiplyScalar(0.5).addScalar(0.5);
        let p1 = right.coords.clone().multiplyScalar(0.5).addScalar(0.5);
        this.uniforms.p0.value.copy(p0);
        this.uniforms.p1.value.copy(p1);

        const forceScale = 1.0;

        this.uniforms.v0.value.copy( left.diff ).multiplyScalar(forceScale);
        this.uniforms.v1.value.copy( right.diff ).multiplyScalar(forceScale);
        // Set the force strength to be proportional to the length of the force vector.
        this.uniforms.u_osc_strength.value = osc_strength;
        this.uniforms.strength.value = mouse_force/1000.0; // Amplify strength to make the effect clear.

        // Set the vortex influence radius to be proportional to cursor_size.
        this.uniforms.radius.value = cursor_size / 1000.0; // Adjust the radius scale appropriately.
        this.uniforms.fboSize.value = cellScale;
        this.uniforms.u_time.value += dt;

        // Render the shader.
        super.update();
    }
}
