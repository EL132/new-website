import { projects } from './projects';

export const desktopProjects = projects.filter(project => project.category === 'little digital worlds');
export const DESKTOP_WIDTH = 1024;
export const DESKTOP_HEIGHT = 646;
const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#1b3026';
const MUTED = '#465841';
const MARGIN = 42;
const CONTENT_WIDTH = DESKTOP_WIDTH - 2 * MARGIN;

function font(context, size, weight = 400) { context.font = `${weight} ${size}px ${FONT}`; }

function wrap(context, text, width) {
    const lines = [];
    String(text || '').split('\n').forEach(paragraph => {
        let line = '';
        paragraph.split(/\s+/).filter(Boolean).forEach(word => {
            const next = line ? `${line} ${word}` : word;
            if (line && context.measureText(next).width > width) { lines.push(line); line = word; }
            else line = next;
        });
        if (line) lines.push(line);
    });
    return lines;
}

function rounded(context, x, y, width, height, radius = 12) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
}

function graph(context, x, y, width, height) {
    context.fillStyle = '#2b5144';
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#d7e3bf25';
    context.lineWidth = 1;
    for (let i = 0; i < width; i += 32) {
        context.beginPath(); context.moveTo(x + i, y); context.lineTo(x + i, y + height); context.stroke();
    }
    for (let i = 0; i < height; i += 32) {
        context.beginPath(); context.moveTo(x, y + i); context.lineTo(x + width, y + i); context.stroke();
    }
    context.strokeStyle = '#dce9bc';
    context.lineWidth = 3;
    context.beginPath();
    for (let i = 0; i <= width; i += 4) {
        const py = y + height * (0.5 - Math.sin(i / width * Math.PI * 2.4) * 0.3);
        if (i === 0) context.moveTo(x + i, py); else context.lineTo(x + i, py);
    }
    context.stroke();
}

// Size the mount to the original image, including on the desktop icons.
function artwork(context, project, image, x, y, width, height, hovered = false) {
    const scale = image && Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const w = image ? image.naturalWidth * scale : width;
    const h = image ? image.naturalHeight * scale : height;
    const left = x + (width - w) / 2;
    const top = y + (height - h) / 2;
    context.save();
    context.shadowColor = '#162d2440';
    context.shadowBlur = 14;
    context.shadowOffsetY = 6;
    context.fillStyle = hovered ? '#35624e' : '#fffdf3';
    rounded(context, left - 6, top - 6, w + 12, h + 12, 8);
    context.fill();
    context.restore();
    if (image) context.drawImage(image, left, top, w, h);
    else if (project.id === 'focuscalc') graph(context, left, top, w, h);
    else {
        context.fillStyle = MUTED;
        font(context, 26);
        context.textAlign = 'center';
        context.fillText(project.title.toLowerCase(), x + width / 2, y + height / 2 - 13, width - 20);
        context.textAlign = 'left';
    }
    return { x: left - 6, y: top - 6, width: w + 12, height: h + 12 };
}

// Each image gets an introductory screen. Keep the remaining prose, tools
// and all project destinations together, independent of font metrics.
export function detailPages(project) {
    const images = project.assets.filter(asset => asset.type === 'image');
    const links = project.assets.filter(asset => asset.type !== 'image').map(asset => ({
        href: asset.src, label: asset.label || asset.alt || 'open project file',
    })).concat(project.links);
    const sentences = project.description.match(/\S.*?[.!?](?=\s|$)|\S.+$/g) || [];
    const pages = images.map(asset => ({ asset, text: sentences.shift() || '' }));
    pages.push({ text: sentences.join(' '), links });
    return pages;
}

function paragraph(context, text, x, y, width, maxHeight, size, color = INK) {
    let lines;
    let leading;
    do {
        font(context, size);
        lines = wrap(context, text, width);
        leading = Math.round(size * 1.2);
        size -= 1;
    } while (lines.length * leading > maxHeight && size > 0);
    context.fillStyle = color;
    lines.forEach((line, index) => context.fillText(line, x, y + index * leading));
    return y + lines.length * leading;
}

