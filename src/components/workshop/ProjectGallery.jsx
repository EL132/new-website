import { useEffect, useRef, useState } from 'react';
import styles from './ProjectGallery.module.css';

export default function ProjectGallery({ project, initialIndex = 0, onDismiss }) {
    const dialog = useRef(null);
    const currentThumbnail = useRef(null);
    const touch = useRef(null);
    const [index, setIndex] = useState(initialIndex);
    const photos = project.gallery;
    const photo = photos[index];
    const step = direction => setIndex(i => Math.max(0, Math.min(photos.length - 1, i + direction)));

    useEffect(() => {
        const element = dialog.current;
        element.showModal();
        return () => element.close();
    }, []);
    useEffect(() => {
        currentThumbnail.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }, [index]);

    function keyDown(event) {
        event.stopPropagation();
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowRight') step(1);
        else if (event.key === 'ArrowLeft') step(-1);
        else if (event.key === 'Home') setIndex(0);
        else if (event.key === 'End') setIndex(photos.length - 1);
        else return;
        event.preventDefault();
    }

    function swipe(event) {
        const start = touch.current;
        touch.current = null;
        if (!start || event.touches.length) return;
        const dx = event.changedTouches[0].clientX - start.clientX;
        const dy = event.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > Math.max(48, Math.abs(dy))) step(dx < 0 ? 1 : -1);
    }

    return (
        <dialog ref={dialog} className={styles.album} aria-label={`${project.title} photo gallery`}
            onKeyDown={keyDown} onCancel={onDismiss} onClick={event => {
                if (event.target === dialog.current) onDismiss();
            }}>
            <div className={styles.paper}>
                <header className={styles.header}>
                    <h2>{project.title}</h2>
                    <button type="button" onClick={onDismiss} aria-label="Close gallery">Close ×</button>
                </header>
                <a className={styles.print} href={photo.src} target="_blank" rel="noreferrer"
                    aria-label={`Open full photo ${index + 1} in a new tab`}
                    onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
                    onTouchEnd={swipe}>
                    <img key={photo.src} src={photo.src} alt={photo.alt} width="1296" height="1728" />
                </a>
                <div className={styles.caption} aria-live="polite" aria-atomic="true">
                    <div className={styles.metadata}>
                        <span>Photo {index + 1} of {photos.length}</span>
                        <span>{photo.date}, {project.year}</span>
                    </div>
                    <p>{photo.alt}</p>
                </div>
                <div className={styles.controls}>
                    <button type="button" aria-disabled={!index} onClick={() => step(-1)}>← Previous</button>
                    <button type="button" aria-disabled={index === photos.length - 1} onClick={() => step(1)}>Next →</button>
                </div>
                <ol className={styles.thumbnails} aria-label="Photos in chronological order">
                    {photos.map((item, i) => (
                        <li key={item.src}>
                            <button type="button" ref={index === i ? currentThumbnail : null} onClick={() => setIndex(i)}
                                aria-current={index === i ? 'true' : undefined} aria-label={`Photo ${i + 1}. ${item.alt}`}>
                                <img src={item.thumbnail} alt="" width="270" height="360" />
                            </button>
                        </li>
                    ))}
                </ol>
            </div>
        </dialog>
    );
}
