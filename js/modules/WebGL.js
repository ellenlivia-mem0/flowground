import Common from "./Common";
import Output from "./Output";
import Mouse from "./Mouse";
import Tracking from "./Tracking";
import VideoManager from "./VideoManager";
import CanvasManager from "./CanvasManager";

export default class Webgl {
    constructor(props) {
        this.props = props;
        this.useWebcam = props.useWebcam;
        this._destroyed = false;
        this.animationFrameId = null;

        this.setupOptions();
        this.initManagers();

        this.bindEvents();

        // Start async initialization
        this.init().then(() => {
            if (!this._destroyed) {
                this.loop();
            }
        });
    }

    setupOptions() {
        this.options = {
            isMultiPerson: true,
        };
    }

    initManagers() {
        Common.init();
        VideoManager.init(this.props.$wrapper, Common.width, Common.height);
        CanvasManager.init(this.props.$wrapper, Common.width, Common.height);
    }

    bindEvents() {
        this.resizeHandler = this.resize.bind(this);
        window.addEventListener("resize", this.resizeHandler);
    }

    /**
     * Main async initialization
     */
    async init() {
        this.setupDOM();
        await this.setupVideo();

        Mouse.init();

        await this.setupTracker();
        this.setupOutput();
    }

    setupDOM() {
        this.props.$wrapper.prepend(Common.renderer.domElement);

        this.stats = new Stats();
        this.stats.dom.style.position = 'fixed';
        this.stats.dom.style.top = 'auto';
        this.stats.dom.style.left = 'auto';
        this.stats.dom.style.bottom = '20px';
        this.stats.dom.style.right = '20px';
        this.stats.dom.style.zIndex = '35';
        this.stats.dom.style.opacity = '0.5';
        this.stats.dom.style.transform = 'scale(0.8)';
        this.stats.dom.style.transformOrigin = 'bottom right';
        document.body.appendChild(this.stats.dom);

        console.log("PUBLIC_URL:", process.env.PUBLIC_URL);
    }

    /**
     * Load video resources
     */
    async setupVideo() {
        const videoPath = `${process.env.PUBLIC_URL}videos/hiphop.mp4`;

        if (this.useWebcam) {
            try {
                await VideoManager.startCamera();
            } catch (error) {
                console.warn("Webcam failed to start, falling back to default video.", error);
                alert("Could not start webcam. Running with default video instead.");
                await VideoManager.loadVideoFile(videoPath);
            }
        } else {
            await VideoManager.loadVideoFile(videoPath);
        }
    }

    async setupTracker() {
        if (this.options.isMultiPerson) {
            console.log("Initializing Multi-person Tracker");
            this.activeTracker = Tracking;
        } else {
            // Use BodyTracking module if available (currently Fallback)
            // console.log("Initializing Single-person Tracker");
            // this.activeTracker = BodyTracking;
            this.activeTracker = Tracking;
        }

        await this.activeTracker.init(VideoManager.getElement());
    }

    /**
     * Set up simulation output
     */
    setupOutput() {
        this.output = new Output({
            activeTracker: this.activeTracker,
            options: this.options
        });
    }

    /**
     * Handle resize
     */
    resize() {
        if (this._destroyed) return;

        Common.resize();
        if (this.output) this.output.resize();

        VideoManager.setSize(Common.width, Common.height);
        CanvasManager.setSize(Common.width, Common.height);
    }

    /**
     * Rendering logic
     */
    render() {
        if (this._destroyed) return;

        Mouse.update();

        // Update active tracker
        if (this.activeTracker) {
            this.activeTracker.update();
        }

        Common.update();
        this.output.update();

        // Landmark debug drawing
        const landmarks = this.activeTracker ? (this.activeTracker.getLandmarks ? this.activeTracker.getLandmarks() : this.activeTracker.landmarks) : [];
        if (landmarks && landmarks.length > 0) {
            CanvasManager.drawLine(VideoManager.getElement(), landmarks);
        }
    }

    /**
     * Animation loop
     */
    loop() {
        if (this._destroyed) return;

        if (this.stats) this.stats.begin();
        this.render();
        if (this.stats) this.stats.end();
        this.animationFrameId = requestAnimationFrame(this.loop.bind(this));
    }

    /**
     * Clean up all WebGL instance resources
     */
    destroy() {
        if (this._destroyed) {
            console.warn("WebGL already destroyed.");
            return;
        }
        console.log("Cleaning up WebGL instance...");

        try {
            // 1. Stop animation loop
            if (this.animationFrameId) {
                cancelAnimationFrame(this.animationFrameId);
                this.animationFrameId = null;
            }

            // 2. Remove event listeners
            window.removeEventListener("resize", this.resizeHandler);

            // 3. Remove Stats.js DOM element
            if (this.stats && this.stats.dom.parentNode) {
                this.stats.dom.parentNode.removeChild(this.stats.dom);
            }

            // 4. Clean up Output (Simulation)
            if (this.output && this.output.destroy) {
                this.output.destroy();
            }

            // 5. Clean up VideoManager
            VideoManager.destroy();

            // 6. Clean up Tracker
            if (this.activeTracker && this.activeTracker.destroy) {
                this.activeTracker.destroy();
            }

            // 7. Remove renderer DOM element
            if (Common.renderer.domElement.parentNode) {
                Common.renderer.domElement.parentNode.removeChild(Common.renderer.domElement);
            }

        } catch (e) {
            console.error("Error releasing WebGL resources:", e);
        } finally {
            // 8. Release references
            this.output = null;
            this.activeTracker = null;
            this.stats = null;
            this.props = null; // Release $wrapper reference
            this._destroyed = true;
        }
    }
}