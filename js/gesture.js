import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';
import { HAND_CONNECTIONS } from './elements.js';

let gestureRecognizer;
let webcamRunning = false;
let lastVideoTime = -1;
let logFn = console.log; // Will be replaced by main.js via setLogger()

const handCanvas = document.getElementById('hand-canvas');
const ctx = handCanvas.getContext('2d');

// Called by main.js to give us a logger without circular import
export function setLogger(fn) { logFn = fn; }

export async function setupCamera() {
    const video = document.getElementById('webcam');
    
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not available in this browser context (try http:// not file://)');
    }

    try {
        // Use simplest possible constraints to maximise compatibility
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = stream;
        
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Video stream timed out')), 10000);
            video.onloadeddata = () => {
                clearTimeout(timeout);
                video.play();
                resolve(video);
            };
            video.onerror = (err) => {
                clearTimeout(timeout);
                reject(new Error(`Video error: ${err}`));
            };
        });
    } catch (err) {
        if (err.name === 'NotAllowedError') {
            throw new Error('Camera permission denied. Please allow camera access in the browser.');
        }
        throw new Error(`Camera failed: ${err.message}`);
    }
}

export async function initGestureDetection(videoElement, onUpdateCallback) {
    logFn('Loading MediaPipe WASM runtime...', 'info');
    const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm'
    );

    logFn('Downloading gesture AI model (~3MB, first load only)...', 'info');
    gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
            delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 1
    });

    logFn('AI model ready!', 'success');
    webcamRunning = true;
    predictWebcam(videoElement, onUpdateCallback);
}

function drawLandmarksPIP(videoElement, landmarks) {
    const w = handCanvas.width;
    const h = handCanvas.height;
    
    ctx.clearRect(0, 0, w, h);
    // Draw video frame (un-mirrored; CSS transform handles the visual mirror)
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(videoElement, -w, 0, w, h);
    ctx.restore();

    if (!landmarks) return;

    // Skeleton connections — note: draw in mirrored space so they align with video
    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00f3ff';
    ctx.shadowBlur = 4;
    for (const [a, b] of HAND_CONNECTIONS) {
        const lA = landmarks[a];
        const lB = landmarks[b];
        ctx.beginPath();
        ctx.moveTo((1 - lA.x) * w, lA.y * h);
        ctx.lineTo((1 - lB.x) * w, lB.y * h);
        ctx.stroke();
    }

    // Landmark dots
    ctx.shadowBlur = 0;
    for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        const px = (1 - lm.x) * w;
        const py = lm.y * h;
        // Fingertips (4,8,12,16,20) get larger brighter dots
        const isTip = [4, 8, 12, 16, 20].includes(i);
        ctx.beginPath();
        ctx.arc(px, py, isTip ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#ff33cc' : '#ffffff';
        ctx.fill();
    }
}

function predictWebcam(videoElement, onUpdateCallback) {
    if (!webcamRunning) return;

    const nowInMs = Date.now();
    if (videoElement.currentTime !== lastVideoTime && videoElement.readyState >= 2) {
        lastVideoTime = videoElement.currentTime;
        
        const results = gestureRecognizer.recognizeForVideo(videoElement, nowInMs);
        
        let landmarks = null;
        if (results.landmarks && results.landmarks.length > 0) {
            landmarks = results.landmarks[0];
            
            const indexTip = landmarks[8];
            const thumbTip = landmarks[4];

            // Flip X because webcam is mirrored
            const x = 1.0 - indexTip.x;
            const y = indexTip.y;

            // Pinch distance in 3D
            const dx = indexTip.x - thumbTip.x;
            const dy = indexTip.y - thumbTip.y;
            const dz = (indexTip.z || 0) - (thumbTip.z || 0);
            const pinchDist = Math.sqrt(dx*dx + dy*dy + dz*dz);
            const isPinching = pinchDist < 0.05;

            let gesture = 'None';
            if (results.gestures?.length > 0) {
                gesture = results.gestures[0][0].categoryName;
            }

            onUpdateCallback({ x, y, isPinching, gesture, rawLandmarks: landmarks });
        }
        
        drawLandmarksPIP(videoElement, landmarks);
    }

    requestAnimationFrame(() => predictWebcam(videoElement, onUpdateCallback));
}
