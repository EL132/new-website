import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferGeometry, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, MathUtils, Path, Shape, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { benchCloseupWidth, inventionFocus, inventionParts, pigeonPost } from './inventionData';
import { canvasTexture, createAssemblyMatTexture, createBenchLabelTexture, createBenchWoodTexture, createDisplayTexture, createFrontInstructionTexture, createInventionPaper } from './inventionTextures';

export { inventionFocus, inventionParts } from './inventionData';

const DEVICE_ORIGIN = [-.74, .015, -.12];
const DEVICE_YAW = .50;
const noRaycast = () => null;
const clampDelta = delta => Math.min(delta, .05);
const targetColor = new Color('#ffb64a');
const axisVectors = Object.fromEntries(inventionParts.map(part => [part.id, new Vector3(...part.axis)]));

function SoftBox({ size, radius = .012, color, map, roughness = .65, metalness = 0, ...props }) {
    const [width, height, depth] = size;
    const geometry = useMemo(() => new RoundedBoxGeometry(width, height, depth, 4, Math.min(radius, Math.min(width, height, depth) * .45)), [width, height, depth, radius]);
    useEffect(() => () => geometry.dispose(), [geometry]);
    return <mesh {...props} geometry={geometry} castShadow={false} receiveShadow><meshStandardMaterial color={color} map={map} roughness={roughness} metalness={metalness} /></mesh>;
}

function Screw({ position, radius = .010 }) {
    return <mesh position={position} rotation={[Math.PI / 2, 0, 0]} castShadow={false}><cylinderGeometry args={[radius, radius, .008, 16]} /><meshStandardMaterial color="#3d4341" roughness={.43} metalness={.65} /></mesh>;
}

/** Real notched silhouettes and charred extrusion edges, rather than painted tabs. */
function panelGeometry(width, height, holes) {
    const shape = new Shape();
    const x = width / 2, y = height / 2, inset = .014;
    shape.moveTo(-x, -y);
    const edge = (ax, ay, bx, by, nx, ny, segments) => {
        for (let i = 0; i < segments; i += 1) {
            const insetBy = i % 2 ? inset : 0;
            const t0 = i / segments, t1 = (i + 1) / segments;
            shape.lineTo(ax + (bx - ax) * t0 + nx * insetBy, ay + (by - ay) * t0 + ny * insetBy);
            shape.lineTo(ax + (bx - ax) * t1 + nx * insetBy, ay + (by - ay) * t1 + ny * insetBy);
        }
        shape.lineTo(bx, by);
    };
    edge(-x, -y, x, -y, 0, 1, 12); edge(x, -y, x, y, -1, 0, 10);
    edge(x, y, -x, y, 0, -1, 12); edge(-x, y, -x, -y, 1, 0, 10);
    shape.closePath();
    holes.forEach(([cx, cy, w, h]) => {
        const path = new Path();
        path.moveTo(cx - w / 2, cy - h / 2); path.lineTo(cx - w / 2, cy + h / 2);
        path.lineTo(cx + w / 2, cy + h / 2); path.lineTo(cx + w / 2, cy - h / 2); path.closePath();
        shape.holes.push(path);
    });
    return new ExtrudeGeometry(shape, { depth: .030, bevelEnabled: true, bevelSegments: 2, bevelSize: .0015, bevelThickness: .0015, steps: 1, material: 0, extrudeMaterial: 1 });
}
const NO_HOLES = [];
const FRONT_HOLES = [[0,.215,.60,.235],[-.31,-.28,.072,.072],[.31,-.28,.072,.072]];
const SIDE_HOLES = [[-.25,.255,.18,.145],[.25,.255,.18,.145],[-.35,-.17,.17,.17],[.045,-.14,.41,.49]];
function WoodPanel({ wood, width = 1.16, height = 1.03, holes = NO_HOLES }) {
    const geometry = useMemo(() => panelGeometry(width, height, holes), [width, height, holes]);
    useEffect(() => () => geometry.dispose(), [geometry]);
    return <mesh geometry={geometry} castShadow={false} receiveShadow>
        <meshStandardMaterial attach="material-0" map={wood} color="#e8d5ad" roughness={.88}/>
        <meshStandardMaterial attach="material-1" color="#69492e" roughness={.94}/>
    </mesh>;
}

