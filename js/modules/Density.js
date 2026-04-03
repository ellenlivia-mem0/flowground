import face_vert from "./glsl/sim/face.vert";
import density_frag from "./glsl/sim/density.frag";

import ShaderPass from "./ShaderPass";

import * as THREE from "three";
import { BODY_PART_ORDER, MAX_BODY_PARTS, MAX_PEOPLE} from "./Simulation";
// export const MAX_TOTAL_PARTS = MAX_BODY_PARTS * MAX_PEOPLE;
export default class Density extends ShaderPass {
    constructor(simProps) {
        const MAX_TOTAL_PARTS = MAX_BODY_PARTS * MAX_PEOPLE;
        super({
            material: {
                vertexShader: face_vert,
                fragmentShader: `
                    // Define MAX_BODY_PARTS
                    #define MAX_TOTAL_PARTS ${MAX_TOTAL_PARTS}

                    // Existing shader code
                    ${density_frag}
                `,
                uniforms: {
                    // Coordinate array for point sources
                    pointPositions: { value: null },
                    // Coordinate array for line sources
                    linePositions: { value: null },
                    pointCount: { value: 0 },
                    // Number of valid lines
                    lineCount: { value: 0 },
                    radius: {
                        value: 0.0
                    },
                    strength: {
                        value: 0.5
                    },
                    px: {
                        value: simProps.cellScale
                    },
                    dt: {
                        value: simProps.dt
                    },
                    fboSize: {
                        value: simProps.fboSize
                    },
                    numPeople: {
                        value: 1
                    }
                }
            },
            output: simProps.dst,

            output0: simProps.den,
            output1: simProps.dst
        })
        this.landmarkMaxSize = MAX_TOTAL_PARTS;
        this.partsPerPerson = BODY_PART_ORDER.length;
        this.bodyConnectionIndices = [
            // Torso
            [BODY_PART_ORDER.indexOf('head'), BODY_PART_ORDER.indexOf('center')],
            [BODY_PART_ORDER.indexOf('center'), BODY_PART_ORDER.indexOf('leftShoulder')],
            [BODY_PART_ORDER.indexOf('center'), BODY_PART_ORDER.indexOf('rightShoulder')],
            [BODY_PART_ORDER.indexOf('leftShoulder'), BODY_PART_ORDER.indexOf('leftHeap')], // left shoulder -> left hip
            [BODY_PART_ORDER.indexOf('rightShoulder'), BODY_PART_ORDER.indexOf('rightHeap')], // right shoulder -> right hip
            [BODY_PART_ORDER.indexOf('leftHeap'), BODY_PART_ORDER.indexOf('rightHeap')], // hip connection

            // Left Arm - [shoulder -> elbow], [elbow -> hand]
            [BODY_PART_ORDER.indexOf('leftShoulder'), BODY_PART_ORDER.indexOf('leftElbow')],
            [BODY_PART_ORDER.indexOf('leftElbow'), BODY_PART_ORDER.indexOf('leftHand')],

            // Right Arm - [shoulder -> elbow], [elbow -> hand]
            [BODY_PART_ORDER.indexOf('rightShoulder'), BODY_PART_ORDER.indexOf('rightElbow')],
            [BODY_PART_ORDER.indexOf('rightElbow'), BODY_PART_ORDER.indexOf('rightHand')],

            // Left Leg - [hip -> knee], [knee -> foot]
            [BODY_PART_ORDER.indexOf('leftHeap'), BODY_PART_ORDER.indexOf('leftKnee')],
            [BODY_PART_ORDER.indexOf('leftKnee'), BODY_PART_ORDER.indexOf('leftFoot')],

            // Right Leg - [hip -> knee], [knee -> foot]
            [BODY_PART_ORDER.indexOf('rightHeap'), BODY_PART_ORDER.indexOf('rightKnee')],
            [BODY_PART_ORDER.indexOf('rightKnee'), BODY_PART_ORDER.indexOf('rightFoot')],
        ];
        this.init();
    }


    init() {
        super.init();

        const MAX_TOTAL_PARTS = MAX_BODY_PARTS * MAX_PEOPLE;
        // Initialize point coordinate array
        this.uniforms.pointPositions.value = new Float32Array(MAX_TOTAL_PARTS * 2);

        // Initialize line coordinate array
        this.uniforms.linePositions.value = new Float32Array(MAX_TOTAL_PARTS * 4); // num lines * 2 points * 2 xy components
    }

    update({ cursor_size, cellScale, sourcePos, numPeople, isAlone }) {

        this.uniforms.radius.value = cursor_size;
        this.uniforms.px.value = cellScale;

        // Convert multiple source positions to 0~1 range and pass to each uniform
        const toUv = ({ x, y }) => new THREE.Vector2((x + 1.0) * 0.5, (y + 1.0) * 0.5);

        // Point sources
        const validPointCoords = [];
        if (isAlone) {
            // console.log(sourcePos)
            if (sourcePos.x <= -1.0 && sourcePos.y <= -1.0) return;
            sourcePos = toUv(sourcePos);
            validPointCoords.push(sourcePos.x, sourcePos.y);
            this.uniforms.pointPositions.value.set(validPointCoords);
            this.uniforms.pointCount.value = 1;
        }else{
            if (sourcePos.length > this.landmarkMaxSize) {
                console.warn("sourcePos overflow: ", sourcePos.length, ">", this.landmarkMaxSize);
            }
            const uvCoords = sourcePos.map(toUv);


            for (let i = 0; i < uvCoords.length; i++) {
                if (uvCoords[i].x <= -1.0 && uvCoords[i].y <= -1.0) continue;
                validPointCoords.push(uvCoords[i].x, uvCoords[i].y);
            }
            this.uniforms.pointPositions.value.set(validPointCoords);
            this.uniforms.pointCount.value = validPointCoords.length / 2;

            // Line sources
            // 2-1. Calculate how many people's data has come in
            const validLineCoords = [];
            // const numPeople = uvCoords.length / this.partsPerPerson;
            console.log("Number of People:", numPeople);

            // 2-2. Loop by number of people
            for (let i = 0; i < numPeople; i++) {
                // 2-3. The "offset" where this person's data starts
                const personOffset = i * this.partsPerPerson;

                // 2-4. Iterate over skeleton connection rules
                this.bodyConnectionIndices.forEach(([indexA, indexB]) => {
                    if (indexA === -1 || indexB === -1) return;

                    // 2-5. [Key] Add offset to calculate actual index
                    const actualIndexA = personOffset + indexA;
                    const actualIndexB = personOffset + indexB;

                    if (actualIndexA >= uvCoords.length || actualIndexB >= uvCoords.length) return;

                    const partA = uvCoords[actualIndexA];
                    const partB = uvCoords[actualIndexB];

                    if (partA && partB && partA.x >= -1.0 && partB.x >= -1.0) {
                        validLineCoords.push(partA.x, partA.y, partB.x, partB.y);
                    }
                });
            }

            // Copy valid line data into Float32Array and update the count of valid lines.
            this.uniforms.linePositions.value.set(validLineCoords);
            this.uniforms.lineCount.value = validLineCoords.length / 4; // 4 floats per line segment
        }
        super.update();
    }
}
