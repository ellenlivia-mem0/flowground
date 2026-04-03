import * as THREE from "three";
import Common from "./Common";

class Tracking {
    constructor() {
        this.handLandmarker = null;
        this.poseLandmarker = null;
        this.landmarks = [];
        this.video = null;

        this.bodyKeys = [
            "head", "leftHand", "rightHand", "center",
            "leftShoulder", "rightShoulder", "leftHeap", "rightHeap", "leftFoot", "rightFoot",
            "leftElbow", "rightElbow", "leftKnee", "rightKnee"
        ];
        this.people = [];
        this.running = false;

        // Web Worker related properties
        this.worker = null;
        this.isWorkerBusy = false;
        this.isWorkerReady = false;
        
        // FPS limit setting (60fps)
        this.fpsInterval = 1000 / 30;
        this.lastFrameTime = 0;

        this.canvasWidth = 0;
        this.canvasHeight = 0;
        
        // Worker restart related
        this.workerRestartAttempts = 0;
        this.maxWorkerRestartAttempts = 3;
    }

    /**
     * Creates the data structure for a single body part.
     */
    createPartData() {
        return {
            coords: new THREE.Vector2(),
            coords_old: new THREE.Vector2(),
            diff: new THREE.Vector2(),
            timer: null,
            moved: false
        };
    }

    /**
     * Creates the full body data structure for a single person.
     */
    createPersonData() {
        const person = {};
        this.bodyKeys.forEach(key => {
            person[key] = this.createPartData();
        });
        return person;
    }

    /**
     * Creates a Web Worker in place of MediaPipe.
     */
    async init(video) {
        this.running = false;
        this.video = video;

        // Terminate any existing Worker
        if (this.worker) {
            this.worker.terminate();
        }

        // ✅ Wait for video metadata to load
        await this.waitForVideoReady();

        // Create Web Worker (ES Module support)
        this.worker = new Worker(new URL('tracking.worker.js', import.meta.url), {
            type: 'module'
        });
        // Worker message handler
        this.worker.onmessage = (event) => {
            const { type, payload } = event.data;

            if (type === 'READY') {
                console.log("Main: Worker is ready.");
                this.isWorkerReady = true;
                this.workerRestartAttempts = 0;
                this.startTracking();
            } else if (type === 'RESULT') {
                const poseResult = payload;
                if (poseResult) {
                    this.handlePoseResult(poseResult);
                }
                this.isWorkerBusy = false;
            } else if (type === 'ERROR') {
                console.error('Worker reported:', event.data.payload.message, event.data.payload.stack);
                this.isWorkerBusy = false;
                
                // Attempt to restart Worker on critical error
                this.handleWorkerError();
            }
        };

        this.worker.onerror = (err) => {
            console.error("Worker error:", err);
            this.isWorkerBusy = false;
            this.handleWorkerError();
        };

        // ✅ Validate video dimensions before creating OffscreenCanvas
        const scale = 0.3; // Resolution adjustment ratio
        const videoWidth = this.video.videoWidth;
        const videoHeight = this.video.videoHeight;
        
        if (videoWidth === 0 || videoHeight === 0) {
            console.error("Video dimensions are invalid:", videoWidth, videoHeight);
            throw new Error("Video not ready: invalid dimensions");
        }
        
        // ✅ Store canvas dimensions (used by createImageBitmap)
        this.canvasWidth = Math.floor(videoWidth * scale);
        this.canvasHeight = Math.floor(videoHeight * scale);
        
        console.log(`Initializing: Video ${videoWidth}x${videoHeight} → Canvas ${this.canvasWidth}x${this.canvasHeight}`);
        
        const offscreenCanvas = document.createElement("canvas");
        offscreenCanvas.width = videoWidth * scale;
        offscreenCanvas.height = videoHeight * scale;

        const transferableCanvas = offscreenCanvas.transferControlToOffscreen();

        // Path configuration for GH Pages deployment
        // const basePath = import.meta.env?.BASE_URL || './';
        
        this.worker.postMessage({
            type: 'INIT',
            canvas: transferableCanvas,
            wasmPath: `./mediapipe/wasm`,
            modelPath: `./mediapipe/models/pose_landmarker_lite.task`
        }, [transferableCanvas]);
    }

