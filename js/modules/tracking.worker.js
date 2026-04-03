import {
    FilesetResolver,
    PoseLandmarker
} from '@mediapipe/tasks-vision';
let poseLandmarker = null;
let offscreenCanvas = null; // Canvas controlled by the worker
let offctx = null; // Context of the canvas controlled by the worker

/**
 * Initializes the MediaPipe PoseLandmarker.
 */
async function initPoseLandmarker(wasmPath, modelPath) {
    // 3. Use FilesetResolver. (This code no longer calls importScripts internally)
    const fileset = await FilesetResolver.forVisionTasks(wasmPath);

    if (poseLandmarker) {
        poseLandmarker.close();
    }

    poseLandmarker = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
            modelAssetPath: modelPath,
        },
        runningMode: "VIDEO",
        numPoses: 2
    });

    console.log("Worker: PoseLandmarker initialized.");
    // 4. Send ready message to main thread
    self.postMessage({ type: 'READY' });
}

/**
 * Receives messages from the main thread.
 */
self.onmessage = async (event) => {
    const { type } = event.data;

    try {
        if (type === 'INIT') {
            const { canvas, wasmPath, modelPath } = event.data;

            offscreenCanvas = canvas;
            offctx = offscreenCanvas.getContext("2d");

            await initPoseLandmarker(wasmPath, modelPath);

        } else if (type === 'DETECT') {
            if (!poseLandmarker) {
                console.error("Worker: PoseLandmarker not initialized.");
                self.postMessage({ type: 'RESULT', payload: null });
                return;
            }

            const { frame, timestamp } = event.data;

            if (frame.width === 0 || frame.height === 0) {
                console.warn("Worker skipped empty frame");
                frame.close();
                self.postMessage({ type: "RESULT", payload: null });
                return;
            }

            offctx.drawImage(frame, 0, 0, offscreenCanvas.width, offscreenCanvas.height);

            // 5. Run detectForVideo
            const result = await poseLandmarker.detectForVideo(offscreenCanvas, timestamp);

            // 6. Manually release ImageBitmap memory. (Important)
            frame.close();

            // 7. Send result to main thread
            self.postMessage({ type: 'RESULT', payload: result });
        }
    } catch (e) {
        console.error("Worker detection error:", e);
        // 8. Send error message to main thread on error
        self.postMessage({
            type: 'ERROR',
            payload: { message: e.message, stack: e.stack }
        });
    }
};
