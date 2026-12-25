import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { categories } from '../components/workshop/categories';
import { projects } from '../components/workshop/projects';
import ProjectGallery from '../components/workshop/ProjectGallery';
import styles from './styles/WorkshopCategory.module.css';

const categoryIds = {
    software: 'little digital worlds',
    hardware: 'true tinkering',
    craft: 'sawdust & stitches',
};

function ProjectMedia({ project, asset, first }) {
    if (asset.type === 'video') {
        return (
            <figure className={styles.mediaFrame}>
                <video src={asset.src} controls playsInline preload="metadata" aria-label={asset.alt || asset.label || `${project.title} video`} />
                {asset.label ? <figcaption>{asset.label}</figcaption> : null}
            </figure>
        );
    }

    if (asset.type === 'document') {
        return (
            <a className={styles.documentLink} href={asset.src} target="_blank" rel="noreferrer">
                {asset.label || 'project document'} <span aria-hidden="true">↗</span>
            </a>
        );
    }

    return (
        <figure className={styles.mediaFrame}>
            <a
                href={asset.src}
                target="_blank"
                rel="noreferrer"
                aria-label={`view full image: ${asset.alt || project.title}`}
                data-umami-event="project-file-open"
                data-umami-event-project={project.id}
                data-umami-event-file={asset.src}
                data-umami-event-context="category-page"
            >
                <img src={asset.src} alt={asset.alt || project.title} loading={first ? 'eager' : 'lazy'} />
            </a>
            {asset.label ? <figcaption>{asset.label}</figcaption> : null}
        </figure>
    );
}

function ProjectPlaceholder({ project }) {
    if (project.id === 'focuscalc') {
        return (
            <div className={styles.graphCover} aria-hidden="true">
                <svg viewBox="0 0 600 360" fill="none">
                    <defs><pattern id="focuscalc-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" /></pattern></defs>
                    <rect width="600" height="360" fill="url(#focuscalc-grid)" />
                    <path className={styles.graphCurve} d="M-15 270C65 270 70 70 155 86S245 302 345 216S460 28 620 100" />
                </svg>
                <span>focuscalc</span>
            </div>
        );
    }

    return (
        <div className={styles.placeholder}>
            <span aria-hidden="true">{project.comingSoon ? 'a story taking shape' : project.title.toLowerCase()}</span>
            {project.comingSoon ? <small>photos &amp; build notes coming soon</small> : null}
        </div>
    );
}

function ProjectCard({ project, index }) {
    const assets = project.assets || [];
    const [galleryOpen, setGalleryOpen] = useState(false);
    return (
        <article className={styles.projectCard} id={project.id} aria-labelledby={`${project.id}-title`}>
            <div className={styles.projectMedia}>
                {assets.length
                    ? assets.map((asset, assetIndex) => <ProjectMedia key={asset.src} asset={asset} project={project} first={index === 0 && assetIndex === 0} />)
                    : <ProjectPlaceholder project={project} />}
            </div>
            <div className={styles.projectMeta}>
                <span>{project.status}</span>
                {project.year ? <span>{project.year}</span> : null}
            </div>
            <h2 id={`${project.id}-title`}>{project.title}</h2>
            <p className={styles.description}>{project.description}</p>
            {project.gallery && <button className={styles.galleryButton} onClick={() => setGalleryOpen(true)}>View all {project.gallery.length} photos →</button>}
            {galleryOpen && <ProjectGallery project={project} onDismiss={() => setGalleryOpen(false)} />}
            {project.toolsMaterials?.length ? (
                <ul className={styles.materials} aria-label={`tools and materials for ${project.title}`}>
                    {project.toolsMaterials.map(material => <li key={material}>{material}</li>)}
                </ul>
            ) : null}
            {project.links?.length ? (
                <ul className={styles.projectLinks} aria-label={`${project.title} links`}>
                    {project.links.map(link => (
                        <li key={`${link.label}-${link.href}`}>
                            <a
                                href={link.href}
                                target="_blank"
                                rel="noreferrer"
                                data-umami-event="project-link-open"
                                data-umami-event-project={project.id}
                                data-umami-event-link={link.label}
                                data-umami-event-context="category-page"
                            >
                                {link.label} <span aria-hidden="true">↗</span>
                            </a>
                        </li>
                    ))}
                </ul>
            ) : null}
        </article>
    );
}

export default function WorkshopCategory({ slug, projectId }) {
    const params = useParams();
    const categorySlug = slug || params.categorySlug;
    const category = categories.find(item => item.slug === categorySlug || item.id === categoryIds[categorySlug]);
    const titleRef = useRef(null);
    const categoryProjects = category ? projects.filter(project => project.category === category.id) : [];

    useEffect(() => {
        if (!category) return;
        document.title = `${category.id} · elias`;
        if (projectId) document.getElementById(projectId)?.scrollIntoView({ block: 'start' });
        else {
            window.scrollTo(0, 0);
            titleRef.current?.focus({ preventScroll: true });
        }
    }, [category, projectId]);

    if (!category) return <Navigate to="/engineer/making-things" replace />;

    return (
        <main className={styles.categoryPage}>
            <div className={styles.pageContent}>
                <Link to="/engineer/making-things" className={styles.backLink}>
                    <span aria-hidden="true">←</span> back to the workshop
                </Link>
                <header className={styles.pageHeader}>
                    <p className={styles.eyebrow}>things i make / corner {category.number}</p>
                    <h1 ref={titleRef} tabIndex={-1}>{category.id}</h1>
                    <p className={styles.introduction}>{category.description}</p>
                    <p className={styles.projectCount}>{categoryProjects.length} project{categoryProjects.length === 1 ? '' : 's'} from this corner</p>
                </header>
                <ol className={styles.projectGrid} aria-label={`${category.id} projects`}>
                    {categoryProjects.map((project, index) => <li key={project.id}><ProjectCard project={project} index={index} /></li>)}
                </ol>
                <footer className={styles.pageFooter}>
                    <Link to="/engineer/making-things" className={styles.backLink}>
                        <span aria-hidden="true">←</span> wander back to the workshop
                    </Link>
                </footer>
            </div>
        </main>
    );
}
