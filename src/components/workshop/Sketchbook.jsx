import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
    BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3,
    DoubleSide, FrontSide, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
    BOOK_PAGE_HEIGHT, BOOK_PAGE_WIDTH, bookSpreads, craftProjects, createBookCoverCanvas,
    createBookSpread, createBookmarkCanvas, createClothCanvas, spreadForProject,
} from './bookTextures';

export { bookSpreads, spreadForProject } from './bookTextures';
export const sketchbookFocus = {
    target: [0, .14, 0], position: [0, 3.5, 3.4], width: 3.04, depth: 2.12,
    mobileTarget: [.70, .14, 0], mobileWidth: 1.55,
};

const PAGE_W = 1.32;
const PAGE_D = 1.76;
const PAGE_Y = .145;
const PAGE_X = .695;
const HINGE_GAP = .035;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const stop = event => { event.stopPropagation(); event.nativeEvent?.stopImmediatePropagation?.(); };
const noRaycast = () => null;

function textureFrom(canvas, anisotropy) {
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = anisotropy;
    return texture;
}
function usePageBundle(index, images, reveal, pageSide, anisotropy) {
    const bundle = useMemo(() => {
        if (index === null) return null;
        const next = createBookSpread(index, { images, reveal, pageSide });
        next.left.texture = textureFrom(next.left.canvas, anisotropy);
        next.right.texture = textureFrom(next.right.canvas, anisotropy);
        return next;
    }, [index, images, reveal, pageSide, anisotropy]);
    useEffect(() => () => {
        bundle?.left.texture.dispose(); bundle?.right.texture.dispose();
    }, [bundle]);
    return bundle;
}
function makeTurnGeometry(back = false) {
    const columns = 48; const rows = 10;
    const positions = new Float32Array((columns + 1) * (rows + 1) * 3);
    const uv = new Float32Array((columns + 1) * (rows + 1) * 2);
    const indices = [];
    for (let j = 0; j <= rows; j += 1) {
        for (let i = 0; i <= columns; i += 1) {
            const vertex = j * (columns + 1) + i;
            positions[vertex * 3] = HINGE_GAP + PAGE_W * i / columns;
            positions[vertex * 3 + 1] = PAGE_Y;
            positions[vertex * 3 + 2] = (j / rows - .5) * PAGE_D;
            uv[vertex * 2] = back ? 1 - i / columns : i / columns;
            uv[vertex * 2 + 1] = 1 - j / rows;
            if (i < columns && j < rows) {
                const a = vertex; const b = a + columns + 1;
                indices.push(a, b, a + 1, a + 1, b, b + 1);
            }
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    geometry.userData.columns = columns; geometry.userData.rows = rows;
    return geometry;
}
function deformTurn(front, back, progress, direction, dragged = false) {
    const angle = Math.PI * (direction > 0 ? progress : 1 - progress);
    const curl = Math.sin(Math.PI * progress) * (dragged ? 1.05 : .72);
    const { columns, rows } = front.userData;
    const positions = front.attributes.position.array;
    for (let j = 0; j <= rows; j += 1) {
        const v = j / rows;
        for (let i = 0; i <= columns; i += 1) {
            const u = i / columns; const n = (j * (columns + 1) + i) * 3;
            let px; let py;
            if (curl < .0001) { px = PAGE_W * u * Math.cos(angle); py = PAGE_W * u * Math.sin(angle); }
            else {
                const start = angle - curl * .35;
                px = PAGE_W / curl * (Math.sin(start + curl * u) - Math.sin(start));
                py = PAGE_W / curl * (Math.cos(start) - Math.cos(start + curl * u));
            }
            positions[n] = px + HINGE_GAP * Math.cos(angle);
            positions[n + 1] = PAGE_Y + .003 + py + HINGE_GAP * Math.sin(angle)
                + Math.sin(Math.PI * progress) * Math.sin(Math.PI * u) * (.025 + v * .065);
            positions[n + 2] = (v - .5) * PAGE_D + Math.sin(Math.PI * progress) * Math.sin(Math.PI * u) * (v - .5) * .055;
        }
    }
    front.attributes.position.needsUpdate = true; front.computeVertexNormals();
    back.attributes.position.array.set(positions);
    back.attributes.position.needsUpdate = true; back.computeVertexNormals();
}
function PaperMaterial({ texture, side = FrontSide }) {
    // Keep the ink and paper contrast steady under the desk lamp as the page curls.
    return <meshStandardMaterial map={texture} color="#776856" roughness={.98} metalness={0} side={side}
        emissive="#ffffff" emissiveMap={texture} emissiveIntensity={.82} toneMapped={false} />;
}
function PageFace({ page, x, onDown, onMove, onUp, onClick, disabled, cursor }) {
    return <mesh name={x < 0 ? 'Left printed page' : 'Right printed page'} position={[x, PAGE_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow
        onPointerDown={event => { stop(event); if (!disabled) onDown(event, page); }}
        onPointerMove={event => { stop(event); onMove(event, page); }}
        onPointerUp={event => { stop(event); onUp(event); }}
        onPointerCancel={event => { stop(event); onUp(event, true); }}
        onPointerOut={() => { if (!disabled) cursor('grab'); }}
        onClick={event => { stop(event); if (!disabled) onClick(event, page); }}>
        <planeGeometry args={[PAGE_W, PAGE_D]} />
        <PaperMaterial texture={page.texture} />
    </mesh>;
}
function clothGeometry() {
    const geometry = new BufferGeometry(); const positions = []; const uv = []; const indices = [];
    const nx = 22; const nz = 14;
    for (let j = 0; j <= nz; j += 1) {
        for (let i = 0; i <= nx; i += 1) {
            const u = i / nx; const v = j / nz;
            const xx = (u - .5) * .44; const zz = (v - .5) * .27;
            const yy = .011 + .017 * Math.exp(-(((xx + .08) / .04) ** 2))
                + .008 * Math.sin(u * Math.PI * 3 + v * 2) * Math.sin(v * Math.PI);
            positions.push(xx, yy, zz); uv.push(u, v);
            if (i < nx && j < nz) { const a = j * (nx + 1) + i; indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
        }
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(indices); geometry.computeVertexNormals(); return geometry;
}
function ClothSample({ kind, lifted, onClick, reducedMotion, active }) {
    const group = useRef(); const progress = useRef(lifted ? 1 : 0); const { invalidate } = useThree();
    const geometry = useMemo(clothGeometry, []);
    const thread = useMemo(() => {
        const points = kind === 'burgundy'
            ? Array.from({ length: 37 }, (_, i) => new Vector3(Math.cos(i / 36 * Math.PI * 2) * .063, .037, Math.sin(i / 36 * Math.PI * 2) * .063))
            : [[-.075, .038, .035], [-.05, .038, -.015], [.012, .038, -.025], [.047, .038, -.065], [.07, .038, -.048], [.05, .038, -.012], [.03, .038, .05], [-.028, .038, .052], [-.075, .038, .035]].map(p => new Vector3(...p));
        return new TubeGeometry(new CatmullRomCurve3(points), 52, .0027, 5, false);
    }, [kind]);
    useEffect(() => () => { geometry.dispose(); thread.dispose(); }, [geometry, thread]);
    useEffect(() => { invalidate(); }, [lifted, invalidate]);
    useFrame((_, dt) => {
        const target = lifted ? 1 : 0;
        const next = reducedMotion ? target : progress.current + (target - progress.current) * (1 - Math.exp(-13 * dt));
        progress.current = Math.abs(next - target) < .002 ? target : next;
        if (group.current) { group.current.position.y = .161 + progress.current * .34; group.current.rotation.x = progress.current * .43; group.current.rotation.z = progress.current * -.08; }
        if (progress.current !== target) invalidate();
    });
    return <group name="Liftable fabric sample and stitched patch" ref={group} position={[.955, .161, .39]} onPointerDown={stop} onPointerUp={stop}
        onClick={event => { stop(event); if (active && event.delta < 6) onClick(); }}>
        <mesh geometry={geometry} castShadow={false} receiveShadow>
            <meshStandardMaterial color={kind === 'burgundy' ? '#772e43' : '#eee5ce'} roughness={.98} side={DoubleSide} />
        </mesh>
        <mesh geometry={thread} castShadow={false}><meshStandardMaterial color={kind === 'burgundy' ? '#dbc76b' : '#485146'} roughness={.92} /></mesh>
        {kind === 'burgundy' && <mesh position={[0, .033, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.059, 36]} /><meshStandardMaterial color="#e7d7a1" roughness={1} /></mesh>}
    </group>;
}

/** A physical book in local X/Z coordinates. The host positions the book and camera. */
export default function Sketchbook({ projectId, onProject, onClose, reducedMotion = false,
    onGesture, onInspect, active = true, pageSide, spreadIndex, onSpread }) {
    const { gl, invalidate } = useThree();
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const initialIndex = Number.isInteger(spreadIndex) ? clamp(spreadIndex, 0, bookSpreads.length - 1) : spreadForProject(projectId);
    const [index, setIndex] = useState(initialIndex);
    const [turn, setTurn] = useState(null);
    const [images, setImages] = useState({});
    const [sampleLifted, setSampleLifted] = useState(false);
    const indexRef = useRef(index); const motion = useRef(null); const drag = useRef(null);
    const leftGroup = useRef(); const openness = useRef(reducedMotion && active ? 1 : 0); const openTarget = useRef(active ? 1 : 0);
    const activeRef = useRef(active); const closing = useRef(false); const draggingCorner = useRef(false);
    const expectedProject = useRef(undefined); const queuedIndex = useRef(null);
    const callbacks = useRef({ onProject, onClose, onGesture, onInspect, onSpread, projectId, reducedMotion });
    callbacks.current = { onProject, onClose, onGesture, onInspect, onSpread, projectId, reducedMotion };
    const current = usePageBundle(index, images, sampleLifted, pageSide, anisotropy);
    const target = usePageBundle(turn?.to ?? null, images, false, pageSide, anisotropy);
    const surfaces = useMemo(() => ({ front: makeTurnGeometry(), back: makeTurnGeometry(true) }), []);
    const shapes = useMemo(() => {
        const coverLabel = new PlaneGeometry(1.10, 1.50);
        const uv = coverLabel.attributes.uv;
        for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i));
        return {
            cover: new RoundedBoxGeometry(1.43, .055, 1.91, 4, .025),
            block: new RoundedBoxGeometry(1.335, .087, 1.78, 3, .012),
            coverLabel,
        };
    }, []);
    const decor = useMemo(() => {
        const cover = textureFrom(createBookCoverCanvas(), anisotropy);
        const cloth = textureFrom(createClothCanvas(), anisotropy); cloth.wrapS = cloth.wrapT = RepeatWrapping; cloth.repeat.set(3, 4);
        const bookmark = textureFrom(createBookmarkCanvas(), anisotropy);
        return { cover, cloth, bookmark };
    }, [anisotropy]);
    useEffect(() => () => {
        Object.values(surfaces).forEach(geometry => geometry.dispose());
        Object.values(shapes).forEach(geometry => geometry.dispose());
    }, [surfaces, shapes]);
    useEffect(() => () => Object.values(decor).forEach(texture => texture.dispose()), [decor]);
    useEffect(() => {
        let mounted = true;
        // The full-size gallery photos load on demand in ProjectGallery.
        const sources = craftProjects.flatMap(project => [
            ...project.assets.filter(asset => asset.type === 'image').map(asset => asset.src),
            ...(project.previewIndices || []).map(i => project.gallery[i].thumbnail),
        ]);
        const pending = sources.map(src => {
            const image = new Image(); image.onload = () => { if (mounted) { setImages(previous => ({ ...previous, [src]: image })); invalidate(); } };
            image.src = src; return image;
        });
        return () => { mounted = false; pending.forEach(image => { image.onload = null; }); };
    }, [invalidate]);

    const cursor = useCallback(value => { gl.domElement.style.cursor = value; }, [gl]);
    const commit = useCallback(next => {
        indexRef.current = next; setIndex(next); setSampleLifted(false);
        callbacks.current.onSpread?.(next);
        const id = bookSpreads[next]?.projectId || null;
        if (id !== (callbacks.current.projectId || null)) { expectedProject.current = id; callbacks.current.onProject?.(id); }
    }, []);
    const navigate = useCallback((next, dragging = false) => {
        next = clamp(next, 0, bookSpreads.length - 1);
        if (!activeRef.current || closing.current || next === indexRef.current) return false;
        if (motion.current) { queuedIndex.current = next; return false; }
        setSampleLifted(false);
        if (callbacks.current.reducedMotion) { commit(next); invalidate(); return false; }
        const state = { from: indexRef.current, to: next, direction: next > indexRef.current ? 1 : -1, progress: 0, target: dragging ? 0 : 1, dragging };
        callbacks.current.onGesture?.(true);
        motion.current = state; setTurn({ from: state.from, to: state.to, direction: state.direction });
        deformTurn(surfaces.front, surfaces.back, 0, state.direction, dragging); invalidate(); return true;
    }, [commit, invalidate, surfaces]);

    useEffect(() => {
        if (expectedProject.current === projectId || (expectedProject.current === null && !projectId)) { expectedProject.current = undefined; return; }
        if (!Number.isInteger(spreadIndex)) navigate(spreadForProject(projectId));
    }, [projectId, spreadIndex, navigate]);
    useEffect(() => {
        if (Number.isInteger(spreadIndex)) navigate(clamp(spreadIndex, 0, bookSpreads.length - 1));
    }, [spreadIndex, navigate]);
    useEffect(() => {
        activeRef.current = active; closing.current = false; openTarget.current = active ? 1 : 0;
        if (!active) {
            motion.current = null; drag.current = null; queuedIndex.current = null; setTurn(null); setSampleLifted(false);
            callbacks.current.onGesture?.(false); cursor('grab');
        }
        if (reducedMotion) openness.current = active ? 1 : 0;
        invalidate();
    }, [active, reducedMotion, invalidate, cursor]);
    useEffect(() => {
        return () => { callbacks.current.onGesture?.(false); gl.domElement.style.cursor = 'grab'; };
    }, [gl]);

    const releaseDrag = useCallback((event, cancelled = false) => {
        if (!drag.current) return;
        const moved = drag.current.moved;
        try { event?.target?.releasePointerCapture?.(drag.current.pointerId); } catch (_) { /* Pointer already released by the browser. */ }
        drag.current = null;
        const state = motion.current;
        if (state) { state.dragging = false; state.target = !cancelled && (moved < 7 || state.progress > .26) ? 1 : 0; }
        cursor('grab'); invalidate();
    }, [cursor, invalidate]);
    useEffect(() => {
        const release = event => { if (drag.current) releaseDrag(event); };
        const cancel = event => { if (drag.current) releaseDrag(event, true); };
        window.addEventListener('pointerup', release); window.addEventListener('blur', cancel);
        return () => { window.removeEventListener('pointerup', release); window.removeEventListener('blur', cancel); };
    }, [releaseDrag]);

    useFrame((_, dt) => {
        let animating = false;
        const nextOpen = reducedMotion ? openTarget.current : openness.current + (openTarget.current - openness.current) * (1 - Math.exp(-12 * dt));
        openness.current = Math.abs(nextOpen - openTarget.current) < .002 ? openTarget.current : nextOpen;
        if (leftGroup.current) leftGroup.current.rotation.z = -Math.PI * (1 - openness.current);
        if (openness.current !== openTarget.current) animating = true;
        const state = motion.current;
        if (state) {
            if (!state.dragging) {
                const p = reducedMotion ? state.target : state.progress + (state.target - state.progress) * (1 - Math.exp(-13 * dt));
                state.progress = Math.abs(p - state.target) < .003 ? state.target : p;
            }
            deformTurn(surfaces.front, surfaces.back, state.progress, state.direction, state.dragging);
            if (!state.dragging && state.progress === state.target) {
                motion.current = null; setTurn(null); callbacks.current.onGesture?.(false);
                if (state.target === 1) commit(state.to);
                const queued = queuedIndex.current; queuedIndex.current = null;
                if (queued !== null && queued !== indexRef.current) navigate(queued);
            } else if (!state.dragging) animating = true;
        }
        if (animating) invalidate();
    });

    const hitAt = (event, page) => {
        if (!event.uv) return null;
        const x = event.uv.x * BOOK_PAGE_WIDTH; const y = (1 - event.uv.y) * BOOK_PAGE_HEIGHT;
        return page.hitRegions.find(hit => x >= hit.x && x <= hit.x + hit.width && y >= hit.y && y <= hit.y + hit.height);
    };
    const down = (event, page) => {
        draggingCorner.current = false;
        if (!activeRef.current || openness.current < .96 || motion.current) return;
        const hit = hitAt(event, page);
        if (hit?.action !== 'turn' || callbacks.current.reducedMotion) return;
        const next = indexRef.current + hit.direction;
        if (!navigate(next, true)) return;
        draggingCorner.current = true;
        drag.current = { x: event.clientX, moved: 0, pointerId: event.pointerId, direction: hit.direction };
        cursor('grabbing');
        try { event.target.setPointerCapture(event.pointerId); } catch (_) { /* Click-to-turn still works when capture is unavailable. */ }
    };
    const move = (event, page) => {
        if (drag.current && motion.current) {
            const dx = event.clientX - drag.current.x;
            drag.current.moved = Math.max(drag.current.moved, Math.abs(dx));
            motion.current.progress = clamp(-dx * drag.current.direction / Math.max(120, gl.domElement.clientWidth * .24), 0, .995);
            invalidate(); cursor('grabbing');
        } else {
            const focused = pageSide === 'left' ? page === current.left : pageSide === 'right' && page === current.right;
            cursor(hitAt(event, page) ? 'pointer' : focused ? 'zoom-out' : 'zoom-in');
        }
    };
    const action = (event, page, side) => {
        if (!activeRef.current || closing.current || openness.current < .96 || motion.current || draggingCorner.current || event.delta >= 6) return;
        const hit = hitAt(event, page);
        if (!hit || hit.action === 'page') { callbacks.current.onInspect?.({ kind: 'page', side: hit?.side || side }); return; }
        if (hit.action === 'turn') navigate(indexRef.current + hit.direction);
        if (hit.action === 'contents') {
            if (pageSide) callbacks.current.onInspect?.({ kind: 'page', side: pageSide });
            navigate(0);
        }
        if (hit.action === 'project') navigate(spreadForProject(hit.projectId));
        if (hit.action === 'spread') navigate(hit.index);
        if (hit.action === 'gallery') callbacks.current.onInspect?.({ kind: 'gallery', index: hit.index });
        if (hit.action === 'sample') { setSampleLifted(value => !value); invalidate(); }
        if (hit.action === 'image') {
            const project = craftProjects.find(item => item.id === hit.projectId);
            const asset = project?.assets.find(item => item.type === 'image');
            if (asset) {
                if (callbacks.current.onInspect) callbacks.current.onInspect({ kind: 'image', projectId: project.id, project, asset });
                else window.open(asset.src, '_blank', 'noopener,noreferrer');
            }
        }
    };
    const requestClose = event => {
        stop(event);
        if (!activeRef.current) return;
        closing.current = true; openTarget.current = 0; callbacks.current.onGesture?.(false); invalidate(); callbacks.current.onClose?.();
    };
    const disabled = !active || Boolean(turn);
    const leftPage = turn && turn.direction < 0 && target ? target.left : current.left;
    const rightPage = turn && turn.direction > 0 && target ? target.right : current.right;
    const frontTexture = turn && turn.direction < 0 && target ? target.right.texture : current.right.texture;
    const backTexture = turn && turn.direction > 0 && target ? target.left.texture : current.left.texture;

    return <group name="physical craft sketchbook" onClick={stop} onPointerOver={stop} userData={{ section: 'sawdust & stitches' }}>
        <mesh name="Back cloth cover" geometry={shapes.cover} position={[PAGE_X, .02, 0]} castShadow={false} receiveShadow><meshStandardMaterial map={decor.cloth} roughness={.96} /></mesh>
        <mesh name="Right paper block" geometry={shapes.block} position={[PAGE_X, .090, 0]} castShadow={false} receiveShadow><meshStandardMaterial color="#d5cbb3" roughness={1} /></mesh>
        <mesh name="Rounded cloth spine" position={[0, .045, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={false}><cylinderGeometry args={[.058, .058, 1.88, 20]} /><meshStandardMaterial map={decor.cloth} roughness={1} /></mesh>
        <group name="Hinged front cover and left pages" ref={leftGroup} position={[0, .11, 0]}>
            <mesh geometry={shapes.cover} position={[-PAGE_X, -.09, 0]} castShadow={false} receiveShadow><meshStandardMaterial map={decor.cloth} roughness={.96} /></mesh>
            <mesh geometry={shapes.block} position={[-PAGE_X, -.020, 0]} castShadow={false} receiveShadow><meshStandardMaterial color="#d5cbb3" roughness={1} /></mesh>
            <mesh geometry={shapes.coverLabel} position={[-PAGE_X, -.120, 0]} rotation={[Math.PI / 2, 0, 0]}
                onPointerDown={stop} onClick={event => { stop(event); if (active && !onClose) { closing.current = false; openTarget.current = 1; invalidate(); } }}>
                <meshBasicMaterial map={decor.cover} toneMapped={false} />
            </mesh>
            <group position={[0, -.11, 0]}>
                <PageFace page={leftPage} x={-PAGE_X} onDown={down} onMove={move} onUp={releaseDrag}
                    onClick={(event, page) => action(event, page, 'left')} disabled={disabled} cursor={cursor} />
            </group>
        </group>
        <PageFace page={rightPage} x={PAGE_X} onDown={down} onMove={move} onUp={releaseDrag}
            onClick={(event, page) => action(event, page, 'right')} disabled={disabled} cursor={cursor} />
        {turn && target && <group name="curved turning paper" raycast={noRaycast}>
            <mesh geometry={surfaces.front} raycast={noRaycast} castShadow={false} frustumCulled={false}><PaperMaterial texture={frontTexture} side={FrontSide} /></mesh>
            <mesh geometry={surfaces.back} raycast={noRaycast} castShadow={false} frustumCulled={false}><PaperMaterial texture={backTexture} side={BackSide} /></mesh>
        </group>}
        {!turn && current.sample && active && <ClothSample kind={current.sample} lifted={sampleLifted} reducedMotion={reducedMotion} active={active}
            onClick={() => { setSampleLifted(value => !value); invalidate(); }} />}
        <group name="Close-book ribbon" position={[pageSide === 'left' ? -1.378 : 1.378, .171, -.64]}>
            <mesh position={[0, -.013, 0]} castShadow={false}><boxGeometry args={[.224, .018, .365]} /><meshStandardMaterial color="#354936" roughness={.97} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} onPointerDown={stop} onClick={requestClose}
                onPointerMove={event => { stop(event); cursor('pointer'); }} onPointerOut={() => cursor('grab')}>
                <planeGeometry args={[.224, .365]} /><meshBasicMaterial map={decor.bookmark} toneMapped={false} />
            </mesh>
        </group>
    </group>;
}
