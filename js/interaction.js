import * as THREE from 'three';
import { getSceneCamera, getInteractableObjects, triggerZoomIn, triggerZoomOut, getActiveAtom } from './scene.js';
import { updateReticle, setZoomMode, logToHUD } from './main.js';

let raycaster, pointer;
let hoveredObject = null;
let grabbedObject = null;
let dragPlane;
let dragOffset = new THREE.Vector3();

// Smoothing variables
let smoothedX = 0.5;
let smoothedY = 0.5;
const smoothingFactor = 0.3;

// Rotation tracking — previous hand position to compute delta
let prevSmoothedX = 0.5;
let prevSmoothedY = 0.5;
const ROT_SENSITIVITY = 6.0; // Higher = faster rotation

// Debounce for gestures to prevent flickers
let lastGestureTime = 0;
const GESTURE_COOLDOWN = 1000; // ms

export function setupInteraction() {
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
}

export function handleGestures(gestureData, isZoomMode) {
    const { x, y, isPinching, gesture } = gestureData;

    const prevX = smoothedX;
    const prevY = smoothedY;

    smoothedX += (x - smoothedX) * smoothingFactor;
    smoothedY += (y - smoothedY) * smoothingFactor;

    const deltaX = smoothedX - prevX;
    const deltaY = smoothedY - prevY;

    pointer.x = (smoothedX * 2) - 1;
    pointer.y = -(smoothedY * 2) + 1;

    const camera = getSceneCamera();
    raycaster.setFromCamera(pointer, camera);

    // Update UI reticle with hovering state
    updateReticle(smoothedX, smoothedY, isPinching, hoveredObject !== null);

    // If we are currently IN ZOOM MODE completely different logic
    if (isZoomMode) {
        // Minor look-around effect based on hand position
        const atom = getActiveAtom();
        if (atom) {
            // Very subtle camera shift to "look around" inside the atom
            camera.position.x += (pointer.x * 2 - camera.position.x) * 0.05;
            camera.position.y += (pointer.y * 2 - camera.position.y) * 0.05;
            camera.lookAt(atom.position);
        }

        // Exit Zoom Condition
        if (gesture === 'Open_Palm' || gesture === 'ILoveYou') { // MediaPipe sometimes gets confused
            const now = Date.now();
            if (now - lastGestureTime > GESTURE_COOLDOWN) {
                lastGestureTime = now;
                logToHUD("Exit zoom requested via Open Palm gesture.");
                triggerZoomOut();
                setZoomMode(false);
            }
        }
        return;
    }

    // --- STANDARD OVERVIEW MODE LOGIC ---

    // ✋ HAND ROTATION: when not grabbing/pinching, move hand to spin atom
    if (!grabbedObject && !isPinching && gesture !== 'Closed_Fist') {
        const atom = getActiveAtom();
        if (atom && !atom.userData.isGrabbed) {
            atom.rotation.y += deltaX * ROT_SENSITIVITY;
            atom.rotation.x += deltaY * ROT_SENSITIVITY;
        }
    }

    // Action 1: Fist Gesture triggers Zoom (if hovering or holding something)
    if (gesture === 'Closed_Fist') {
        if (hoveredObject || grabbedObject) {
            const now = Date.now();
            if (now - lastGestureTime > GESTURE_COOLDOWN) {
                lastGestureTime = now;
                logToHUD("Zoom initiated via Closed Fist gesture.");
                
                // Drop if grabbed
                if (grabbedObject) releaseObject();
                // Clear hover effect
                if (hoveredObject) setHoverEffect(hoveredObject, false);
                
                triggerZoomIn();
                setZoomMode(true);
            }
        }
    }

    if (grabbedObject) {
        if (isPinching) {
            handleDrag(camera);
        } else {
            releaseObject();
        }
    } else {
        const objects = getInteractableObjects();
        let allChildren = [];
        objects.forEach(obj => {
            if (obj.userData.coreMesh) allChildren.push(obj.userData.coreMesh);
        });

        const intersects = raycaster.intersectObjects(allChildren, false);

        if (intersects.length > 0) {
            const hitMesh = intersects[0].object;
            const parentGroup = hitMesh.parent.parent; // hitMesh -> nucleusGroup -> activeAtom

            if (hoveredObject !== parentGroup) {
                if (hoveredObject) setHoverEffect(hoveredObject, false);
                hoveredObject = parentGroup;
                setHoverEffect(hoveredObject, true);
            }

            if (isPinching) {
                grabObject(parentGroup, intersects[0].point, camera);
            }
        } else {
            if (hoveredObject) {
                setHoverEffect(hoveredObject, false);
                hoveredObject = null;
            }
        }
    }
}

function setHoverEffect(objectGroup, isHovered) {
    const core = objectGroup.userData.coreMesh;
    if (!core) return;

    if (isHovered) {
        // Neon Purple highlight indicating hover
        core.material.color.setHex(0xff33cc);
        core.material.emissive.setHex(0xff33cc);
        objectGroup.userData.nucleusGroup.scale.set(1.1, 1.1, 1.1);
    } else {
        // Revert to element color
        const baseColor = parseInt(core.material.userData.originalColor || "0x00f3ff", 16); 
        // Note: we just reset the emissive to the underlying material color (lazy fallback to cyan if we didn't store it)
        core.material.color.setHex(0x00f3ff); 
        core.material.emissive.setHex(0x00f3ff);
        objectGroup.userData.nucleusGroup.scale.set(1, 1, 1);
    }
}

function grabObject(objectGroup, intersectionPoint, camera) {
    grabbedObject = objectGroup;
    grabbedObject.userData.isGrabbed = true;
    
    dragPlane.setFromNormalAndCoplanarPoint(
        camera.getWorldDirection(dragPlane.normal),
        intersectionPoint
    );

    const pickPoint = new THREE.Vector3();
    raycaster.ray.intersectPlane(dragPlane, pickPoint);
    dragOffset.copy(pickPoint).sub(grabbedObject.position);

    const core = objectGroup.userData.coreMesh;
    core.material.color.setHex(0xffaa00);
    core.material.emissive.setHex(0xffaa00);
}

function handleDrag(camera) {
    if (!grabbedObject) return;

    const dragPoint = new THREE.Vector3();
    raycaster.ray.intersectPlane(dragPlane, dragPoint);
    
    if (dragPoint) {
        grabbedObject.position.copy(dragPoint.sub(dragOffset));
    }
}

function releaseObject() {
    if (!grabbedObject) return;
    
    grabbedObject.userData.isGrabbed = false;
    setHoverEffect(grabbedObject, false);
    grabbedObject = null;
}
