import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import DigitalDesktop from './DigitalDesktop';
import InventionBench from './InventionBench';
import Sketchbook from './Sketchbook';
import { workspaceOrigins } from './FocusCameraRig';

function PulloutTray() {
    const geometry = useMemo(() => new RoundedBoxGeometry(3.5, .09, 2.05, 3, .035), []);
    useEffect(() => () => geometry.dispose(), [geometry]);
    return <group>
        <mesh geometry={geometry} position={[0,-.055,0]} receiveShadow><meshStandardMaterial color="#92704c" roughness={.82}/></mesh>
        {[-1,1].map(side=><mesh key={side} position={[side*1.51,-.53,.83]}><cylinderGeometry args={[.045,.055,1.04,12]}/><meshStandardMaterial color="#493a28" roughness={.85}/></mesh>)}
        <mesh position={[0,-.83,.83]}><boxGeometry args={[3.05,.055,.065]}/><meshStandardMaterial color="#493a28" roughness={.85}/></mesh>
    </group>;
}

export default function ExperienceStage({ mode, active, projectId, onProject, onClose, reducedMotion, onGesture, onInspect, pageSide, spreadIndex, onSpread, partId, onPart, exploded, onExplode }) {
    const { gl } = useThree();
    useEffect(() => { gl.shadowMap.needsUpdate = true; }, [gl,mode,active]);
    if (mode === 'software') return <group position={workspaceOrigins.software}><DigitalDesktop {...{active,projectId,onProject,onClose,reducedMotion,onGesture,onInspect}}/></group>;
    if (mode === 'hardware') return <group name="Interactive invention bench" userData={{workspaceAsset:true}} position={workspaceOrigins.hardware}><PulloutTray/><InventionBench {...{active,projectId,onProject,onClose,reducedMotion,onGesture,onInspect,partId,onPart,exploded,onExplode}}/></group>;
    if (mode === 'craft') return <group name="Interactive sketchbook" userData={{workspaceAsset:true}} position={workspaceOrigins.craft} scale={.72}><Sketchbook {...{active,projectId,onProject,onClose,reducedMotion,onGesture,onInspect,pageSide,spreadIndex,onSpread}}/></group>;
    return null;
}
