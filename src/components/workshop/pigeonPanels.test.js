import { Box2, ExtrudeGeometry, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { inventionParts } from './inventionData';
import { panelShape, plywood } from './pigeonPanels';

test('the front doorway is cut through the bottom of the 7 × 5 inch panel', () => {
    const shape = panelShape('front');
    const mesh = new Mesh(new ExtrudeGeometry(shape, { depth: plywood, bevelEnabled: false }));
    const hasWood = (x, y) => new Raycaster(new Vector3(x, y, 1), new Vector3(0, 0, -1))
        .intersectObject(mesh).length > 0;
    expect(new Box2().setFromPoints(shape.getPoints()).getSize(new Vector2()).toArray()).toEqual([7, 5]);
    for (const y of [-2.49, -1, .49]) {
        expect(hasWood(-.99, y)).toBe(false);
        expect(hasWood(.99, y)).toBe(false);
        expect(hasWood(-1.01, y)).toBe(true);
        expect(hasWood(1.01, y)).toBe(true);
    }
    expect(hasWood(0, .51)).toBe(true);
    mesh.geometry.dispose();
    mesh.material.dispose();
});

test('each side of the front door has four square panes and two LED slots above', () => {
    const holes = panelShape('front').holes.map(hole => new Box2().setFromPoints(hole.getPoints()));
    for (const side of [-1, 1]) {
        const half = holes.filter(hole => Math.sign(hole.min.x) === side);
        const panes = half.filter(hole => hole.max.y < 0);
        expect(panes).toHaveLength(4);
        expect(new Set(panes.map(pane => pane.min.x)).size).toBe(2);
        expect(new Set(panes.map(pane => pane.min.y)).size).toBe(2);
        for (const pane of panes) {
            expect(pane.max.x - pane.min.x).toBeCloseTo(.325);
            expect(pane.max.y - pane.min.y).toBeCloseTo(.325);
        }
        expect(half.filter(hole => hole.min.y > 0)).toHaveLength(2);
    }
});

test('the display aligns with the opening on the right and moves along its normal', () => {
    const part = id => inventionParts.find(item => item.id === id);
    const right = part('right'), display = part('display');
    const slot = panelShape('right').holes[0].getPoints();
    const { min, max } = new Box2().setFromPoints(slot);
    expect(right.axis).toEqual([0, 0, 1]);
    expect(part('front').axis).toEqual([-1, 0, 0]);
    expect(display.assembled).toEqual([0, right.assembled[1] + (min.y + max.y) / 2, right.assembled[2]]);
    expect(display.axis).toEqual(right.axis);
    expect(display.separated[2]).toBeGreaterThan(right.separated[2]);
});
