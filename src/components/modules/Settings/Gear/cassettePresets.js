export const CASSETTE_PRESETS = [
    { label: '11-28T 11-speed', cogs: [11, 12, 13, 14, 15, 17, 19, 21, 23, 25, 28] },
    { label: '11-32T 11-speed', cogs: [11, 12, 13, 14, 16, 18, 20, 22, 25, 28, 32] },
    { label: '11-34T 11-speed', cogs: [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 34] },
    { label: '11-28T 12-speed', cogs: [11, 12, 13, 14, 15, 16, 17, 19, 21, 23, 25, 28] },
    { label: '11-34T 12-speed', cogs: [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 32, 34] },
    { label: '11-36T 12-speed', cogs: [11, 13, 15, 17, 19, 21, 24, 27, 30, 33, 35, 36] },
    { label: '10-36T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 30, 33, 35, 36] },
    { label: '10-44T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44] },
    { label: '10-52T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 33, 39, 45, 52] },
    { label: '11-42T 10-speed', cogs: [11, 13, 15, 18, 22, 26, 30, 34, 38, 42] },
    { label: '11-36T 10-speed', cogs: [11, 13, 15, 17, 19, 21, 24, 28, 32, 36] },
]

export const CASSETTE_PRESET_LABELS = [...CASSETTE_PRESETS.map(p => p.label), 'Custom']

export function getCassetteFromPreset(label) {
    const preset = CASSETTE_PRESETS.find(p => p.label === label)
    return preset ? [...preset.cogs] : [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 32, 34]
}
