import Common from "./Common";
import * as THREE from "three";
import Controls from "./Controls";

import Advection from "./Advection";
import ExternalForce from "./ExternalForce";
import Viscous from "./Viscous";
import Divergence from "./Divergence";
import Poisson from "./Poisson";
import Pressure from "./Pressure";
import Density from "./Density";
import DensityAdvection from "./DensityAdvection";
import Diffuse from "./Diffuse";
import Gradient from "./Gradient";
import Harmonic from "./Harmonic";
import Noise from "./Noise"
import Buoyancy from "./Buoyancy";

import Mouse from "./Mouse";

export const BODY_PART_ORDER = [
    'head',         // 0
    'leftHand',     // 1
    'rightHand',    // 2
    'center',       // 3
    'leftShoulder', // 4
    'rightShoulder',// 5
    'leftHeap',     // 6
    'rightHeap',    // 7
    'leftFoot',     // 8
    'rightFoot',    // 9
    'leftElbow',    // 10
    'rightElbow',   // 11
    'leftKnee',     // 12
    'rightKnee'     // 13
];
// Must match MAX_POSITIONS in GLSL.
export const MAX_BODY_PARTS = BODY_PART_ORDER.length; // 13
export const MAX_PEOPLE = 2; // Maximum number of people the app supports (e.g. 4)

// Special sentinel value representing an invalid coordinate
const INACTIVE_VEC2 = new THREE.Vector2(-10.0, -10.0);


export default class Simulation {
    constructor(props) {
        //this.props = props;
        this.activeTracker = props.activeTracker;

        this.fbos = {
            density_0: null,
            density_1: null,

            diffuse_0: null,
            diffuse_1: null,

            vel_0: null,
            vel_1: null,

            // for calc next velocity with viscous
            vel_viscous0: null,
            vel_viscous1: null,

            // for calc pressure
            div: null,

            // for calc poisson equation
            pressure_0: null,
            pressure_1: null,

            gradient: null,
        };

        this.options = {
            iterations_poisson: 32,
            iterations_viscous: 32,
            osc_strength: 0.06,
            n_strength: 0.035,
            mouse_force: 20,
            resolution: 0.5,
            cursor_size: 70,
            buoyancy: 0.07,
            viscous: 280,
            isBounce: false,
            dt: 0.016,
            isViscous: false,
            BFECC: true,
            isMouse: false
        };
        this.controls = new Controls(this.options);
        this.fboSize = new THREE.Vector2();
        this.cellScale = new THREE.Vector2();
        this.boundarySpace = new THREE.Vector2();


        this.init();
    }


    init() {
        this.calcSize();
        this.createAllFBO();
        this.createShaderPass();
    }

    createAllFBO() {
        const type = (/(iPad|iPhone|iPod)/g.test(navigator.userAgent)) ? THREE.HalfFloatType : THREE.FloatType;
        // Place characters inside /  /g regex literal, use | OR operator

        for (let key in this.fbos) { // Iterate over fbos and assign RT to each fbo.
            this.fbos[key] = new THREE.WebGLRenderTarget(
                this.fboSize.x,
                this.fboSize.y,
                { type: type }
            );
        }
    }

