import mouse_vert from "./glsl/sim/mouse.vert";
import externalForce_frag from "./glsl/sim/externalForce.frag";
import ShaderPass from "./ShaderPass";
// import Mouse from "./Mouse"; // -> received as a parameter from simulation.
// import HandTracking from "./HandTracking";

import * as THREE from "three";

export default class ExternalForce extends ShaderPass{
    constructor(simProps){
        super({
            output: simProps.dst
        });

        this.init(simProps);
    }

    init(simProps){
        super.init();
        const mouseG = new THREE.PlaneGeometry(
            1, 1
        );

        // (0.5, 0, 0) (red) + (0, 0.5, 0) (green) = (0.5, 0.5, 0) (yellow)
        const mouseM = new THREE.RawShaderMaterial({
            vertexShader: mouse_vert,
            fragmentShader: externalForce_frag,
            blending: THREE.AdditiveBlending,
            uniforms: {
                px: {
                    value: simProps.cellScale
                },
                force: {
                    value: new THREE.Vector2(0.0, 0.0)
                },
                center: {
                    value: new THREE.Vector2(0.0, 0.0)
                },
                scale: {
                    value: new THREE.Vector2(simProps.cursor_size, simProps.cursor_size)
                }
            },
        })

        this.mouse = new THREE.Mesh(mouseG, mouseM);
        this.scene.add(this.mouse);
    }

    update(props){
        // 1. Store boundary values in variables for readability.


        // Initialize variables to store the final force and original coordinates.
        const forceX = props.diff.x / 2 * props.mouse_force;;
        const forceY = props.diff.y / 2 * props.mouse_force;;
        const centerX = props.coords.x;
        const centerY = props.coords.y;

        // Update uniform values.
        const uniforms = this.mouse.material.uniforms;
        uniforms.force.value.set(forceX, forceY);
        uniforms.center.value.set(centerX, centerY);
        uniforms.scale.value.set(props.cursor_size, props.cursor_size);

        // Render the shader.
        super.update();
    }

}
