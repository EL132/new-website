import { projects } from './projects';
import { lcdY } from './pigeonPanels';

export const pigeonPost = projects.find(project => project.id === 'pigeon-post');
export const benchCloseupWidth = 850;

// The enclosure details follow the finished project photograph. The internal
// arrangement remains an illustrative assembly of parts verified in firmware.
export const inventionSources = {
    repository: 'https://github.com/EL132/pigeon-post',
    firmware: 'https://github.com/EL132/pigeon-post/blob/main/arduino-code/Code.ino',
    microphone: 'https://github.com/EL132/pigeon-post/blob/main/arduino-code/lib_audio_recording.ino',
    enclosure: 'https://github.com/EL132/pigeon-post/tree/main/laser-cutting',
};

// The enclosure is 7" wide, 8" deep and 5" tall. In this view the front
// faces -X and the right side faces +Z. Positions are in inches from the base.
// Photo coordinates are fractions of the original image.
export const inventionParts = [
    {
        id: 'enclosure', number: '01', label: 'base panel',
        photo: { asset: 1, center: [.38, .745], width: .71, caption: 'lower joints' },
        assembled: [0, 0, 0], separated: [0, 0, 0], orientation: [Math.PI / 2, 0, 0], axis: [0, 0, 0],
        copy: 'The laser-cut base ties the wooden panels together. The repository includes the flat enclosure layouts and a CAD assembly.',
        source: inventionSources.enclosure,
    },
    {
        id: 'left', number: '02', label: 'left panel',
        photo: { asset: 0, center: [.5, .48], width: 1, caption: 'finished pair · angled view' },
        assembled: [0, 2.5, -3.5], separated: [0, 2.5, -5.2], orientation: [0, Math.PI, 0], axis: [0, 0, -1],
        copy: 'The left panel sits opposite the display. Its finger joints fit into the front, back, top and base.',
        source: inventionSources.enclosure,
    },
    {
        id: 'front', number: '03', label: 'front door + windows',
        photo: { asset: 0, center: [.515, .54], width: .84, caption: 'front door and windows' },
        assembled: [-4, 2.5, 0], separated: [-5.8, 2.5, 0], orientation: [0, -Math.PI / 2, 0], axis: [-1, 0, 0],
        copy: 'The front door reaches the base, with a four-pane window on each side. Blue LEDs shine above it. The angled view shows the display on the right side.',
        source: inventionSources.enclosure,
    },
    {
        id: 'rear', number: '04', label: 'back panel',
        photo: { asset: 0, center: [.60, .676], width: .29, caption: 'exterior corner joint' },
        assembled: [4, 2.5, 0], separated: [5.6, 2.5, 0], orientation: [0, Math.PI / 2, 0], axis: [1, 0, 0],
        copy: 'A rectangular opening is cut into the back panel opposite the front door. The finger joints along its edges hold the enclosure together.',
        source: inventionSources.enclosure,
    },
    {
        id: 'lid', number: '05', label: 'finger-jointed top',
        photo: { asset: 1, center: [.38, .238], width: .57, caption: 'top edge' },
        assembled: [0, 5, 0], separated: [0, 8.2, 0], orientation: [-Math.PI / 2, 0, 0], axis: [0, 1, 0],
        copy: 'The flat top lifts straight up, keeping its edges aligned with the side panels. The dark cut edges and repeating joints reference the laser-cut plywood construction.',
        source: inventionSources.enclosure,
    },
    {
        id: 'electronics', number: '06', label: 'controller + microphone',
        photo: { asset: 0, center: [.50, .34], width: .29, caption: 'LEDs through the windows' },
        assembled: [0, .48, -.3], separated: [0, 3, -.3], orientation: [0, 0, 0], axis: [0, 1, 0],
        copy: 'The firmware uses an ESP32, an I²S microphone, LEDs and a servo. This compact carrier shows those components without claiming an exact circuit-board or wiring layout.',
        source: inventionSources.firmware,
    },
    {
        id: 'right', number: '07', label: 'right panel + buttons',
        photo: { asset: 1, center: [.455, .60], width: .58, caption: 'button and engraving' },
        assembled: [0, 2.5, 3.5], separated: [0, 2.5, 5.3], orientation: [0, 0, 0], axis: [0, 0, 1],
        copy: 'The right side holds the display and two buttons. The engraving explains how to send a message. Hold the right button to record, then press the left to confirm and send.',
        source: inventionSources.firmware,
    },
    {
        id: 'display', number: '08', label: '16 × 2 character display',
        photo: { asset: 1, center: [.515, .405], width: .43, caption: 'LCD prompt' },
        assembled: [0, 2.5 + lcdY, 3.5], separated: [0, 2.5 + lcdY, 7.4], orientation: [0, 0, 0], axis: [0, 0, 1],
        copy: 'A backlit 16 × 2 I²C LCD displays prompts and messages. It slides out through the opening on the right side of the box.',
        source: inventionSources.firmware,
    },
];

export const inventionFocus = {
    target: [0, .88, .22],
    position: [0, 2.8, 4.5],
    width: 4.3,
    height: 2.6,
    depth: 2.8,
};
