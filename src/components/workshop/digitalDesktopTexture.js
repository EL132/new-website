import { projects } from './projects';

export const desktopProjects = projects.filter(project => project.category === 'little digital worlds');
export const DESKTOP_WIDTH = 1024;
export const DESKTOP_HEIGHT = 646;
const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#1b3026';
const MUTED = '#465841';
const CONTENT_TOP = 174;
const CONTENT_BOTTOM = 538;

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

function artwork(context, project, asset, images, x, y, width, height) {
    context.save();
    rounded(context, x, y, width, height, 7);
    context.clip();
    context.fillStyle = '#e5e8db';
    context.fillRect(x, y, width, height);
    const image = asset && images[asset.src];
    if (image?.naturalWidth && image?.naturalHeight) {
        const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
        const dw = image.naturalWidth * scale;
        const dh = image.naturalHeight * scale;
        context.drawImage(image, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh);
    } else if (project.id === 'focuscalc') graph(context, x, y, width, height);
    else {
        context.fillStyle = '#d6dfc9';
        context.fillRect(x, y, width, height);
        font(context, Math.min(28, height / 4));
        context.fillStyle = MUTED;
        context.textAlign = 'center';
        context.fillText(project.title.toLowerCase(), x + width / 2, y + height / 2, width - 20);
        context.textAlign = 'left';
    }
    context.restore();
}

function detailPages(context, project, mobile) {
    const blocks = [];
    const assets = project.assets || [];
    if (!assets.length) blocks.push({ type: 'artwork', height: 198, asset: null });
    assets.forEach(asset => {
        if (asset.type === 'image') blocks.push({ type: 'artwork', height: mobile ? 160 : 228, asset });
        else blocks.push({ type: 'link', height: 72, href: asset.src, label: asset.label || asset.alt || 'open project file' });
    });
    font(context, mobile ? 44 : 35);
    const description = wrap(context, project.description, 912);
    description.forEach((text, index) => blocks.push({ type: 'text', height: mobile ? 56 : 45, text, remaining: description.length - index }));
    blocks.push({ type: 'space', height: 15 });
    font(context, mobile ? 36 : 28);
    const tools = wrap(context, `made with ${(project.toolsMaterials || []).join(' · ').toLowerCase()}`, 912);
    tools.forEach((text, index) => blocks.push({ type: 'tools', height: mobile ? 46 : 38, text, remaining: tools.length - index }));
    blocks.push({ type: 'space', height: 14 });
    (project.links || []).forEach(link => blocks.push({ type: 'link', height: 72, href: link.href, label: link.label }));

    const pages = [[]];
    let y = CONTENT_TOP;
    blocks.forEach(block => {
        const loneContinuation = block.remaining === 2 && y + block.height * 2 > CONTENT_BOTTOM;
        if ((y + block.height > CONTENT_BOTTOM || loneContinuation) && pages[pages.length - 1].length) {
            pages.push([]);
            y = CONTENT_TOP;
        }
        if (block.type === 'space' && y === CONTENT_TOP) return;
        pages[pages.length - 1].push({ ...block, y });
        y += block.height;
    });
    return pages;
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
    const pages = project ? detailPages(context, project, mobile) : null;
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
    font(context, 30, 500);
    context.fillStyle = INK;
    context.fillText(project ? '← desktop' : 'little digital worlds', 28, 20);
    if (project) add({ id: 'desktop', x: 0, y: 0, width: 210, height: 88, action: 'desktop', label: 'back to desktop' });
    if (hoverKey === 'close') {
        context.fillStyle = '#bacbb0'; context.fillRect(930, 0, 94, 70);
    }
    font(context, 48);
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
            context.fillStyle = '#f5f3e8';
            rounded(context, x + 66, y + 9, 166, 123, 7); context.fill();
            artwork(context, item, item.assets?.find(asset => asset.type === 'image'), images, x + 72, y + 15, 154, 111);
            font(context, 32, 500);
            context.fillStyle = INK;
            context.textAlign = 'center';
            wrap(context, item.title.toLowerCase(), width - 20).forEach((line, lineIndex) => context.fillText(line, x + width / 2, y + 150 + lineIndex * 37));
            context.textAlign = 'left';
            add({ id, x, y, width, height: 216, action: 'project', projectId: item.id, label: item.title });
        });
    } else {
        font(context, 42, 500);
        context.fillStyle = INK;
        context.fillText(project.title.toLowerCase(), 52, 86, 916);
        font(context, 26);
        context.fillStyle = MUTED;
        context.fillText([project.status, project.year].filter(Boolean).join(' · ').toLowerCase(), 54, 137, 912);
        pages[currentPage].forEach((block, index) => {
            if (block.type === 'artwork') {
                artwork(context, project, block.asset, images, 56, block.y, 912, block.height - 14);
                if (block.asset) add({ id: `asset-${index}`, x: 56, y: block.y, width: 912, height: block.height - 14, action: 'link', href: block.asset.src, label: 'view full image' });
            } else if (block.type === 'text' || block.type === 'tools') {
                font(context, block.type === 'text' ? mobile ? 44 : 35 : mobile ? 36 : 28);
                context.fillStyle = block.type === 'text' ? INK : MUTED;
                context.fillText(block.text, 56, block.y, 912);
            } else if (block.type === 'link') {
                const id = `link-${index}`;
                context.fillStyle = hoverKey === id ? '#f5f7ed' : '#e3e9d8';
                context.strokeStyle = '#8fa27f';
                rounded(context, 56, block.y, 912, 60, 6); context.fill(); context.stroke();
                font(context, mobile ? 38 : 30, 500);
                context.fillStyle = INK;
                context.fillText(block.label.toLowerCase(), 76, block.y + 13, 810);
                context.fillText('↗', 917, block.y + 12);
                add({ id, x: 56, y: block.y, width: 912, height: 60, action: 'link', href: block.href, label: block.label });
            }
        });
    }

    context.fillStyle = '#d5decc';
    context.fillRect(0, 572, 1024, 74);
    context.strokeStyle = '#98ac8f';
    context.beginPath(); context.moveTo(0, 572); context.lineTo(1024, 572); context.stroke();
    font(context, 27);
    context.fillStyle = MUTED;
    if (pageCount > 1) {
        context.textAlign = 'center';
        context.fillText(`${currentPage + 1} / ${pageCount}`, 512, 595);
        context.textAlign = 'left';
        if (currentPage > 0) {
            font(context, 42); context.fillStyle = INK; context.fillText('‹ previous', 28, 582);
            add({ id: 'previous', x: 0, y: 550, width: 300, height: 96, action: 'page', page: currentPage - 1, label: 'previous page' });
        }
        if (currentPage < pageCount - 1) {
            font(context, 42); context.fillStyle = INK; context.textAlign = 'right'; context.fillText('next ›', 994, 582); context.textAlign = 'left';
            add({ id: 'next', x: 724, y: 550, width: 300, height: 96, action: 'page', page: currentPage + 1, label: 'next page' });
        }
    } else {
        context.fillText('elias / desktop', 28, 595);
        context.textAlign = 'right'; context.fillText(project ? 'a little thing i made' : `${desktopProjects.length} projects`, 994, 595); context.textAlign = 'left';
    }
    return { canvas, regions, page: currentPage, pageCount, project };
}
