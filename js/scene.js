import * as THREE from 'three';

let scene, camera, renderer;
let activeAtom = null;
let particlesMesh;

// Zoom Animation State
let targetZoomPosition = new THREE.Vector3();
let targetZoomLookAt = new THREE.Vector3();
let isZooming = false;
let zoomProgress = 0;
const originalCameraZ = 30;

export function initScene() {
    const container = document.getElementById('scene-container');

    // Setup Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x070b14, 0.002);

    // Setup Camera
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = originalCameraZ;

    // Setup Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x000000, 0); 
    container.appendChild(renderer.domElement);

    // Add Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x00f3ff, 2, 100);
    pointLight.position.set(0, 0, 10);
    scene.add(pointLight);

    const pointLight2 = new THREE.PointLight(0xffaa00, 1, 100);
    pointLight2.position.set(-10, 10, -10);
    scene.add(pointLight2);

    // Add Particles Background
    createParticles();

    // Handle Resize
    window.addEventListener('resize', onWindowResize);
}

function createParticles() {
    const particlesGeometry = new THREE.BufferGeometry();
    const particlesCount = 2000;
    const posArray = new Float32Array(particlesCount * 3);

    for (let i = 0; i < particlesCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 120;
    }

    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));

    const particlesMaterial = new THREE.PointsMaterial({
        size: 0.06,
        color: 0x00f3ff,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
    });

    particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particlesMesh);
}

// Spawns a scientifically accurate (mostly) atom based on element data
export function createElementAtom(elementData) {
    if (activeAtom) {
        scene.remove(activeAtom);
    }

    activeAtom = new THREE.Group();
    activeAtom.position.set(0, 0, 0);
    activeAtom.userData = { 
        isInteractable: true, 
        isGrabbed: false,
        elementCode: elementData.symbol
    };

    // 1. Build Nucleus (cluster of protons and neutrons)
    const nucleusGroup = new THREE.Group();
    activeAtom.userData.nucleusGroup = nucleusGroup;
    
    // We downscale massive nuclei so they don't block everything
    const displayProtons = Math.min(elementData.protons, 40);
    const displayNeutrons = Math.min(elementData.neutrons, 40);
    
    const protonGeom = new THREE.SphereGeometry(0.15, 16, 16);
    const protonMat = new THREE.MeshPhysicalMaterial({ color: 0xff3366, emissive: 0xff3366, emissiveIntensity: 0.5 });
    
    const neutronGeom = new THREE.SphereGeometry(0.15, 16, 16);
    const neutronMat = new THREE.MeshPhysicalMaterial({ color: 0xa0aec0, roughness: 0.8 });

    // Pack particles in a sphere
    for(let i=0; i<displayProtons; i++) {
        const p = new THREE.Mesh(protonGeom, protonMat);
        const radius = Math.random() * 0.8 * Math.pow(displayProtons, 0.33);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        p.position.set(radius * Math.sin(phi) * Math.cos(theta), radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi));
        nucleusGroup.add(p);
    }
    for(let i=0; i<displayNeutrons; i++) {
        const n = new THREE.Mesh(neutronGeom, neutronMat);
        const radius = Math.random() * 0.8 * Math.pow(displayProtons, 0.33);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        n.position.set(radius * Math.sin(phi) * Math.cos(theta), radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi));
        nucleusGroup.add(n);
    }

    // Wrap nucleus in a glowing shield for raycast selection mapping
    const coreGeometry = new THREE.SphereGeometry(Math.max(1.5, Math.pow(displayProtons, 0.33)), 32, 32);
    const coreMaterial = new THREE.MeshPhysicalMaterial({
        color: elementData.color,
        emissive: elementData.color,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.2, // very faint, we want to see nucleus
        wireframe: true
    });
    const core = new THREE.Mesh(coreGeometry, coreMaterial);
    nucleusGroup.add(core);

    activeAtom.add(nucleusGroup);
    activeAtom.userData.coreMesh = core; 

    // 2. Build Electron Shells
    const shellGroups = [];
    const electrons = [];
    const shellBaseRadius = 3.0;

    elementData.shells.forEach((electronCount, shellIndex) => {
        const shellRadius = shellBaseRadius + (shellIndex * 1.5);
        const shellGroup = new THREE.Group();

        // Orbit Line
        const ringMaterial = new THREE.MeshBasicMaterial({ color: elementData.color, side: THREE.DoubleSide, transparent: true, opacity: 0.2 });
        const orbit = new THREE.Mesh(new THREE.TorusGeometry(shellRadius, 0.02, 16, 100), ringMaterial);
        
        // Random tilt for the shell
        orbit.rotation.x = Math.random() * Math.PI;
        orbit.rotation.y = Math.random() * Math.PI;
        shellGroup.add(orbit);

        // Electrons in this shell
        const electronGeom = new THREE.SphereGeometry(0.2, 16, 16);
        const electronMat = new THREE.MeshBasicMaterial({ color: 0x00efff });
        
        for(let e=0; e<electronCount; e++) {
            const electron = new THREE.Mesh(electronGeom, electronMat);
            // Starting angle
            const angle = (e / electronCount) * Math.PI * 2;
            electron.position.set(Math.cos(angle) * shellRadius, Math.sin(angle) * shellRadius, 0);
            orbit.add(electron);
            
            // Save reference to animate it around the orbit ring later
            electrons.push({
                mesh: electron,
                shellRadius: shellRadius,
                speed: 1.0 / shellRadius, // Outer shells rotate slightly slower
                startAngle: angle
            });
        }

        activeAtom.add(shellGroup);
        shellGroups.push(shellGroup);
    });

    activeAtom.userData.electronsAnim = electrons;
    activeAtom.userData.shellGroups = shellGroups;

    scene.add(activeAtom);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

