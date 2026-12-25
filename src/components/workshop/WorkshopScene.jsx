import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, events, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, Color, PCFShadowMap, PMREMGenerator } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import WorldSigns from './WorldSigns';
import FocusCameraRig, { overviewPosition } from './FocusCameraRig';
import ExperienceStage from './ExperienceStage';
import { categories } from './categories';
import { instancePines } from './instancePines.mjs';
import { sectionForObject, sectionForHit } from './areaInteraction.mjs';

const initialPosition = overviewPosition;
const categoryIds = new Set(categories.map(category => category.id));
const dracoDecoder = new DRACOLoader().setDecoderPath('/assets/workshop/draco/').setWorkerLimit(2);
const configureLoader = loader => loader.setDRACOLoader(dracoDecoder);
const noRaycast = () => null;
const WorkspaceAssetExport = process.env.NODE_ENV === 'development' ? lazy(() => import('./WorkspaceAssetExport')) : () => null;

function WorkshopModel({ onReady, onProgress, onCategory, activeArea, onHover, workspaceMode, disabled }) {
    const loaded = useLoader(GLTFLoader, '/assets/workshop/workshop.glb', configureLoader, onProgress);
    const scene = useMemo(() => loaded.scene.clone(true), [loaded.scene]);
    const { gl, invalidate } = useThree();
    const materials = useRef([]);

    useEffect(() => {
        const clones = [];
        const ignoredRaycasts = [];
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
            const section = sectionForObject(object, categoryIds);
            if (!section && /^(09|10)\s/.test(object.name)) {
                ignoredRaycasts.push({ object, raycast: object.raycast });
                object.raycast = noRaycast;
            }
            if (!section) return;
            const original = object.material;
            const next = sourceMaterials.map(material => material.clone());
            object.material = Array.isArray(original) ? next : next[0];
            next.forEach(material => clones.push({ object, material, original, section,
                emissive: material.emissive?.clone(), intensity: material.emissiveIntensity }));
        });
        const forest = instancePines(scene, object => Boolean(sectionForObject(object, categoryIds)));
        materials.current = clones;
        onReady();
        return () => {
            forest.dispose();
            ignoredRaycasts.forEach(({ object, raycast }) => { object.raycast = raycast; });
            clones.forEach(({ object, material, original }) => { object.material = original; material.dispose(); });
            materials.current = [];
        };
    }, [gl, scene, onReady]);

    useEffect(() => {
        const warm = new Color('#e8d39b');
        materials.current.forEach(({ material, emissive, intensity, section }) => {
            if (!emissive) return;
            material.emissive.copy(section === activeArea ? warm : emissive);
            material.emissiveIntensity = section === activeArea ? 0.13 : intensity;
        });
        if (process.env.NODE_ENV === 'development') gl.domElement.dataset.activeArea = activeArea || '';
        invalidate();
    }, [activeArea, gl, invalidate, scene]);

    useEffect(() => {
        const hidden = [];
        scene.traverse(object => {
            // Multi-material GLTF nodes can be groups whose children carry no
            // project metadata. Hide the authored node as well as leaf meshes.
            if (!object.isMesh && !object.isGroup) return;
            const name = object.name.toLowerCase();
            const replaceDevice = workspaceMode === 'hardware' && object.userData.projectId === 'pigeon-post';
            const clearSewingSurface = workspaceMode === 'craft' && (
                ['embroidered-sweatshirt', 'embroidered-kitchen-towels'].includes(object.userData.projectId) ||
                (/^06[\s_]/.test(name) && !/timber|wood/.test(name))
            );
            if (replaceDevice || clearSewingSurface) { hidden.push({ object, visible: object.visible }); object.visible = false; }
        });
        gl.shadowMap.needsUpdate = true;
        invalidate();
        return () => hidden.forEach(({ object, visible }) => { object.visible = visible; });
    }, [workspaceMode, scene, gl, invalidate]);

    const hover = event => {
        if (disabled) return;
        const section = sectionForHit(event, categories, categoryIds);
        if (!section) return;
        event.stopPropagation();
        onHover(section);
    };
    return (
        <primitive object={scene} dispose={null}
            onPointerOver={hover} onPointerMove={hover} onPointerOut={() => onHover(null)}
            onClick={event => {
                if (disabled || event.delta >= 6) return;
                const section = sectionForHit(event, categories, categoryIds);
                if (!section) return;
                event.stopPropagation();
                onCategory(section);
            }}
        />
    );
}

