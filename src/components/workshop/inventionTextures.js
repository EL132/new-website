import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { inventionParts, pigeonPost } from './inventionData';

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

export function createBenchWoodTexture(door = false) {
    const source = canvas(512, 512); const c = source.getContext('2d');
    c.fillStyle = '#f1deb8'; c.fillRect(0, 0, 512, 512);
    c.save();
    if (door) { c.translate(512, 0); c.rotate(Math.PI / 2); }
    for (let i = 0; i < 210; i += 1) {
        const y = i * 2.5;
        c.strokeStyle = `rgba(101,69,35,${.025 + (i % 7) * .006})`;
        c.lineWidth = i % 5 === 0 ? 2.6 : .7;
        c.beginPath();
        for (let x = 0; x <= 512; x += 8) {
            const yy = y + Math.sin(x * .014 + i * .12) * (1.5 + (i % 6)) + Math.sin(x * .041 + i) * .8;
            if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
        }
        c.stroke();
    }
    c.restore();
    if (door) {
        // A slight shadow falls onto the door just inside the laser-cut opening.
        for (const [x, y, w, h] of [[0, 0, 0, 50], [0, 0, 45, 0], [512, 0, -36, 0]]) {
            const shadow = c.createLinearGradient(x, y, x + w, y + h);
            shadow.addColorStop(0, 'rgba(58, 28, 9, .55)');
            shadow.addColorStop(1, 'rgba(58, 28, 9, 0)');
            c.fillStyle = shadow; c.fillRect(0, 0, 512, 512);
        }
        return canvasTexture(source);
    }
    const texture = canvasTexture(source);
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(.16, .16);
    return texture;
}

export function createLedTexture() {
    const source = canvas(128, 128);
    const c = source.getContext('2d');
    const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(.22, '#d9f8ff');
    glow.addColorStop(.4, '#539aff99');
    glow.addColorStop(1, '#5766ff00');
    c.fillStyle = glow; c.fillRect(0, 0, 128, 128);
    return canvasTexture(source);
}

const INK = '#173d34';
const PAPER = '#f7f1e2';

