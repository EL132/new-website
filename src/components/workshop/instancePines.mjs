import { InstancedMesh, Matrix4 } from 'three';

/** Batch only identical, static forest geometry; project objects stay separate. */
export function instancePines(scene, isInteractive) {
    scene.updateMatrixWorld(true);
    const groups = new Map();
    scene.traverse(object => {
        if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh || object.morphTargetInfluences?.length || isInteractive(object)) return;
        let current = object;
        let pine = false;
        while (current) {
            if (!current.visible) return;
            if (/pine/i.test(current.name)) pine = true;
            if (current === scene) break;
            current = current.parent;
        }
        if (!pine) return;
        const list = Array.isArray(object.material) ? object.material : [object.material];
        const key = `${object.geometry.uuid}:${list.map(material => material.uuid).join(',')}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(object);
    });
    const inverseRoot = scene.matrixWorld.clone().invert();
    const local = new Matrix4();
    const batches = [];
    const hidden = [];
    groups.forEach(objects => {
        if (objects.length < 2) return;
        const first = objects[0];
        const batch = new InstancedMesh(first.geometry, first.material, objects.length);
        batch.name = `pine instances · ${first.name}`;
        batch.castShadow = true;
        batch.receiveShadow = true;
        batch.raycast = () => null;
        objects.forEach((object, index) => {
            local.multiplyMatrices(inverseRoot, object.matrixWorld);
            batch.setMatrixAt(index, local);
            hidden.push({ object, raycast: object.raycast });
            object.visible = false;
            object.raycast = () => null;
        });
        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingBox();
        batch.computeBoundingSphere();
        scene.add(batch);
        batches.push(batch);
    });
    return {
        batches,
        originalCount: hidden.length,
        dispose() {
            batches.forEach(batch => { scene.remove(batch); batch.dispose(); });
            hidden.forEach(({ object, raycast }) => { object.visible = true; object.raycast = raycast; });
        },
    };
}
