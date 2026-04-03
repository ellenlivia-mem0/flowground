import * as dat from "dat.gui";

export default class Controls {
    constructor(params) {
        this.params = params;
        this.init();
    }

    /**
     * Inserts CSS into <head> that overrides the default styles of dat.GUI.
     * (Dark theme example)
     */
    applyCustomStyles() {
        // Check if a style tag with this ID already exists.
        if (document.getElementById('dat-gui-custom-styles')) {
            return;
        }

        const css = `
            .dg {
                text-shadow: none !important;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            }
            .dg.main {
                background-color: rgba(10, 5, 25, 0.85) !important;
                border: 1px solid rgba(139, 92, 246, 0.15);
                backdrop-filter: blur(12px);
                border-radius: 12px;
                overflow: hidden;
            }
            .dg.main .close-button {
                background-color: rgba(139, 92, 246, 0.3) !important;
                color: rgba(255,255,255,0.7) !important;
            }
            .dg .cr.title {
                background: rgba(139, 92, 246, 0.15) !important;
                border-bottom: 1px solid rgba(139, 92, 246, 0.1);
                color: rgba(255,255,255,0.8);
                text-shadow: none !important;
            }
            .dg.main.closed li.title {
                background: rgba(139, 92, 246, 0.2) !important;
                color: rgba(255,255,255,0.7) !important;
            }
            .dg li:not(.folder) {
                background: rgba(15, 10, 30, 0.6) !important;
                border-bottom: 1px solid rgba(255,255,255,0.04);
            }
            .dg li .property-name {
                color: rgba(255,255,255,0.5);
            }
            .dg li .c .slider {
                background: rgba(255,255,255,0.08);
            }
            .dg li .c .slider .slider-fg {
                background: rgba(139, 92, 246, 0.7);
            }
            .dg li .c input[type=text] {
                background: rgba(255,255,255,0.06);
                color: rgba(255,255,255,0.8);
                border: 1px solid rgba(255,255,255,0.08);
            }
            .dg li .c input[type=checkbox] + .checkmark {
                background: rgba(255,255,255,0.08);
            }
            .dg li .c input[type=checkbox]:checked + .checkmark {
                background: rgba(139, 92, 246, 0.7);
            }
            .dg .c select,
            .dg .c .button {
                color: rgba(255,255,255,0.7);
                background: rgba(255,255,255,0.06);
            }
        `;

        // Create a <style> element
        const styleElement = document.createElement('style');
        styleElement.type = 'text/css';
        styleElement.id = 'dat-gui-custom-styles'; // ID to prevent duplicate insertion

        // Add CSS rules
        if (styleElement.styleSheet) {
            // IE
            styleElement.styleSheet.cssText = css;
        } else {
            // Modern browsers
            styleElement.appendChild(document.createTextNode(css));
        }

        // Append the style tag to <head>
        document.head.appendChild(styleElement);
    }

    init() {
        this.gui = new dat.GUI({ width: 260 });

        const guiElement = this.gui.domElement;
        guiElement.style.position = 'fixed';
        guiElement.style.bottom = '80px';
        guiElement.style.right = '20px';
        guiElement.style.top = 'auto';
        guiElement.style.left = 'auto';
        guiElement.style.zIndex = '40';

        this.applyCustomStyles();

        this.gui.add(this.params, "isMouse");
        this.gui.add(this.params, "osc_strength", 0.001, 0.1);
        this.gui.add(this.params, "n_strength", 0.001, 0.5);
        this.gui.add(this.params, "buoyancy", 0.001, 0.3);
        this.gui.add(this.params, "mouse_force", 5, 60);
        this.gui.add(this.params, "cursor_size", 30, 120);
        this.gui.add(this.params, "isViscous");
        this.gui.add(this.params, "viscous", 0, 280);
        this.gui.add(this.params, "iterations_viscous", 1, 32);
        this.gui.add(this.params, "iterations_poisson", 1, 32);
        this.gui.add(this.params, "dt", 1 / 100, 1 / 30);
        this.gui.add(this.params, 'BFECC');
        this.gui.close();
    }
    destroy() {
        if (this.gui) {
            this.gui.destroy();
            this.gui = null; // Remove the reference to aid garbage collection
        }
    }
}