import WebGL from './modules/WebGL.js';
import VideoManager from './modules/VideoManager.js';

if (!window.isDev) window.isDev = false;

(function main() {
    setupBodyStyles();
    createCameraPermissionUI();
})();

function setupBodyStyles() {
    document.body.classList.add('relative', 'w-full', 'h-full', 'overflow-hidden', 'bg-black', 'm-0', 'p-0');
}

function initWebGL(useWebcam) {
    new WebGL({
        $wrapper: document.body,
        useWebcam: useWebcam
    });

    createOverlayUI();
    setupWebcamToggleEvent();
}

// ─── Permission screen ───

function createCameraPermissionUI() {
    const uiContainer = document.createElement('div');
    uiContainer.id = 'camera-permission-ui';
    uiContainer.className = "absolute inset-0 z-[100] flex items-center justify-center";

    uiContainer.innerHTML = `
        <style>
            #camera-permission-ui {
                background: radial-gradient(ellipse at 30% 50%, rgba(88, 28, 135, 0.15), transparent 60%),
                            radial-gradient(ellipse at 70% 50%, rgba(59, 7, 100, 0.1), transparent 60%),
                            rgba(3, 0, 15, 0.97);
            }
            @keyframes float-in {
                from { opacity: 0; transform: translateY(20px) scale(0.96); }
                to   { opacity: 1; transform: translateY(0) scale(1); }
            }
            .permission-card {
                animation: float-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            @keyframes pulse-ring {
                0%, 100% { box-shadow: 0 0 0 0 rgba(139, 92, 246, 0.3); }
                50% { box-shadow: 0 0 0 12px rgba(139, 92, 246, 0); }
            }
            .icon-ring { animation: pulse-ring 2.5s ease-in-out infinite; }
        </style>
        <div class="permission-card relative flex flex-col items-center gap-8 p-12 max-w-sm w-full bg-white/[0.04] backdrop-blur-2xl border border-white/[0.06] rounded-[2rem] text-center">

            <div class="icon-ring w-16 h-16 bg-violet-500/10 border border-violet-400/20 rounded-2xl flex items-center justify-center">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(196,181,253,0.9)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/>
                    <circle cx="12" cy="13" r="4"/>
                </svg>
            </div>

            <div class="space-y-3">
                <h2 class="text-xl font-semibold text-white/90 tracking-tight">Camera Access</h2>
                <p class="text-white/40 text-sm leading-relaxed max-w-[280px]">
                    Your webcam powers the
                    <span class="text-violet-300/80">fluid simulation</span>
                    background in real time.
                </p>
            </div>

            <div class="w-full space-y-2.5">
                <button id="btn-allow-camera" class="w-full flex items-center justify-center bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium py-3.5 rounded-xl transition-all duration-200 shadow-lg shadow-violet-600/20 hover:shadow-violet-500/30">
                    Enable Camera
                </button>
                <button id="btn-deny-camera" class="w-full flex items-center justify-center text-white/30 hover:text-white/60 text-sm py-3 rounded-xl transition-colors duration-200">
                    Use sample video instead
                </button>
            </div>

            <p class="text-white/20 text-[11px] leading-relaxed">
                Camera feed stays local. Nothing is recorded or sent.
            </p>
        </div>
    `;

    document.body.appendChild(uiContainer);

    document.getElementById('btn-allow-camera').addEventListener('click', () => handlePermissionChoice(true));
    document.getElementById('btn-deny-camera').addEventListener('click', () => handlePermissionChoice(false));
}

function handlePermissionChoice(allowed) {
    const ui = document.getElementById('camera-permission-ui');
    if (ui) {
        ui.style.opacity = '0';
        ui.style.transition = 'opacity 0.4s ease-out';
        setTimeout(() => ui.remove(), 400);
    }
    initWebGL(allowed);
}

// ─── Main overlay (title, controls, QR) ───

