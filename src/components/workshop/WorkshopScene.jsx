import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, Color, PCFShadowMap, PMREMGenerator, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import WorldSigns from './WorldSigns';
import WorldReader, { readerPosition } from './WorldReader';
import { categories } from './categories';

const initialPosition = new Vector3(9, 10.8, 18);
const initialTarget = new Vector3(0, 1.25, -0.5);
const categoryIds = new Set(categories.map(category => category.id));
const dracoDecoder = new DRACOLoader().setDecoderPath('/assets/workshop/draco/').setWorkerLimit(2);
const configureLoader = loader => loader.setDRACOLoader(dracoDecoder);

function interactionFor(object) {
    let current = object;
    while (current) {
        if (current.userData.projectId) return { projectId: current.userData.projectId };
        if (categoryIds.has(current.userData.section)) return { categoryId: current.userData.section };
        current = current.parent;
    }
    // Supports the editable source before project extras have been exported.
    const name = object.name.toLowerCase();
    if (/pigeon/.test(name)) return { projectId: 'pigeon-post' };
    if (/bike.computer|velox/.test(name)) return { projectId: 'velox' };
    if (/focuscalc/.test(name)) return { projectId: 'focuscalc' };
    if (/monitor.platformer/.test(name)) return { projectId: 'platformer' };
    if (/notebook/.test(name)) return { projectId: 'memory-assistant' };
    if (/know.athens/.test(name)) return { projectId: 'know-athens' };
    if (/hoodie|sweatshirt/.test(name)) return { projectId: 'embroidered-sweatshirt' };
    if (/towel/.test(name)) return { projectId: 'embroidered-kitchen-towels' };
    if (/mallet/.test(name)) return { projectId: 'wooden-mallet' };
    if (/table.model/.test(name)) return { projectId: 'woodworking-table' };
    return null;
}

function WorkshopModel({ onReady, onProject, onCategory, onDismiss, focusedTarget }) {
    const { scene } = useLoader(GLTFLoader, '/assets/workshop/workshop.glb', configureLoader);
    const { gl, invalidate } = useThree();
    const [hoveredObject, setHoveredObject] = useState(null);
    const materials = useRef([]);

    useEffect(() => {
        const clones = [];
        scene.traverse(object => {
            if (!object.isMesh) return;
            object.castShadow = true;
            object.receiveShadow = true;
            const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
            sourceMaterials.forEach(material => {
                if (material.alphaTest > 0 && !material.transparent && !material.alphaToCoverage) {
                    material.alphaToCoverage = true;
                    material.needsUpdate = true;
                }
            });
            const interaction = interactionFor(object);
            if (!interaction) return;
            const original = object.material;
            const next = Array.isArray(original) ? original.map(material => material.clone()) : original.clone();
            object.material = next;
            const list = Array.isArray(next) ? next : [next];
            list.forEach(material => {
                if (material.emissive) clones.push({ object, material, original, emissive: material.emissive.clone(), intensity: material.emissiveIntensity });
            });
        });
        materials.current = clones;
        onReady();
        return () => {
            clones.forEach(({ object, material, original }) => { object.material = original; material.dispose(); });
            materials.current = [];
        };
    }, [scene, onReady]);

    useEffect(() => {
        const warm = new Color('#e8d39b');
        materials.current.forEach(({ object, material, emissive, intensity }) => {
            const interaction = interactionFor(object);
            const isFocused = interaction?.projectId === focusedTarget || interaction?.categoryId === focusedTarget;
            if (object === hoveredObject || isFocused) {
                material.emissive.copy(warm);
                material.emissiveIntensity = 0.12;
            } else {
                material.emissive.copy(emissive);
                material.emissiveIntensity = intensity;
            }
        });
        invalidate();
    }, [focusedTarget, hoveredObject, invalidate, scene]);

    return (
        <primitive
            object={scene}
            dispose={null}
            onPointerOver={event => {
                if (!interactionFor(event.object)) return;
                event.stopPropagation();
                setHoveredObject(event.object);
                gl.domElement.style.cursor = 'pointer';
            }}
            onPointerOut={() => { setHoveredObject(null); gl.domElement.style.cursor = 'grab'; }}
            onClick={event => {
                if (event.delta >= 6) return;
                event.stopPropagation();
                const interaction = interactionFor(event.object);
                if (interaction?.projectId) onProject(interaction.projectId);
                else if (interaction?.categoryId) onCategory(interaction.categoryId);
                else onDismiss();
            }}
        />
    );
}