export function createBenchLabelTexture(title, primary, narrow) {
    const height = narrow ? 248 : 172;
    const source = canvas(1024, height); const c = source.getContext('2d');
    c.fillStyle = primary ? INK : PAPER;
    c.fillRect(0, 0, 1024, height);
    c.strokeStyle = primary ? '#d1ba82' : '#76694a';
    c.lineWidth = 4; c.strokeRect(12, 12, 1000, height - 24);
    c.fillStyle = primary ? PAPER : INK;
    c.font = `600 ${narrow ? 94 : 66}px ${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(title, 512, height / 2 + 4, 940);
    return canvasTexture(source);
}

/** The two engraved lines below the LCD on the right panel. */
export function createInstructionTexture() {
    const source = canvas(1024, 168); const c = source.getContext('2d');
    c.fillStyle = '#422713'; c.font = 'bold 42px monospace';
    c.fillText('Press and hold the right button to record', 4, 54, 1016);
    c.fillText('Press the left button to confirm and send', 4, 138, 1016);
    return canvasTexture(source);
}

export function createDisplayTexture() {
    const source = canvas(640, 156); const c = source.getContext('2d');
    c.fillStyle = '#adf32d'; c.fillRect(0, 0, 640, 156);
    c.fillStyle = '#335c1e'; c.font = '60px monospace';
    c.fillText('Something', 24, 64); c.fillText('to share?', 24, 134);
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
    return canvasTexture(source);
}

// Crop around a real exterior detail. Keep the original proportions and
// make the entire photograph accessible from the print and its caption.
function drawPhoto(c, image, photo, x, y, width, height) {
    if (!image?.naturalWidth) {
        c.fillStyle = '#e6ddc7'; c.fillRect(x, y, width, height);
        c.fillStyle = INK; c.font = `600 44px ${FONT}`;
        c.fillText('open photograph ↗', x + 36, y + height / 2);
        return;
    }
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!photo) {
        const fit = Math.min(width / w, height / h);
        c.drawImage(image, x + (width - w * fit) / 2, y + (height - h * fit) / 2, w * fit, h * fit);
        return;
    }
    const sw = Math.min(photo.width * w, h * width / height);
    const sh = sw * height / width;
    const sx = Math.max(0, Math.min(w - sw, photo.center[0] * w - sw / 2));
    const sy = Math.max(0, Math.min(h - sh, photo.center[1] * h - sh / 2));
    c.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}

export function createInventionPaper(part, image, preview) {
    const width = 1024, height = 1472, pad = 50;
    const usable = width - 2 * pad;
    const density = 2;
    const source = canvas(width * density, height * density);
    const c = source.getContext('2d');
    c.scale(density, density);
    c.fillStyle = PAPER; c.fillRect(0, 0, width, height);
    c.strokeStyle = '#ac9a76'; c.lineWidth = 3; c.strokeRect(17, 17, width - 34, height - 34);
    const print = (text, x, y, size, color = INK, align = 'left') => {
        c.font = `600 ${size}px ${FONT}`; c.fillStyle = color;
        c.textAlign = align; c.textBaseline = 'middle';
        c.fillText(text, x, y, usable);
    };

    // The whole sheet is a single target until the narrow camera focuses it.
    if (preview) {
        print(pigeonPost.title, width / 2, 155, 124, INK, 'center');
        drawPhoto(c, image, null, pad, 280, usable, 588);
        print('Tap a part', width / 2, 985, 92, INK, 'center');
        print('to inspect it', width / 2, 1086, 92, INK, 'center');
        c.fillStyle = INK; c.fillRect(pad, 1210, usable, 208);
        print('read notes →', width / 2, 1318, 110, PAPER, 'center');
        return { canvas: source, hitRegions: [{ x: 0, y: 0, width: source.width, height: source.height, action: 'read' }] };
    }

    const hitRegions = [];
    const links = [...pigeonPost.links];
    if (part?.source) links.push({ label: 'component source', href: part.source });
    c.font = `45px ${FONT}`;
    const description = lines(c, part?.copy || pigeonPost.description, usable);
    const linksY = 1288 - links.length * 86;
    const imageY = 206;
    const imageHeight = Math.min(588, linksY - description.length * 57 - 103 - imageY);
    const copyY = imageY + imageHeight + 78;
    c.fillStyle = INK; c.fillRect(17, 17, width - 34, 90);
    print(part ? pigeonPost.title : 'assembly notes', pad, 65, 42, PAPER);
    print(part ? `part ${part.number} / ${inventionParts.length}` : `${inventionParts.length} parts`, width - pad, 65, 42, '#ffda94', 'right');
    print(part?.label || pigeonPost.title, pad, 158, 60);
    drawPhoto(c, image, part?.photo, pad, imageY, usable, imageHeight);
    print(part?.photo.caption || 'finished pair', pad, imageY + imageHeight + 32, 36, '#4e493c');
    print('full photo ↗', width - pad, imageY + imageHeight + 32, 36, INK, 'right');
    hitRegions.push({ x: pad, y: imageY, width: usable, height: imageHeight + 66, href: pigeonPost.assets[part?.photo.asset ?? 0].src });

    c.textAlign = 'left'; c.textBaseline = 'top';
    c.font = `45px ${FONT}`; c.fillStyle = '#202c24';
    description.forEach((line, index) => c.fillText(line, pad, copyY + index * 57));
    links.forEach((link, index) => {
        const y = linksY + index * 86;
        c.fillStyle = '#b7ae95'; c.fillRect(pad, y, usable, 2);
        print(link.label, pad, y + 46, 42);
        print('↗', width - pad, y + 46, 42, INK, 'right');
        hitRegions.push({ x: pad, y, width: usable, height: 86, href: link.href });
    });
    function button(label, action, x, w) {
        c.fillStyle = action === 'back' ? INK : '#e1d6b8';
        c.fillRect(x, 1306, w, 116);
        print(label, x + w / 2, 1367, 43, action === 'back' ? PAPER : INK, 'center');
        hitRegions.push({ x, y: 1306, width: w, height: 116, action });
    }
    button('← assembly', 'back', pad, 362);
    if (part) {
        button('‹ prev', 'previous', 428, 264);
        button('next ›', 'next', 708, 266);
    } else {
        button('inspect first part →', 'next', 428, 546);
    }
    return { canvas: source, hitRegions: hitRegions.map(region => ({ ...region, x: region.x * density, y: region.y * density, width: region.width * density, height: region.height * density })) };
}
