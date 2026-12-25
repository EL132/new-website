import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { categories } from '../components/workshop/categories';
import { projects } from '../components/workshop/projects';
import { bookSpreads, spreadForProject } from '../components/workshop/bookTextures';
import { inventionParts } from '../components/workshop/inventionData';
import ProjectGallery from '../components/workshop/ProjectGallery';
import WorkshopCategory from './WorkshopCategory';
import modelInfo from '../components/workshop/modelInfo.json';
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

export default function MakingThings() {
    const navigate = useNavigate();
    const location = useLocation();
    const base = '/engineer/making-things';
    const segments = location.pathname.slice(base.length).split('/').filter(Boolean);
    const category = categories.find(item => item.slug === segments[0]);
    const mode = category?.slug || null;
    const projectId = segments[1] || null;
    const project = projects.find(item => item.id === projectId && item.category === category?.id);
    const invalid = segments.length > 2 || (segments[0] && !category) || (projectId && !project);
    const [displayMode, setDisplayMode] = useState(mode);
    const [transitioning, setTransitioning] = useState(Boolean(mode));
    const [gesture, setGesture] = useState(false);
    const [pageSide, setPageSide] = useState(null);
    const [spreadIndex, setSpreadIndex] = useState(spreadForProject(projectId));
    const [partId, setPartId] = useState(null);
    const [exploded, setExploded] = useState(false);
    const [inspection, setInspection] = useState(null);
    const galleryOpen = inspection?.kind === 'gallery' && Boolean(project?.gallery);
    const readerRef = useRef(null);
    const lastProject = useRef(projectId);
    if (mode) lastProject.current = projectId;
    const [focusedTarget, setFocusedTarget] = useState(null);
    const [sceneState, setSceneState] = useState('checking');
    const [progress, setProgress] = useState(0);
    const readyTimer = useRef(null);
    const reducedMotion = useReducedMotion();

    useEffect(() => {
        document.title = 'the workshop · elias';
        return () => { window.clearTimeout(readyTimer.current); };
    }, []);

    useEffect(() => {
        try {
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
            setSceneState(context ? 'loading' : 'unavailable');
            context?.getExtension('WEBGL_lose_context')?.loseContext();
        } catch { setSceneState('unavailable'); }
    }, []);

    const onProgress = useCallback(event => {
        const total = modelInfo.byteLength || event.total;
        if (total > 0) {
            // The file accounts for 94%; decoding and the first scene setup
            // complete the remaining portion when the model is actually ready.
            setProgress(previous => Math.max(previous, Math.min(94, event.loaded / total * 94)));
        }
    }, []);
    const onReady = useCallback(() => {
        setProgress(100);
        window.clearTimeout(readyTimer.current);
        readyTimer.current = window.setTimeout(() => setSceneState('ready'), 180);
    }, []);
    const onError = useCallback(() => {
        window.clearTimeout(readyTimer.current);
        setSceneState('unavailable');
    }, []);
    const onCategory = useCallback(id => {
        const category = categories.find(item => item.id === id);
        if (category) navigate(category.path);
    }, [navigate]);
    const onProject = useCallback(id => {
        const section = categories.find(item => item.slug === location.pathname.slice(base.length).split('/').filter(Boolean)[0]);
        if (!section) return;
        if (id && !projects.some(item => item.id === id && item.category === section.id)) return;
        navigate(id ? `${section.path}/${id}` : section.path);
    }, [navigate, location.pathname]);
    const onClose = useCallback(() => { setGesture(false); setPageSide(null); navigate(base); }, [navigate]);
    const onInspect = useCallback(value => {
        if (value.kind === 'page') { setPageSide(previous => previous === value.side ? null : value.side); return; }
        if (value.kind === 'image') setPageSide(previous => previous === 'left' ? null : 'left');
        setInspection(value);
    }, []);
    useEffect(() => {
        if (mode) {
            setDisplayMode(mode);
            setPageSide(mode === 'craft' && window.matchMedia('(max-width: 649px)').matches ? 'right' : null);
            readerRef.current?.focus({ preventScroll: true });
            return;
        }
        const timer = window.setTimeout(() => { setDisplayMode(null); setInspection(null); }, reducedMotion ? 0 : 850);
        return () => window.clearTimeout(timer);
    }, [mode, reducedMotion]);
    useEffect(() => {
        document.title = mode ? `${category.id} · elias` : 'the workshop · elias';
        if (!mode) return;
        setSpreadIndex(previous => bookSpreads[previous]?.projectId === projectId ? previous : spreadForProject(projectId));
    }, [mode, category, projectId]);
    useEffect(() => {
        setPartId(null); setExploded(false);
    }, [mode]);
    const turnPage = useCallback(step => {
        const next = spreadIndex + step;
        if (!bookSpreads[next]) return;
        setSpreadIndex(next);
        if (bookSpreads[next].projectId !== projectId) onProject(bookSpreads[next].projectId);
    }, [spreadIndex, projectId, onProject]);
    useEffect(() => {
        if (!mode || galleryOpen) return;
        const keyDown = event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
            if (event.key === 'Escape') {
                if (mode === 'craft' && pageSide) setPageSide(null);
                else onClose();
                return;
            }
            const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (!step || transitioning || gesture) return;
            if (mode === 'software') inspection?.actions?.[step > 0 ? 'next' : 'previous']?.();
            if (mode === 'craft') turnPage(step);
        };
        window.addEventListener('keydown', keyDown);
        return () => window.removeEventListener('keydown', keyDown);
    }, [mode, pageSide, onClose, inspection, turnPage, transitioning, gesture, galleryOpen]);
    const selectProject = id => { if (mode === 'craft') setSpreadIndex(spreadForProject(id)); setPageSide(null); onProject(id); };
    const loading = sceneState === 'checking' || sceneState === 'loading';
    const sectionProjects = projects.filter(item => item.category === category?.id);
    const experience = { projectId: mode ? projectId : lastProject.current, onProject, onClose, onInspect, onGesture: setGesture,
        gesture, pageSide, spreadIndex, onSpread: setSpreadIndex, partId, onPart: setPartId, exploded, onExplode: setExploded,
        focusPaper: mode === 'hardware' && exploded && (partId || inspection?.focusPaper) };
    if (invalid) return <Navigate to={category?.path || base} replace />;
    if (sceneState === 'unavailable' && mode) return <div className={styles.fallbackContent}><WorkshopCategory slug={mode} projectId={projectId}/></div>;

    return (
        <main className={styles.immersivePage} aria-label="elias's forest workshop">
            <h1 className={styles.visuallyHidden}>things i make — a forest workshop</h1>
            {loading ? (
                <div className={styles.loadingScreen} role="progressbar" aria-label="loading the workshop"
                    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
                    <span className={styles.loadingWord} style={{ '--load-progress': `${progress}%` }} aria-hidden="true">
                        loading<span className={styles.loadingFill}>loading</span>
                    </span>
                </div>
            ) : null}
            {sceneState === 'loading' || sceneState === 'ready' ? (
                <div className={`${styles.scene} ${sceneState === 'ready' ? styles.ready : ''}`}>
                    <SceneBoundary onError={onError}>
                        <Suspense fallback={null}>
                            <WorkshopScene focusedTarget={focusedTarget} onCategory={onCategory}
                                onReady={onReady} onProgress={onProgress} onError={onError} reducedMotion={reducedMotion}
                                mode={mode} displayMode={displayMode} experience={experience} onTransition={setTransitioning} />
                        </Suspense>
                    </SceneBoundary>
                </div>
            ) : null}
            <p className={styles.visuallyHidden} aria-live="polite">
                {sceneState === 'ready' ? mode ? `${category.id} is open.${project ? ` ${project.title}.` : ''} ${pageSide ? 'Escape shows both pages.' : 'Escape returns to the workshop.'}` : 'Hover over a work area to highlight the entire section, then click anywhere in it to explore. Drag to rotate. Scroll or pinch to zoom.' : loading ? 'Loading the workshop.' : 'The 3D workshop is unavailable. Choose a section below.'}
            </p>
            {!mode ? <nav className={sceneState === 'unavailable' ? styles.fallbackNavigation : styles.sectionSigns} aria-label="workshop sections">
                {sceneState === 'unavailable' ? <h2>things i make</h2> : null}
                {categories.map(item => <Link key={item.id} to={item.path} onFocus={() => setFocusedTarget(item.id)} onBlur={() => setFocusedTarget(null)}>{item.id}</Link>)}
            </nav> : (
                <section className={styles.visuallyHidden} ref={readerRef} tabIndex={-1} aria-label={`${category.id} workspace`} aria-busy={transitioning}>
                    <h2>{category.id}</h2><button onClick={onClose}>return to the workshop</button>
                    {sectionProjects.map(item => <button key={item.id} aria-pressed={projectId === item.id} onClick={() => selectProject(item.id)}>{item.title}</button>)}
                    {mode === 'software' ? <><button onClick={() => onProject(null)}>project desktop</button>
                        <button disabled={!inspection?.actions?.previous} onClick={() => inspection?.actions?.previous?.()}>previous screen</button>
                        <button disabled={!inspection?.actions?.next} onClick={() => inspection?.actions?.next?.()}>next screen</button></> : null}
                    {mode === 'craft' ? <><button onClick={() => selectProject(null)}>contents</button>
                        {project?.gallery && <button onClick={() => onInspect({ kind: 'gallery', index: 0 })}>View all {project.gallery.length} photos</button>}
                        {pageSide && <button onClick={() => setPageSide(null)}>show both pages</button>}
                        <button disabled={spreadIndex === 0} onClick={() => turnPage(-1)}>previous spread</button>
                        <button disabled={spreadIndex === bookSpreads.length - 1} onClick={() => turnPage(1)}>next spread</button>
                        <p>spread {spreadIndex + 1} of {bookSpreads.length}</p></> : null}
                    {mode === 'hardware' ? <><button onClick={() => { setExploded(!exploded); setPartId(null); }}>{exploded ? 'reassemble invention' : 'pull apart invention'}</button>
                        {inventionParts.map(part => <button key={part.id} aria-pressed={partId === part.id} onClick={() => { setExploded(true); setPartId(part.id); }}>{part.label}</button>)}
                        {partId ? <p>{inventionParts.find(part => part.id === partId)?.copy}</p> : null}</> : null}
                    {(project ? [project] : sectionProjects).map(item => <article key={item.id}><h3>{item.title}</h3><p>{item.status}</p><p>{item.description}</p><p>{item.toolsMaterials.join(', ')}</p>
                        {item.assets.map(asset => <a key={asset.src} href={asset.src} target="_blank" rel="noreferrer">{asset.alt || 'project image'}</a>)}
                        {item.links.map(link => <a key={link.href} href={link.href} target="_blank" rel="noreferrer">{link.label}</a>)}</article>)}
                </section>
            )}
            {galleryOpen && <ProjectGallery project={project} initialIndex={inspection.index} onDismiss={() => setInspection(null)} />}
        </main>
    );
}
