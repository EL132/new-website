import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { pigeonPost } from './inventionData';

const FONT = 'Arial, Helvetica, sans-serif';
function canvas(width, height) {
    const next = document.createElement('canvas');
    next.width = width; next.height = height;
    return next;
}

function lines(context, text, width) {
    const result = []; let line = '';
    String(text).split(/\s+/).forEach(word => {
        const next = line ? `${line} ${word}` : word;
        if (line && context.measureText(next).width > width) { result.push(line); line = word; } else line = next;
    });
    if (line) result.push(line);
    return result;
}

export function canvasTexture(source) {
    const texture = new CanvasTexture(source);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

export function createBenchWoodTexture() {
    const source = canvas(512, 512); const c = source.getContext('2d');
    c.fillStyle = '#d4b781'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 210; i += 1) {
        const y = i * 2.5;
        c.strokeStyle = `rgba(101,69,35,${.035 + (i % 7) * .009})`;
        c.lineWidth = i % 5 === 0 ? 1.4 : .6;
        c.beginPath();
        for (let x = 0; x <= 512; x += 8) {
            const yy = y + Math.sin(x * .014 + i * .12) * (1.5 + (i % 6)) + Math.sin(x * .041 + i) * .8;
            if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
        }
        c.stroke();
    }
    const texture = canvasTexture(source); texture.wrapS = texture.wrapT = RepeatWrapping;
    return texture;
}

export function createBenchLabelTexture(title, subtitle = '') {
    const source = canvas(1024, 256); const c = source.getContext('2d');
    c.fillStyle = '#f2eddf'; c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = '#aaa18a'; c.lineWidth = 2; c.strokeRect(17, 17, 990, 222);
    c.fillStyle = '#1c2a22'; c.font = `600 50px ${FONT}`; c.fillText(title.toLowerCase(), 42, 104, 940);
    c.fillStyle = '#4b5649'; c.font = `36px ${FONT}`; c.fillText(subtitle.toLowerCase(), 42, 179, 940);
    return canvasTexture(source);
}

/** Laser-style engraving; the front panel supplies the wood behind the alpha. */
export function createFrontInstructionTexture() {
    const source = canvas(1024, 200); const c = source.getContext('2d');
    c.textBaseline = 'top';
    c.fillStyle = '#342a1f'; c.font = `600 60px ${FONT}`;
    c.fillText('hold to record · press to send', 12, 18, 1000);
    c.fillStyle = '#493b2a'; c.font = `40px ${FONT}`;
    c.fillText('a little message, from far away', 12, 108, 1000);
    return canvasTexture(source);
}

export function createDisplayTexture() {
    const source = canvas(640, 200); const c = source.getContext('2d');
    c.fillStyle = '#9bc43c'; c.fillRect(0, 0, 640, 200);
    c.fillStyle = '#284b25'; c.font = '49px monospace';
    c.fillText('Something to', 28, 78); c.fillText('share?', 28, 150);
    c.fillStyle = '#cce18330';
    for (let x = 0; x < 640; x += 5) c.fillRect(x, 0, 1, 200);
    return canvasTexture(source);
}

export function createAssemblyMatTexture() {
    const source = canvas(1536, 960); const c = source.getContext('2d');
    c.fillStyle = '#3c5548'; c.fillRect(0, 0, 1536, 960);
    c.strokeStyle = '#c5d5b719'; c.lineWidth = 1;
    for (let x = 0; x < 1536; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 960); c.stroke(); }
    for (let y = 0; y < 960; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(1536, y); c.stroke(); }
    c.strokeStyle = '#d6dec074'; c.lineWidth = 2;
    c.strokeRect(80, 90, 560, 640);
    c.strokeRect(210, 225, 300, 130);
    c.beginPath(); c.arc(240, 565, 24, 0, Math.PI * 2); c.arc(485, 565, 24, 0, Math.PI * 2); c.stroke();
    c.setLineDash([10, 10]); c.strokeRect(720, 190, 630, 430); c.setLineDash([]);
    c.fillStyle = '#cbd8be'; c.font = `33px ${FONT}`;
    c.fillText('pigeon post / assembly study', 82, 824);
    c.fillStyle = '#aabfa4'; c.font = `26px ${FONT}`;
    c.fillText('click the drawing to put it back together', 82, 883);
    return canvasTexture(source);
}