function FrontPanel({ wood, instructions }) {
    return <>
        <WoodPanel wood={wood} holes={FRONT_HOLES}/>
        {[-.31,.31].map((x,index)=><group key={x} position={[x,-.28,.028]}>
            <SoftBox size={[.072,.072,.018]} color="#27382f" radius={.003}/>
            <SoftBox position={[0,0,.014]} size={[.035,.035,.021]} color={index ? '#b2b7a7' : '#c7cbbb'} radius={.006}/>
            <Screw position={[-.024,-.024,.010]} radius={.005}/><Screw position={[.024,.024,.010]} radius={.005}/>
        </group>)}
        <mesh position={[0,-.145,.033]} raycast={noRaycast}><planeGeometry args={[.66,.13]}/><meshBasicMaterial map={instructions} transparent toneMapped={false} depthWrite={false}/></mesh>
    </>;
}

function Window({ x, y, width, height, cross = false }) {
    return <group position={[x,y,0]}>
        <SoftBox position={[0,0,-.008]} size={[width-.01,height-.01,.018]} color="#152733" radius={.002}/>
        {[-1,1].map(side=><mesh key={side} position={[side*.039,0,.006]}><sphereGeometry args={[.012,16,8]}/><meshStandardMaterial color="#a2d3f0" emissive="#448ace" emissiveIntensity={1.3} roughness={.3}/></mesh>)}
        {cross && <>
            <SoftBox position={[0,0,.035]} size={[.012,height,.016]} color="#aa885b" radius={.001}/>
            <SoftBox position={[0,0,.035]} size={[width,.012,.016]} color="#aa885b" radius={.001}/>
        </>}
    </group>;
}

function SideFacade({ wood }) {
    return <>
        <WoodPanel wood={wood} width={1.10} holes={SIDE_HOLES}/>
        <Window x={-.25} y={.255} width={.18} height={.145}/>
        <Window x={.25} y={.255} width={.18} height={.145}/>
        <Window x={-.35} y={-.17} width={.17} height={.17} cross/>
        <SoftBox name="Inset side door" position={[.045,-.14,.012]} size={[.388,.466,.025]} color="#dec69b" map={wood} radius={.002} roughness={.9}/>
        {[-.32,.035].map(y=><group key={y} position={[-.16,y,.035]}>
            <SoftBox size={[.028,.05,.007]} color="#9d855f" radius={.002} metalness={.45} roughness={.6}/>
            <mesh rotation={[0,0,0]}><cylinderGeometry args={[.006,.006,.054,12]}/><meshStandardMaterial color="#a4916b" metalness={.5} roughness={.5}/></mesh>
        </group>)}
        <mesh position={[.18,-.14,.030]}><circleGeometry args={[.009,20]}/><meshStandardMaterial color="#354338" roughness={.8}/></mesh>
    </>;
}

