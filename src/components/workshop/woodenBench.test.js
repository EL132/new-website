import { bookSpreads, craftProjects, spreadForProject } from './bookTextures';
import { woodenBench } from './woodenBench';

test('the craft book ends with Wooden bench and only lists projects with spreads', () => {
    const ids = craftProjects.map(project => project.id);
    expect(ids).toEqual(['embroidered-sweatshirt', 'embroidered-kitchen-towels', 'wooden-bench']);
    expect([...new Set(bookSpreads.slice(1).map(spread => spread.projectId))]).toEqual(ids);
    expect(spreadForProject(woodenBench.id)).toBe(bookSpreads.length - 1);
    expect(bookSpreads[bookSpreads.length - 1].kind).toBe('gallery');
});

test('the cover opens at its capture position in the complete photo sequence', () => {
    const { assets, gallery, previewIndices } = woodenBench;
    expect(gallery.map(photo => photo.number)).toEqual([
        7766, 7767, 7768, 7810, 7824, 7997, 7998, 8126, 8127, 8128,
        8129, 8130, 8215, 8216, 8217, 8218, 8219, 8220,
    ]);
    expect(assets[0]).toBe(gallery[16]);
    expect(assets[0].src).toMatch(/IMG_8219\.webp$/);
    previewIndices.forEach(i => expect(gallery[i].thumbnail).toBeTruthy());
    gallery.forEach(photo => {
        expect(photo.alt).toBeTruthy();
        expect(photo.date).toBeTruthy();
    });
});
