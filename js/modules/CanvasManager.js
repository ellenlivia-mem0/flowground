import { DrawingUtils, PoseLandmarker } from "@mediapipe/tasks-vision";
const POSE_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 7],
  [0, 4], [4, 5], [5, 6], [6, 8],
  [9, 10], [11, 12], [11, 13], [13, 15],
  [15, 17], [15, 19], [15, 21], [17, 19],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
  [11, 23], [12, 24], [23, 24], [23, 25], [24, 26],
  [25, 27], [26, 28], [27, 29], [28, 30],
  [29, 31], [30, 32], [27, 31], [28, 32]
];
// import {   PoseLandmarker } from "@mediapipe/tasks-vision";


class CanvasManager {
    constructor() {
        this.drawingUtils = null;
        this.drawingUtils = null;
    }
    init ($wrapper, width, height) {
        $wrapper.style.position = 'relative';

        // VideoManager.init($wrapper, width, height);
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.drawingUtils = new DrawingUtils(this.ctx);

        this.canvas.style.position = 'fixed';
        this.canvas.style.bottom = '20px';
        this.canvas.style.left = '50%';
        this.canvas.style.transform = 'translateX(-50%)';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.zIndex = '9';
        this.canvas.style.objectFit = 'cover';
        this.canvas.style.borderRadius = '12px';
        this.canvas.style.border = '1px solid rgba(255,255,255,0.06)';
        this.canvas.style.opacity = '0.7';

        this.setSize(width, height);
        $wrapper.appendChild(this.canvas);
        // console.log("POSE_CONNECTIONS", PoseLandmarker.POSE_CONNECTIONS);
        // this.drawUtils = window.drawUtils; 
        // console.log(this.drawUtils);
    }
    getElement() {
        // On call
    // const { video, ctx } = VideoManager.getElement();
    // CanvasManager.draw(video, landmarks)
    // CanvasManager.draw(video, landmarks)
        return { ctx: this.ctx };
    }

    setSize(width, height) {
        const scaler = 0.2;

        // Actual canvas resolution (in pixels)
        this.canvas.width = width * scaler;
        this.canvas.height = height * scaler;

        // CSS size displayed on screen (must be scaled by the same ratio to reduce the actual size)
        this.canvas.style.width = `${width * scaler}px`;
        this.canvas.style.height = `${height * scaler}px`;
    }

    drawVideo(video){
        this.ctx.save(); // acts as push() / pop()
        this.ctx.scale(-1, 1);  // horizontal flip
        const canvasRatio = this.canvas.width / this.canvas.height;
        const videoRatio = video.videoWidth / video.videoHeight;

        let drawWidth, drawHeight, offsetX, offsetY;

        if (videoRatio > canvasRatio) {
            // Video is wider than the canvas (horizontal sides are cropped)
            drawHeight = this.canvas.height;
            drawWidth = drawHeight * videoRatio;
            offsetX = (this.canvas.width - drawWidth) / 2;
            offsetY = 0;
        } else {
            // Video is taller than the canvas (vertical sides are cropped)
            drawWidth = this.canvas.width;
            drawHeight = drawWidth / videoRatio;
            offsetX = 0;
            offsetY = (this.canvas.height - drawHeight) / 2;
        }        
        // Draw the video with the calculated size and position.
        this.ctx.drawImage(video, -(offsetX + drawWidth), offsetY, drawWidth, drawHeight);

        this.ctx.restore();
    }

    drawLine(video, allLandmarks = []) { 
        this.ctx.save();
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawVideo(video);

        // Horizontal flip
        this.ctx.translate(this.canvas.width, 0);
        this.ctx.scale(-1, 1);

        if (allLandmarks.length > 0) {
            allLandmarks.forEach((personLandmarks, idx) => {
                // Color & label
                const color = this.getColorForPerson(idx);
                const label = `Person ${idx + 1}`; // replace with a name array if needed

                // Fetch and use the official POSE_CONNECTIONS from PoseLandmarker.
                this.drawingUtils.drawConnectors(
                    personLandmarks, 
                    PoseLandmarker.POSE_CONNECTIONS, 
                    { color, lineWidth: 2 }
                );

                this.drawingUtils.drawLandmarks(
                    personLandmarks, 
                    { radius: 3, color }
                );

                // Draw bounding box + label
                this.drawBox(personLandmarks, color, label);
            });
        }

        this.ctx.restore();
    }

    // Color per person
    getColorForPerson(idx) {
        const colors = ["#a78bfa", "#38bdf8", "#f472b6", "#fb923c", "#34d399"];
        return colors[idx % colors.length];
    }

    // Bounding box + label
    drawBox(personLandmarks, color = "#a78bfa", label = "") {
        if (!personLandmarks || personLandmarks.length === 0) return;

        // [Bug fix] Convert the array-like object to a real array so .map() can be used safely.
        const landmarksArray = Array.from(personLandmarks);

        const xs = landmarksArray.map(p => p.x * this.canvas.width);
        const ys = landmarksArray.map(p => p.y * this.canvas.height);

        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys) - 100.0;
        const maxY = Math.max(...ys) + 100.0;

        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);

        // Label background
        this.ctx.fillStyle = color;
        this.ctx.fillRect(minX, minY - 20, this.ctx.measureText(label).width + 10, 20);

        // Label text
        this.ctx.fillStyle = "black";
        this.ctx.font = "14px Arial";
        this.ctx.fillText(label, minX + 5, minY - 5);
    }
}

export default new CanvasManager(); // instance return single ton