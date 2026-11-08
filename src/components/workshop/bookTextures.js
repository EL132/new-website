import { projects } from './projects';

export const BOOK_PAGE_WIDTH = 960;
export const BOOK_PAGE_HEIGHT = 1280;
export const craftProjects = projects.filter(project => project.category === 'sawdust & stitches');
export const bookSpreads = [
    { id: 'contents', title: 'Contents', projectId: null, kind: 'contents' },
    { id: 'sweatshirt', title: 'Embroidered Sweatshirt', projectId: 'embroidered-sweatshirt', kind: 'finished' },
    { id: 'sweatshirt-notes', title: 'Sweatshirt · material notes', projectId: 'embroidered-sweatshirt', kind: 'materials' },
    { id: 'towels', title: 'Embroidered Kitchen Towels', projectId: 'embroidered-kitchen-towels', kind: 'finished' },
    { id: 'towels-notes', title: 'Towels · material notes', projectId: 'embroidered-kitchen-towels', kind: 'materials' },
    { id: 'table', title: 'Woodworking Table', projectId: 'woodworking-table', kind: 'pending' },
    { id: 'mallet', title: 'Wooden Mallet', projectId: 'wooden-mallet', kind: 'pending' },
];
export const spreadForProject = id => Math.max(0, bookSpreads.findIndex(spread => spread.projectId === id));

