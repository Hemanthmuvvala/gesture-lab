// Element database with real atomic data
// Electron shells follow K, L, M, N, O, P convention

export const ELEMENTS = [
    {
        symbol: 'H',
        name: 'Hydrogen',
        atomicNumber: 1,
        atomicMass: 1.008,
        protons: 1,
        neutrons: 0,
        shells: [1],
        color: 0x00f3ff,
        category: 'Nonmetal'
    },
    {
        symbol: 'C',
        name: 'Carbon',
        atomicNumber: 6,
        atomicMass: 12.011,
        protons: 6,
        neutrons: 6,
        shells: [2, 4],
        color: 0x4a4a4a,
        category: 'Nonmetal'
    },
    {
        symbol: 'Na',
        name: 'Sodium',
        atomicNumber: 11,
        atomicMass: 22.990,
        protons: 11,
        neutrons: 12,
        shells: [2, 8, 1],
        color: 0xffaa00,
        category: 'Alkali Metal'
    },
    {
        symbol: 'Cr',
        name: 'Chromium',
        atomicNumber: 24,
        atomicMass: 51.996,
        protons: 24,
        neutrons: 28,
        shells: [2, 8, 13, 1],
        color: 0xc0c0c0,
        category: 'Transition Metal'
    },
    {
        symbol: 'Fe',
        name: 'Iron',
        atomicNumber: 26,
        atomicMass: 55.845,
        protons: 26,
        neutrons: 30,
        shells: [2, 8, 14, 2],
        color: 0xb87333,
        category: 'Transition Metal'
    },
    {
        symbol: 'Pt',
        name: 'Platinum',
        atomicNumber: 78,
        atomicMass: 195.084,
        protons: 78,
        neutrons: 117,
        shells: [2, 8, 18, 32, 17, 1],
        color: 0xe5e4e2,
        category: 'Transition Metal'
    },
    {
        symbol: 'Au',
        name: 'Gold',
        atomicNumber: 79,
        atomicMass: 196.967,
        protons: 79,
        neutrons: 118,
        shells: [2, 8, 18, 32, 18, 1],
        color: 0xffd700,
        category: 'Transition Metal'
    }
];

// Shell names for labeling
export const SHELL_NAMES = ['K', 'L', 'M', 'N', 'O', 'P'];

// MediaPipe hand landmark connections for skeleton drawing
export const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
    [0, 5], [5, 6], [6, 7], [7, 8],       // Index
    [0, 9], [9, 10], [10, 11], [11, 12],   // Middle
    [0, 13], [13, 14], [14, 15], [15, 16], // Ring
    [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
    [5, 9], [9, 13], [13, 17]              // Palm
];
