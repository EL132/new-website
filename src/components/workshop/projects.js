import { woodenBench } from './woodenBench';

const projectAsset = filename => `/assets/projects/${filename}`;

export const projects = [
    {
        id: 'platformer',
        title: 'Platformer',
        year: '2023',
        category: 'little digital worlds',
        status: 'game file',
        objectType: 'program',
        description: 'A 2D platformer built in Python with Pygame. It was a long-form exercise in mechanics, level design, iteration, and the patience required to make a small world feel responsive.',
        toolsMaterials: ['Python', 'Pygame', 'game design', 'GitHub'],
        assets: [
            {
                type: 'image',
                src: projectAsset('platformer/cover.png'),
                alt: 'Illustrated Platformer title art showing a red-haired character holding an axe in a dark forest.',
            },
        ],
        links: [
            { label: 'website', href: 'https://el132.github.io/platformer/' },
            { label: 'GitHub repo', href: 'https://github.com/EL132/platformer' },
        ],
    },
    {
        id: 'memory-assistant',
        title: 'Memory Assistant',
        year: '2023',
        category: 'little digital worlds',
        status: 'search tool',
        objectType: 'app window',
        description: 'An AI-powered search tool I built with one friend to study technical interviews using our own notes. We made our own vector database from those notes and had an LLM query it for relevant chunks.',
        toolsMaterials: ['vector database', 'LLM retrieval', 'notes', 'React'],
        assets: [
            {
                type: 'image',
                src: projectAsset('memory-assistant/cover.png'),
                alt: 'An orange presentation slide introducing Memory Assistant as an AI-powered search tool built from personal notes.',
            },
        ],
        links: [
            { label: 'website', href: 'https://memory-assistant-97ft.vercel.app/' },
            { label: 'GitHub repo', href: 'https://github.com/EL132/Memory-Assistant' },
        ],
    },
    {
        id: 'velox',
        title: 'Velox',
        year: '2026',
        category: 'little digital worlds',
        status: 'build record',
        objectType: 'media report',
        description: 'A project that sits between software thinking, documentation, and physical build work. The archive is a final documentation record and presentation rather than a clean app screen.',
        toolsMaterials: ['documentation', 'presentation', 'prototyping', 'systems'],
        assets: [
            {
                type: 'image',
                src: projectAsset('velox.png'),
                alt: 'A Velox mobile timer screen over a bicycle camera view, showing total time, lap times, and workout controls.',
            },
        ],
        links: [
            {
                label: 'final documentation',
                href: 'https://drive.google.com/file/d/1mgLgtn-AYqSbxKcQG4RzeNMTVyQoo-So/view?usp=sharing',
            },
            {
                label: 'final presentation',
                href: 'https://docs.google.com/presentation/d/10zGGX9PskK93Dc0x3y_quYG82D4PlT6WuavwXX2TNPE/edit?usp=sharing',
            },
            {
                label: 'video - skip to 1:00',
                href: 'https://drive.google.com/file/d/1hw9Fc-DkTIH28F99Bg1OGOJVw5I0fcbp/view?resourcekey',
            },
        ],
    },
    {
        id: 'focuscalc',
        title: 'FocusCalc',
        year: '2026',
        category: 'little digital worlds',
        status: 'classroom tool',
        description: 'A monitored Desmos workspace for classroom assessments, with live teacher dashboards and session reports.',
        toolsMaterials: ['Next.js', 'TypeScript', 'Supabase', 'Desmos API'],
        assets: [],
        links: [{ label: 'GitHub repo', href: 'https://github.com/EL132/lockdown-desmos' }],
    },
    {
        id: 'know-athens',
        title: 'Know Athens',
        year: '2022',
        category: 'little digital worlds',
        status: 'archived app',
        objectType: 'folder',
        description: 'A startup contracted me to build their website from scratch: a full-stack web application for exploring events, artists, and people in Athens, GA. I had no web development knowledge when I started, so I taught myself by building through it and taking a Udemy web development course.',
        toolsMaterials: ['contract work', 'full-stack web', 'self-taught', 'Udemy course'],
        assets: [
            {
                type: 'image',
                src: projectAsset('know-athens/cover.png'),
                alt: 'A Know Athens graphic announcing a weekly music update for March 27 through April 2.',
            },
        ],
        links: [
            {
                label: 'Udemy course',
                href: 'https://www.udemy.com/course/the-complete-web-development-bootcamp/',
            },
        ],
    },
    {
        id: 'pigeon-post',
        title: 'Pigeon Post',
        year: '2026',
        category: 'true tinkering',
        status: 'object study',
        objectType: 'field file',
        description: 'A 2-way communication device made for my partner to help us introduce novelty into our relationship at distance.',
        toolsMaterials: ['Design', 'CAD', 'embedded systems', 'laser cutting'],
        assets: [
            {
                type: 'image',
                src: projectAsset('pigeon-post-pair.png'),
                alt: 'The finished Pigeon Post pair, showing the LCD front, side door, blue-lit windows and laser-cut joints.',
            },
            {
                type: 'image',
                src: projectAsset('pigeon-post.jpg'),
                alt: 'Two laser-cut wooden Pigeon Post devices, one with a green screen reading “Something to share!”',
            },
        ],
        links: [
            {
                label: 'final documentation',
                href: 'https://drive.google.com/file/d/1jDcoOPaP98gOT9CqE4Pj40CSy33AShXL/view?ths=true',
            },
            { label: 'GitHub repo', href: 'https://github.com/EL132/pigeon-post' },
        ],
    },
    {
        id: 'embroidered-sweatshirt',
        title: 'Embroidered Sweatshirt',
        year: '2026',
        category: 'sawdust & stitches',
        status: 'material study',
        objectType: 'scanned object',
        description: 'A hands-on embroidery experiment and a gift for my partner. It was part of my growing interest in physical making: thread, fabric, slower decisions, and visible iteration.',
        toolsMaterials: ['thread', 'fabric', 'embroidery', 'patience'],
        assets: [
            {
                type: 'image',
                src: projectAsset('embroidered_sweatshirt.jpg'),
                alt: 'A burgundy sweatshirt on a workbench with three yellow embroidered patches, chalk guide lines, and a ruler.',
            },
        ],
        links: [],
    },
    {
        id: 'embroidered-kitchen-towels',
        title: 'Embroidered Kitchen Towels',
        year: '2026',
        category: 'sawdust & stitches',
        status: 'material study',
        objectType: 'scanned object',
        description: 'Another small step into making with my hands. I messed up a good bit, which made it a useful lesson in patience, repetition, and working with simple materials.',
        toolsMaterials: ['thread', 'textiles', 'embroidery', 'household objects'],
        assets: [
            {
                type: 'image',
                src: projectAsset('kitchen_towels.jpeg'),
                alt: 'Four white kitchen towels embroidered with geese, footprints, and the words “Happy birthday Divya.”',
            },
        ],
        links: [],
    },
    woodenBench,
    {
        id: 'woodworking-table',
        title: 'Woodworking Table',
        category: 'sawdust & stitches',
        status: 'coming soon',
        description: 'A place to make the next thing. Photos and a build story are coming soon.',
        toolsMaterials: ['woodworking'],
        assets: [],
        links: [],
        comingSoon: true,
    },
    {
        id: 'wooden-mallet',
        title: 'Wooden Mallet',
        category: 'sawdust & stitches',
        status: 'coming soon',
        description: 'A small tool made by hand. Photos and a build story are coming soon.',
        toolsMaterials: ['woodworking'],
        assets: [],
        links: [],
        comingSoon: true,
    },
];

