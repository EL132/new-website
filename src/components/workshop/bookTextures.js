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
    { id: 'bench', title: 'Wooden bench', projectId: 'wooden-bench', kind: 'gallery' },
    { id: 'table', title: 'Woodworking Table', projectId: 'woodworking-table', kind: 'pending' },
    { id: 'mallet', title: 'Wooden Mallet', projectId: 'wooden-mallet', kind: 'pending' },
];
export const spreadForProject = id => Math.max(0, bookSpreads.findIndex(spread => spread.projectId === id));

const W = BOOK_PAGE_WIDTH;
const H = BOOK_PAGE_HEIGHT;
const INK = '#222b24';
const MUTED = '#374336';
const WINE = '#702f40';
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
function paragraph(ctx, text, x, y, width, size = 42, leading = 58, color = INK) {
    font(ctx, size); ctx.fillStyle = color;
    const lines = wrap(ctx, text, width);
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
function label(ctx, text, x, y, size = 39, color = MUTED) {
    font(ctx, size, 600); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function button(ctx, hits, text, x, y, width, action, extra = {}) {
    ctx.fillStyle = '#faf7ec'; ctx.strokeStyle = '#887456'; ctx.lineWidth = 3;
    rounded(ctx, x, y, width, 90, 10); ctx.fill(); ctx.stroke();
    label(ctx, text, x + 26, y + 24, 42, WINE);
    hits.push({ x, y, width, height: 90, action, ...extra });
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
function photo(ctx, project, images, rect, detail = false, asset = project.assets[0]) {
    const { x, y, width, height } = rect;
    const image = asset && images[asset.src];
    if (image?.naturalWidth) {
        let sx = 0; let sy = 0; let sw = image.naturalWidth; let sh = image.naturalHeight;
        if (detail) {
            const crop = project.id === 'embroidered-sweatshirt' ? [.08, .20, .83, .49] : [.10, .37, .78, .48];
            sx = crop[0] * sw; sy = crop[1] * sh; sw *= crop[2]; sh *= crop[3];
        }
        const fit = Math.min(width / sw, height / sh);
        const dx = x + (width - sw * fit) / 2; const dy = y + (height - sh * fit) / 2;
        ctx.drawImage(image, sx, sy, sw, sh, dx, dy, sw * fit, sh * fit);
        ctx.strokeStyle = '#b8ad93'; ctx.lineWidth = 2;
        ctx.strokeRect(dx, dy, sw * fit, sh * fit);
    } else {
        ctx.fillStyle = '#dfd7c4'; ctx.fillRect(x, y, width, height);
        if (width > 400) label(ctx, 'photograph loading', x + 28, y + height / 2);
    }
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
function footer(result, index, side, focused) {
    const { ctx, hitRegions: hits } = result;
    const left = side === 'left';
    const direction = left ? -1 : 1;
    const outer = left ? 0 : 640;
    const inner = W - 320 - outer;
    const folio = String(index * 2 + (left ? 1 : 2)).padStart(2, '0');
    const canTurn = left ? index > 0 : index < bookSpreads.length - 1;
    const region = { y: 1128, width: 320, height: H - 1128 };
    rule(ctx, region.y, 48, W - 96);
    ctx.textAlign = 'center';
    ctx.fillStyle = WINE;
    rounded(ctx, 326, 1150, 308, 104, 10); ctx.fill();
    label(ctx, focused ? 'Both pages' : 'Read page', W / 2, 1180, 44, PAPER);
    hits.push({ ...region, x: 320, action: 'page', side });
    if (canTurn) {
        label(ctx, left ? '← Previous' : 'Next →', outer + 160, 1181, 44, INK);
        hits.push({ ...region, x: outer, action: 'turn', direction });
        // A dog-ear marks the actual draggable corner.
        const edge = left ? 0 : W;
        ctx.fillStyle = '#cdb890'; ctx.beginPath();
        ctx.moveTo(edge, H - 61); ctx.lineTo(edge - direction * 61, H); ctx.lineTo(edge, H); ctx.fill();
    }
    if (focused) {
        label(ctx, left ? 'Right page →' : '← Left page', inner + 160, 1182, 41, WINE);
        hits.push({ ...region, x: inner, action: 'page', side: left ? 'right' : 'left' });
    }
    if (!focused || !canTurn) label(ctx, `${folio} / ${bookSpreads.length * 2}`, (focused ? outer : inner) + 160, 1184, 38);
    ctx.textAlign = 'left';
}
function contents(left, right, images) {
    label(left.ctx, 'FIELD NOTES  /  2026', 77, 88, 39, WINE);
    font(left.ctx, 93, 400, true); left.ctx.fillStyle = INK;
    left.ctx.fillText('Sawdust', 75, 190); left.ctx.fillText('& stitches', 75, 296);
    rule(left.ctx, 440);
    paragraph(left.ctx, 'Thread, fabric, timber. Small experiments in making things slowly, and learning by doing.', 78, 490, 780, 47, 66);
    // A drawn needle and loose thread belong to the book's visual language.
    left.ctx.strokeStyle = WINE; left.ctx.lineWidth = 4; left.ctx.beginPath();
    left.ctx.moveTo(138, 923); left.ctx.bezierCurveTo(710, 790, 704, 1110, 340, 1020); left.ctx.bezierCurveTo(172, 970, 306, 846, 480, 901); left.ctx.stroke();
    left.ctx.strokeStyle = '#6b756b'; left.ctx.lineWidth = 5; left.ctx.beginPath(); left.ctx.moveTo(448, 956); left.ctx.lineTo(722, 767); left.ctx.stroke();
    label(left.ctx, 'a working sketchbook', 80, 766, 42);
    label(right.ctx, 'CONTENTS', 75, 69, 39, WINE);
    font(right.ctx, 70, 400, true); right.ctx.fillStyle = INK; right.ctx.fillText('Things I make', 73, 130);
    craftProjects.forEach((project, index) => {
        const x = 72; const y = 226 + index * 178; const width = 816; const height = 162;
        right.ctx.fillStyle = '#f8f3e8'; right.ctx.strokeStyle = '#ac9976'; right.ctx.lineWidth = 3;
        rounded(right.ctx, x, y, width, height, 8); right.ctx.fill(); right.ctx.stroke();
        if (project.assets.length) photo(right.ctx, project, images, { x: x + 12, y: y + 12, width: 142, height: 138 });
        else drawing(right.ctx, project.id, x + 12, y + 12, 142, 138);
        font(right.ctx, 43, 600); right.ctx.fillStyle = INK;
        const title = wrap(right.ctx, project.title, 620);
        const top = y + (title.length === 1 ? 34 : 12);
        title.forEach((line, i) => right.ctx.fillText(line, x + 172, top + i * 46));
        label(right.ctx, project.comingSoon ? project.status : `${project.year}  ·  ${project.gallery ? project.status : 'embroidery'}`, x + 172,
            top + title.length * 46 + 7, 38, project.comingSoon ? WINE : MUTED);
        right.hitRegions.push({ x, y, width, height, action: 'project', projectId: project.id });
    });
}
function heading(result, eyebrow, title) {
    label(result.ctx, eyebrow, 75, 62, 38, WINE);
    font(result.ctx, 67, 400, true); result.ctx.fillStyle = INK;
    const lines = wrap(result.ctx, title, 814);
    lines.forEach((line, i) => result.ctx.fillText(line, 73, 128 + i * 77));
    return 128 + lines.length * 77;
}
function photographPage(left, project, images, detail) {
    const sweatshirt = project.id === 'embroidered-sweatshirt';
    const title = detail
        ? (sweatshirt ? 'Guides & yellow thread' : 'Geese & small stitches')
        : (sweatshirt ? 'A sweatshirt, stitched' : 'Towels for a birthday');
    const caption = detail ? 'A closer crop of the workshop photograph on the previous spread.'
        : (sweatshirt ? 'The workshop photograph shows burgundy cloth, yellow patches, chalk guides and a ruler.'
            : 'The four finished towels, with geese, footprints and a birthday message.');
    const y = heading(left, detail ? 'LOOKING CLOSER' : 'THE OBJECT', title) + 28;
    const frame = { x: 70, y, width: 820, height: 900 - y };
    const asset = photo(left.ctx, project, images, frame, detail);
    if (asset) left.hitRegions.push({ ...frame, action: 'image', projectId: project.id });
    paragraph(left.ctx, caption, 77, 932, 806, 44, 55, INK);
}
function contentsLink(right) {
    label(right.ctx, '← contents', 657, 61, 39, WINE);
    right.hitRegions.push({ x: 608, y: 24, width: 285, height: 98, action: 'contents' });
}
function projectControls(right, project) {
    contentsLink(right);
    button(right.ctx, right.hitRegions, '←  look closer at the photograph', 74, 1016, 812, 'image', { projectId: project.id });
}
function materialsList(ctx, project, y, title) {
    rule(ctx, y);
    label(ctx, title, 77, y + 24, 38, WINE);
    font(ctx, 42);
    const items = project.toolsMaterials;
    const all = items.join(' · ');
    const lines = ctx.measureText(all).width <= 805 ? [all] : [items.slice(0, 2).join(' · '), items.slice(2).join(' · ')];
    ctx.fillStyle = INK;
    lines.forEach((line, i) => ctx.fillText(line, 77, y + 78 + i * 51));
}
function finished(left, right, project, images, index) {
    photographPage(left, project, images, false);
    const y = heading(right, `${project.year}  /  ${project.status.toUpperCase()}`, project.title);
    const end = paragraph(right.ctx, project.description, 76, y + 26, 808, 45, 59);
    materialsList(right.ctx, project, Math.max(end + 32, 596), 'MATERIALS & TOOLS');
    button(right.ctx, right.hitRegions, 'thread & fabric notes  →', 74, 906, 812, 'spread', { index: index + 1 });
    projectControls(right, project);
}
function materials(left, right, project, images, reveal) {
    photographPage(left, project, images, true);
    const y = heading(right, 'MATERIAL NOTES', 'Slow work, visible learning');
    const copy = project.id === 'embroidered-sweatshirt'
        ? 'A gift for my partner, and a hands-on embroidery experiment. The photograph keeps the chalk guides and ruler in view alongside the stitched patches.'
        : 'A small step into making with my hands. I messed up a good bit. Patience and repetition became part of the work.';
    const end = paragraph(right.ctx, copy, 76, y + 24, 808, 44, 56);
    materialsList(right.ctx, project, Math.max(end + 24, 565), 'FROM THE PROJECT RECORD');
    label(right.ctx, 'TOUCH THE CLOTH', 76, 802, 38, WINE);
    paragraph(right.ctx, reveal ? 'Illustrative cloth & thread. Tap again to set it down.' : 'Lift this swatch to inspect the cloth & thread.', 76, 858, 424, 39, 47);
    right.hitRegions.push({ x: 72, y: 792, width: 818, height: 218, action: 'sample' });
    projectControls(right, project);
}

function gallerySpread(left, right, project, images) {
    const { gallery, assets: [cover] } = project;
    heading(right, `${project.year}  /  ${project.status.toUpperCase()}`, project.title);
    contentsLink(right);
    const frame = { x: 198, y: 228, width: 564, height: 752 };
    photo(right.ctx, project, images, frame);
    right.hitRegions.push({ ...frame, action: 'gallery', index: gallery.indexOf(cover) });
    button(right.ctx, right.hitRegions, `View all ${gallery.length} photos  →`, 74, 1009, 812, 'gallery', { index: 0 });

    const y = heading(left, 'OCTOBER – DECEMBER', 'From boards to bench');
    paragraph(left.ctx, project.description, 76, y + 30, 806, 44, 58);
    rule(left.ctx, 550);
    label(left.ctx, 'IN THE WORKSHOP', 76, 590, 38, WINE);
    project.previewIndices.forEach((index, i) => {
        const rect = { x: 76 + i * 277, y: 664, width: 252, height: 336 };
        photo(left.ctx, project, images, rect, false, { src: gallery[index].thumbnail });
        label(left.ctx, gallery[index].date, rect.x, 1030, 38);
        left.hitRegions.push({ ...rect, action: 'gallery', index });
    });
}

function pending(left, right, project) {
    heading(left, 'COMING SOON', project.title);
    drawing(left.ctx, project.id, 95, 360, 770, 550);
    paragraph(left.ctx, 'Project sketch · photograph coming soon', 77, 980, 806, 42, 53);
    heading(right, 'COMING SOON', 'A record still to come');
    paragraph(right.ctx, project.description, 76, 312, 804, 46, 65);
    rule(right.ctx, 580);
    label(right.ctx, 'WHAT IS RECORDED', 77, 625, 39, WINE);
    paragraph(right.ctx, 'Woodworking. Photos, materials, dimensions and a build account have not been added yet.', 77, 700, 800, 45, 61);
    button(right.ctx, right.hitRegions, 'back to the contents  ←', 74, 1016, 812, 'contents');
}

/** Canvas UV hit regions are pixels with a top-left origin, never DOM overlays. */
export function createBookSpread(index, { images = {}, reveal = false, pageSide = null } = {}) {
    const spread = bookSpreads[index] || bookSpreads[0];
    const left = page('left'); const right = page('right');
    const project = craftProjects.find(item => item.id === spread.projectId);
    if (spread.kind === 'contents') contents(left, right, images);
    else if (spread.kind === 'finished') finished(left, right, project, images, index);
    else if (spread.kind === 'materials') materials(left, right, project, images, reveal);
    else if (spread.kind === 'gallery') gallerySpread(left, right, project, images);
    else pending(left, right, project);
    footer(left, index, 'left', pageSide === 'left'); footer(right, index, 'right', pageSide === 'right');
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
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#354936'; ctx.fillRect(0, 0, 192, 320);
    ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    ctx.strokeStyle = '#d1be97'; ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]); ctx.strokeRect(10, 10, 172, 300);
    label(ctx, '×', 96, 42, 60, PAPER);
    label(ctx, 'close', 96, 123, 51, PAPER);
    label(ctx, 'book', 96, 184, 51, PAPER);
    return canvas;
}
