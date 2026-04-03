import { initScene, renderScene, updateAtoms, createElementAtom, triggerZoomOut } from './scene.js';
import { initGestureDetection, setupCamera, setLogger } from './gesture.js';
import { setupInteraction, handleGestures } from './interaction.js';
import { ELEMENTS } from './elements.js';

// UI Elements
const logContainer = document.getElementById('system-logs');
const cameraStatus = document.getElementById('camera-status');
const trackingStatus = document.getElementById('tracking-status');
const reticle = document.getElementById('cursor-reticle');
const enableBtn = document.getElementById('enable-camera-btn');
const backBtn = document.getElementById('back-btn');

// Panels
const elementPanel = document.getElementById('element-panel');
const elementGrid = document.getElementById('element-grid');
const gestureList = document.getElementById('gesture-list');
const elementDetail = document.getElementById('element-detail');

// State
let isZoomMode = false;

// --- Logging ---
// Defined early so setLogger can reference it (function declarations are hoisted)
export function logToHUD(message, type = 'info') {
    const p = document.createElement('p');
    p.className = type;
    p.textContent = `> ${message}`;
    logContainer.appendChild(p);
    logContainer.scrollTop = logContainer.scrollHeight;
}

// Wire logger into gesture.js (breaks circular import)
setLogger(logToHUD);

// --- Status indicators ---
export function updateStatus(type, isActive) {
    const el = type === 'camera' ? cameraStatus : trackingStatus;
    if (isActive) {
        el.innerHTML = `<span class="dot green"></span> ${type.toUpperCase()} ONLINE`;
    } else {
        el.innerHTML = `<span class="dot red"></span> ${type.toUpperCase()} OFFLINE`;
    }
}

// --- Element Selector ---
function buildElementSelector() {
    ELEMENTS.forEach(el => {
        const div = document.createElement('div');
        div.className = 'element-card';
        // Pad color hex to 6 digits
        const hex = el.color.toString(16).padStart(6, '0');
        div.innerHTML = `
            <div class="card-symbol" style="color:#${hex}">${el.symbol}</div>
            <div class="card-name">${el.name}</div>
            <div class="card-z">Z: ${el.atomicNumber}</div>
        `;
        div.addEventListener('click', () => selectElement(el, div));
        elementGrid.appendChild(div);
    });

    // Default select first element
    const first = elementGrid.querySelector('.element-card');
    if (first) first.click();
}

function selectElement(elementData, cardElement) {
    document.querySelectorAll('.element-card').forEach(n => n.classList.remove('active'));
    cardElement.classList.add('active');

    logToHUD(`Constructing ${elementData.name}...`);
    createElementAtom(elementData);

    // Fill detail panel
    const hex = elementData.color.toString(16).padStart(6, '0');
    document.getElementById('detail-symbol').textContent = elementData.symbol;
    document.getElementById('detail-symbol').style.color = `#${hex}`;
    document.getElementById('detail-name').textContent = elementData.name;
    document.getElementById('detail-category').textContent = elementData.category;
    document.getElementById('detail-z').textContent = elementData.atomicNumber;
    document.getElementById('detail-mass').textContent = elementData.atomicMass;
    document.getElementById('detail-protons').textContent = elementData.protons;
    document.getElementById('detail-neutrons').textContent = elementData.neutrons;
    document.getElementById('detail-shells').textContent = elementData.shells.join(', ');
}

// --- Zoom Mode ---
export function setZoomMode(active) {
    isZoomMode = active;
    if (active) {
        elementPanel.style.display = 'none';
        gestureList.style.display = 'none';
        elementDetail.style.display = 'block';
        backBtn.style.display = 'block';
        document.getElementById('hud-subtitle').textContent = 'MICROSCOPIC ANALYSIS MODE';
    } else {
        elementPanel.style.display = 'block';
        gestureList.style.display = 'flex';
        elementDetail.style.display = 'none';
        backBtn.style.display = 'none';
        document.getElementById('hud-subtitle').textContent = 'GESTURE RECOGNITION SYSTEM v2.0';
    }
}

// --- Camera Startup ---
async function startSystem() {
    enableBtn.disabled = true;
    enableBtn.textContent = 'INITIALIZING...';
    
    try {
        logToHUD('Requesting camera access...');
        const video = await setupCamera();
        updateStatus('camera', true);
        logToHUD('Camera ready!', 'success');

        logToHUD('Loading AI model (may take 5-15s)...');
        await initGestureDetection(video, onGestureUpdate);
        updateStatus('tracking', true);
        logToHUD('Gesture tracking active!', 'success');
        
        enableBtn.style.display = 'none';

    } catch (error) {
        logToHUD(`ERROR: ${error.message}`, 'error');
        enableBtn.disabled = false;
        enableBtn.textContent = 'RETRY';
        updateStatus('camera', false);
    }
}

// --- Init ---
buildElementSelector();
initScene();
logToHUD('3D engine ready.');
setupInteraction();

function animate() {
    requestAnimationFrame(animate);
    updateAtoms();
    renderScene();
}
animate();

// --- Events ---
enableBtn.addEventListener('click', startSystem);
backBtn.addEventListener('click', () => {
    triggerZoomOut();
    setZoomMode(false);
});

function onGestureUpdate(gestureData) {
    handleGestures(gestureData, isZoomMode);
}

// --- Reticle ---
export function updateReticle(x, y, isPinching, isHovering) {
    reticle.style.display = 'block';
    reticle.style.left = `${x * window.innerWidth}px`;
    reticle.style.top = `${y * window.innerHeight}px`;
    
    if (isPinching) {
        reticle.className = 'reticle pinching';
    } else if (isHovering) {
        reticle.className = 'reticle hovering';
    } else {
        reticle.className = 'reticle';
    }
}
