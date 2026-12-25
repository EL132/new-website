import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { categories } from './categories';

function makeSignTexture(title, focused, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 208;
    const context = canvas.getContext('2d');
    context.fillStyle = focused ? '#254632' : '#402d1e';
    context.fillRect(0, 0, 1024, 208);
    context.strokeStyle = focused ? color : '#cb9e64';
    context.lineWidth = 5;
    context.strokeRect(14, 14, 996, 180);
    context.fillStyle = '#fff2ce';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = 'bold 94px Georgia, serif';
    context.fillText(title, 473, 107, 790);
    context.strokeStyle = color;
    context.lineWidth = 14;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(906, 72); context.lineTo(938, 104); context.lineTo(906, 136);
    context.stroke();
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function makeMarkerTexture(focused, color) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const context = canvas.getContext('2d');
    const circle = (radius, fill) => {
        context.fillStyle = fill;
        context.beginPath();
        context.arc(80, 80, radius, 0, Math.PI * 2);
        context.fill();
    };
    circle(63, '#39291975');
    circle(55, '#fff2ce');
    circle(46, focused ? color : '#314632');
    context.fillStyle = focused ? '#233022' : '#fff2ce';
    context.fillRect(55, 74, 50, 12);
    context.fillRect(74, 55, 12, 50);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function Sign({ category, focused, onCategory, onHover }) {
    const { id, label, color, hotspot } = category;
    const marker = useRef();
    const face = useMemo(() => makeSignTexture(id, focused, color), [id, focused, color]);
    const pin = useMemo(() => makeMarkerTexture(focused, color), [focused, color]);
    const width = category.slug === 'hardware' ? 4.05 : 4.72;
    const height = width * 208 / 1024;
    const frame = useMemo(() => new RoundedBoxGeometry(width + .08, height + .08, .12, 3, .025), [width, height]);
    useEffect(() => () => face.dispose(), [face]);
    useEffect(() => () => pin.dispose(), [pin]);
    useEffect(() => () => frame.dispose(), [frame]);

    // Keep the touch target usable even when the whole room fits on a phone.
    useFrame(({ camera }) => {
        marker.current.scale.setScalar((focused ? 52 : 44) / camera.zoom);
    });
    const hover = event => { event.stopPropagation(); onHover(id); };
    return (
        <group
            onPointerOver={hover} onPointerMove={hover} onPointerOut={() => onHover(null)}
            onClick={event => { event.stopPropagation(); if (event.delta < 6) onCategory(id); }}
        >
            <group position={label}>
                {[-1, 1].map(side => (
                    <group key={side}>
                        <mesh position={[side * width * .34, -.51, -.1]} castShadow>
                            <boxGeometry args={[.085, .52, .10]} />
                            <meshStandardMaterial color="#634a2c" roughness={.86} />
                        </mesh>
                        <mesh position={[side * (width / 2 - .19), 0, .075]}>
                            <sphereGeometry args={[.036, 8, 6]} />
                            <meshStandardMaterial color="#d3af6c" metalness={.4} roughness={.6} />
                        </mesh>
                    </group>
                ))}
                <mesh geometry={frame} castShadow receiveShadow>
                    <meshStandardMaterial color="#634a2c" roughness={.86} />
                </mesh>
                <mesh position={[0, 0, .064]} userData={{ ignoreAO: true }}>
                    <planeGeometry args={[width, height]} />
                    <meshBasicMaterial map={face} toneMapped={false} />
                </mesh>
            </group>
            <sprite ref={marker} userData={{ workshopMarker: true }} position={hotspot} renderOrder={10}>
                <spriteMaterial map={pin} transparent toneMapped={false} depthTest={false} depthWrite={false} />
            </sprite>
        </group>
    );
}

export default function WorldSigns({ onCategory, activeArea, onHover }) {
    return categories.map(category => (
        <Sign key={category.id} category={category} focused={activeArea === category.id}
            onCategory={onCategory} onHover={onHover} />
    ));
}