function projectScreen(context, project, screen, images, mobile, hoverKey, add) {
    const { asset, text, links } = screen;
    const meta = [project.status, project.year].filter(Boolean).join(' · ').toLowerCase();

    if (asset) {
        const image = images[asset.src];
        const ratio = image ? image.naturalWidth / image.naturalHeight : 1;
        const width = Math.min(410, Math.max(260, 424 * ratio));
        const hovered = hoverKey === 'image' || hoverKey === 'full-size';
        const frame = artwork(context, project, image, MARGIN + 6, 110, width, 424, hovered);
        add({ id: 'image', ...frame, action: 'link', href: asset.src, label: asset.alt });
        const left = MARGIN + width + 50;
        const available = DESKTOP_WIDTH - MARGIN - left;
        font(context, 53, 600);
        context.fillStyle = INK;
        context.fillText(project.title.toLowerCase(), left, 108, available);
        font(context, mobile ? 36 : 30);
        context.fillStyle = MUTED;
        context.fillText(meta, left, 172);
        paragraph(context, text, left, 232, available, 248, mobile ? 43 : 37);
        font(context, mobile ? 38 : 32, 600);
        context.fillStyle = hovered ? '#14261f' : '#29573e';
        context.fillText('view full image ↗', left, 495);
        if (hovered) context.fillRect(left, 536, context.measureText('view full image ↗').width, 3);
        add({ id: 'full-size', x: left - 10, y: 477, width: available, height: 72,
            action: 'link', href: asset.src, label: 'view full image' });
        return;
    }

    font(context, 50, 600);
    context.fillStyle = INK;
    context.fillText(project.title.toLowerCase(), MARGIN, 104, 585);
    font(context, mobile ? 33 : 29);
    context.fillStyle = MUTED;
    context.textAlign = 'right';
    context.fillText(meta, DESKTOP_WIDTH - MARGIN, 121, 345);
    context.textAlign = 'left';

    // FocusCalc has no screenshot. Retain its existing graph and keep the
    // entire project on this screen.
    const graphWidth = project.id === 'focuscalc' ? 267 : 0;
    if (graphWidth) artwork(context, project, null, MARGIN + 6, 188, graphWidth - 40, 146);
    const bottom = paragraph(context, text, MARGIN + graphWidth, 183, CONTENT_WIDTH - graphWidth, 168, mobile ? 43 : 37);
    const toolsY = Math.max(graphWidth ? 369 : 335, bottom + 10);
    paragraph(context, `made with ${project.toolsMaterials.join(' · ').toLowerCase()}`,
        MARGIN, toolsY, CONTENT_WIDTH, 437 - toolsY, mobile ? 36 : 30, MUTED);

    const gap = 16;
    const width = (CONTENT_WIDTH - gap * (links.length - 1)) / links.length;
    links.forEach((link, index) => {
        const id = `link-${index}`;
        const x = MARGIN + (width + gap) * index;
        context.fillStyle = hoverKey === id ? '#17392b' : '#315844';
        rounded(context, x, 450, width, 94, 9);
        context.fill();
        font(context, links.length === 3 ? 31 : mobile ? 39 : 34, 500);
        context.fillStyle = '#fffdf4';
        const lines = wrap(context, link.label.toLowerCase(), width - 62);
        lines.forEach((line, i) => context.fillText(line, x + 16, 479 + (i - (lines.length - 1) / 2) * 36, width - 62));
        context.fillText('↗', x + width - 43, 478);
        add({ id, x, y: 450, width, height: 94, action: 'link', href: link.href, label: link.label });
    });
}