    /**
     * ✅ Added: Wait for video metadata to load
     */
    async waitForVideoReady() {
        return new Promise((resolve, reject) => {
            // If already ready, return immediately
            if (this.video.readyState >= 2) {
                resolve();
                return;
            }

            // Set timeout (5 seconds)
            const timeout = setTimeout(() => {
                this.video.removeEventListener('loadedmetadata', onLoaded);
                reject(new Error("Video failed to load metadata within 5 seconds"));
            }, 5000);

            const onLoaded = () => {
                clearTimeout(timeout);
                // Additional safety check: confirm videoWidth/Height are not actually 0
                if (this.video.videoWidth > 0 && this.video.videoHeight > 0) {
                    resolve();
                } else {
                    // Wait one more time
                    setTimeout(() => {
                        if (this.video.videoWidth > 0 && this.video.videoHeight > 0) {
                            resolve();
                        } else {
                            reject(new Error("Video dimensions are still 0 after loadedmetadata"));
                        }
                    }, 100);
                }
            };

            this.video.addEventListener('loadedmetadata', onLoaded, { once: true });
        });
    }

    /**
     * ✅ Added: Worker error handling and restart logic
     */
    handleWorkerError() {
        if (this.workerRestartAttempts >= this.maxWorkerRestartAttempts) {
            console.error("Worker failed to restart after multiple attempts. Tracking stopped.");
            this.stopTracking();
            return;
        }
        
        console.warn(`Attempting to restart worker (attempt ${this.workerRestartAttempts + 1}/${this.maxWorkerRestartAttempts})`);
        this.workerRestartAttempts++;
        this.isWorkerReady = false;
        
        // Terminate existing Worker and restart
        if (this.worker) {
            this.worker.terminate();
        }
        
        // Restart after 100ms
        setTimeout(() => {
            this.init(this.video);
        }, 100);
    }

    startTracking() {
        if (this.running) return;
        this.running = true;

        // Record the time at the start of the loop
        this.lastFrameTime = performance.now();

        // Request the first frame
        requestAnimationFrame(this.process);
    }

    /**
     * Main loop executed every frame (capped at 60fps)
     */
    process = async (timestamp) => {
        if (!this.running) return;

        // Request next frame immediately (keep loop alive)
        requestAnimationFrame(this.process);

        // FPS cap logic
        const elapsed = timestamp - this.lastFrameTime;
        if (elapsed < this.fpsInterval) {
            return;
        }

        this.lastFrameTime = timestamp - (elapsed % this.fpsInterval);

        // ✅ Added: Check Worker ready state
        if (!this.isWorkerReady) {
            return;
        }

        // Skip if Worker is still processing the previous frame
        if (this.isWorkerBusy) {
            return;
        }

        try {
            this.isWorkerBusy = true;

            // Create ImageBitmap from video
            const imageBitmap = await createImageBitmap(this.video, {
                resizeWidth: this.canvasWidth,
                resizeHeight: this.canvasHeight,
                resizeQuality: 'low'
            });

            // Send ImageBitmap and timestamp to Worker (transfer ownership)
            this.worker.postMessage({
                type: 'DETECT',
                frame: imageBitmap,
                timestamp: timestamp
            }, [imageBitmap]);

        } catch (err) {
            console.error("Error in main thread process loop:", err);
            this.isWorkerBusy = false;
        }
    }