/** Dense, high-contrast print; hit regions use the actual supersampled pixels. */
export function createInventionPaper(part, image) {
    const width = 1024; const pad = 64; const usable = width - pad * 2;
    const density = 2;
    const measure = canvas(width, 1).getContext('2d');
    const title = part?.label || pigeonPost.title;
    measure.font = `600 54px ${FONT}`;
    const titleLines = lines(measure, title.toLowerCase(), usable);
    measure.font = `44px ${FONT}`;
    const description = lines(measure, part?.copy || pigeonPost.description, usable);
    const links = [...pigeonPost.links, ...(part?.source ? [{ label: 'component source', href: part.source }] : [])];
    const imageY = 134 + titleLines.length * 66;
    const imageHeight = 420;
    const copyY = imageY + imageHeight + 48;
    const linksY = copyY + description.length * 58 + 58;
    const height = linksY + links.length * 76 + 112;
    const source = canvas(width * density, height * density);
    const c = source.getContext('2d'); const hitRegions = [];
    c.scale(density, density); c.textBaseline = 'top';
    c.fillStyle = '#f5f0e4'; c.fillRect(0, 0, width, height);
    c.strokeStyle = '#aaa18b'; c.lineWidth = 2; c.strokeRect(20, 20, width - 40, height - 40);
    c.fillStyle = '#4d5c4e'; c.font = `600 31px ${FONT}`;
    c.fillText('pigeon post / assembly notes', pad, 62);
    c.fillStyle = '#1d2922'; c.font = `600 54px ${FONT}`;
    titleLines.forEach((line, index) => c.fillText(line, pad, 115 + index * 66));
    c.fillStyle = '#e5dfcf'; c.fillRect(pad, imageY, usable, imageHeight);
    if (image?.naturalWidth && image?.naturalHeight) {
        const fit = Math.min(usable / image.naturalWidth, imageHeight / image.naturalHeight);
        const drawWidth = image.naturalWidth * fit; const drawHeight = image.naturalHeight * fit;
        c.drawImage(image, pad + (usable - drawWidth) / 2, imageY + (imageHeight - drawHeight) / 2, drawWidth, drawHeight);
    } else {
        c.fillStyle = '#4d5c4e'; c.font = `36px ${FONT}`;
        c.fillText('the finished pair', pad + 36, imageY + imageHeight / 2 - 18);
    }
    hitRegions.push({ x: pad, y: imageY, width: usable, height: imageHeight, href: pigeonPost.assets[0].src });
    c.font = `44px ${FONT}`; c.fillStyle = '#202c24';
    description.forEach((line, index) => c.fillText(line, pad, copyY + index * 58));
    c.strokeStyle = '#afa991'; c.lineWidth = 2; c.beginPath();
    c.moveTo(pad, linksY - 29); c.lineTo(width - pad, linksY - 29); c.stroke();
    c.font = `600 36px ${FONT}`;
    links.forEach((link, index) => {
        const y = linksY + index * 76;
        c.fillStyle = '#263e2e'; c.fillText(link.label.toLowerCase(), pad, y); c.fillText('↗', width - pad - 42, y);
        hitRegions.push({ x: pad - 10, y: y - 12, width: usable + 20, height: 68, href: link.href });
    });
    c.fillStyle = '#263e2e'; c.font = `600 35px ${FONT}`;
    c.fillText('← back to assembly', pad, height - 79);
    hitRegions.push({ x: pad - 12, y: height - 100, width: usable + 24, height: 72, action: 'back' });
    return { canvas: source, hitRegions: hitRegions.map(region => ({ ...region, x: region.x * density, y: region.y * density, width: region.width * density, height: region.height * density })) };
}
