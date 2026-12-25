import { bookSpreads, craftProjects, spreadForProject } from './bookTextures';
import { woodenBench } from './woodenBench';

test('the bench is a separate craft entry and the two pending projects remain pending', () => {
    expect(craftProjects).toContain(woodenBench);
    expect(bookSpreads[spreadForProject(woodenBench.id)]).toMatchObject({ projectId: 'wooden-bench', kind: 'gallery' });
    for (const id of ['woodworking-table', 'wooden-mallet']) {
        expect(craftProjects.find(project => project.id === id)).toMatchObject({ comingSoon: true, status: 'coming soon' });
        expect(bookSpreads[spreadForProject(id)].kind).toBe('pending');
    }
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