function AreaFloors({ activeArea, onHover, onCategory }) {
    return categories.map(category => {
        const [left, right, back, front] = category.bounds;
        const selected = activeArea === category.id;
        return (
            <mesh key={category.id} userData={{ ignoreAO: true }} position={[(left + right) / 2, 0.304, (back + front) / 2]}
                rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}
                onPointerOver={event => { event.stopPropagation(); onHover(category.id); }}
                onPointerMove={event => { event.stopPropagation(); onHover(category.id); }}
                onPointerOut={() => onHover(null)}
                onClick={event => { event.stopPropagation(); if (event.delta < 6) onCategory(category.id); }}>
                <planeGeometry args={[right - left, front - back]} />
                <meshBasicMaterial color={category.color} transparent opacity={selected ? 0.12 : 0}
                    depthWrite={false} toneMapped={false} />
            </mesh>
        );
    });
}

function ContactLighting() {
    const { gl, scene, camera, size, viewport } = useThree();
    const composer = useRef();
    const aoPass = useRef();
    const diagnostics = useRef({ lastFrame: 0, lastPublish: 0, intervals: [] });
    useEffect(() => {
        const previousAutoReset = gl.info.autoReset;
        const previousShadowAutoUpdate = gl.shadowMap.autoUpdate;
        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = true;
        if (process.env.NODE_ENV === 'development') gl.info.autoReset = false;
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
                if (object.userData.ignoreAO || list.some(material => material.alphaTest > 0)) {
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
        return () => {
            next.passes.forEach(pass => pass.dispose());
            next.dispose();
            composer.current = null;
            gl.info.autoReset = previousAutoReset;
            gl.shadowMap.autoUpdate = previousShadowAutoUpdate;
        };
    }, [camera, gl, scene]);
    useEffect(() => {
        const current = composer.current;
        if (!current) return;
        const samples = Math.min(gl.capabilities.maxSamples, size.width > 760 ? 4 : 2);
        [current.renderTarget1, current.renderTarget2].forEach(target => {
            if (target.samples !== samples) { target.samples = samples; target.dispose(); }
        });
        current.setPixelRatio(viewport.dpr);
        current.setSize(size.width, size.height);
    }, [gl, size.width, size.height, viewport.dpr]);
    useFrame((state, delta) => {
        const renderStart = performance.now();
        if (process.env.NODE_ENV === 'development') gl.info.reset();
        if (aoPass.current) {
            aoPass.current.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
            aoPass.current.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
        }
        composer.current?.render(delta);
        if (process.env.NODE_ENV === 'development') {
            const now = performance.now();
            const stats = diagnostics.current;
            const interval = now - stats.lastFrame;
            if (stats.lastFrame && interval < 300) stats.intervals.push(interval);
            else stats.intervals = [now - renderStart];
            if (stats.intervals.length > 20) stats.intervals.shift();
            stats.lastFrame = now;
            if (now - stats.lastPublish >= 250) {
                const canvas = gl.domElement;
                canvas.dataset.cameraZoom = camera.zoom.toFixed(4);
                canvas.dataset.frameMs = (stats.intervals.reduce((sum, time) => sum + time, 0) / stats.intervals.length).toFixed(2);
                canvas.dataset.drawCalls = String(gl.info.render.calls);
                canvas.dataset.triangles = String(gl.info.render.triangles);
                stats.lastPublish = now;
            }
        }
    }, 1);
    return null;
}

function SceneContents({ focusedTarget, onCategory, onReady, onProgress, onError, reducedMotion, mode, displayMode, experience, onTransition }) {
    const { gl, scene, invalidate, size, setDpr } = useThree();
    const [hoveredArea, setHoveredArea] = useState(null);
    const orbiting = useRef(false);
    useEffect(() => { setDpr([1, mode ? 2 : 1.5]); }, [mode, setDpr]);
    const activeArea = mode || displayMode ? null : hoveredArea || focusedTarget;
    const onHover = useCallback(area => {
        if (orbiting.current) return;
        setHoveredArea(previous => previous === area ? previous : area);
        gl.domElement.style.cursor = area ? 'pointer' : 'grab';
    }, [gl]);
    const onControlStart = useCallback(() => {
        orbiting.current = true;
        setHoveredArea(null);
        gl.domElement.style.cursor = 'grabbing';
    }, [gl]);
    const onControlEnd = useCallback(() => {
        orbiting.current = false;
        gl.domElement.style.cursor = 'grab';
    }, [gl]);
    const handleModelReady = useCallback(() => {
        gl.shadowMap.needsUpdate = true;
        onReady();
        invalidate();
    }, [gl, invalidate, onReady]);
    useEffect(() => {
        gl.shadowMap.needsUpdate = true;
        invalidate();
    }, [gl, invalidate, size.width, size.height]);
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
        const leave = () => onHover(null);
        const touches = new Set();
        let suppressClickUntil = 0;
        const touchDown = event => {
            if (event.pointerType !== 'touch') return;
            touches.add(event.pointerId);
            if (touches.size > 1) suppressClickUntil = Infinity;
        };
        const touchUp = event => {
            touches.delete(event.pointerId);
            if (!touches.size && suppressClickUntil === Infinity) suppressClickUntil = performance.now() + 300;
        };
        const guardClick = event => {
            if (performance.now() >= suppressClickUntil) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        canvas.addEventListener('webglcontextlost', handleContextLost);
        canvas.addEventListener('pointerleave', leave);
        canvas.addEventListener('pointerdown', touchDown, { passive: true });
        canvas.addEventListener('pointerup', touchUp, { passive: true });
        canvas.addEventListener('pointercancel', touchUp, { passive: true });
        canvas.addEventListener('click', guardClick, true);
        return () => {
            canvas.removeEventListener('webglcontextlost', handleContextLost);
            canvas.removeEventListener('pointerleave', leave);
            canvas.removeEventListener('pointerdown', touchDown);
            canvas.removeEventListener('pointerup', touchUp);
            canvas.removeEventListener('pointercancel', touchUp);
            canvas.removeEventListener('click', guardClick, true);
        };
    }, [gl, onError, onHover]);
    return (
        <>
            <color attach="background" args={['#68745b']} />
            <fog attach="fog" args={['#68745b', 65, 150]} />
            <ambientLight intensity={0.15} color="#fff1d9" />
            <hemisphereLight intensity={0.34} color="#e2dfc8" groundColor="#5c6443" />
            <directionalLight castShadow position={[-12, 10, 7]} intensity={2} color="#ffedcf"
                shadow-mapSize={size.width > 760 ? [4096, 4096] : [2048, 2048]} shadow-radius={4}
                shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={13}
                shadow-camera-bottom={-13} shadow-camera-near={0.5} shadow-camera-far={45}
                shadow-bias={-0.00015} shadow-normalBias={0.025} />
            <pointLight position={[4.51, 1.92, -2.51]} color="#ffd39a" intensity={6} distance={4} decay={2} />
            <pointLight position={[-7.20, 1.89, 0.59]} color="#ffd39a" intensity={6} distance={4} decay={2} />
            <Suspense fallback={null}><WorkshopModel onReady={handleModelReady} onProgress={onProgress}
                onCategory={onCategory} activeArea={activeArea} onHover={onHover} workspaceMode={displayMode} disabled={Boolean(displayMode)} /></Suspense>
            {!displayMode ? <><AreaFloors activeArea={activeArea} onHover={onHover} onCategory={onCategory} />
                <WorldSigns onCategory={onCategory} activeArea={activeArea} onHover={onHover} /></> : null}
            {displayMode ? <ExperienceStage mode={displayMode} active={mode === displayMode} reducedMotion={reducedMotion} {...experience} /> : null}
            <Suspense fallback={null}><WorkspaceAssetExport workspace={displayMode}/></Suspense>
            <FocusCameraRig mode={mode} pageSide={experience.pageSide} focusPaper={Boolean(experience.focusPaper)} gesture={experience.gesture} reducedMotion={reducedMotion}
                onControlStart={onControlStart} onControlEnd={onControlEnd} onTransition={onTransition} />
            <ContactLighting />
        </>
    );
}

// A marker is drawn above the room, even after orbiting past another desk.
// Route its clicks before the geometry behind it.
const workshopEvents = state => ({
    ...events(state),
    filter: hits => {
        const marker = hits.find(hit => hit.object.userData.workshopMarker);
        return marker ? [marker] : hits;
    },
});

export default function WorkshopScene(props) {
    return (
        <Canvas orthographic events={workshopEvents} shadows={{ type: PCFShadowMap }} frameloop="demand" dpr={[1, 1.5]}
            camera={{ position: initialPosition.toArray(), near: 0.1, far: 200, zoom: 40 }}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.85 }}
            aria-hidden="true"><SceneContents {...props} /></Canvas>
    );
}
