import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { DESKTOP_HEIGHT, DESKTOP_WIDTH, desktopProjects, drawDigitalDesktop } from './digitalDesktopTexture';

const WIDTH = 1.65;
const HEIGHT = 1.04;
const CURSOR_WIDTH = 0.065;
const CURSOR_HEIGHT = 0.078;
const noRaycast = () => null;

function cursorTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 112;
    const context = canvas.getContext('2d');
    context.beginPath();
    context.moveTo(8, 5); context.lineTo(8, 88); context.lineTo(29, 67);
    context.lineTo(47, 103); context.lineTo(62, 95); context.lineTo(44, 61);
    context.lineTo(75, 60); context.closePath();
    context.fillStyle = '#fffdf5'; context.fill();
    context.strokeStyle = '#24342c'; context.lineWidth = 5; context.lineJoin = 'round'; context.stroke();
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

/** Local monitor surface: 1.65 × 1.04, centered in XY, facing +Z. */
export default function DigitalDesktop({ projectId = null, onProject, onClose, reducedMotion = false, onGesture, onInspect, active = true }) {
    const { gl, invalidate, size } = useThree();
    const mobile = size.width < 650;
    const [pagination, setPagination] = useState({ projectId: null, page: 0 });
    const [images, setImages] = useState({});
    const [hoverKey, setHoverKey] = useState(null);
    const cursorRef = useRef();
    const overScreen = useRef(false);
    const previousCursor = useRef('');
    const gesture = useRef(false);
    const callbacks = useRef({ onProject, onClose, onGesture, onInspect });
    callbacks.current = { onProject, onClose, onGesture, onInspect };
    const page = pagination.projectId === projectId ? pagination.page : 0;
    const drawing = useMemo(() => drawDigitalDesktop({ projectId, page, images, hoverKey, mobile }), [projectId, page, images, hoverKey, mobile]);
    const texture = useMemo(() => {
        const next = new CanvasTexture(drawing.canvas);
        next.colorSpace = SRGBColorSpace;
        next.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        return next;
    }, [drawing.canvas, gl]);
    const arrow = useMemo(cursorTexture, []);

    useEffect(() => {
        let mounted = true;
        const sources = new Set(desktopProjects.flatMap(project => (project.assets || []).filter(asset => asset.type === 'image').map(asset => asset.src)));
        sources.forEach(src => {
            const image = new Image();
            image.onload = () => { if (mounted) setImages(previous => ({ ...previous, [src]: image })); };
            image.src = src;
        });
        return () => { mounted = false; };
    }, []);
    useEffect(() => () => texture.dispose(), [texture]);
    useEffect(() => () => arrow.dispose(), [arrow]);

    const releaseGesture = useCallback(() => {
        if (!gesture.current) return;
        gesture.current = false;
        callbacks.current.onGesture?.(false);
    }, []);
    const leaveScreen = useCallback(() => {
        overScreen.current = false;
        if (cursorRef.current) cursorRef.current.visible = false;
        if (gl.domElement.style.cursor === 'none') gl.domElement.style.cursor = previousCursor.current;
        setHoverKey(null);
        invalidate();
    }, [gl, invalidate]);

    useEffect(() => {
        window.addEventListener('pointerup', releaseGesture, true);
        window.addEventListener('pointercancel', releaseGesture, true);
        return () => {
            window.removeEventListener('pointerup', releaseGesture, true);
            window.removeEventListener('pointercancel', releaseGesture, true);
            releaseGesture();
        };
    }, [releaseGesture]);
    useEffect(() => {
        if (!active) { leaveScreen(); releaseGesture(); }
        return () => {
            if (gl.domElement.style.cursor === 'none') gl.domElement.style.cursor = previousCursor.current;
        };
    }, [active, gl, leaveScreen, releaseGesture]);

    useEffect(() => {
        callbacks.current.onInspect?.({
            view: drawing.project ? 'project' : 'desktop',
            projectId: drawing.project?.id || null,
            project: drawing.project,
            projects: desktopProjects,
            page: drawing.page + 1,
            pageCount: drawing.pageCount,
            regions: drawing.regions.map(({ id, action, projectId: item, href, label }) => ({ id, action, projectId: item, href, label })),
            actions: {
                desktop: () => callbacks.current.onProject?.(null),
                close: () => callbacks.current.onClose?.(),
                select: id => callbacks.current.onProject?.(id),
                previous: drawing.page > 0 ? () => setPagination({ projectId, page: Math.max(0, drawing.page - 1) }) : null,
                next: drawing.page < drawing.pageCount - 1 ? () => setPagination({ projectId, page: Math.min(drawing.pageCount - 1, drawing.page + 1) }) : null,
            },
        });
    // Hover and media decoding do not change the accessible project/page state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, drawing.page, drawing.pageCount]);

    const hitAt = event => {
        if (!event.uv) return null;
        const x = event.uv.x * DESKTOP_WIDTH;
        const y = (1 - event.uv.y) * DESKTOP_HEIGHT;
        return drawing.regions.find(region => x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height);
    };
    const moveCursor = event => {
        if (!active || !overScreen.current || !event.uv) return;
        const x = Math.max(-WIDTH / 2, Math.min(WIDTH / 2 - CURSOR_WIDTH, (event.uv.x - 0.5) * WIDTH));
        const y = Math.max(-HEIGHT / 2 + CURSOR_HEIGHT, Math.min(HEIGHT / 2, (event.uv.y - 0.5) * HEIGHT));
        if (cursorRef.current) {
            cursorRef.current.visible = true;
            cursorRef.current.position.set(x + CURSOR_WIDTH / 2, y - CURSOR_HEIGHT / 2, 0.004);
        }
        gl.domElement.style.cursor = 'none';
        setHoverKey(hitAt(event)?.id || null);
        invalidate();
    };

    return (
        <group userData={{ digitalDesktop: true, reducedMotion }}>
            <mesh
                userData={{ skipContactAO: true }}
                renderOrder={40}
                onPointerOver={event => {
                    event.stopPropagation();
                    if (!active) return;
                    if (!overScreen.current) previousCursor.current = gl.domElement.style.cursor;
                    overScreen.current = true;
                    moveCursor(event);
                }}
                onPointerMove={event => { event.stopPropagation(); moveCursor(event); }}
                onPointerOut={event => { event.stopPropagation(); leaveScreen(); }}
                onPointerDown={event => {
                    event.stopPropagation();
                    if (!active) return;
                    gesture.current = true;
                    callbacks.current.onGesture?.(true);
                    event.target.setPointerCapture?.(event.pointerId);
                }}
                onPointerUp={event => {
                    event.stopPropagation();
                    releaseGesture();
                    event.target.releasePointerCapture?.(event.pointerId);
                }}
                onPointerCancel={releaseGesture}
                onClick={event => {
                    event.stopPropagation();
                    if (!active || event.delta >= 6) return;
                    const hit = hitAt(event);
                    if (hit?.action === 'project') callbacks.current.onProject?.(hit.projectId);
                    else if (hit?.action === 'desktop') callbacks.current.onProject?.(null);
                    else if (hit?.action === 'close') callbacks.current.onClose?.();
                    else if (hit?.action === 'page') setPagination({ projectId, page: hit.page });
                    else if (hit?.action === 'link') window.open(hit.href, '_blank', 'noopener,noreferrer');
                }}
            >
                <planeGeometry args={[WIDTH, HEIGHT]} />
                <meshBasicMaterial map={texture} toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
            </mesh>
            <mesh ref={cursorRef} visible={false} raycast={noRaycast} renderOrder={41} userData={{ skipContactAO: true }}>
                <planeGeometry args={[CURSOR_WIDTH, CURSOR_HEIGHT]} />
                <meshBasicMaterial map={arrow} transparent toneMapped={false} depthTest={false} depthWrite={false} />
            </mesh>
        </group>
    );
}
