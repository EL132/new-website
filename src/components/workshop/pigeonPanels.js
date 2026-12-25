import { Path, Shape } from 'three';

// Inches, from the project's laser-cutting/enclosure.pdf. Each panel is
// centered on its outside face, with +Y up and the material behind it.
export const plywood = .1;
export const doorWidth = 2;
export const doorHeight = 3;
export const frontHeight = 5;
export const windowCenters = [-2.2461, 2.2473];
export const windowY = -.8294;
export const lightSlots = [-1.4144, -.5195, .3689, 1.2639];
export const buttonCenters = [-2.601, 2.6018];
export const buttonY = -1.3252;
export const lcdY = .6038;

const panes = windowCenters.flatMap(x => [-.2125, .2125].flatMap(dx =>
    [-.2125, .2125].map(dy => [x + dx, windowY + dy, .325, .325])));
const openings = {
    front: [...panes, ...lightSlots.map(x => [x, 1.5, .4, .75])],
    rear: [[0, .3551, 2, 2.5]],
    right: [[0, lcdY, 3, 1], ...buttonCenters.map(x => [x, buttonY, .5, .5])],
};

// Each cut runs [start, end, depth] along an edge. Adjacent panels use
// complementary fingers so the charred edges interlock when assembled.
const fingers = (start, count) => Array.from({ length: count }, (_, i) => [start + i, start + i + .5, plywood]);
const endCuts = [...fingers(.5, 2), ...fingers(5, 2)];
const endWithGap = depth => [...endCuts.slice(0, 2), [(7 - doorWidth) / 2, (7 + doorWidth) / 2, depth], ...endCuts.slice(2)];
const sideCuts = fingers(.75, 7);
const corners = [[0, .25, plywood], ...fingers(.75, 4), [4.75, 5, plywood]];
const ends = fingers(.25, 5);
const clearance = [[0, .5, plywood], [1, 1.5, plywood], [2, 5, plywood], [5.5, 6, plywood], [6.5, 7, plywood]];
const lid = [[0, .75, plywood], ...fingers(1.25, 6), [7.25, 8, plywood]];

// Profiles run counterclockwise from the bottom left. On the base, the
// +X end (back) has a tab that fits the central recess in the rear wall.
const profiles = {
    front: [7, frontHeight, endWithGap(doorHeight), ends, endCuts, ends],
    rear: [7, 5, endWithGap(plywood), ends, endCuts, ends],
    left: [8, 5, sideCuts, corners, sideCuts, corners],
    right: [8, 5, sideCuts, corners, sideCuts, corners],
    lid: [8, 7, lid, clearance, lid, clearance],
    enclosure: [8, 7, lid, [...clearance.slice(0, 2), [2, 2.5, plywood], [4.5, 5, plywood], ...clearance.slice(3)], lid, clearance],
};

export function panelShape(id) {
    const [width, height, bottom, right, top, left] = profiles[id];
    const x = width / 2, y = height / 2;
    const shape = new Shape();
    const inset = cuts => cuts[0][0] === 0 ? plywood : 0;
    shape.moveTo(-x + inset(left), -y + inset(bottom));
    function edge(ax, ay, dx, dy, length, cuts, next) {
        const line = (along, depth) => shape.lineTo(ax + dx * along - dy * depth, ay + dy * along + dx * depth);
        for (const [a, b, depth] of cuts) {
            if (a > 0) { line(a, 0); line(a, depth); }
            if (b === length) return line(length - inset(next), depth);
            line(b, depth); line(b, 0);
        }
        line(length - inset(next), 0);
    }
    edge(-x, -y, 1, 0, width, bottom, right);
    edge(x, -y, 0, 1, height, right, top);
    edge(x, y, -1, 0, width, top, left);
    edge(-x, y, 0, -1, height, left, bottom);
    shape.closePath();
    for (const [cx, cy, w, h] of openings[id] || []) {
        const hole = new Path();
        hole.moveTo(cx - w / 2, cy - h / 2);
        hole.lineTo(cx - w / 2, cy + h / 2);
        hole.lineTo(cx + w / 2, cy + h / 2);
        hole.lineTo(cx + w / 2, cy - h / 2);
        hole.closePath();
        shape.holes.push(hole);
    }
    return shape;
}
