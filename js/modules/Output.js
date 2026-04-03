import Common from "./Common";
import * as THREE from "three";

import Simulation from "./Simulation";
import face_vert from "./glsl/sim/face.vert";
import color_frag from "./glsl/sim/color.frag";
import color_heat from "./glsl/sim/color_heat.frag";
import color_grad from "./glsl/sim/color_grad.frag";

export default class Output{
     /**
     * @param {object} props - Properties passed from Webgl.js. Includes { activeTracker, options }.
     */
    constructor(props) {
        this._destroyed = false; // Resource release flag
        this.init(props);
    }

    /**
     * @param {object} props - The active tracking module passed from the constructor
     */
    init(props) {
        this.simulation = new Simulation(props);

        this.scene = new THREE.Scene();
        this.camera = new THREE.Camera();

        this.output = new THREE.Mesh(
            new THREE.PlaneGeometry(2, 2),
            new THREE.RawShaderMaterial({
                vertexShader: face_vert,
                fragmentShader: color_heat,
                transparent: true,
                uniforms: {
                    density: {
                        value: this.simulation.fbos.density_0.texture
                    },
                    boundarySpace: {
                        value: new THREE.Vector2()
                    },
                    u_time: {
                        value: 0.0
                    }
                },
            })
        );

        this.scene.add(this.output);
    }
    addScene(mesh){
        this.scene.add(mesh);
    }

    resize() {
        if (this._destroyed) return; // Stop if already destroyed
        this.simulation.resize();
    }

    render() {
        if (this._destroyed) return; // Stop if already destroyed
        Common.renderer.setRenderTarget(null);
        Common.renderer.render(this.scene, this.camera);
    }

    update() {
        if (this._destroyed) return;
        this.output.material.uniforms.u_time.value = Common.time;
        this.simulation.update();
        this.render();
    }
    destroy() {
        // Prevent duplicate calls
        if (this._destroyed) {
            console.warn("Output has already been destroyed.");
            return;
        }
        console.log("Destroying Output...");

        try {
            // 1. Chain-clean simulation resources (most important)
            if (this.simulation && this.simulation.destroy) {
                this.simulation.destroy();
            }

            // 2. Clean up Output's Three.js resources (final screen mesh)
            if (this.output) {
                if (this.output.geometry) this.output.geometry.dispose();
                if (this.output.material) this.output.material.dispose();
                if (this.scene) this.scene.remove(this.output);
            }
        } catch (e) {
            console.error("Error while releasing Output resources:", e);
        } finally {
            // 3. Release references
            this.simulation = null;
            this.output = null;
            this.scene = null;
            this.camera = null; // Release camera reference as well
            this._destroyed = true;
        }
    }
}
