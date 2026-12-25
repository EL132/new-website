import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { TOUCH, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SmoothZoom } from './SmoothZoom.mjs';
import { benchCloseupWidth } from './inventionData';

export const overviewPosition = new Vector3(8, 12, 20);
export const overviewTarget = new Vector3(-1.7, 1.25, -0.5);
export const workspaceOrigins = {
    software: [-1.75, 2.04, -3.046],
    hardware: [3.65, 1.31, -1.55],
    craft: [-8.65, 1.1904, 0.4],
};

export function workspaceView(mode, size, pageSide, focusPaper) {
    const origin = new Vector3(...workspaceOrigins[mode]);
    if (mode === 'software') return { target: origin, position: origin.clone().add(new Vector3(0, .85, 4)), width: 1.78, height: 1.2 };
    if (mode === 'hardware') {
        if (size.width < benchCloseupWidth && focusPaper) {
            const target = origin.clone().add(new Vector3(1.25, 1.055, .30));
            return { target, position: target.clone().add(new Vector3(0, 1.6, 3.8)), width: 1.65, height: 2.26 };
        }
        return { target: origin.clone().add(new Vector3(0, .88, .22)), position: origin.clone().add(new Vector3(0, 2.8, 4.5)), width: 4.3, height: 2.72 };
    }
    // Pan towards the chosen leaf without losing the facing page when both fit.
    const halfView = size.width * 1.38 / (2 * (size.height - 112));
    const offset = Math.min(.504, Math.abs(halfView - 1.08));
    const target = origin.clone().add(new Vector3(pageSide === 'left' ? -offset : pageSide ? offset : 0, .1, 0));
    return { target, position: target.clone().add(new Vector3(0, 5, 0)), up: new Vector3(0, 0, -1), width: pageSide ? 1.15 : 2.2, height: pageSide ? 1.38 : 1.56 };
}

/** Keep one canvas alive across URL changes and restore the exact explored view. */
export default function FocusCameraRig({ mode, pageSide, focusPaper, gesture, reducedMotion, onControlStart, onControlEnd, onTransition }) {
    const { camera, gl, size, invalidate } = useThree();
    const controlsRef = useRef();
    const zoomRef = useRef();
    const saved = useRef(null);
    const journey = useRef(null);
    const previousMode = useRef(null);
    const transitionCallback = useRef(onTransition);
    transitionCallback.current = onTransition;

    useEffect(() => {
        const controls = new OrbitControls(camera, gl.domElement);
        camera.up.set(0, 1, 0);
        controls.target.copy(overviewTarget);
        camera.lookAt(overviewTarget);
        camera.zoom = Math.min(gl.domElement.clientWidth / 22, gl.domElement.clientHeight / 11.5);
        camera.updateProjectionMatrix();
        controls.enablePan = false;
        controls.enableZoom = false;
        controls.dampingFactor = .09;
        controls.rotateSpeed = .5;
        controls.touches.TWO = TOUCH.DOLLY_ROTATE;
        controls.minPolarAngle = .3;
        controls.maxPolarAngle = 1.3;
        const start = () => onControlStart();
        const end = () => onControlEnd();
        controls.addEventListener('change', invalidate);
        controls.addEventListener('start', start);
        controls.addEventListener('end', end);
        const zoom = new SmoothZoom(camera, gl.domElement, { invalidate });
        controlsRef.current = controls;
        zoomRef.current = zoom;
        return () => {
            controls.removeEventListener('change', invalidate);
            controls.removeEventListener('start', start);
            controls.removeEventListener('end', end);
            controls.dispose(); zoom.dispose();
        };
    }, [camera, gl, invalidate, onControlStart, onControlEnd]);

    useEffect(() => {
        const controls = controlsRef.current;
        const zoom = zoomRef.current;
        if (!controls || !zoom) return;
        const retainedPosition = camera.position.clone();
        const retainedTarget = controls.target.clone();
        controls.enableDamping = false;
        controls.update();
        camera.position.copy(retainedPosition);
        controls.target.copy(retainedTarget);
        camera.lookAt(retainedTarget);
        controls.enableDamping = !reducedMotion;
        zoom.reducedMotion = reducedMotion;
        const overviewZoom = Math.min(size.width / 22, size.height / 11.5);
        let destination;
        if (mode) {
            // Preserve the user's zoom relative to the viewport, including after rotation.
            if (!previousMode.current && !saved.current) saved.current = { position: camera.position.clone(), target: controls.target.clone(), up: camera.up.clone(), scale: camera.zoom / overviewZoom };
            const focus = workspaceView(mode, { width: size.width, height: size.height }, pageSide, focusPaper);
            destination = { ...focus, up: focus.up || new Vector3(0, 1, 0), zoom: Math.min(size.width / focus.width, (size.height - 112) / focus.height) };
        } else if (previousMode.current && saved.current) {
            destination = { ...saved.current, zoom: saved.current.scale * overviewZoom };
        } else {
            camera.zoom = overviewZoom; zoom.setBounds(overviewZoom * .8, overviewZoom * 5); zoom.sync(camera.zoom);
            camera.updateProjectionMatrix(); invalidate();
            return;
        }
        previousMode.current = mode;
        journey.current = { from: { position: camera.position.clone(), target: controls.target.clone(), up: camera.up.clone(), zoom: camera.zoom }, to: destination, start: performance.now(), duration: reducedMotion ? 0 : 760 };
        controls.enabled = false;
        transitionCallback.current?.(true);
        invalidate();
    }, [camera, invalidate, mode, pageSide, focusPaper, reducedMotion, size.width, size.height]);

    useEffect(() => {
        if (controlsRef.current) controlsRef.current.enabled = !journey.current && !mode && !gesture;
    }, [mode, gesture]);

    useFrame((state, delta) => {
        const controls = controlsRef.current;
        const zoom = zoomRef.current;
        if (!controls || !zoom) return;
        const move = journey.current;
        if (move) {
            const t = move.duration ? Math.min(1, (performance.now() - move.start) / move.duration) : 1;
            const blend = t * t * (3 - 2 * t);
            camera.position.lerpVectors(move.from.position, move.to.position, blend);
            controls.target.lerpVectors(move.from.target, move.to.target, blend);
            camera.up.lerpVectors(move.from.up, move.to.up, blend).normalize();
            camera.zoom = move.from.zoom + (move.to.zoom - move.from.zoom) * blend;
            camera.lookAt(controls.target);
            camera.updateProjectionMatrix(); zoom.sync(camera.zoom);
            if (t === 1) {
                journey.current = null;
                controls.enabled = !mode && !gesture;
                // Focused workspaces have their own gestures; freeze room zoom.
                zoom.setBounds(mode ? camera.zoom : Math.min(size.width / 22, size.height / 11.5) * .8, mode ? camera.zoom : Math.min(size.width / 22, size.height / 11.5) * 5);
                zoom.sync(camera.zoom);
                if (!mode) saved.current = null;
                transitionCallback.current?.(false);
            } else invalidate();
        } else if (!mode && !gesture) zoom.update(delta);
        if (!journey.current && !mode) controls.update();
    });
    return null;
}
