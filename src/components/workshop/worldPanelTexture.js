import { categories } from './categories';
import { projects } from './projects';

const WIDTH = 1024;
const PAD = 64;
const INK = '#28372c';
const MUTED = '#69705b';
const RULE = '#c5bca5';
const FONT = '"Trebuchet MS", Arial, sans-serif';

function setFont(context, size, weight = 400) {
    context.font = `${weight} ${size}px ${FONT}`;
}

function wrap(context, text, width) {
    const result = [];
    String(text || '').split('\n').forEach(paragraph => {
        let line = '';
        paragraph.split(/\s+/).filter(Boolean).forEach(word => {
            const candidate = line ? `${line} ${word}` : word;
            if (line && context.measureText(candidate).width > width) {
                result.push(line);
                line = word;
            } else line = candidate;
        });
        result.push(line);
    });
    return result;
}

function textLines(context, lines, x, y, lineHeight, color = INK) {
    context.fillStyle = color;
    lines.forEach((line, index) => context.fillText(line, x, y + index * lineHeight));
    return y + lines.length * lineHeight;
}

function rounded(context, x, y, width, height, radius = 12) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
}

function drawArtwork(context, project, images, x, y, width, height, contain = false) {
    context.save();
    rounded(context, x, y, width, height, 8);
    context.clip();
    context.fillStyle = '#e5decb';
    context.fillRect(x, y, width, height);
    const asset = project.assets.find(item => item.type === 'image');
    const image = asset && images[asset.src];
    if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
        const scale = Math[contain ? 'min' : 'max'](width / image.naturalWidth, height / image.naturalHeight);
        const dw = image.naturalWidth * scale;
        const dh = image.naturalHeight * scale;
        context.drawImage(image, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh);
    } else if (project.id === 'focuscalc') {
        context.fillStyle = '#254c41';
        context.fillRect(x, y, width, height);
        context.strokeStyle = '#b8caae30';
        context.lineWidth = 1.5;
        for (let offset = 0; offset < width; offset += 36) {
            context.beginPath(); context.moveTo(x + offset, y); context.lineTo(x + offset, y + height); context.stroke();
        }
        for (let offset = 0; offset < height; offset += 36) {
            context.beginPath(); context.moveTo(x, y + offset); context.lineTo(x + width, y + offset); context.stroke();
        }
        context.strokeStyle = '#d0dfb0';
        context.lineWidth = 4;
        context.beginPath();
        for (let i = 0; i <= width; i += 3) {
            const py = y + height * (0.5 - Math.sin(i / width * Math.PI * 2.3) * 0.27);
            if (i === 0) context.moveTo(x + i, py); else context.lineTo(x + i, py);
        }
        context.stroke();
    } else {
        context.fillStyle = project.comingSoon ? '#e4d5b8' : '#dce0cd';
        context.fillRect(x, y, width, height);
        context.strokeStyle = '#8f7754';
        context.lineWidth = 3;
        const cx = x + width / 2;
        const cy = y + height / 2;
        context.save();
        context.translate(cx, cy - 10);
        if (project.id === 'wooden-mallet') {
            context.rotate(-0.35);
            context.strokeRect(-width * 0.17, -height * 0.19, width * 0.34, height * 0.28);
            context.strokeRect(-width * 0.025, height * 0.09, width * 0.05, height * 0.35);
        } else if (project.id === 'woodworking-table') {
            context.strokeRect(-width * 0.25, -height * 0.1, width * 0.5, height * 0.08);
            context.beginPath();
            context.moveTo(-width * 0.2, -height * 0.02); context.lineTo(-width * 0.2, height * 0.28);
            context.moveTo(width * 0.2, -height * 0.02); context.lineTo(width * 0.2, height * 0.28); context.stroke();
        } else {
            context.beginPath();
            context.arc(0, 0, Math.min(width, height) * 0.18, 0, Math.PI * 2);
            context.moveTo(-width * 0.1, 0); context.lineTo(width * 0.1, 0);
            context.moveTo(0, -height * 0.1); context.lineTo(0, height * 0.1); context.stroke();
        }
        context.restore();
        setFont(context, 25);
        context.textAlign = 'center';
        context.fillStyle = MUTED;
        context.fillText(project.comingSoon ? 'a story still taking shape' : 'a little work in progress', cx, y + height - 25);
        context.textAlign = 'left';
    }
    context.restore();
}

