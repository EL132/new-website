import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

const kinds = new Set(['hardware', 'craft']);

function visibleInHierarchy(object) {
    let current = object;
    while (current) {
        if (!current.visible) return false;
        current = current.parent;
    }
    return true;
}

function workspaceRoot(scene, workspace) {
    const marked = [];
    scene.traverse(object => {
        if (object.userData.workspaceAsset === true && visibleInHierarchy(object)) marked.push(object);
    });
    const matching = marked.filter(object => [object.userData.workspace, object.userData.workspaceType, object.userData.workspaceId].includes(workspace));
    if (matching.length === 1) return matching[0];
    if (marked.length === 1) return marked[0];
    throw new Error(marked.length ? 'More than one workspace is marked for export.' : 'No visible workspace asset is marked for export.');
}

function localClone(source, workspace) {
    source.updateWorldMatrix(true, true);
    const clone = source.clone(true);
    clone.name = `${workspace} · editable workspace`;
    clone.position.set(0, 0, 0);
    clone.quaternion.identity();
    clone.scale.set(1, 1, 1);
    clone.matrix.identity();
    clone.matrixWorld.identity();
    clone.matrixAutoUpdate = true;
    clone.userData = { ...clone.userData, exportedWorkspace: workspace, authoringOrigin: 'local' };
    const unsupported = [];
    clone.traverse(object => {
        if (object.isLine || object.isPoints || object.isCamera || object.isLight) unsupported.push(object);
    });
    unsupported.forEach(object => object.removeFromParent());
    clone.updateMatrixWorld(true);
    return clone;
}

/** Mount inside Canvas; no UI or exporter code is loaded in the normal experience. */
export default function WorkspaceAssetExport({ workspace }) {
    const { scene } = useThree();

    useEffect(() => {
        if (process.env.NODE_ENV !== 'development') return;
        const url = new URL(window.location.href);
        if (url.searchParams.get('authoring') !== '1') return;
        const routeKind = url.pathname.split('/').find(part => kinds.has(part));
        const kind = kinds.has(workspace) ? workspace : routeKind;
        const panel = document.createElement('div');
        const button = document.createElement('button');
        const status = document.createElement('span');
        Object.assign(panel.style, {
            position: 'fixed', right: '18px', bottom: '18px', zIndex: '10000',
            display: 'grid', gap: '7px', padding: '12px', borderRadius: '6px',
            background: '#f4f0e5ee', color: '#27352b', boxShadow: '0 3px 18px #0003',
            fontFamily: 'system-ui, sans-serif', maxWidth: '330px',
        });
        Object.assign(button.style, {
            minHeight: '40px', padding: '8px 13px', border: '1px solid #758167', borderRadius: '4px',
            background: '#e4ead9', color: '#27352b', font: 'inherit', fontSize: '13px', cursor: 'pointer',
        });
        Object.assign(status.style, { fontSize: '11px', lineHeight: '1.5', overflowWrap: 'anywhere' });
        button.type = 'button';
        button.textContent = 'export editable workspace';
        button.disabled = !kind;
        status.textContent = kind ? `${kind} · ready` : 'open the hardware or craft workspace first';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        panel.setAttribute('data-workspace-authoring', 'true');
        panel.append(button, status);
        document.body.append(panel);
        let mounted = true;

        const exportWorkspace = async () => {
            if (!kind || button.disabled) return;
            button.disabled = true;
            status.textContent = `${kind} · collecting editable geometry…`;
            try {
                const clone = localClone(workspaceRoot(scene, kind), kind);
                const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
                const binary = await new GLTFExporter().parseAsync(clone, { binary: true, onlyVisible: true });
                if (!(binary instanceof ArrayBuffer)) throw new Error('The exporter did not produce a binary GLB.');
                if (mounted) status.textContent = `${kind} · sending ${(binary.byteLength / 1048576).toFixed(2)} MB…`;
                // No custom content-type keeps this local binary POST a simple CORS request.
                const response = await fetch(`http://127.0.0.1:3004/${kind}`, { method: 'POST', body: binary });
                if (!response.ok) throw new Error(`The local export server returned ${response.status}.`);
                if (mounted) status.textContent = `${kind} · exported ${(binary.byteLength / 1048576).toFixed(2)} MB`;
            } catch (error) {
                if (mounted) status.textContent = `export failed: ${error.message}`;
            } finally {
                if (mounted) button.disabled = false;
            }
        };
        button.addEventListener('click', exportWorkspace);
        return () => {
            mounted = false;
            button.removeEventListener('click', exportWorkspace);
            panel.remove();
        };
    }, [scene, workspace]);

    return null;
}