function CameraRig({ readerSize, selection, reducedMotion }) {
    const { camera, gl, size, invalidate } = useThree();
    const controlsRef = useRef();
    const savedView = useRef(null);
    const journey = useRef(null);
    const selectionKey = selection ? `${selection.categoryId || ''}:${selection.projectId || ''}` : '';

    useEffect(() => {
        const controls = new OrbitControls(camera, gl.domElement);
        controls.target.copy(initialTarget);
        camera.lookAt(initialTarget);
        controls.enablePan = false;
        controls.enableZoom = true;
        controls.enableDamping = !reducedMotion;
        controls.dampingFactor = 0.09;
        controls.rotateSpeed = 0.5;
        controls.zoomSpeed = 0.65;
        controls.minPolarAngle = 0.25;
        controls.maxPolarAngle = Math.PI / 2.12;
        controls.addEventListener('change', invalidate);
        const interrupt = () => { journey.current = null; };
        controls.addEventListener('start', interrupt);
        controlsRef.current = controls;
        controls.update();
        return () => {
            controls.removeEventListener('change', invalidate);
            controls.removeEventListener('start', interrupt);
            controls.dispose();
        };
    }, [camera, gl, invalidate, reducedMotion]);

    useEffect(() => {
        const controls = controlsRef.current;
        if (!controls) return;
        const baseZoom = Math.min(size.width / 18.5, size.height / 11.5);
        controls.minZoom = baseZoom * 0.6;
        controls.maxZoom = baseZoom * 5;
        if (!savedView.current) camera.zoom = baseZoom;
        camera.updateProjectionMatrix();
        invalidate();
    }, [camera, invalidate, size.width, size.height]);

    useEffect(() => {
        const controls = controlsRef.current;
        if (!controls) return;
        if (selectionKey && !readerSize) return;
        let destination;
        if (selectionKey) {
            if (!savedView.current) savedView.current = { position: camera.position.clone(), target: controls.target.clone(), zoom: camera.zoom };
            const target = new Vector3(...readerPosition);
            destination = {
                target,
                position: camera.position.clone().add(target.clone().sub(controls.target)),
                zoom: Math.min(size.width / (readerSize.width * 1.16), size.height / (readerSize.height * 1.12)),
            };
        } else if (savedView.current) {
            destination = savedView.current;
            savedView.current = null;
        } else return;
        journey.current = {
            from: { position: camera.position.clone(), target: controls.target.clone(), zoom: camera.zoom },
            to: destination,
            start: performance.now(),
            duration: reducedMotion ? 0 : 380,
        };
        invalidate();
    }, [camera, invalidate, readerSize, reducedMotion, selectionKey, size.width, size.height]);

    useFrame(() => {
        const controls = controlsRef.current;
        const movement = journey.current;
        if (movement && controls) {
            const time = movement.duration ? Math.min(1, (performance.now() - movement.start) / movement.duration) : 1;
            const blend = 1 - Math.pow(1 - time, 3);
            camera.position.lerpVectors(movement.from.position, movement.to.position, blend);
            controls.target.lerpVectors(movement.from.target, movement.to.target, blend);
            camera.zoom = movement.from.zoom + (movement.to.zoom - movement.from.zoom) * blend;
            camera.updateProjectionMatrix();
            if (time === 1) journey.current = null;
            else invalidate();
        }
        controls?.update();
    });
    return null;
}

