import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { categories } from '../components/workshop/categories';
import { projects } from '../components/workshop/projects';
import styles from './styles/MakingThings.module.css';

const WorkshopScene = lazy(() => import('../components/workshop/WorkshopScene'));

class SceneBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() { this.props.onError(); }
    render() { return this.state.failed ? null : this.props.children; }
}

function useReducedMotion() {
    const [reducedMotion, setReducedMotion] = useState(false);
    useEffect(() => {
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReducedMotion(preference.matches);
        update();
        preference.addEventListener('change', update);
        return () => preference.removeEventListener('change', update);
    }, []);
    return reducedMotion;
}

function AccessibleReader({ selection, onProject, onCategory, readerRef }) {
    const project = projects.find(item => item.id === selection.projectId);
    const category = categories.find(item => item.id === (project?.category || selection.categoryId));
    return (
        <section className={styles.visuallyHidden} ref={readerRef} tabIndex={-1} aria-label={project?.title || category.id}>
            <h2>{project?.title || category.id}</h2>
            {project ? (
                <>
                    <p>{project.status}{project.year ? ` · ${project.year}` : ''}</p>
                    <p>{project.description}</p>
                    <p>{project.toolsMaterials.join(', ')}</p>
                    {project.links.map(link => <a key={link.href} href={link.href} target="_blank" rel="noreferrer">{link.label}</a>)}
                    {project.assets.map(asset => <a key={asset.src} href={asset.src} target="_blank" rel="noreferrer">{asset.alt || asset.label || 'view project file'}</a>)}
                    <button type="button" onClick={() => onCategory(project.category)}>more from {project.category}</button>
                </>
            ) : (
                <>
                    <p>{category.description}</p>
                    {projects.filter(item => item.category === category.id).map(item => <button key={item.id} type="button" onClick={() => onProject(item.id)}>{item.title}{item.comingSoon ? ' · coming soon' : ''}</button>)}
                </>
            )}
            <p>Click the clearing or press Escape to return to the workshop.</p>
        </section>
    );
}

function StillWorkshop({ onCategory, onHome }) {
    return (
        <svg className={styles.stillWorkshop} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid meet" aria-label="workshop preview: select a workbench to explore projects">
            <image href="/assets/workshop/workshop-preview.png" width="1600" height="1000" preserveAspectRatio="xMidYMid meet" />
            <path d="M530 250H1020V585H530Z" className={styles.stillArea} onClick={() => onCategory(categories[0].id)} />
            <path d="M1060 400H1420V725H1060Z" className={styles.stillArea} onClick={() => onCategory(categories[1].id)} />
            <path d="M220 470H660V820H220ZM1030 720H1410V960H1030Z" className={styles.stillArea} onClick={() => onCategory(categories[2].id)} />
            <path d="M40 675H190V850H40Z" className={styles.stillArea} onClick={onHome} />
        </svg>
    );
}

