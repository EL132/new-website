import { projects } from './projects';

export const pigeonPost = projects.find(project => project.id === 'pigeon-post');

// The enclosure details follow the finished project photograph. The internal
// arrangement remains an illustrative assembly of parts verified in firmware.
export const inventionSources = {
    repository: 'https://github.com/EL132/pigeon-post',
    firmware: 'https://github.com/EL132/pigeon-post/blob/main/arduino-code/Code.ino',
    microphone: 'https://github.com/EL132/pigeon-post/blob/main/arduino-code/lib_audio_recording.ino',
    enclosure: 'https://github.com/EL132/pigeon-post/tree/main/laser-cutting',
};

// A CAD-style explosion: every piece keeps its assembled orientation and moves
// along one assembly axis. Inspection never scatters, tilts or scales a part.
export const inventionParts = [
    {
        id: 'enclosure', number: '01', label: 'base panel',
        assembled: [0, .022, 0], separated: [0, .022, 0], orientation: [-Math.PI / 2, 0, 0], axis: [0, 0, 0],
        copy: 'The laser-cut base ties the wooden panels together. The repository includes the flat enclosure layouts and a CAD assembly.',
        source: inventionSources.enclosure,
    },
    {
        id: 'rear', number: '02', label: 'back panel',
        assembled: [0, .55, -.55], separated: [0, .55, -.89], orientation: [0, Math.PI, 0], axis: [0, 0, -1],
        copy: 'A separate rear panel closes the enclosure. Its position stays aligned with the box in this assembly view.',
        source: inventionSources.enclosure,
    },
    {
        id: 'side-left', number: '03', label: 'door + illuminated windows',
        assembled: [-.58, .55, 0], separated: [-.98, .55, 0], orientation: [0, -Math.PI / 2, 0], axis: [-1, 0, 0],
        copy: 'The finished box has a small side door and square windows, with blue lights visible behind the upper openings. These features follow the real project photograph.',
        source: inventionSources.enclosure,
    },
    {
        id: 'side-right', number: '04', label: 'opposite side panel',
        assembled: [.58, .55, 0], separated: [.96, .55, 0], orientation: [0, Math.PI / 2, 0], axis: [1, 0, 0],
        copy: 'The opposite wall completes the finger-jointed shell. Pulling the side panels apart reveals how the wooden enclosure surrounds the electronics.',
        source: inventionSources.enclosure,
    },
    {
        id: 'lid', number: '05', label: 'finger-jointed top',
        assembled: [0, 1.065, 0], separated: [0, 1.505, 0], orientation: [-Math.PI / 2, 0, 0], axis: [0, 1, 0],
        copy: 'The flat top lifts straight up, keeping its edges aligned with the side panels. The dark cut edges and repeating joints reference the laser-cut plywood construction.',
        source: inventionSources.enclosure,
    },
    {
        id: 'electronics', number: '06', label: 'controller + microphone',
        assembled: [0, .12, -.06], separated: [0, .55, -.06], orientation: [0, 0, 0], axis: [0, 1, 0],
        copy: 'The firmware uses an ESP32, an I²S microphone, LEDs and a servo. This compact carrier shows those components without claiming an exact circuit-board or wiring layout.',
        source: inventionSources.firmware,
    },
    {
        id: 'front', number: '07', label: 'front panel + buttons',
        assembled: [0, .55, .55], separated: [0, .55, .97], orientation: [0, 0, 0], axis: [0, 0, 1],
        copy: 'The display opening, front buttons and engraved instructions make the interaction visible. The firmware records with the right button and confirms sending with the left.',
        source: inventionSources.firmware,
    },
    {
        id: 'display', number: '08', label: '16 × 2 character display',
        assembled: [0, .765, .575], separated: [0, .765, 1.325], orientation: [0, 0, 0], axis: [0, 0, 1],
        copy: 'A backlit 16 × 2 I²C LCD displays prompts and messages. It slides forward along the same axis as its opening in the front panel.',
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
