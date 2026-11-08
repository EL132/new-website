import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { projects } from './projects';
import { createWorldPanelCanvas } from './worldPanelTexture';

export const readerPosition = [0, 4.5, 5.7];
const readerWidth = 5.8;

export default function WorldReader({ selection, onProject, onCategory, onSize }) {
    const groupRef = useRef();
    const { camera, invalidate, gl } = useThree();
    const [images, setImages] = useState({});
    const artwork = useMemo(() => {
        const relevant = selection.projectId
            ? projects.filter(project => project.id === selection.projectId)
            : projects.filter(project => project.category === selection.categoryId);
        return relevant.flatMap(project => project.assets.filter(asset => asset.type === 'image').map(asset => asset.src));
    }, [selection.projectId, selection.categoryId]);

    useEffect(() => {
        let active = true;
        artwork.forEach(src => {
            const image = new Image();
            image.onload = () => {
                if (active) setImages(previous => ({ ...previous, [src]: image }));
            };
            image.src = src;
        });
        return () => { active = false; };
    }, [artwork]);

    const { canvas, hitRegions } = useMemo(() => createWorldPanelCanvas({ ...selection, images }), [selection, images]);
    const texture = useMemo(() => {
        const next = new CanvasTexture(canvas);
        next.colorSpace = SRGBColorSpace;
        next.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        return next;
    }, [canvas, gl]);
    const height = readerWidth * canvas.height / canvas.width;
    const frame = useMemo(() => new RoundedBoxGeometry(readerWidth + 0.13, height + 0.13, 0.1, 3, 0.025), [height]);

    useEffect(() => {
        onSize({ width: readerWidth, height });
        invalidate();
    }, [height, invalidate, onSize]);
    useEffect(() => () => texture.dispose(), [texture]);
    useEffect(() => () => frame.dispose(), [frame]);
    useFrame(() => { groupRef.current?.quaternion.copy(camera.quaternion); });

    const hitAt = event => {
        if (!event.uv) return null;
        const x = event.uv.x * canvas.width;
        const y = (1 - event.uv.y) * canvas.height;
        return hitRegions.find(region => x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height);
    };

    return (
        <group ref={groupRef} position={readerPosition} onClick={event => event.stopPropagation()}>
            <mesh geometry={frame} castShadow>
                <meshStandardMaterial color="#5a422a" roughness={0.85} />
            </mesh>
            <mesh
                position={[0, 0, 0.056]}
                onPointerOver={event => event.stopPropagation()}
                onPointerMove={event => { event.stopPropagation(); gl.domElement.style.cursor = hitAt(event) ? 'pointer' : 'grab'; }}
                onPointerOut={() => { gl.domElement.style.cursor = 'grab'; }}
                onClick={event => {
                    event.stopPropagation();
                    if (event.delta >= 6) return;
                    const hit = hitAt(event);
                    if (hit?.action === 'project') onProject(hit.projectId);
                    if (hit?.action === 'category') onCategory(hit.categoryId);
                    if (hit?.action === 'link') window.open(hit.href, '_blank', 'noopener,noreferrer');
                }}
            >
                <planeGeometry args={[readerWidth, height]} />
                <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
        </group>
    );
}