    createShaderPass() {
        // Initialize array
        this.shaderPasses = [];

        this.advection = new Advection({
            cellScale: this.cellScale,
            fboSize: this.fboSize,
            dt: this.options.dt,
            gradient: this.fbos.gradient,
            src: this.fbos.vel_0,
            dst: this.fbos.vel_1
        });

        this.externalForce = new ExternalForce({
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
        });

        this.externalForceTracking = new ExternalForce({
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
        });

        this.externalForceLeft = new ExternalForce({
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
        });
        this.externalForceRight = new ExternalForce({
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
        });
        this.externalForceBody = new ExternalForce({
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
        });
        this.harmonicLeft = new Harmonic({
            strength : this.options.osc_strength,
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
            dt: this.options.dt,
            timeSeed: Math.random() * 1000.0
        });
        this.harmonicRight = new Harmonic({
            strength : this.options.osc_strength,
            cellScale: this.cellScale,
            cursor_size: this.options.cursor_size,
            dst: this.fbos.vel_1,
            dt: this.options.dt,
            timeSeed: Math.random() * 1000.0
        });

        this.noise = new Noise({
            strength : this.options.n_strength,
            cellScale: this.cellScale,
            velocity: this.fbos.vel_0,
            dst: this.fbos.vel_1,
            fboSize: this.fboSize
        });

        this.buoyancy = new Buoyancy({
            density: this.fbos.density_0,
            buoyancy: this.options.buoyancy,
            dst: this.fbos.vel_1,
            dt: this.options.dt,
        });

        this.viscous = new Viscous({
            cellScale: this.cellScale,
            boundarySpace: this.boundarySpace,
            viscosity: this.options.viscous,
            src: this.fbos.vel_1,
            dst: this.fbos.vel_viscous1,
            dst_: this.fbos.vel_viscous0,
            dt: this.options.dt,
        });

        this.divergence = new Divergence({
            cellScale: this.cellScale,
            boundarySpace: this.boundarySpace,
            src: this.fbos.vel_viscous0,
            dst: this.fbos.div,
            dt: this.options.dt,
        });

        this.poisson = new Poisson({
            cellScale: this.cellScale,
            boundarySpace: this.boundarySpace,
            src: this.fbos.div,
            dst: this.fbos.pressure_1,
            dst_: this.fbos.pressure_0,
        });

        this.pressure = new Pressure({
            cellScale: this.cellScale,
            boundarySpace: this.boundarySpace,
            src_p: this.fbos.pressure_0,
            src_v: this.fbos.vel_viscous0,
            dst: this.fbos.vel_0,
            dt: this.options.dt,
        });

        this.densityAdvection = new DensityAdvection({
            cellScale: this.cellScale,
            fboSize: this.fboSize,
            dt: this.options.dt,
            density: this.fbos.density_0,
            src: this.fbos.vel_0,
            dst: this.fbos.density_1,
        });

        this.densityDiffuse = new Diffuse({
            cellScale: this.cellScale,
            boundarySpace: this.boundarySpace,
            src: this.fbos.density_1,
            dst: this.fbos.diffuse_1,
            dst_: this.fbos.diffuse_0,
            viscosity: this.options.viscous,
            dt: this.options.dt,
        });

        this.density = new Density({ // Density constructor radius added. Adjust?
            cellScale: this.cellScale,
            boundarySpace: this.boundarySpace,
            cursor_size: this.options.cursor_size,
            den: this.fbos.diffuse_0,
            dst: this.fbos.density_0,
            fboSize: this.fboSize,
            dt: this.options.dt,
        });

        this.gradient = new Gradient({
            cellScale: this.cellScale,
            src: this.fbos.density_0,
            dst: this.fbos.gradient,
            fboSize: this.fboSize,
            dt: this.options.dt,
        });

        this.shaderPasses.push(
            this.advection,
            this.externalForce,
            this.externalForceTracking,
            this.externalForceLeft,
            this.externalForceRight,
            this.externalForceBody,
            this.harmonicLeft,
            this.harmonicRight,
            this.viscous,
            this.divergence,
            this.poisson,
            this.pressure,
            this.density,
            this.densityAdvection,
            this.densityDiffuse,
            this.gradient,
            this.noise
        );
    }

    calcSize() {
        const width = Math.round(this.options.resolution * Common.width);
        const height = Math.round(this.options.resolution * Common.height);
        console.log(`Grid resolution : ${width} x ${height}`)
        const px_x = 1.0 / width;
        const px_y = 1.0 / height;

        this.cellScale.set(px_x, px_y);
        this.fboSize.set(width, height);
    }

    resize() {
        this.calcSize();

        for (let key in this.fbos) {
            this.fbos[key].setSize(this.fboSize.x, this.fboSize.y);
        }
    }

    /**
     * Helper function that applies external force to a specific body part.
     * @param {object} part - Body part object with { coords, diff, moved } properties.
     * @param {object} forceUpdater - Shader wrapper object that updates the force.
     */
    applyExternalForce(part, forceUpdater) {
        if (part && part.moved) {
            forceUpdater.update({
                cursor_size: this.options.cursor_size,
                mouse_force: this.options.mouse_force,
                cellScale: this.cellScale,
                coords: part.coords,
                diff: part.diff
            });
        }
    }

    /**
     * Filters and returns only the coordinates within valid bounds from a person's body data.
     * @param {object} person - A single person's object containing head, leftHand, etc.
     * @returns {THREE.Vector2[]} Array of valid coordinates (Vector2)
     */
    _getFilteredBodyCoords(person) {
        // 1. Calculate valid area boundary
        const cursorSize = this.options.cursor_size;
        const boundaryX = 1.0 - (cursorSize * this.cellScale.x) - (this.cellScale.x * 2.0);
        const boundaryY = 1.0 - (cursorSize * this.cellScale.y) - (this.cellScale.y * 2.0);
        // console.log(boundaryX, boundaryY)
        const filteredCoords = {};

        // 2. Iterate over all body parts of the person object
        for (const [partName, partData] of Object.entries(person)) {
            //console.log(partName, partData);
            if (partData?.coords) {
                const pos = partData.coords;
                const isInside = pos.x > -boundaryX && pos.x < boundaryX &&
                    pos.y > -boundaryY && pos.y < boundaryY;

                if (isInside) {
                    // Add this part to the object only when it is inside the boundary.
                    filteredCoords[partName] = partData;
                }
                else {
                    // Shallow-copy partData using spread syntax (...) and override only the coords property.
                    filteredCoords[partName] = {
                        ...partData,
                        coords: INACTIVE_VEC2
                    };
                }
            }
        }
        return filteredCoords;
    }