const W = BOOK_PAGE_WIDTH;
const H = BOOK_PAGE_HEIGHT;
const INK = '#222b24';
const MUTED = '#515a4d';
const WINE = '#77454a';
const PAPER = '#f3edde';
const SANS = 'Arial, Helvetica, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function font(ctx, size, weight = 400, serif = false) { ctx.font = `${weight} ${size}px ${serif ? SERIF : SANS}`; }
function wrap(ctx, text, width) {
    const lines = [];
    String(text || '').split('\n').forEach(paragraph => {
        let line = '';
        paragraph.split(/\s+/).filter(Boolean).forEach(word => {
            const next = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
            else line = next;
        });
        lines.push(line);
    });
    return lines;
}
function paragraph(ctx, text, x, y, width, size = 42, leading = 58, color = INK, maxLines = 20) {
    font(ctx, size); ctx.fillStyle = color;
    const lines = wrap(ctx, text, width).slice(0, maxLines);
    lines.forEach((line, i) => ctx.fillText(line, x, y + i * leading));
    return y + lines.length * leading;
}
function rule(ctx, y, x = 72, width = W - 144) {
    ctx.strokeStyle = '#c6b99c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + width, y); ctx.stroke();
}
function rounded(ctx, x, y, width, height, r = 12) {
    ctx.beginPath(); ctx.roundRect(x, y, width, height, r);
}
function label(ctx, text, x, y, size = 30, color = MUTED) {
    font(ctx, size, 600); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function button(ctx, hits, text, x, y, width, action, extra = {}) {
    ctx.fillStyle = '#f8f3e8'; ctx.strokeStyle = '#b1a382'; ctx.lineWidth = 2;
    rounded(ctx, x, y, width, 76, 10); ctx.fill(); ctx.stroke();
    label(ctx, text, x + 23, y + 19, 36, INK);
    hits.push({ x, y, width, height: 76, action, ...extra });
}
function page(side) {
    // The mesh still uses logical 960×1280 coordinates for its UV hit regions.
    const canvas = document.createElement('canvas'); canvas.width = W * 2; canvas.height = H * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('The sketchbook needs a 2D canvas.');
    ctx.scale(2, 2);
    ctx.textBaseline = 'top'; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#705d3b09';
    for (let i = 0; i < 1150; i += 1) ctx.fillRect((i * 197.32) % W, (i * 93.17) % H, 1.5, 1.5);
    const shade = ctx.createLinearGradient(side === 'left' ? W - 88 : 0, 0, side === 'left' ? W : 88, 0);
    shade.addColorStop(0, side === 'left' ? '#7d634000' : '#7d63402c');
    shade.addColorStop(1, side === 'left' ? '#7d63402c' : '#7d634000');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
    return { canvas, ctx, hitRegions: [] };
}
function photo(ctx, project, images, rect, detail = false) {
    const { x, y, width, height } = rect;
    ctx.save(); rounded(ctx, x, y, width, height, 6); ctx.clip();
    ctx.fillStyle = '#dfd7c4'; ctx.fillRect(x, y, width, height);
    const asset = project?.assets.find(item => item.type === 'image');
    const image = asset && images[asset.src];
    if (image?.naturalWidth) {
        let sx = 0; let sy = 0; let sw = image.naturalWidth; let sh = image.naturalHeight;
        if (detail) {
            const crop = project.id === 'embroidered-sweatshirt' ? [.08, .20, .83, .49] : [.10, .37, .78, .48];
            sx = crop[0] * sw; sy = crop[1] * sh; sw *= crop[2]; sh *= crop[3];
        }
        const fit = Math.min(width / sw, height / sh);
        ctx.drawImage(image, sx, sy, sw, sh, x + (width - sw * fit) / 2, y + (height - sh * fit) / 2, sw * fit, sh * fit);
    } else {
        label(ctx, 'photograph loading', x + 28, y + height / 2, 32);
    }
    ctx.restore();
    ctx.strokeStyle = '#b8ad93'; ctx.lineWidth = 2; rounded(ctx, x, y, width, height, 6); ctx.stroke();
    return asset;
}
function drawing(ctx, id, x, y, width, height) {
    ctx.save(); ctx.translate(x + width / 2, y + height / 2);
    ctx.strokeStyle = '#8c7960'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (id === 'wooden-mallet') {
        ctx.rotate(-.28); ctx.strokeRect(-width * .22, -height * .20, width * .44, height * .20);
        ctx.strokeRect(-width * .027, 0, width * .054, height * .39);
        for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(-width * .18, -height * .16 + i * 12); ctx.lineTo(width * .18, -height * .16 + i * 12); ctx.stroke(); }
    } else {
        ctx.strokeRect(-width * .32, -height * .12, width * .64, height * .065);
        for (const sign of [-1, 1]) {
            ctx.beginPath(); ctx.moveTo(sign * width * .27, -height * .055); ctx.lineTo(sign * width * .27, height * .29); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(-width * .27, height * .16); ctx.lineTo(width * .27, height * .16); ctx.stroke();
    }
    ctx.restore();
}
function footer(result, index, side, mobile) {
    const { ctx, hitRegions: hits } = result;
    rule(ctx, 1160); label(ctx, `${String(index * 2 + (side === 'left' ? 1 : 2)).padStart(2, '0')}   /   sawdust & stitches`, 74, 1186, 30);
    label(ctx, mobile ? 'tap the page to read closer' : 'tap a page to look closer', 74, 1128, 29);
    if (index > 0) hits.push({ x: 0, y: 1167, width: 255, height: 113, action: 'turn', direction: -1 });
    if (index < bookSpreads.length - 1) hits.push({ x: W - 255, y: 1167, width: 255, height: 113, action: 'turn', direction: 1 });
    if (index > 0) label(ctx, '←', 81, 1233, 35, INK);
    if (index < bookSpreads.length - 1) label(ctx, 'turn page  ↗', W - 246, 1224, 31, INK);
    // The real mesh corner can be grabbed; the printed corner makes it discoverable.
    if (side === 'right' && index < bookSpreads.length - 1) {
        ctx.fillStyle = '#d7c7a7'; ctx.beginPath(); ctx.moveTo(W, H - 87); ctx.lineTo(W - 87, H); ctx.lineTo(W, H); ctx.fill();
    }
}
function contents(left, right, images) {
    label(left.ctx, 'FIELD NOTES  /  2026', 77, 88, 31);
    font(left.ctx, 93, 400, true); left.ctx.fillStyle = INK;
    left.ctx.fillText('Sawdust', 75, 190); left.ctx.fillText('& stitches', 75, 296);
    rule(left.ctx, 440);
    paragraph(left.ctx, 'Thread, fabric, timber. Small experiments in making things slowly, and learning by doing.', 78, 490, 780, 47, 66);
    // A drawn needle and loose thread belong to the book's visual language.
    left.ctx.strokeStyle = WINE; left.ctx.lineWidth = 4; left.ctx.beginPath();
    left.ctx.moveTo(138, 923); left.ctx.bezierCurveTo(710, 790, 704, 1110, 340, 1020); left.ctx.bezierCurveTo(172, 970, 306, 846, 480, 901); left.ctx.stroke();
    left.ctx.strokeStyle = '#6b756b'; left.ctx.lineWidth = 5; left.ctx.beginPath(); left.ctx.moveTo(448, 956); left.ctx.lineTo(722, 767); left.ctx.stroke();
    label(left.ctx, 'a working sketchbook', 80, 750, 35);
    label(right.ctx, 'CONTENTS', 75, 79, 31);
    font(right.ctx, 70, 400, true); right.ctx.fillStyle = INK; right.ctx.fillText('Things I make', 73, 132);
    craftProjects.forEach((project, index) => {
        const x = 72; const y = 247 + index * 208; const width = 816; const height = 186;
        right.ctx.fillStyle = '#f8f3e8'; right.ctx.strokeStyle = '#c3b596'; rounded(right.ctx, x, y, width, height, 8); right.ctx.fill(); right.ctx.stroke();
        if (project.assets.length) photo(right.ctx, project, images, { x: x + 12, y: y + 12, width: 176, height: 162 });
        else drawing(right.ctx, project.id, x + 12, y + 12, 176, 162);
        font(right.ctx, 41, 600); right.ctx.fillStyle = INK;
        wrap(right.ctx, project.title, 550).slice(0, 2).forEach((line, i) => right.ctx.fillText(line, x + 213, y + 27 + i * 49));
        label(right.ctx, project.comingSoon ? 'record coming soon' : `${project.year}  ·  embroidery`, x + 214, y + 137, 31);
        right.hitRegions.push({ x, y, width, height, action: 'project', projectId: project.id });
    });
}
function heading(result, eyebrow, title) {
    label(result.ctx, eyebrow, 75, 70, 30);
    font(result.ctx, 67, 400, true); result.ctx.fillStyle = INK;
    const lines = wrap(result.ctx, title, 814).slice(0, 2);
    lines.forEach((line, i) => result.ctx.fillText(line, 73, 122 + i * 77));
    return 143 + lines.length * 77;
}
function finished(left, right, project, images, index) {
    heading(left, 'THE OBJECT', project.id === 'embroidered-sweatshirt' ? 'A sweatshirt, stitched' : 'Towels for a birthday');
    const asset = photo(left.ctx, project, images, { x: 70, y: 292, width: 820, height: 664 });
    paragraph(left.ctx, project.id === 'embroidered-sweatshirt' ? 'The workshop photograph: burgundy cloth, yellow patches, chalk guides and a ruler.' : 'The four finished towels, with geese, footprints and a birthday message.', 77, 990, 800, 34, 46, MUTED, 3);
    if (asset) left.hitRegions.push({ x: 70, y: 292, width: 820, height: 664, action: 'image', projectId: project.id });
    let y = heading(right, `${project.year}  /  ${project.status.toUpperCase()}`, project.title);
    y = paragraph(right.ctx, project.description, 76, y + 20, 804, 43, 59, INK, 7) + 23;
    rule(right.ctx, y); y += 29;
    label(right.ctx, 'MATERIALS & TOOLS', 77, y, 30); y += 53;
    paragraph(right.ctx, project.toolsMaterials.join('  ·  '), 77, y, 796, 37, 51, MUTED, 3);
    button(right.ctx, right.hitRegions, 'thread & fabric notes  →', 74, 945, 812, 'spread', { index: index + 1 });
    button(right.ctx, right.hitRegions, 'look closer at the photograph  ↗', 74, 1042, 812, 'image', { projectId: project.id });
    right.hitRegions.push({ x: 72, y: 62, width: 810, height: 60, action: 'contents' });
    label(right.ctx, '← contents', 718, 69, 28);
}
function materials(left, right, project, images, reveal) {
    const sweatshirt = project.id === 'embroidered-sweatshirt';
    heading(left, 'LOOKING CLOSER', sweatshirt ? 'Guides & yellow thread' : 'Geese & small stitches');
    const asset = photo(left.ctx, project, images, { x: 70, y: 280, width: 820, height: 674 }, true);
    paragraph(left.ctx, 'A detail crop from the same photograph, rather than a separate process image.', 77, 991, 800, 34, 46, MUTED, 3);
    if (asset) left.hitRegions.push({ x: 70, y: 280, width: 820, height: 674, action: 'image', projectId: project.id });
    heading(right, 'MATERIAL NOTES', 'Slow work, visible learning');
    let y = 310;
    y = paragraph(right.ctx, sweatshirt ? 'A gift for my partner, and a hands-on embroidery experiment. The photograph keeps the chalk guides and ruler in view alongside the stitched patches.' : 'A small step into making with my hands. I messed up a good bit; patience and repetition became part of the work.', 76, y, 806, 42, 58, INK, 6) + 28;
    rule(right.ctx, y); y += 32;
    label(right.ctx, 'FROM THE PROJECT RECORD', 77, y, 29); y += 52;
    paragraph(right.ctx, project.toolsMaterials.join('  ·  '), 77, y, 805, 37, 52, MUTED, 2);
    label(right.ctx, 'TOUCH THE CLOTH', 76, 836, 29, WINE);
    paragraph(right.ctx, reveal ? 'Illustrative cloth & thread. Tap again to set it down.' : 'Lift this swatch to inspect the cloth & thread.', 76, 892, 400, 34, 45, MUTED, 3);
    right.hitRegions.push({ x: 485, y: 828, width: 405, height: 200, action: 'sample' });
    button(right.ctx, right.hitRegions, 'look closer at the photograph  ↗', 74, 1042, 812, 'image', { projectId: project.id });
    right.hitRegions.push({ x: 72, y: 62, width: 810, height: 60, action: 'contents' });
    label(right.ctx, '← contents', 718, 69, 28);
}
function pending(left, right, project) {
    heading(left, 'A PAGE HELD OPEN', project.title);
    drawing(left.ctx, project.id, 95, 360, 770, 550);
    label(left.ctx, 'a sketch, not a finished-project photo', 85, 1006, 34);
    heading(right, 'IN PROGRESS', 'A record still to come');
    paragraph(right.ctx, project.description, 76, 312, 804, 46, 65, INK, 5);
    rule(right.ctx, 610);
    label(right.ctx, 'WHAT IS RECORDED', 77, 651, 30);
    paragraph(right.ctx, 'Woodworking. Photos, materials, dimensions and a build account have not been added yet.', 77, 709, 800, 43, 61, MUTED, 5);
    button(right.ctx, right.hitRegions, 'back to the contents  ←', 74, 1018, 812, 'contents');
}

/** Canvas UV hit regions are pixels with a top-left origin, never DOM overlays. */
export function createBookSpread(index, { images = {}, reveal = false, mobile = false } = {}) {
    const spread = bookSpreads[index] || bookSpreads[0];
    const left = page('left'); const right = page('right');
    const project = craftProjects.find(item => item.id === spread.projectId);
    if (spread.kind === 'contents') contents(left, right, images);
    else if (spread.kind === 'finished') finished(left, right, project, images, index);
    else if (spread.kind === 'materials') materials(left, right, project, images, reveal);
    else pending(left, right, project);
    footer(left, index, 'left', mobile); footer(right, index, 'right', mobile);
    return { left, right, project, spread, sample: spread.kind === 'materials' ? (project.id === 'embroidered-sweatshirt' ? 'burgundy' : 'linen') : null };
}

export function createBookCoverCanvas() {
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 1024;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#e6dcc3'; ctx.fillRect(0, 0, 768, 1024); ctx.textBaseline = 'top';
    ctx.strokeStyle = '#886f4f'; ctx.lineWidth = 3; ctx.strokeRect(30, 30, 708, 964); ctx.strokeRect(40, 40, 688, 944);
    label(ctx, 'ELIAS LIND  /  2026', 80, 101, 26);
    font(ctx, 80, 400, true); ctx.fillStyle = INK; ctx.fillText('Sawdust', 78, 253); ctx.fillText('& stitches', 78, 350);
    paragraph(ctx, 'A sketchbook of thread, fabric and things made by hand.', 80, 534, 600, 37, 54);
    label(ctx, 'open the book  ↗', 80, 843, 30, WINE);
    return canvas;
}
export function createClothCanvas() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#6c4643'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 3) { ctx.fillStyle = i % 2 ? '#754d4928' : '#352c292a'; ctx.fillRect(i, 0, 1, 128); ctx.fillRect(0, i, 128, 1); }
    return canvas;
}
export function createBookmarkCanvas() {
    const canvas = document.createElement('canvas'); canvas.width = 192; canvas.height = 320;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#53644b'; ctx.fillRect(0, 0, 192, 320); ctx.textBaseline = 'top';
    font(ctx, 34, 500); ctx.fillStyle = '#f5edda'; ctx.fillText('close', 42, 86); ctx.fillText('book', 44, 130);
    font(ctx, 25); ctx.fillText('↙', 80, 207);
    return canvas;
}