/** Canvas pixels and hit regions share a top-left origin. No content is truncated. */
export function drawDigitalDesktop({ projectId, page = 0, images = {}, hoverKey = null, mobile = false }) {
    const canvas = document.createElement('canvas');
    canvas.width = DESKTOP_WIDTH * 2;
    canvas.height = DESKTOP_HEIGHT * 2;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A 2D canvas is required for the monitor desktop.');
    context.scale(2, 2);
    context.textBaseline = 'top';
    const project = desktopProjects.find(item => item.id === projectId) || null;
    const pages = project ? detailPages(project) : null;
    const pageCount = project ? pages.length : Math.max(1, Math.ceil(desktopProjects.length / 6));
    const currentPage = Math.max(0, Math.min(page, pageCount - 1));
    const regions = [];
    const add = region => regions.push(region);

    context.fillStyle = '#e9eddf';
    context.fillRect(0, 0, DESKTOP_WIDTH, DESKTOP_HEIGHT);
    const wallpaper = context.createLinearGradient(0, 70, 1024, 646);
    wallpaper.addColorStop(0, '#e9eddf');
    wallpaper.addColorStop(1, '#bdcdb0');
    context.fillStyle = wallpaper;
    context.fillRect(0, 70, DESKTOP_WIDTH, DESKTOP_HEIGHT - 70);
    context.fillStyle = '#d5decc';
    context.fillRect(0, 0, DESKTOP_WIDTH, 70);
    context.strokeStyle = '#98ac8f';
    context.lineWidth = 2;
    context.beginPath(); context.moveTo(0, 70); context.lineTo(1024, 70); context.stroke();
    if (hoverKey === 'desktop') {
        context.fillStyle = '#bacbb0'; context.fillRect(0, 0, 236, 70);
    }
    font(context, mobile ? 39 : 32, 500);
    context.fillStyle = INK;
    context.fillText(project ? '← desktop' : 'little digital worlds', 28, 20);
    if (project) add({ id: 'desktop', x: 0, y: 0, width: 236, height: 88, action: 'desktop', label: 'back to desktop' });
    if (hoverKey === 'close') {
        context.fillStyle = '#bacbb0'; context.fillRect(930, 0, 94, 70);
    }
    font(context, 52);
    context.fillStyle = INK;
    context.fillText('×', 962, 6);
    add({ id: 'close', x: 912, y: 0, width: 112, height: 100, action: 'close', label: 'leave the monitor' });

    if (!project) {
        const columns = 3;
        const width = 298;
        desktopProjects.forEach((item, index) => {
            if (Math.floor(index / 6) !== currentPage) return;
            const slot = index % 6;
            const x = 42 + (slot % columns) * 321;
            const y = 108 + Math.floor(slot / columns) * 226;
            const id = `project-${item.id}`;
            if (hoverKey === id) {
                context.fillStyle = '#f5f7ecb8';
                context.strokeStyle = '#78906c';
                rounded(context, x, y, width, 216, 12);
                context.fill(); context.stroke();
            }
            const asset = item.assets.find(asset => asset.type === 'image');
            artwork(context, item, images[asset?.src], x + 60, y + 6, 178, 126, hoverKey === id);
            font(context, mobile ? 39 : 33, 500);
            context.fillStyle = INK;
            context.textAlign = 'center';
            wrap(context, item.title.toLowerCase(), width - 20).forEach((line, lineIndex) => context.fillText(line, x + width / 2, y + 146 + lineIndex * 40));
            context.textAlign = 'left';
            add({ id, x, y, width, height: 216, action: 'project', projectId: item.id, label: item.title });
        });
    } else {
        projectScreen(context, project, pages[currentPage], images, mobile, hoverKey, add);
    }

    context.fillStyle = '#d5decc';
    context.fillRect(0, 572, 1024, 74);
    context.strokeStyle = '#98ac8f';
    context.beginPath(); context.moveTo(0, 572); context.lineTo(1024, 572); context.stroke();
    if ((hoverKey === 'next' && currentPage < pageCount - 1) || (hoverKey === 'previous' && currentPage > 0)) {
        context.fillStyle = '#bacbb0';
        context.fillRect(hoverKey === 'next' ? 724 : 0, 573, 300, 73);
    }
    font(context, mobile ? 35 : 29);
    context.fillStyle = MUTED;
    if (pageCount > 1) {
        context.textAlign = 'center';
        context.fillText(`${currentPage + 1} / ${pageCount}`, 512, 595);
        context.textAlign = 'left';
        if (currentPage > 0) {
            font(context, mobile ? 48 : 42); context.fillStyle = INK; context.fillText('‹ previous', 28, 582);
            add({ id: 'previous', x: 0, y: 550, width: 300, height: 96, action: 'page', page: currentPage - 1, label: 'previous page' });
        }
        if (currentPage < pageCount - 1) {
            font(context, mobile ? 48 : 42); context.fillStyle = INK; context.textAlign = 'right'; context.fillText('next ›', 994, 582); context.textAlign = 'left';
            add({ id: 'next', x: 724, y: 550, width: 300, height: 96, action: 'page', page: currentPage + 1, label: 'next page' });
        }
    } else {
        context.fillText('elias / desktop', 28, 595);
        context.textAlign = 'right'; context.fillText(project ? 'a little thing i made' : `${desktopProjects.length} projects`, 994, 595); context.textAlign = 'left';
    }
    return { canvas, regions, page: currentPage, pageCount, project };
}