export function updateAtoms() {
    const time = Date.now() * 0.001;

    // Background rotation
    if (particlesMesh) {
        particlesMesh.rotation.y = time * 0.05;
    }

    if (activeAtom) {
        // Idle bobbing if not grabbed (no auto-spin — hand controls rotation)
        if (!activeAtom.userData.isGrabbed && !isZooming) {
            activeAtom.position.y = Math.sin(time) * 0.3;
        }

        // Animate Electrons around their rings
        if (activeAtom.userData.electronsAnim) {
            activeAtom.userData.electronsAnim.forEach((item) => {
                const currentAngle = item.startAngle + (time * item.speed * 2.0);
                item.mesh.position.x = Math.cos(currentAngle) * item.shellRadius;
                item.mesh.position.y = Math.sin(currentAngle) * item.shellRadius;
            });
        }
    }

    // Handle Zoom Animation
    if (isZooming) {
        zoomProgress += 0.02; // speed
        if(zoomProgress > 1.0) zoomProgress = 1.0;
        
        // Easing function (easeInOutCubic)
        const t = zoomProgress < 0.5 ? 4 * zoomProgress * zoomProgress * zoomProgress : 1 - Math.pow(-2 * zoomProgress + 2, 3) / 2;

        camera.position.lerp(targetZoomPosition, t);
        // We ensure camera looks at the atom center
        if (activeAtom) {
            camera.lookAt(activeAtom.position);
        }
    }
}

export function triggerZoomIn() {
    if (!activeAtom) return;
    
    // Zoom in very close to see the nucleus and inner shells
    targetZoomPosition.copy(activeAtom.position);
    targetZoomPosition.z += 5; // offset
    
    zoomProgress = 0;
    isZooming = true;
}

export function triggerZoomOut() {
    targetZoomPosition.set(0, 0, originalCameraZ);
    zoomProgress = 0;
    isZooming = true;
}

export function renderScene() {
    renderer.render(scene, camera);
}

export function getSceneCamera() {
    return camera;
}

export function getInteractableObjects() {
    return activeAtom ? [activeAtom] : [];
}

export function getActiveAtom() {
    return activeAtom;
}