function ContactLighting() {
    const { gl, scene, camera, size } = useThree();
    const composer = useRef();
    const aoPass = useRef();
    useEffect(() => {
        const next = new EffectComposer(gl);
        const ao = new SSAOPass(scene, camera, 512, 512, 16);
        ao.ssaoMaterial.defines.PERSPECTIVE_CAMERA = camera.isPerspectiveCamera ? 1 : 0;
        ao.depthRenderMaterial.defines.PERSPECTIVE_CAMERA = camera.isPerspectiveCamera ? 1 : 0;
        ao.kernelRadius = 0.65;
        ao.minDistance = 0.003;
        ao.maxDistance = 0.13;
        // The normal override cannot reproduce foliage alpha masks. Leave cutout
        // cards out of AO so their invisible corners cannot darken the forest.
        const overrideVisibility = ao._overrideVisibility.bind(ao);
        ao._overrideVisibility = () => {
            overrideVisibility();
            scene.traverse(object => {
                if (!object.isMesh || !object.visible) return;
                const list = Array.isArray(object.material) ? object.material : [object.material];
                if (list.some(material => material.alphaTest > 0)) {
                    object.visible = false;
                    ao._visibilityCache.push(object);
                }
            });
        };
        next.addPass(new RenderPass(scene, camera));
        next.addPass(ao);
        next.addPass(new OutputPass());
        composer.current = next;
        aoPass.current = ao;
        return () => { next.passes.forEach(pass => pass.dispose()); next.dispose(); composer.current = null; };
    }, [camera, gl, scene]);
    useEffect(() => {
        const current = composer.current;
        if (!current) return;
        const samples = Math.min(gl.capabilities.maxSamples, size.width > 760 ? 4 : 2);
        [current.renderTarget1, current.renderTarget2].forEach(target => {
            if (target.samples !== samples) { target.samples = samples; target.dispose(); }
        });
        current.setPixelRatio(Math.min(gl.getPixelRatio(), 1.5));
        current.setSize(size.width, size.height);
    }, [gl, size.width, size.height]);
    useFrame((state, delta) => {
        if (aoPass.current) {
            aoPass.current.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
            aoPass.current.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
        }
        composer.current?.render(delta);
    }, 1);
    return null;
}

function SceneContents({ selection, focusedTarget, onProject, onCategory, onHome, onDismiss, onReady, onError, reducedMotion }) {
    const { gl, scene, invalidate, size } = useThree();
    const [readerSize, setReaderSize] = useState(null);
    const onSize = useCallback(next => setReaderSize(previous => previous?.width === next.width && previous?.height === next.height ? previous : next), []);

    useEffect(() => {
        const room = new RoomEnvironment();
        const generator = new PMREMGenerator(gl);
        const environment = generator.fromScene(room, 0.04);
        scene.environment = environment.texture;
        scene.environmentIntensity = 0.25;
        room.dispose();
        generator.dispose();
        invalidate();
        return () => { scene.environment = null; environment.dispose(); };
    }, [gl, invalidate, scene]);

    useEffect(() => {
        const canvas = gl.domElement;
        canvas.style.cursor = 'grab';
        const handleContextLost = event => { event.preventDefault(); onError(); };
        canvas.addEventListener('webglcontextlost', handleContextLost);
        return () => canvas.removeEventListener('webglcontextlost', handleContextLost);
    }, [gl, onError]);

    return (
        <>
            <color attach="background" args={['#849b9c']} />
            <fog attach="fog" args={['#849b9c', 24, 65]} />
            <ambientLight intensity={0.15} color="#fff1d9" />
            <hemisphereLight intensity={0.45} color="#e4eceb" groundColor="#66734b" />
            <directionalLight
                castShadow position={[-4, 12, 6]} intensity={1.7} color="#ffedcf"
                shadow-mapSize={size.width > 760 ? [4096, 4096] : [2048, 2048]} shadow-radius={4} shadow-camera-left={-14} shadow-camera-right={14}
                shadow-camera-top={13} shadow-camera-bottom={-13} shadow-camera-near={0.5}
                shadow-camera-far={45} shadow-bias={-0.00015} shadow-normalBias={0.025}
            />
            <pointLight position={[-4.4, 2.7, 0.7]} color="#ffd39a" intensity={7} distance={4} decay={2} />
            <pointLight position={[4.51, 1.92, -2.51]} color="#ffd39a" intensity={6} distance={4} decay={2} />
            <pointLight position={[5.56, 1.89, 1.05]} color="#ffd39a" intensity={6} distance={4} decay={2} />
            <Suspense fallback={null}><WorkshopModel onReady={onReady} onProject={onProject} onCategory={onCategory} onDismiss={onDismiss} focusedTarget={focusedTarget} /></Suspense>
            <WorldSigns onCategory={onCategory} onHome={onHome} focusedTarget={focusedTarget} />
            {selection ? <WorldReader selection={selection} onProject={onProject} onCategory={onCategory} onSize={onSize} /> : null}
            <CameraRig readerSize={readerSize} selection={selection} reducedMotion={reducedMotion} />
            <ContactLighting />
        </>
    );
}

export default function WorkshopScene(props) {
    return (
        <Canvas
            orthographic shadows={{ type: PCFShadowMap }} frameloop="demand" dpr={[1, 1.5]}
            camera={{ position: initialPosition.toArray(), near: 0.1, far: 120, zoom: 40 }}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.85 }}
            onPointerMissed={event => { if (event.type === 'click') props.onDismiss(); }}
            aria-hidden="true"
        ><SceneContents {...props} /></Canvas>
    );
}
