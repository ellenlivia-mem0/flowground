import * as THREE from "three";
import Common from "./Common";
import { Pose } from "@mediapipe/pose";
import { Camera } from "@mediapipe/camera_utils";

class BodyTracking {

    constructor() {
        this.landmarks = [];
        this.videoElement = null;
        this.pose = null;
        this.running = false; // Flag for loop control

        this.people = [];
        this.bodyKeys = [
            "head", "leftHand", "rightHand", "center",
            "leftShoulder", "rightShoulder", "leftHeap", "rightHeap", "leftFoot", "rightFoot",
            "leftElbow", "rightElbow", "leftKnee", "rightKnee"
        ];
    }


    /**
     * Creates the full body data structure for one person.
     * @returns {Object.<string, {coords: THREE.Vector2, coords_old: THREE.Vector2, diff: THREE.Vector2, timer: number, moved: boolean}>}
     */
    createPersonData() {
        const person = {};
        this.bodyKeys.forEach(key => { person[key] = this.createPartData(); });
        return person;
    }

    /**
     * Creates the data structure for a single body part.
     * @returns {{coords: THREE.Vector2, coords_old: THREE.Vector2, diff: THREE.Vector2, timer: number, moved: boolean}}
     */
    createPartData() {
        return {
            coords: new THREE.Vector2(),
            coords_old: new THREE.Vector2(),
            diff: new THREE.Vector2(),
            moved: false,
            timer: null
        }
    }

    async init(video) {
        if (this.running) return; // Prevent duplicate execution
        this.running = true;

        this.videoElement = video;

        // Safely clean up any existing instance on re-initialization.
        if (this.pose) {
            this.pose.close();
        }

        this.pose = new Pose({
            locateFile: (file) => {
                return `/mediapipe/pose/${file}`; // Path that webpack will copy later
            }
        });

        this.pose.setOptions({
            modelComplexity: 1,
            smoothLandmarks: true,
            enableSegmentation: false,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7
        });


        this.pose.onResults(results => this.handlePoseResult(results));

        await this.cameraStart();

        console.log("Pose Tracking initialized");
    }

    /**
     * Updates the this.people array with MediaPipe results.
     */
    handlePoseResult(results) {
        if (!this.running) return; // Prevent duplicate execution
        this.landmarks = [results.poseLandmarks];
        if (results.poseLandmarks) {
            if (this.people.length === 0) {
                this.people.push(this.createPersonData());
            }

            const personData = this.people[0];
            const landmarks = results.poseLandmarks;

            const neck = { x: (landmarks[11].x + landmarks[12].x) / 2, y: (landmarks[11].y + landmarks[12].y) / 2 };
            const heap = { x: (landmarks[23].x + landmarks[24].x) / 2, y: (landmarks[23].y + landmarks[24].y) / 2 };

            this.updatePartCoords(personData.head, landmarks[0].x, landmarks[0].y);
            this.updatePartCoords(personData.leftHand, landmarks[15].x, landmarks[15].y);
            this.updatePartCoords(personData.rightHand, landmarks[16].x, landmarks[16].y);
            this.updatePartCoords(personData.leftShoulder, landmarks[11].x, landmarks[11].y);
            this.updatePartCoords(personData.rightShoulder, landmarks[12].x, landmarks[12].y);
            this.updatePartCoords(personData.center, neck.x, neck.y);
            // this.updatePartCoords(personData.heap, heap.x, heap.y);
            this.updatePartCoords(personData.leftFoot, landmarks[29].x, landmarks[29].y);
            this.updatePartCoords(personData.rightFoot, landmarks[30].x, landmarks[30].y);
            this.updatePartCoords(personData.leftHeap, landmarks[23].x, landmarks[23].y);
            this.updatePartCoords(personData.rightHeap, landmarks[24].x, landmarks[24].y);
            this.updatePartCoords(personData.leftElbow, landmarks[13].x, landmarks[13].y);
            this.updatePartCoords(personData.rightElbow, landmarks[14].x, landmarks[14].y);
            this.updatePartCoords(personData.leftKnee, landmarks[25].x, landmarks[25].y);
            this.updatePartCoords(personData.rightKnee, landmarks[26].x, landmarks[26].y);
        } else {
            this.people = [];
            this.landmarks = []; // This part was previously missing.
        }
    }


    async cameraStart() {

        // Video metadata must be loaded before videoWidth/Height can be known.
        if (this.videoElement.readyState < 1) { // readyState < 1: HAVE_NOTHING
            await new Promise(resolve => {
                // If not yet loaded, register a listener and wait
                this.videoElement.onloadedmetadata = () => {
                    this.videoElement.onloadedmetadata = null; // Remove listener
                    resolve();
                };
            });
        }

        // Once the video is playing, start tracking every frame.
        const process = async () => {
            // The loop stops when the this.running flag becomes false.
            if (!this.running) return;

            await this.pose.send({ image: this.videoElement });
            // console.log("Processing Frame..."); // ⬅️ Check if this log appears
            requestAnimationFrame(process);
        };

        process();
    }

    /**
     * Updates the coordinates and movement state of a specific body part.
     * @param {Object} partData - The body part data object to update (e.g. personData.head)
     * @param {number} x - The x coordinate of the landmark (0.0 ~ 1.0)
     * @param {number} y - The y coordinate of the landmark (0.0 ~ 1.0)
     */
    updatePartCoords(partData, x, y) {
        if (!partData) return;

        // Clear the timer if one exists
        if (partData.timer) clearTimeout(partData.timer);

        const screenX = Math.floor((1 - x) * Common.width);
        const screenY = Math.floor(y * Common.height);

        // Convert to WebGL coordinate system (-1.0 ~ 1.0) and store
        partData.coords.set((screenX / Common.width) * 2 - 1, -(screenY / Common.height) * 2 + 1);
        partData.moved = true;

        // Set movement state to false after 100ms
        partData.timer = setTimeout(() => {
            partData.moved = false;
        }, 100);
    }

    update() {
        if (this.people.length === 0) return;
        const person = this.people[0];
        for (const key of this.bodyKeys) {
            const part = person[key];
            if (part) {
                if (part.coords_old.lengthSq() === 0) {
                    part.coords_old.copy(part.coords);
                }
                part.diff.subVectors(part.coords, part.coords_old);
                part.moved = part.diff.length() > 0.01;
                part.coords_old.copy(part.coords);
            }
        }
    }

    /**
     * Returns the data for all tracked people.
     * @returns {Array<Object>}
     */
    getPeople() {
        return this.people;
    }

    getLandmarks() {
        // Return an empty array if landmarks is not defined
        if (!this.landmarks || !Array.isArray(this.landmarks)) {
            return [];
        }
        return this.landmarks;
    }

    /**
     * Safely shuts down the MediaPipe instance and tracking loop.
     */
    destroy() {
        console.log("Destroying BodyTracking...");
        // 1. Stop the requestAnimationFrame loop.
        this.running = false;

        // 2. Release the resources of the MediaPipe Pose instance.
        if (this.pose) {
            this.pose.close();
            this.pose = null;
        }
        this.people = [];
    }
}

export default new BodyTracking();
