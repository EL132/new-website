import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { categories } from './categories';

function makeSignTexture(title) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    context.fillStyle = '#493b2a';
    context.fillRect(0, 0, 1024, 160);
    context.strokeStyle = '#806646';
    context.lineWidth = 2;
    context.strokeRect(12, 12, 1000, 136);
    context.fillStyle = '#eee0bb';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '500 56px Georgia, serif';
    context.fillText(title, 512, 84, 925);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function Sign({ title, position, width, rotation = 0, onSelect, focused }) {
    const { gl } = useThree();
    const texture = useMemo(() => makeSignTexture(title), [title]);
    const [hovered, setHovered] = useState(false);
    const height = width / 6.4;
    const frame = useMemo(() => new RoundedBoxGeometry(width + 0.08, height + 0.08, 0.12, 3, 0.025), [width, height]);
    useEffect(() => () => texture.dispose(), [texture]);
    useEffect(() => () => frame.dispose(), [frame]);

    return (
        <group
            position={position}
            rotation={[0, rotation, 0]}
            onPointerOver={event => { event.stopPropagation(); setHovered(true); gl.domElement.style.cursor = 'pointer'; }}
            onPointerOut={() => { setHovered(false); gl.domElement.style.cursor = 'grab'; }}
            onClick={event => { event.stopPropagation(); if (event.delta < 6) onSelect(); }}
        >
            <mesh geometry={frame} castShadow receiveShadow>
                <meshStandardMaterial color="#634a2c" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0, 0.064]}>
                <planeGeometry args={[width, height]} />
                <meshStandardMaterial map={texture} roughness={0.92} emissive="#d0af72" emissiveIntensity={hovered || focused ? 0.17 : 0} />
            </mesh>
            {[-1, 1].map(side => (
                <mesh key={side} position={[side * (width / 2 - 0.09), 0, 0.075]}>
                    <sphereGeometry args={[0.022, 8, 6]} />
                    <meshStandardMaterial color="#b9a170" metalness={0.6} roughness={0.6} />
                </mesh>
            ))}
        </group>
    );
}

export default function WorldSigns({ onCategory, onHome, focusedTarget }) {
    return (
        <>
            <Sign title={categories[0].id} position={[-1.75, 3.45, -3.12]} width={3.1} onSelect={() => onCategory(categories[0].id)} focused={focusedTarget === categories[0].id} />
            <Sign title={categories[1].id} position={[3.65, 3.45, -3.12]} width={2.6} onSelect={() => onCategory(categories[1].id)} focused={focusedTarget === categories[1].id} />
            <Sign title={categories[2].id} position={[-3.9, 1.12, 3.45]} width={2.8} onSelect={() => onCategory(categories[2].id)} focused={focusedTarget === categories[2].id} />
            <group position={[-6.05, 0, 3.05]}>
                <mesh castShadow position={[0, 0.91, 0]}>
                    <boxGeometry args={[0.08, 1.8, 0.08]} />
                    <meshStandardMaterial color="#725333" roughness={0.95} />
                </mesh>
                <Sign title="← home" position={[0, 1.65, 0]} width={1.3} rotation={-0.2} onSelect={onHome} focused={focusedTarget === 'home'} />
            </group>
        </>
    );
}