function MakingThings() {
    const navigate = useNavigate();
    const [selection, setSelection] = useState(null);
    const [focusedTarget, setFocusedTarget] = useState(null);
    const [sceneState, setSceneState] = useState('checking');
    const readerRef = useRef(null);
    const controlRefs = useRef({});
    const returnFocus = useRef(null);
    const selectionRef = useRef(null);
    selectionRef.current = selection;
    const reducedMotion = useReducedMotion();
    const onDismiss = useCallback(() => {
        if (!selectionRef.current) return;
        setSelection(null);
        const target = returnFocus.current;
        setFocusedTarget(target);
        window.requestAnimationFrame(() => controlRefs.current[target]?.focus({ preventScroll: true }));
    }, []);

    useEffect(() => {
        document.title = 'the workshop · elias';
        return () => { document.body.style.cursor = ''; };
    }, []);

    useEffect(() => {
        try {
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
            setSceneState(context ? 'loading' : 'unavailable');
            context?.getExtension('WEBGL_lose_context')?.loseContext();
        } catch { setSceneState('unavailable'); }
    }, []);

    useEffect(() => {
        const handleKey = event => {
            if (event.key === 'Escape') onDismiss();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [onDismiss]);

    useEffect(() => {
        if (selection) readerRef.current?.focus({ preventScroll: true });
    }, [selection]);

    const onReady = useCallback(() => setSceneState('ready'), []);
    const onError = useCallback(() => setSceneState('unavailable'), []);
    const onHome = useCallback(() => navigate('/'), [navigate]);
    const onProject = useCallback(projectId => {
        if (projects.some(project => project.id === projectId)) {
            returnFocus.current = projectId;
            setSelection({ projectId });
        }
    }, []);
    const onCategory = useCallback(categoryId => {
        if (categories.some(category => category.id === categoryId)) {
            returnFocus.current = categoryId;
            setSelection({ categoryId });
        }
    }, []);
    const selectedProject = projects.find(project => project.id === selection?.projectId);

    return (
        <main className={styles.immersivePage} aria-label="elias's forest workshop">
            <h1 className={styles.visuallyHidden}>things i make — a forest workshop</h1>
            {sceneState !== 'ready' ? <StillWorkshop onCategory={onCategory} onHome={onHome} /> : null}
            {sceneState === 'loading' || sceneState === 'ready' ? (
                <div className={`${styles.scene} ${sceneState === 'ready' ? styles.ready : ''}`}>
                    <SceneBoundary onError={onError}>
                        <Suspense fallback={null}>
                            <WorkshopScene selection={selection} focusedTarget={focusedTarget} onProject={onProject} onCategory={onCategory} onHome={onHome} onDismiss={onDismiss} onReady={onReady} onError={onError} reducedMotion={reducedMotion} />
                        </Suspense>
                    </SceneBoundary>
                </div>
            ) : null}
            <p className={styles.visuallyHidden} aria-live="polite">{sceneState === 'ready' ? 'The workshop is ready. Click a project object or wooden area sign. Drag to look around, and scroll or pinch to zoom.' : sceneState === 'unavailable' ? 'The 3D view is unavailable. Select an area in the workshop preview, or use the accessible project list.' : 'Opening the workshop.'}{selection ? ` ${selectedProject?.title || selection.categoryId} is open.` : ''}</p>
            <nav className={styles.visuallyHidden} aria-label="accessible workshop navigation">
                <p>These controls are keyboard equivalents for the objects and signs in the scene. Escape closes the reading board.</p>
                <button type="button" onClick={onHome} onFocus={() => setFocusedTarget('home')} onBlur={() => setFocusedTarget(null)}>home</button>
                {categories.map(category => <button key={category.id} ref={element => { controlRefs.current[category.id] = element; }} type="button" onClick={() => onCategory(category.id)} onFocus={() => setFocusedTarget(category.id)} onBlur={() => setFocusedTarget(null)}>{category.id}</button>)}
                {projects.map(project => <button key={project.id} ref={element => { controlRefs.current[project.id] = element; }} type="button" onClick={() => onProject(project.id)} onFocus={() => setFocusedTarget(project.id)} onBlur={() => setFocusedTarget(null)}>{project.title}</button>)}
            </nav>
            {selection ? <AccessibleReader selection={selection} onProject={onProject} onCategory={onCategory} readerRef={readerRef} /> : null}
            {sceneState === 'unavailable' && selection ? (
                <div className={styles.fallbackReader} onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
                    <article>
                        <h2>{selectedProject?.title || selection.categoryId}</h2>
                        {selectedProject ? <>
                            {selectedProject.assets[0] ? <a href={selectedProject.assets[0].src} target="_blank" rel="noreferrer"><img className={styles.fallbackPhoto} src={selectedProject.assets[0].src} alt={selectedProject.assets[0].alt} /></a> : null}
                            <p>{selectedProject.description}</p><p>{selectedProject.toolsMaterials.join(' · ')}</p>
                            {selectedProject.links.map(link => <a key={link.href} href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
                        </> : projects.filter(project => project.category === selection.categoryId).map(project => <p key={project.id}><a href={`#${project.id}`} onClick={event => { event.preventDefault(); onProject(project.id); }}>{project.title}{project.comingSoon ? ' · coming soon' : ''} ↗</a></p>)}
                        <small>click the clearing to return · esc</small>
                    </article>
                </div>
            ) : null}
        </main>
    );
}

export default MakingThings;