/** Draw a project board synchronously. Hit regions use canvas pixels, origin top-left. */
export function createWorldPanelCanvas({ categoryId, projectId, images = {} }) {
    const project = projects.find(item => item.id === projectId);
    const category = categories.find(item => item.id === (project?.category || categoryId)) || categories[0];
    const items = projects.filter(item => item.category === category.id).slice(0, 4);
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A 2D canvas is needed to draw the project board.');
    const contentWidth = WIDTH - PAD * 2;
    setFont(context, 54, 500);
    const heading = wrap(context, (project?.title || category.id).toLowerCase(), contentWidth);
    setFont(context, 34);
    const description = wrap(context, project?.description || category.description, contentWidth);
    const tools = project ? wrap(context, project.toolsMaterials.join('  ·  ').toLowerCase(), contentWidth) : [];
    const headingHeight = heading.length * 64;
    const detailHeight = 90 + headingHeight + 60 + 320 + 38 + description.length * 47 + 36 + tools.length * 45 + (project?.links.length || 0) * 76 + 74;
    const categoryHeight = 90 + headingHeight + 32 + description.length * 47 + 48 + Math.ceil(items.length / 2) * 372;
    canvas.height = Math.ceil((project ? detailHeight : categoryHeight) + 104);
    const hitRegions = [];

    context.textBaseline = 'top';
    context.fillStyle = '#ede5d2';
    context.fillRect(0, 0, WIDTH, canvas.height);
    // Restrained paper variation stays stable between renders.
    context.fillStyle = '#7b684608';
    for (let i = 0; i < 680; i += 1) {
        const x = (i * 137.39) % WIDTH;
        const y = (i * 83.71) % canvas.height;
        context.fillRect(x, y, 2, 2);
    }
    context.strokeStyle = '#a5926c';
    context.lineWidth = 2;
    rounded(context, 17, 17, WIDTH - 34, canvas.height - 34, 10);
    context.stroke();
    context.strokeStyle = '#d5c7aa';
    rounded(context, 25, 25, WIDTH - 50, canvas.height - 50, 6);
    context.stroke();

    let y = 53;
    setFont(context, 28);
    context.fillStyle = MUTED;
    if (project) {
        context.fillText(`← ${category.id}`, PAD, y);
        hitRegions.push({ x: PAD - 12, y: y - 10, width: contentWidth + 24, height: 54, action: 'category', categoryId: category.id });
    } else context.fillText(`corner ${category.number}  /  things i make`, PAD, y);
    y = 108;
    setFont(context, 54, 500);
    y = textLines(context, heading, PAD, y, 64);

    if (project) {
        y += 12;
        setFont(context, 28);
        context.fillStyle = MUTED;
        context.fillText([project.status, project.year].filter(Boolean).join('  ·  ').toLowerCase(), PAD, y);
        y += 59;
        drawArtwork(context, project, images, PAD, y, contentWidth, 320, true);
        const primaryAsset = project.assets.find(item => item.type === 'image');
        if (primaryAsset) hitRegions.push({ x: PAD, y, width: contentWidth, height: 320, action: 'link', href: primaryAsset.src, label: 'view full image' });
        y += 358;
        setFont(context, 34);
        y = textLines(context, description, PAD, y, 47);
        y += 30;
        context.strokeStyle = RULE;
        context.beginPath(); context.moveTo(PAD, y); context.lineTo(WIDTH - PAD, y); context.stroke();
        y += 28;
        setFont(context, 30);
        const actualTools = wrap(context, project.toolsMaterials.join('  ·  ').toLowerCase(), contentWidth);
        y = textLines(context, actualTools, PAD, y, 43, MUTED);
        y += 28;
        project.links.forEach(link => {
            context.strokeStyle = '#b5aa8d';
            context.fillStyle = '#f5efdf';
            rounded(context, PAD, y, contentWidth, 62, 7);
            context.fill(); context.stroke();
            setFont(context, 31);
            context.fillStyle = INK;
            context.fillText(link.label.toLowerCase(), PAD + 20, y + 13);
            context.fillText('↗', WIDTH - PAD - 48, y + 13);
            hitRegions.push({ x: PAD, y, width: contentWidth, height: 62, action: 'link', href: link.href, label: link.label });
            y += 76;
        });
    } else {
        y += 25;
        setFont(context, 34);
        y = textLines(context, description, PAD, y, 47, MUTED);
        y += 42;
        const gap = 26;
        const cardWidth = (contentWidth - gap) / 2;
        const top = y;
        items.forEach((item, index) => {
            const x = PAD + (index % 2) * (cardWidth + gap);
            const cardY = top + Math.floor(index / 2) * 372;
            context.fillStyle = '#f5efdf';
            context.strokeStyle = '#c0b397';
            rounded(context, x, cardY, cardWidth, 345, 11);
            context.fill(); context.stroke();
            drawArtwork(context, item, images, x + 11, cardY + 11, cardWidth - 22, 202);
            setFont(context, 32, 500);
            const title = wrap(context, item.title.toLowerCase(), cardWidth - 36);
            textLines(context, title, x + 18, cardY + 231, 38);
            setFont(context, 26);
            context.fillStyle = MUTED;
            context.fillText(item.comingSoon ? 'coming soon' : item.status.toLowerCase(), x + 18, cardY + 315);
            context.fillText('↗', x + cardWidth - 43, cardY + 314);
            hitRegions.push({ x, y: cardY, width: cardWidth, height: 345, action: 'project', projectId: item.id });
        });
    }

    const footerY = canvas.height - 78;
    context.strokeStyle = RULE;
    context.beginPath(); context.moveTo(PAD, footerY - 23); context.lineTo(WIDTH - PAD, footerY - 23); context.stroke();
    setFont(context, 26);
    context.fillStyle = MUTED;
    context.fillText('click the clearing to return · esc', PAD, footerY);
    return { canvas, hitRegions };
}