    update() {
        // --- 0. Data preparation: fetch user info from the tracker only once. ---
        const people = this.activeTracker ? this.activeTracker.getPeople() : [];

        // --- 1. Boundary and Advection calculation ---
        if (this.options.isBounce) { // boundary check
            this.boundarySpace.set(0, 0);
        } else {
            this.boundarySpace.copy(this.cellScale);
        }

        this.advection.update(this.options);


        let allBodyCoords = [];
        // --- 2. Apply External Forces ---
        if (this.options.isMouse) {
            this.applyExternalForce(Mouse, this.externalForce);
        } else if (this.activeTracker) {

            allBodyCoords = people.map(person => this._getFilteredBodyCoords(person))
            // console.log(allBodyCoords);
            allBodyCoords.forEach(person => {
                this.applyExternalForce(person.head, this.externalForceBody);
                this.applyExternalForce(person.leftHand, this.externalForceLeft);
                // console.log("left", person.leftHand.coords, "diff", person.leftHand.diff);
                this.applyExternalForce(person.rightHand, this.externalForceRight);
                // console.log("right", person.rightHand.coords, "diff", person.rightHand.diff);

                // --- Apply Swirl effect using both hands ---
                const { leftHand, rightHand, leftElbow, rightElbow } = person;

                // // Create a vortex only when both hands are detected and moving.
                if ((leftHand.coords.x !== INACTIVE_VEC2.x || leftHand.coords.y !== INACTIVE_VEC2.y) &&
                    (leftElbow.coords.x !== INACTIVE_VEC2.x || leftElbow.coords.y !== INACTIVE_VEC2.y)) {

                    this.harmonicLeft.update({
                        left: leftHand,
                        right: leftElbow,
                        osc_strength : this.options.osc_strength,
                        cursor_size: this.options.cursor_size,
                        dt: this.options.dt,
                        cellScale: this.cellScale,
                        mouse_force: this.options.mouse_force // Force intensity adjustment
                    });
                }
                if ((rightHand.coords.x !== INACTIVE_VEC2.x || rightHand.coords.y !== INACTIVE_VEC2.y)
                    && (rightElbow.coords.x !== INACTIVE_VEC2.x || rightElbow.coords.y !== INACTIVE_VEC2.y)) {

                    this.harmonicRight.update({
                        left: rightHand,
                        right: rightElbow,
                        osc_strength : this.options.osc_strength,
                        cursor_size: this.options.cursor_size,
                        dt : this.options.dt,
                        cellScale: this.cellScale,
                        mouse_force: this.options.mouse_force // Force intensity adjustment
                    });
                }
            });
        }
        this.noise.update({ fboSize: this.fboSize, dt: this.options.dt, strength : this.options.n_strength });
        this.buoyancy.update({
            density: this.fbos.density_0,
            buoyancy: this.options.buoyancy, // (buoyancy strength)
            dt: this.options.dt
        });

        // --- 3. Fluid physics calculation ---
        let vel = this.fbos.vel_1;

        if (this.options.isViscous) {
            vel = this.viscous.update({
                viscosity: this.options.viscous,
                iterations: this.options.iterations_viscous,
                dt: this.options.dt
            });
        }

        this.divergence.update({ vel });

        const pressure = this.poisson.update({
            iterations: this.options.iterations_poisson,
        });

        this.pressure.update({ vel, pressure });

        //--- 4. Density Advection update ---
        this.densityAdvection.update(this.options);

        // --- 5. Density Diffusion update ---
        this.densityDiffuse.update({
            viscosity: this.options.viscous,
            iterations: this.options.iterations_viscous,
            dt: this.options.dt
        });

        // Trim the allBodyCoords array to MAX_PEOPLE entries.
        if (this.options.isMouse) {
            this.density.update({
                    cursor_size: this.options.cursor_size,
                    cellScale: this.cellScale,
                    sourcePos: Mouse.coords,
                    isAlone: true,
            });
        }else{
            const limitedBodyCoords = allBodyCoords.slice(0, MAX_PEOPLE);

            const allSourcePos = [];
            limitedBodyCoords.forEach(person => {
                const personSourcePos = Object.values(person).map(part => part.coords);
                allSourcePos.push(...personSourcePos);
            });

            if (allSourcePos.length > 0) {
                this.density.update({
                    cursor_size: this.options.cursor_size,
                    cellScale: this.cellScale,
                    sourcePos: allSourcePos,
                    numPeople: allBodyCoords.length,
                });
            }
        }

        this.gradient.update()
    }

    destroy() {
        console.log("Destroying Simulation (FBOs and Shaders)...");
        try {
            this.controls?.destroy();
            // 1. Release all FBO textures from GPU memory
            for (const key in this.fbos) {
                if (this.fbos[key]) {
                    this.fbos[key].dispose();
                }
            }

            // 2. Release resources (geometry, material) for all ShaderPass modules
            for (const pass of this.shaderPasses) {
                if (pass.dispose) {
                    pass.dispose();
                }
            }
        } catch (e) {
            console.error("Error while releasing Simulation resources:", e);
        } finally {
            // 3. Set all references to null
            this.fbos = {};
            this.shaderPasses = [];
            this.activeTracker = null;
            this.options = null;
        }
    }
}