function createOverlayUI() {
    if (document.getElementById('overlay-ui')) return;

    const overlay = document.createElement('div');
    overlay.id = 'overlay-ui';
    overlay.className = "absolute inset-0 z-50 pointer-events-none";

    overlay.innerHTML = `
        <style>
            @keyframes fade-up {
                from { opacity: 0; transform: translateY(8px); }
                to   { opacity: 1; transform: translateY(0); }
            }
            .overlay-fade { animation: fade-up 0.8s ease-out forwards; }
            .overlay-fade-delay { animation: fade-up 0.8s 0.2s ease-out both; }
            .overlay-fade-delay2 { animation: fade-up 0.8s 0.4s ease-out both; }
        </style>

        <!-- Top bar -->
        <div class="absolute top-0 left-0 right-0 flex items-start justify-between p-6 md:p-8">

            <!-- Left: title -->
            <div class="overlay-fade flex flex-col gap-1 pointer-events-auto">
                <h1 class="font-dancing text-2xl md:text-3xl text-white/80 leading-none tracking-wide">Flowground</h1>
                <p class="text-[10px] md:text-xs text-white/25 tracking-widest uppercase">Interactive Fluid Simulation</p>
            </div>

            <!-- Right: QR code + handle -->
            <div class="overlay-fade-delay flex flex-col items-center gap-2 pointer-events-auto">
                <a href="https://instagram.com/ellen_in_sf" target="_blank" rel="noopener"
                   class="group flex flex-col items-center gap-1.5 p-2.5 bg-white/[0.04] hover:bg-white/[0.08] backdrop-blur-xl border border-white/[0.06] rounded-2xl transition-all duration-300">
                    <img src="image/ig_qr.png" alt="Instagram QR" class="w-16 h-16 md:w-20 md:h-20 rounded-lg opacity-70 group-hover:opacity-100 transition-opacity" />
                    <span class="text-[10px] text-white/40 group-hover:text-white/70 transition-colors">@ellen_in_sf</span>
                </a>
            </div>
        </div>

        <!-- Bottom bar -->
        <div class="absolute bottom-0 left-0 right-0 flex items-end justify-between p-5 md:p-8">

            <!-- Left: webcam toggle -->
            <div class="overlay-fade-delay2 pointer-events-auto">
                <button id="btn-enable-webcam" class="flex items-center gap-2.5 bg-white/[0.05] hover:bg-white/[0.1] backdrop-blur-xl border border-white/[0.07] text-white/60 hover:text-white/90 text-xs font-medium px-4 py-2.5 rounded-xl transition-all duration-200">
                    <span id="btn-icon" class="text-sm">📷</span>
                    <span id="btn-text">Webcam</span>
                </button>
            </div>

            <!-- Right: minimal credit -->
            <div class="overlay-fade-delay2 pointer-events-auto">
                <p class="text-[10px] text-white/15 tracking-wide">
                    Move your body to interact
                </p>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
}

// ─── Webcam toggle ───

function setupWebcamToggleEvent() {
    const btnToggle = document.getElementById('btn-enable-webcam');
    const btnText = document.getElementById('btn-text');
    const btnIcon = document.getElementById('btn-icon');
    let isWebcamVisible = false;

    if (!btnToggle) return;

    btnToggle.addEventListener('click', () => {
        const video = VideoManager.getElement();
        if (video) {
            isWebcamVisible = !isWebcamVisible;
            video.style.opacity = isWebcamVisible ? '0.3' : '0';
            if (isWebcamVisible) {
                btnText.innerText = "Hide";
                btnIcon.innerText = "👁";
                btnToggle.classList.add('bg-violet-600/20', 'border-violet-400/20');
            } else {
                btnText.innerText = "Webcam";
                btnIcon.innerText = "📷";
                btnToggle.classList.remove('bg-violet-600/20', 'border-violet-400/20');
            }
        } else {
            alert("Camera is not ready. Please try again or check browser permissions.");
        }
    });
}