    /**
     * Processes detected pose results and updates each person's data.
     */
    handlePoseResult(poseResult) {
        if (!poseResult.landmarks || poseResult.landmarks.length === 0) {
            this.people = [];
            this.landmarks = [];
            return;
        }
        this.landmarks = poseResult.landmarks;

        // Iterate over the number of detected people
        this.people = poseResult.landmarks.map((personLandmarks, personIndex) => {
            const personData = this.people[personIndex] || this.createPersonData();

            if (!personLandmarks || personLandmarks.length < 33) return personData;

            // Extract key landmarks
            const head = personLandmarks[0];
            const leftHand = personLandmarks[15];
            const rightHand = personLandmarks[16];
            const leftShoulder = personLandmarks[11];
            const rightShoulder = personLandmarks[12];
            const leftHeap = personLandmarks[23];
            const rightHeap = personLandmarks[24];
            const leftFoot = personLandmarks[29];
            const rightFoot = personLandmarks[30];

            // Calculate midpoints
            const neckX = (leftShoulder.x + rightShoulder.x) / 2;
            const neckY = (leftShoulder.y + rightShoulder.y) / 2;
            const heapX = (leftHeap.x + rightHeap.x) / 2;
            const heapY = (leftHeap.y + rightHeap.y) / 2;

            const leftElbow = personLandmarks[13];
            const rightElbow = personLandmarks[14];
            const leftKnee = personLandmarks[25];
            const rightKnee = personLandmarks[26];

            // Update coordinates for each body part
            this.updatePartCoords(personData.head, head.x, head.y);
            this.updatePartCoords(personData.leftHand, leftHand.x, leftHand.y);
            this.updatePartCoords(personData.rightHand, rightHand.x, rightHand.y);
            this.updatePartCoords(personData.leftShoulder, leftShoulder.x, leftShoulder.y);
            this.updatePartCoords(personData.rightShoulder, rightShoulder.x, rightShoulder.y);
            this.updatePartCoords(personData.center, neckX, neckY);
            this.updatePartCoords(personData.leftHeap, leftHeap.x, leftHeap.y);
            this.updatePartCoords(personData.rightHeap, rightHeap.x, rightHeap.y);
            this.updatePartCoords(personData.leftFoot, leftFoot.x, leftFoot.y);
            this.updatePartCoords(personData.rightFoot, rightFoot.x, rightFoot.y);
            this.updatePartCoords(personData.leftElbow, leftElbow.x, leftElbow.y);
            this.updatePartCoords(personData.rightElbow, rightElbow.x, rightElbow.y);
            this.updatePartCoords(personData.leftKnee, leftKnee.x, leftKnee.y);
            this.updatePartCoords(personData.rightKnee, rightKnee.x, rightKnee.y);

            return personData;
        });
    }

    /**
     * Updates the coordinates and movement state of a specific body part.
     */
    updatePartCoords(partData, x, y) {
        if (!partData) return;

        // Reset timer if one exists
        if (partData.timer) clearTimeout(partData.timer);

        partData.coords.set((1 - x) * 2 - 1, -(y * 2 - 1));
        partData.moved = true;

        // Set movement state to false after 100ms
        partData.timer = setTimeout(() => {
            partData.moved = false;
        }, 100);
    }

    /**
     * Called every frame to calculate the coordinate delta for each body part.
     */
    update() {
        this.people.forEach(person => {
            this.bodyKeys.forEach(key => {
                const part = person[key];
                part.diff.subVectors(part.coords, part.coords_old);
                part.coords_old.copy(part.coords);

                // Prevent diff from growing abnormally large on the first frame
                if (part.coords_old.lengthSq() === 0) {
                    part.diff.set(0, 0);
                }
            });
        });
    }

    /**
     * Stops tracking.
     */
    stopTracking() {
        this.running = false;
    }

    /**
     * Returns data for all tracked people.
     */
    getPeople() {
        return this.people;
    }

    getLandmarks() {
        if (!this.landmarks || !Array.isArray(this.landmarks)) {
            return [];
        }
        return this.landmarks;
    }

    /**
     * Safely shuts down the MediaPipe instance and the tracking loop.
     */
    destroy() {
        console.log("Destroying Tracking...");
        
        // Stop the requestAnimationFrame loop.
        this.running = false;

        // Terminate Worker
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
        }

        // Release resources held by the MediaPipe PoseLandmarker instance.
        if (this.poseLandmarker) {
            this.poseLandmarker.close();
            this.poseLandmarker = null;
        }

        // Clear data arrays.
        this.people = [];
        this.landmarks = [];
        
        // Reset state flags
        this.isWorkerBusy = false;
        this.isWorkerReady = false;
        this.workerRestartAttempts = 0;
    }
}

export default new Tracking();