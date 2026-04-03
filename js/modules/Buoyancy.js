import face_vert from "./glsl/sim/face.vert";
import buoyancy_frag from "./glsl/sim/buoyancy.frag"; // New shader
import ShaderPass from "./ShaderPass";
import * as THREE from "three";

export default class Buoyancy extends ShaderPass {
    constructor(simProps) {
        super({
            material: {
                vertexShader: face_vert,
                fragmentShader: buoyancy_frag,
                // 1. AdditiveBlending to 'add' forces
                blending: THREE.AdditiveBlending,
                uniforms: {
                    density: {
                        value: simProps.density.texture
                    },
                    dt: {
                        value: simProps.dt
                    },
                    buoyancy: {
                        value: 1.0
                    },
                    gravity: {
                        value: new THREE.Vector2(0.0, 1.0)
                    }
                },
            },
            // 5. Overwrites the 'velocity' texture
            output: simProps.dst // (set to vel_1 in createShaderPass)
        });
        this.init();
    }

    update({ dt, buoyancy }) {
        this.uniforms.dt.value = dt;
        this.uniforms.buoyancy.value = buoyancy;

        super.update();
    }
}
