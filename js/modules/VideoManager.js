class VideoManager {
    constructor() {
        this.video = null;
        this.stream = null;
    }

    /**
     * Create a video element and append it to the DOM.
     */
    init($wrapper, width, height) {

        this.video = document.createElement('video');
        this.video.id = 'input_video';

        this.video.autoplay = true;
        this.video.muted = true;
        this.video.playsInline = true;
        this.video.style.position = 'absolute';
        this.video.style.top = '0';
        this.video.style.left = '0';
        this.video.style.zIndex = '0';
        this.video.style.opacity = '0.001'; 
        this.video.style.transform = 'scaleX(-1)';
        this.video.style.pointerEvents = 'none';
        this.setSize(width, height);
        $wrapper.appendChild(this.video);
    }

    setVideoOpacity(opacity) {
        if (this.video) {
            this.video.style.opacity = opacity.toString();
        }
    }

    /**
     * Resize the video element.
     */
    setSize(width, height) {
        if (!this.video) return;
        this.video.width = width;
        this.video.height = height;
        this.video.style.width = `${width}px`;
        this.video.style.height = `${height}px`;
    }

    /**
     * Request camera permission (getUserMedia) and start video stream.
     */
    async startCamera() {
        try {
            const targetWidth = Math.floor(this.video.width / 2);
            const targetHeight = Math.floor(this.video.height / 2);

            const constraints = {
                video: {
                    width: { ideal: targetWidth },
                    height: { ideal: targetHeight }
                }
            };
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.video.srcObject = this.stream;
        } catch (err) {
            console.error('Webcam access failed:', err);
            throw err;
        }
    }

    /**
     * (Debug) Load a local video file.
     */
    async loadVideoFile(filePath) {
        try {
            this.video.src = filePath;
            this.video.loop = true;
            this.video.autoplay = true;
            this.video.muted = true;
        await this.video.play();
        } catch (err) {
            console.error(filePath, 'Video access failed:', err);
            throw err;
        }
    }

    /**
     * Return the video DOM element.
     */
    getElement() {
        return this.video;
    }

    /**
     * Stop the stream and remove the video element from the DOM.
     */
    destroy() {
        console.log("Destroying VideoManager...");

        // 1. Stop camera stream (MediaStream)
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        // 2. Clean up video element
        if (this.video) {
            this.video.pause();
            this.video.srcObject = null;
            this.video.src = "";

            // 3. Remove element from DOM
            if (this.video.parentNode) {
                this.video.parentNode.removeChild(this.video);
            }
            this.video = null;
        }
    }
}

export default new VideoManager(); // instance return single ton
