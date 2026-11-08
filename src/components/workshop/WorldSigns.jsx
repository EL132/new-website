import { useEffect, useMemo } from 'react';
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

function Sign({ title, position, width, rotation = 0, onSelect, focused, onHover }) {
    const { gl } = useThree();
    const texture = useMemo(() => makeSignTexture(title), [title]);
    const height = width / 6.4;
    const frame = useMemo(() => new RoundedBoxGeometry(width + 0.08, height + 0.08, 0.12, 3, 0.025), [width, height]);
    useEffect(() => () => texture.dispose(), [texture]);
    useEffect(() => () => frame.dispose(), [frame]);

    return (
        <group
            position={position}
            rotation={[0, rotation, 0]}
            onPointerOver={event => { event.stopPropagation(); onHover(title); gl.domElement.style.cursor = 'pointer'; }}
            onPointerOut={() => { onHover(null); gl.domElement.style.cursor = 'grab'; }}
            onClick={event => { event.stopPropagation(); if (event.delta < 6) onSelect(); }}
        >
            <mesh geometry={frame} castShadow receiveShadow>
                <meshStandardMaterial color="#634a2c" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0, 0.064]}>
                <planeGeometry args={[width, height]} />
                <meshStandardMaterial map={texture} roughness={0.92} emissive="#d0af72" emissiveIntensity={focused ? 0.17 : 0} />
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

export default function WorldSigns({ onCategory, activeArea, onHover }) {
    return categories.map(category => {
        const x = category.label[0];
        const width = category.id === 'true tinkering' ? 2.6 : 3.1;
        return (
            <group key={category.id}>
                {[-1, 1].map(side => (
                    <mesh key={side} position={[x + side * width * 0.34, 3.6, -3.68]} castShadow>
                        <boxGeometry args={[0.065, 0.35, 0.10]} />
                        <meshStandardMaterial color="#634a2c" roughness={0.86} />
                    </mesh>
                ))}
                <Sign title={category.id} position={category.label} width={width}
                    onSelect={() => onCategory(category.id)} onHover={onHover}
                    focused={activeArea === category.id} />
            </group>
        );
    });
}