function Display({ texture }) {
    return <>
        <SoftBox size={[.74,.32,.025]} color="#31563e" radius={.005} roughness={.62}/>
        <SoftBox position={[0,0,.022]} size={[.64,.255,.034]} color="#192820" radius={.010} roughness={.4}/>
        <mesh position={[0,0,.041]}><planeGeometry args={[.55,.18]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>
        {[-.34,.34].map(x=>[-.13,.13].map(y=><Screw key={`${x}-${y}`} position={[x,y,.020]} radius={.008}/>))}
        {Array.from({length:8},(_,i)=><SoftBox key={i} position={[-.21+i*.060,-.172,-.006]} size={[.013,.025,.013]} color="#c9b77c" radius={.001} metalness={.65} roughness={.4}/>)}
    </>;
}

function Electronics() {
    return <>
        <SoftBox name="Illustrative electronics carrier" size={[.78,.030,.56]} color="#2d5841" radius={.01} roughness={.75}/>
        <SoftBox position={[-.07,.035,-.035]} size={[.29,.045,.28]} color="#809188" radius={.004} metalness={.7} roughness={.45}/>
        <SoftBox position={[-.07,.061,-.035]} size={[.21,.008,.20]} color="#728078" radius={.002} metalness={.7} roughness={.35}/>
        {[-.31,.22].map(x=><group key={x}>
            <SoftBox position={[x,.031,-.035]} size={[.042,.033,.34]} color="#24352b" radius={.002}/>
            {Array.from({length:8},(_,i)=><mesh key={i} position={[x,.053,-.17+i*.04]}><cylinderGeometry args={[.005,.005,.018,8]}/><meshStandardMaterial color="#c8b27c" metalness={.7} roughness={.4}/></mesh>)}
        </group>)}
        <SoftBox position={[-.07,.028,.186]} size={[.11,.029,.076]} color="#b3bab2" radius={.004} metalness={.8} roughness={.3}/>
        <group position={[-.285,.045,.175]}>
            <SoftBox size={[.12,.018,.12]} color="#397b70" radius={.004}/>
            <mesh position={[0,.017,0]}><cylinderGeometry args={[.030,.030,.016,20]}/><meshStandardMaterial color="#a9b8af" metalness={.7} roughness={.4}/></mesh>
            <mesh position={[0,.026,0]}><cylinderGeometry args={[.007,.007,.002,16]}/><meshStandardMaterial color="#172a21" roughness={.85}/></mesh>
        </group>
        <group position={[.25,.11,-.185]}>
            <SoftBox size={[.16,.17,.105]} color="#3a556b" radius={.007} roughness={.65}/>
            <mesh position={[0,.094,0]}><cylinderGeometry args={[.027,.027,.019,20]}/><meshStandardMaterial color="#d9d7c6" roughness={.75}/></mesh>
            <SoftBox position={[.024,.108,0]} size={[.12,.02,.031]} color="#d9d7c6" radius={.004}/>
        </group>
        {[-.31,.31].map(x=>[-.20,.20].map(z=><mesh key={`${x}-${z}`} position={[x,-.036,z]}><cylinderGeometry args={[.018,.018,.065,16]}/><meshStandardMaterial color="#b4a078" metalness={.5} roughness={.5}/></mesh>))}
    </>;
}

function AssemblyGuides({ visible }) {
    const geometry = useMemo(() => {
        const values=[];
        inventionParts.forEach(part=>values.push(...part.assembled,...part.separated));
        const next=new BufferGeometry(); next.setAttribute('position',new Float32BufferAttribute(values,3)); return next;
    },[]);
    useEffect(()=>()=>geometry.dispose(),[geometry]);
    return <lineSegments name="Assembly alignment guides" geometry={geometry} visible={visible} raycast={noRaycast} userData={{ignoreAO:true}}>
        <lineBasicMaterial color="#b8c2a9" transparent opacity={.32}/>
    </lineSegments>;
}

function BenchButton({ x, title, primary, narrow, onPress }) {
    const { gl } = useThree();
    const texture = useMemo(() => createBenchLabelTexture(title, primary, narrow), [title, primary, narrow]);
    useEffect(() => () => texture.dispose(), [texture]);
    const width = narrow ? 1.84 : 1.48;
    const height = width * texture.image.height / texture.image.width;
    return <group position={[x, narrow ? -.15 : -.08, 1.12]} rotation={[-.42, 0, 0]}>
        <SoftBox size={[width + .03, height + .03, .05]} color="#d4c29c" radius={.016} />
        <mesh position={[0, 0, .026]}
            onPointerOver={event => { event.stopPropagation(); gl.domElement.style.cursor = 'pointer'; }}
            onPointerOut={() => { gl.domElement.style.cursor = 'grab'; }}
            onClick={event => { event.stopPropagation(); if (event.delta < 6) onPress(); }}>
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
    </group>;
}

function Paper({ visible, part, preview, onGesture, reducedMotion, onAction }) {
    const group = useRef(); const { invalidate, gl } = useThree();
    const [images, setImages] = useState({});
    const src = pigeonPost.assets[part?.photo.asset ?? 0].src;
    const image = images[src];
    useEffect(() => {
        if (!visible || image) return;
        const next = new Image();
        next.onload = () => setImages(previous => ({ ...previous, [src]: next }));
        next.src = src;
        return () => { next.onload = null; };
    }, [visible, src, image]);
    const { canvas, hitRegions } = useMemo(() => createInventionPaper(part, image, preview), [part, image, preview]);
    const texture = useMemo(() => canvasTexture(canvas), [canvas]);
    const width = 1.48;
    const height = width * canvas.height / canvas.width;
    useEffect(() => () => texture.dispose(), [texture]);
    useFrame((_, delta) => {
        if (!group.current) return;
        const target = visible ? 1 : .001;
        const next = reducedMotion ? target : MathUtils.damp(group.current.scale.x, target, 12, clampDelta(delta));
        group.current.scale.setScalar(next); group.current.visible = visible || next > .01;
        if (Math.abs(next - target) > .001) invalidate();
    });
    const hitAt = event => event.uv && hitRegions.find(region => {
        const x = event.uv.x * canvas.width, y = (1 - event.uv.y) * canvas.height;
        return x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height;
    });
    return <group name="Project annotation paper" ref={group} position={[1.25, 1.055, .30]} rotation={[-.42, 0, -.012]} scale={.001}>
        <SoftBox size={[width + .025, height + .025, .018]} color="#c6b48e" radius={.007} roughness={.94} />
        <mesh position={[0, 0, .011]}
            onPointerOver={event => event.stopPropagation()}
            onPointerMove={event => { event.stopPropagation(); gl.domElement.style.cursor = hitAt(event) ? 'pointer' : 'default'; }}
            onPointerOut={() => { onGesture?.(false); gl.domElement.style.cursor = 'grab'; }}
            onPointerDown={event => { event.stopPropagation(); onGesture?.(true); }}
            onPointerUp={() => onGesture?.(false)}
            onPointerCancel={() => onGesture?.(false)}
            onClick={event => {
                event.stopPropagation();
                if (!visible || event.delta >= 6) return;
                const hit = hitAt(event);
                if (hit?.action) onAction(hit.action);
                else if (hit?.href) window.open(hit.href, '_blank', 'noopener,noreferrer');
            }}>
            <planeGeometry args={[width, height]} /><meshBasicMaterial map={texture} toneMapped={false} side={DoubleSide} />
        </mesh>
    </group>;
}

/** Local desk origin: X/Z horizontal, Y up. No lights/camera/global handlers. */
export default function InventionBench({ projectId = 'pigeon-post', active = true, partId, exploded: controlledExploded, onPart, onExplode, onProject, onClose, reducedMotion = false, onGesture, onInspect }) {
    const [internalExploded,setInternalExploded]=useState(false);
    const [internalPart,setInternalPart]=useState(null);
    const [hovered,setHovered]=useState(null);
    const [readingOverview, setReadingOverview] = useState(false);
    const exploded=active && (controlledExploded ?? internalExploded);
    const selected=active ? (partId === undefined ? internalPart : partId) : null;
    const {invalidate,gl,size}=useThree();
    const narrow = size.width < benchCloseupWidth;
    const focusPaper = narrow && exploded && !selected && readingOverview;
    const refs=useRef({}); const originalMaterials=useRef(new WeakMap());
    const inspectCallback=useRef(onInspect); inspectCallback.current=onInspect;
    const target=useMemo(()=>new Vector3(),[]);
    const textures=useMemo(()=>({wood:createBenchWoodTexture(),display:createDisplayTexture(),instructions:createFrontInstructionTexture(),mat:createAssemblyMatTexture()}),[]);
    useEffect(()=>()=>Object.values(textures).forEach(texture=>texture.dispose()),[textures]);
    const setExploded=useCallback(value=>{if(controlledExploded===undefined)setInternalExploded(value);onExplode?.(value);},[controlledExploded,onExplode]);
    const setPart=useCallback(value=>{if(partId===undefined)setInternalPart(value);onPart?.(value);},[partId,onPart]);
    const assemble=useCallback(()=>{setPart(null);setExploded(false);setHovered(null);onGesture?.(false);},[setPart,setExploded,onGesture]);
    useEffect(()=>{if(!active){setInternalPart(null);setInternalExploded(false);setHovered(null);onGesture?.(false);}},[active,onGesture]);
    useEffect(() => {
        if (!narrow || !exploded || selected) setReadingOverview(false);
    }, [narrow, exploded, selected]);
    useEffect(()=>{invalidate();inspectCallback.current?.({projectId:pigeonPost.id,partId:selected,exploded,focusPaper,focus:inventionFocus});},[selected,exploded,focusPaper,invalidate]);
    useEffect(()=>()=>{onGesture?.(false);gl.domElement.style.cursor='grab';},[gl,onGesture]);
    useEffect(()=>{
        inventionParts.forEach(part=>refs.current[part.id]?.traverse(object=>{
            if(!object.isMesh)return;
            const materials=Array.isArray(object.material)?object.material:[object.material];
            materials.forEach(material=>{
                if (!originalMaterials.current.has(material)) originalMaterials.current.set(material, {
                    emission: material.emissive?.clone(), intensity: material.emissiveIntensity,
                    opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite,
                });
                const original = originalMaterials.current.get(material);
                // Let a selected rear panel or circuit board show through the shell.
                const ghost = selected && selected !== part.id;
                const transparent = ghost ? true : original.transparent;
                if (material.transparent !== transparent) {
                    material.transparent = transparent;
                    material.needsUpdate = true;
                }
                material.opacity = ghost ? (hovered === part.id ? .48 : .23) : original.opacity;
                material.depthWrite = ghost ? false : original.depthWrite;
                if (!material.emissive || original.emission.getHex() !== 0) return;
                const highlighted = active && (selected === part.id || hovered === part.id);
                const tint = material.map === textures.wood ? targetColor : material.color;
                material.emissive.copy(highlighted ? tint : original.emission);
                material.emissiveIntensity = highlighted ? (selected === part.id ? .40 : .20) : original.intensity;
            });
        }));
        invalidate();
    },[active,hovered,selected,invalidate,textures.wood]);
    useFrame((_,delta)=>{
        let moving=false;
        inventionParts.forEach(part=>{
            const object=refs.current[part.id];if(!object)return;
            target.set(...(exploded ? part.separated : part.assembled));
            if(exploded && selected===part.id)target.addScaledVector(axisVectors[part.id],.065);
            const factor=reducedMotion ? 1 : 1-Math.exp(-11*clampDelta(delta));
            object.position.lerp(target,factor);
            if(object.position.distanceTo(target)>.001)moving=true;
            else object.position.copy(target);
        });
        if(moving)invalidate();
    });
    const select=(event,part)=>{
        event.stopPropagation();if(!active || event.delta>=6)return;
        if(!exploded){setExploded(true);setPart(null);}else setPart(selected===part.id?null:part.id);
    };
    const paperAction = action => {
        if (action === 'read') setReadingOverview(true);
        else if (action === 'back') {
            if (selected) setPart(null);
            else if (focusPaper) setReadingOverview(false);
            else assemble();
        } else {
            const index = inventionParts.findIndex(part => part.id === selected);
            const step = action === 'previous' ? -1 : 1;
            setPart(inventionParts[(index + step + inventionParts.length) % inventionParts.length].id);
        }
    };
    const hover=(event,id)=>{event.stopPropagation();if(!active)return;setHovered(id);gl.domElement.style.cursor='pointer';};
    const partContent=part=>{
        if(part.id==='enclosure' || part.id==='lid')return <WoodPanel wood={textures.wood} width={1.22} height={1.16}/>;
        if(part.id==='side-left')return <SideFacade wood={textures.wood}/>;
        if(part.id==='side-right')return <WoodPanel wood={textures.wood} width={1.10}/>;
        if(part.id==='rear')return <WoodPanel wood={textures.wood}/>;
        if(part.id==='front')return <FrontPanel wood={textures.wood} instructions={textures.instructions}/>;
        if(part.id==='display')return <Display texture={textures.display}/>;
        return <Electronics/>;
    };
    return <group userData={{projectId:pigeonPost.id,requestedProjectId:projectId,experience:'aligned illustrative assembly'}}>
        <SoftBox position={[0,.018,0]} size={[2.82,.036,1.82]} radius={.04} color="#3c5548" roughness={.96}/>
        <mesh position={[0,.039,0]} rotation={[-Math.PI/2,0,0]} receiveShadow onPointerOver={event=>event.stopPropagation()}
            onClick={event=>{event.stopPropagation();if(active && event.delta<6)assemble();}}>
            <planeGeometry args={[2.78,1.78]}/><meshStandardMaterial map={textures.mat} roughness={.98}/>
        </mesh>
        <group name="Pigeon Post assembly" position={DEVICE_ORIGIN} rotation={[0,DEVICE_YAW,0]}>
            <AssemblyGuides visible={exploded}/>
            {inventionParts.map(part=><group name={`${part.number} · ${part.label}`} userData={{partId:part.id}} key={part.id}
                ref={element=>{refs.current[part.id]=element;}} position={part.assembled} rotation={part.orientation}
                onPointerOver={event=>hover(event,part.id)}
                onPointerOut={()=>{setHovered(null);onGesture?.(false);gl.domElement.style.cursor='grab';}}
                onPointerDown={event=>{event.stopPropagation();if(active)onGesture?.(true);}}
                onPointerUp={event=>{event.stopPropagation();onGesture?.(false);}}
                onPointerCancel={()=>onGesture?.(false)} onClick={event=>select(event,part)}>{partContent(part)}</group>)}
        </group>
        {!(narrow && (selected || focusPaper)) && <>
            <BenchButton x={narrow ? -.98 : -.81} narrow={narrow} primary
                title={exploded ? 'reassemble' : 'open Pigeon Post →'}
                onPress={() => {
                    if (!active) return;
                    if (exploded) assemble();
                    else { onProject?.(pigeonPost.id); setExploded(true); }
                }} />
            <BenchButton x={narrow ? .98 : .81} narrow={narrow} title="← workshop"
                onPress={() => { if (active) { assemble(); onClose?.(); } }} />
        </>}
        <Paper visible={exploded} part={inventionParts.find(part=>part.id===selected)}
            preview={narrow && !selected && !focusPaper} onAction={paperAction} onGesture={onGesture} reducedMotion={reducedMotion} />
    </group>;
}
