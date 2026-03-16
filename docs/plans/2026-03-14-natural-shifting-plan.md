# Natural Shifting Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a "Natural Shifting" virtual shifting mode that simulates a real bicycle drivetrain with configurable chainrings, cassettes, realistic physics, and haptic shift feedback.

**Architecture:** The feature spans three repos: `incyclist-devices` (drivetrain model + mode logic), `incyclist-services` (front/rear shift command routing), and `incyclist-web-ui` (settings UI + shift controls + gear display). The core drivetrain model is a pure-logic module with no dependencies, making it easy to test. It plugs into the existing `SmartTrainerCyclingMode` as a new `VirtshiftMode` case alongside `Disabled`, `SlopeDelta`, `Simulated`, and `Adapter`.

**Tech Stack:** TypeScript (devices/services), React JSX + styled-components (web-ui), Vitest (devices tests), Jest (services/web-ui tests)

---

## Task 1: Drivetrain Model — Core Data Types and Ratio Calculation

**Files:**
- Create: `C:/Users/rans0/incyclist-devices/src/modes/drivetrain.ts`
- Test: `C:/Users/rans0/incyclist-devices/src/modes/drivetrain.test.ts`

This is the pure-logic foundation. No UI, no trainer communication — just drivetrain math.

**Step 1: Write the failing tests**

```typescript
// drivetrain.test.ts
import { Drivetrain, DrivetrainConfig, CASSETTE_PRESETS } from './drivetrain'

describe('Drivetrain', () => {

    describe('constructor', () => {
        test('creates 1x drivetrain from config', () => {
            const config: DrivetrainConfig = {
                type: '1x',
                chainrings: [40],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36]
            }
            const dt = new Drivetrain(config)
            expect(dt.chainrings).toEqual([40])
            expect(dt.cassette).toEqual([11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36])
            expect(dt.cogCount).toBe(12)
            expect(dt.chainringCount).toBe(1)
        })

        test('creates 2x drivetrain from config', () => {
            const config: DrivetrainConfig = {
                type: '2x',
                chainrings: [50, 34],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34]
            }
            const dt = new Drivetrain(config)
            expect(dt.chainrings).toEqual([50, 34])
            expect(dt.cassette).toEqual([11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34])
            expect(dt.cogCount).toBe(11)
            expect(dt.chainringCount).toBe(2)
        })
    })

    describe('getGearRatio', () => {
        test('1x: ratio = chainring / cog', () => {
            const dt = new Drivetrain({
                type: '1x',
                chainrings: [40],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36]
            })
            // chainring 40, cog index 0 = 11T => ratio 40/11 = 3.636...
            expect(dt.getGearRatio(0, 0)).toBeCloseTo(3.636, 2)
            // chainring 40, cog index 5 = 21T => ratio 40/21 = 1.905
            expect(dt.getGearRatio(0, 5)).toBeCloseTo(1.905, 2)
        })

        test('2x: ratio uses selected chainring', () => {
            const dt = new Drivetrain({
                type: '2x',
                chainrings: [50, 34],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34]
            })
            // big ring (index 0) = 50, cog index 0 = 11 => 50/11 = 4.545
            expect(dt.getGearRatio(0, 0)).toBeCloseTo(4.545, 2)
            // small ring (index 1) = 34, cog index 10 = 34 => 34/34 = 1.0
            expect(dt.getGearRatio(1, 10)).toBeCloseTo(1.0, 2)
        })
    })

    describe('getStartingGear', () => {
        test('returns 3rd easiest: smallest chainring, 3rd largest cog', () => {
            const dt = new Drivetrain({
                type: '2x',
                chainrings: [50, 34],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34]
            })
            const start = dt.getStartingGear()
            // smallest chainring = index 1 (34T)
            // 3rd largest cog = index 8 (30T) — cassette[cogCount - 3]
            expect(start.chainringIndex).toBe(1)
            expect(start.cogIndex).toBe(8)
        })

        test('1x: chainring index is always 0', () => {
            const dt = new Drivetrain({
                type: '1x',
                chainrings: [40],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36]
            })
            const start = dt.getStartingGear()
            expect(start.chainringIndex).toBe(0)
            expect(start.cogIndex).toBe(9) // 12 - 3 = 9 (32T)
        })

        test('short cassette: clamps to last cog', () => {
            const dt = new Drivetrain({
                type: '1x',
                chainrings: [40],
                cassette: [11, 13]
            })
            const start = dt.getStartingGear()
            expect(start.cogIndex).toBe(1) // can't go to index -1
        })
    })

    describe('CASSETTE_PRESETS', () => {
        test('contains common cassettes', () => {
            expect(CASSETTE_PRESETS).toContainEqual(
                expect.objectContaining({ label: '11-34T 12-speed' })
            )
        })

        test('each preset has correct cog count matching label', () => {
            for (const preset of CASSETTE_PRESETS) {
                const match = preset.label.match(/(\d+)-speed/)
                if (match) {
                    expect(preset.cogs.length).toBe(Number(match[1]))
                }
            }
        })
    })
})
```

**Step 2: Run tests to verify they fail**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/drivetrain.test.ts`
Expected: FAIL — module `./drivetrain` not found

**Step 3: Write the implementation**

```typescript
// drivetrain.ts

export type DrivetrainType = '1x' | '2x' | '3x'

export interface DrivetrainConfig {
    type: DrivetrainType
    chainrings: number[]      // tooth counts, largest first (e.g., [50, 34])
    cassette: number[]        // tooth counts, smallest first (e.g., [11, 13, ...])
}

export interface GearPosition {
    chainringIndex: number    // 0 = largest chainring
    cogIndex: number          // 0 = smallest cog (hardest), length-1 = largest (easiest)
}

export const CASSETTE_PRESETS: { label: string; cogs: number[] }[] = [
    { label: '11-28T 11-speed', cogs: [11, 12, 13, 14, 15, 17, 19, 21, 23, 25, 28] },
    { label: '11-32T 11-speed', cogs: [11, 12, 13, 14, 16, 18, 20, 22, 25, 28, 32] },
    { label: '11-34T 11-speed', cogs: [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 34] },
    { label: '11-28T 12-speed', cogs: [11, 12, 13, 14, 15, 16, 17, 19, 21, 24, 26, 28] },
    { label: '11-34T 12-speed', cogs: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36].slice(0, 12) },
    { label: '11-36T 12-speed', cogs: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36] },
    { label: '10-36T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 27, 30, 33, 36, 36].slice(0,12) },
    { label: '10-44T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44] },
    { label: '10-52T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 33, 39, 45, 52] },
    { label: '11-42T 10-speed', cogs: [11, 13, 15, 17, 19, 22, 25, 30, 36, 42] },
    { label: '11-36T 10-speed', cogs: [11, 13, 15, 18, 21, 24, 28, 32, 34, 36] },
]

export class Drivetrain {
    readonly chainrings: number[]
    readonly cassette: number[]

    constructor(config: DrivetrainConfig) {
        this.chainrings = [...config.chainrings]
        this.cassette = [...config.cassette]
    }

    get cogCount(): number {
        return this.cassette.length
    }

    get chainringCount(): number {
        return this.chainrings.length
    }

    getGearRatio(chainringIndex: number, cogIndex: number): number {
        const chainring = this.chainrings[chainringIndex]
        const cog = this.cassette[cogIndex]
        if (!chainring || !cog) return 1
        return chainring / cog
    }

    getStartingGear(): GearPosition {
        // Smallest chainring = last index (chainrings are largest-first)
        const chainringIndex = this.chainrings.length - 1
        // 3rd easiest = 3rd from end of cassette (cassette is smallest-first, so end = easiest)
        const cogIndex = Math.min(this.cassette.length - 1, Math.max(0, this.cassette.length - 3))
        return { chainringIndex, cogIndex }
    }
}
```

> **Note on CASSETTE_PRESETS:** The exact cog values should be refined to match real-world cassettes. The ones above are reasonable approximations. The `11-34T 12-speed` entry above has a bug (it's actually 12 cogs ending at 36). Fix during implementation by using correct real cassette tooth counts from Shimano/SRAM spec sheets.

**Step 4: Run tests to verify they pass**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/drivetrain.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/drivetrain.ts src/modes/drivetrain.test.ts
git commit -m "feat(natural-shifting): add Drivetrain model with gear ratio calculation and cassette presets"
```

---

## Task 2: Drivetrain Model — Gear State Machine (Shift Up/Down/Front)

**Files:**
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/drivetrain.ts`
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/drivetrain.test.ts`

Add stateful shifting: track current gear position, shift rear cog ±1, shift front chainring, synchro shift logic.

**Step 1: Write failing tests**

```typescript
// Add to drivetrain.test.ts

describe('shifting', () => {
    let dt: Drivetrain

    beforeEach(() => {
        dt = new Drivetrain({
            type: '2x',
            chainrings: [50, 34],
            cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34]
        })
        dt.initGear() // sets to starting gear
    })

    describe('initGear', () => {
        test('sets position to starting gear', () => {
            expect(dt.currentPosition.chainringIndex).toBe(1) // 34T
            expect(dt.currentPosition.cogIndex).toBe(8) // 30T
        })

        test('currentRatio reflects starting position', () => {
            expect(dt.currentRatio).toBeCloseTo(34 / 30, 2)
        })
    })

    describe('shiftRear', () => {
        test('+1 moves to next larger cog (easier)', () => {
            const prev = dt.currentPosition.cogIndex
            const changed = dt.shiftRear(1)
            expect(changed).toBe(true)
            expect(dt.currentPosition.cogIndex).toBe(prev + 1)
        })

        test('-1 moves to next smaller cog (harder)', () => {
            const prev = dt.currentPosition.cogIndex
            const changed = dt.shiftRear(-1)
            expect(changed).toBe(true)
            expect(dt.currentPosition.cogIndex).toBe(prev - 1)
        })

        test('clamps at largest cog', () => {
            // shift to easiest
            for (let i = 0; i < 20; i++) dt.shiftRear(1)
            expect(dt.currentPosition.cogIndex).toBe(10) // last index
            const changed = dt.shiftRear(1)
            expect(changed).toBe(false)
        })

        test('clamps at smallest cog', () => {
            for (let i = 0; i < 20; i++) dt.shiftRear(-1)
            expect(dt.currentPosition.cogIndex).toBe(0)
            const changed = dt.shiftRear(-1)
            expect(changed).toBe(false)
        })
    })

    describe('shiftFront', () => {
        test('+1 shifts to larger chainring', () => {
            // starts on index 1 (34T), shift to index 0 (50T)
            const changed = dt.shiftFront(1)
            expect(changed).toBe(true)
            expect(dt.currentPosition.chainringIndex).toBe(0)
        })

        test('-1 shifts to smaller chainring', () => {
            dt.shiftFront(1) // go to big ring first
            const changed = dt.shiftFront(-1)
            expect(changed).toBe(true)
            expect(dt.currentPosition.chainringIndex).toBe(1)
        })

        test('clamps at largest chainring', () => {
            dt.shiftFront(1) // already on biggest
            const changed = dt.shiftFront(1)
            expect(changed).toBe(false)
        })
    })

    describe('synchro shift', () => {
        test('rear shift past cassette limit triggers front shift when enabled', () => {
            dt.synchroShift = true
            // Go to easiest rear cog
            for (let i = 0; i < 20; i++) dt.shiftRear(1)
            expect(dt.currentPosition.cogIndex).toBe(10)
            // One more should trigger front shift up (to bigger chainring)
            const changed = dt.shiftRear(1)
            expect(changed).toBe(true)
            expect(dt.currentPosition.chainringIndex).toBe(0) // shifted to big ring
            // rear should jump back toward harder end
            expect(dt.currentPosition.cogIndex).toBeLessThan(10)
        })
    })

    describe('getGearString', () => {
        test('1x returns "position/total"', () => {
            const dt1x = new Drivetrain({
                type: '1x',
                chainrings: [40],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36]
            })
            dt1x.initGear()
            // Starting: cogIndex 9 (32T), position from hard end = 10
            expect(dt1x.getGearString()).toMatch(/^\d+\/12$/)
        })

        test('2x includes chainring info', () => {
            const str = dt.getGearString()
            // Should indicate position, total, and current chainring
            expect(str).toBeDefined()
            expect(typeof str).toBe('string')
        })
    })
})
```

**Step 2: Run tests to verify they fail**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/drivetrain.test.ts`
Expected: FAIL — `initGear`, `shiftRear`, `shiftFront` etc. not defined

**Step 3: Add shifting state to Drivetrain class**

Add these members and methods to the `Drivetrain` class in `drivetrain.ts`:

```typescript
// Add to Drivetrain class:

    synchroShift: boolean = false
    private _position: GearPosition = { chainringIndex: 0, cogIndex: 0 }

    get currentPosition(): GearPosition {
        return { ...this._position }
    }

    get currentRatio(): number {
        return this.getGearRatio(this._position.chainringIndex, this._position.cogIndex)
    }

    initGear(): void {
        this._position = this.getStartingGear()
    }

    shiftRear(delta: number): boolean {
        const newCogIndex = this._position.cogIndex + delta

        if (newCogIndex < 0) {
            // Past hardest cog — synchro shift down front?
            if (this.synchroShift && this._position.chainringIndex < this.chainrings.length - 1) {
                return this._synchroShiftFront(-1)
            }
            return false
        }

        if (newCogIndex >= this.cassette.length) {
            // Past easiest cog — synchro shift up front?
            if (this.synchroShift && this._position.chainringIndex > 0) {
                return this._synchroShiftFront(1)
            }
            return false
        }

        this._position.cogIndex = newCogIndex
        return true
    }

    shiftFront(delta: number): boolean {
        // delta +1 = shift to larger chainring (index decreases since largest is 0)
        const newIndex = this._position.chainringIndex - delta

        if (newIndex < 0 || newIndex >= this.chainrings.length) {
            return false
        }

        this._position.chainringIndex = newIndex
        return true
    }

    private _synchroShiftFront(direction: number): boolean {
        const prevRatio = this.currentRatio
        const shifted = this.shiftFront(direction)
        if (!shifted) return false

        // Find the rear cog that gives the closest ratio to what we had
        let bestIndex = 0
        let bestDiff = Infinity
        for (let i = 0; i < this.cassette.length; i++) {
            const ratio = this.getGearRatio(this._position.chainringIndex, i)
            const diff = Math.abs(ratio - prevRatio)
            if (diff < bestDiff) {
                bestDiff = diff
                bestIndex = i
            }
        }
        this._position.cogIndex = bestIndex
        return true
    }

    getGearString(): string {
        // Position from hardest (1) to easiest (cogCount)
        const rearPos = this._position.cogIndex + 1
        const total = this.cassette.length
        const chainring = this.chainrings[this._position.chainringIndex]
        const cog = this.cassette[this._position.cogIndex]

        if (this.chainrings.length === 1) {
            return `${rearPos}/${total}`
        }
        return `${chainring}x${cog} ${rearPos}/${total}`
    }
```

**Step 4: Run tests to verify they pass**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/drivetrain.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/drivetrain.ts src/modes/drivetrain.test.ts
git commit -m "feat(natural-shifting): add gear shifting state machine with synchro shift"
```

---

## Task 3: Integrate Natural Mode into SmartTrainerCyclingMode

**Files:**
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/antble-smarttrainer.ts`
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/antble-smarttrainer.test.ts`

Add `'Natural'` to `VirtshiftMode`, wire it into `checkGearChange()`, `checkSlope()`, `getVirtualShiftMode()`, `getConfig()`, `getGearString()`, and `updateData()`.

**Step 1: Write failing tests**

```typescript
// Add to antble-smarttrainer.test.ts, inside the 'sendUpdate' describe block:

describe('Natural shifting mode', () => {
    let cm: SmartTrainerCyclingMode

    beforeEach(() => {
        cm = new SmartTrainerCyclingMode(adapter)
        cm.getSetting = jest.fn((key) => {
            if (key === 'virtshift') return 'Natural'
            if (key === 'bikeType') return 'Race'
            if (key === 'slopeAdj') return 100
            if (key === 'slopeAdjDown') return 50
            if (key === 'drivetrainConfig') return JSON.stringify({
                type: '1x',
                chainrings: [40],
                cassette: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36]
            })
            return cm.settings[key]
        })
        cm.getVirtualShiftMode = jest.fn().mockReturnValue('Natural')
        // Simulate being on the bike with cadence
        cm.updateData({
            time: 0, slope: 0, speed: 25, isPedalling: true,
            power: 150, distanceInternal: 0, pedalRpm: 80,
            heartrate: 140, gear: 10
        })
    })

    test('gear change with gearDelta shifts rear cog', () => {
        // Force gear init
        cm.sendBikeUpdate({ slope: 5 })
        const gearBefore = cm.getData().gearStr
        cm.sendBikeUpdate({ gearDelta: -1 }) // shift to harder gear
        const gearAfter = cm.getData().gearStr
        expect(gearAfter).not.toBe(gearBefore)
    })

    test('slope update produces targetPower based on gear ratio and cadence', () => {
        cm.sendBikeUpdate({ slope: 0 }) // init
        const res = cm.sendBikeUpdate({ slope: 5 })
        expect(res.targetPower).toBeDefined()
        expect(res.targetPower).toBeGreaterThan(0)
    })

    test('no pedalling clears simPower', () => {
        cm.updateData({
            time: 1, slope: 0, speed: 0, isPedalling: false,
            power: 0, distanceInternal: 0, pedalRpm: 0,
            heartrate: 140, gear: 10
        })
        cm.sendBikeUpdate({ slope: 5 })
        const res = cm.sendBikeUpdate({ slope: 5 })
        expect(res.targetPower).toBeUndefined()
    })

    test('getGearString returns position format', () => {
        cm.sendBikeUpdate({ slope: 0 })
        const str = cm.getData().gearStr
        expect(str).toMatch(/^\d+\/\d+$/) // "N/M" format for 1x
    })
})
```

**Step 2: Run to verify failure**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/antble-smarttrainer.test.ts`
Expected: FAIL — `'Natural'` mode not handled

**Step 3: Implement Natural mode in SmartTrainerCyclingMode**

Modify `antble-smarttrainer.ts`:

1. **Update VirtshiftMode type** (line 9):
```typescript
export type VirtshiftMode = 'Disabled' | 'SlopeDelta' | 'Adapter' | 'Simulated' | 'Natural';
```

2. **Add imports** (top of file):
```typescript
import { Drivetrain, DrivetrainConfig } from './drivetrain.js'
```

3. **Add member** (after `protected prevSimPower` around line 34):
```typescript
protected drivetrain: Drivetrain
```

4. **Add `getVirtualShiftMode()` case** (inside the method, after the `'Mixed'` case around line 466):
```typescript
else if (virtshiftMode === 'Natural') {
    return 'Natural'
}
```

5. **Add `getConfig()` option** — add `{key: 'Natural', display: 'Natural Shifting'}` to the `options` arrays in `getConfig()`, and add drivetrain config properties that are conditionally shown when `virtshift === 'Natural'`.

6. **Add `checkGearChange()` Natural case** (inside the switch, before `'Disabled'`):
```typescript
case 'Natural': {
    if (!this.drivetrain) {
        this._initDrivetrain()
    }
    if (request.gearDelta !== undefined) {
        const changed = this.drivetrain.shiftRear(request.gearDelta)
        delete request.gearDelta
        if (changed) {
            this.data.gearStr = this.drivetrain.getGearString()
            this._calculateNaturalPower('gear')
            if (this.simPower !== undefined) {
                newRequest.targetPower = this.simPower
            }
        }
    }
    // frontDelta is a new field we add to UpdateRequest
    if ((request as any).frontDelta !== undefined) {
        const changed = this.drivetrain.shiftFront((request as any).frontDelta)
        delete (request as any).frontDelta
        if (changed) {
            this.data.gearStr = this.drivetrain.getGearString()
            this._calculateNaturalPower('gear')
            if (this.simPower !== undefined) {
                newRequest.targetPower = this.simPower
            }
        }
    }
    break
}
```

7. **Add `checkSlope()` Natural case** (inside the switch):
```typescript
case 'Natural':
    this._checkSlopeWithNaturalShifting(request, newRequest)
    break
```

8. **Add `_checkSlopeWithNaturalShifting()`** method:
```typescript
protected _checkSlopeWithNaturalShifting(request: UpdateRequest, newRequest: UpdateRequest = {}) {
    if (!this.drivetrain) {
        this._initDrivetrain()
    }

    if (this.simPower) return

    if (!this.drivetrain) {
        this.checkSlopeNoShiftig(request, newRequest)
        return
    }

    if (request.slope !== undefined) {
        this.data.slope = Number.parseFloat(request.slope.toFixed(1))
        delete request.slope
        delete newRequest.slope

        this.simSlope = this.data.slope
        try {
            const slopeAdj = this.simSlope >= 0 ? this.getSetting('slopeAdj') : this.getSetting('slopeAdjDown')
            if (slopeAdj !== undefined)
                this.simSlope = this.simSlope * slopeAdj / 100
        } catch {}

        this._calculateNaturalPower('slope')
        this.verifySimPower()
    }

    newRequest.targetPower = this.simPower
}
```

9. **Add `_calculateNaturalPower()`** method — same structure as `calculateSimulatedPower()` but uses `this.drivetrain.currentRatio` instead of `this.gearRatios[this.gear-1]`:
```typescript
protected _calculateNaturalPower(changed?: string) {
    if (this.simPower) return

    const m = this.adapter?.getWeight() ?? 85
    const ratio = this.drivetrain?.currentRatio ?? 1

    if (this.data.pedalRpm > 0) {
        const virtualSpeed = calculateVirtualSpeed(this.data.pedalRpm, ratio) * 3.6
        const newPower = calc.calculatePower(m, virtualSpeed / 3.6, this.simSlope ?? 0)
        const prevPower = this.data.power
        const prev = (this.prevSimPower ?? prevPower ?? 0)
        const delta = newPower - prev

        if (!this.prevEkin && this.data.isPedalling) {
            this.simPower = Math.max(newPower, prevPower)
            this.prevEkin = m * (virtualSpeed / 3.6) ** 2 / 2
        } else if (changed === 'gear') {
            this.simPower = prev + delta
            this.prevEkin = m * (virtualSpeed / 3.6) ** 2 / 2
        } else if (changed === 'slope' || changed === 'cadence') {
            const adjustTime = this.simSlope < 0 ? 5 : 3
            this.simPower = prev + delta / adjustTime
        }
    } else {
        delete this.simPower
        if (this.data.speed < 5) {
            delete this.prevEkin
        }
    }
}
```

10. **Add `_initDrivetrain()`** method:
```typescript
protected _initDrivetrain() {
    try {
        const configStr = this.getSetting('drivetrainConfig')
        if (!configStr) return
        const config: DrivetrainConfig = typeof configStr === 'string' ? JSON.parse(configStr) : configStr
        this.drivetrain = new Drivetrain(config)
        this.drivetrain.synchroShift = this.getSetting('synchroShift') === true
        this.drivetrain.initGear()
        this.data.gearStr = this.drivetrain.getGearString()
    } catch (err) {
        this.logger.logEvent({ message: 'error', fn: '_initDrivetrain', error: err?.message })
    }
}
```

11. **Update `getGearString()`** — add Natural case:
```typescript
if (mode === 'Natural') {
    return this.drivetrain?.getGearString() ?? ''
}
```

12. **Update `updateData()`** — add Natural case alongside Simulated for delayed gear init:
```typescript
if (mode !== 'Simulated' && mode !== 'Natural') {
    return data
}
```

13. **Update `updateRequired()`** — add Natural:
```typescript
if (virtshiftMode === 'Adapter' || virtshiftMode === 'Simulated' || virtshiftMode === 'Natural') {
    return true
}
```

**Step 4: Run tests**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/antble-smarttrainer.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/antble-smarttrainer.ts src/modes/antble-smarttrainer.test.ts
git commit -m "feat(natural-shifting): integrate Natural mode into SmartTrainerCyclingMode"
```

---

## Task 4: Add `frontDelta` to UpdateRequest and Wire Front Shift in Service Layer

**Files:**
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/types.ts` — add `frontDelta` to `UpdateRequest`
- Modify: `C:/Users/rans0/incyclist-services/src/ride/display/service.ts` — add front shifting method

**Step 1: Add `frontDelta` to UpdateRequest**

In `C:/Users/rans0/incyclist-devices/src/modes/types.ts`, add to the `UpdateRequest` type:

```typescript
export type UpdateRequest = {
    slope?: number;
    // ... existing fields ...
    gearDelta?: number;
    frontDelta?: number;    // <-- NEW: front chainring shift direction
    // ... rest ...
}
```

**Step 2: Add front shift method to RideDisplayService**

In `C:/Users/rans0/incyclist-services/src/ride/display/service.ts`, add a new method near `devicePowerUp()`:

```typescript
shiftFront(direction: number) {
    try {
        const device = this.getDeviceRide().getControlAdapter()
        if (!device) return

        const mode = this.getDeviceRide().getCyclingMode(device.udid) as CyclingMode
        if (mode.isSIM()) {
            this.getRideModeService().sendUpdate({ frontDelta: direction })
        }
    } catch (err) {
        this.logError(err, 'shiftFront')
    }
}
```

**Step 3: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/types.ts
git commit -m "feat(natural-shifting): add frontDelta to UpdateRequest type"
```

```bash
cd C:/Users/rans0/incyclist-services
git add src/ride/display/service.ts
git commit -m "feat(natural-shifting): add shiftFront() method to RideDisplayService"
```

---

## Task 5: Haptic Shift Feedback

**Files:**
- Create: `C:/Users/rans0/incyclist-devices/src/modes/haptic-feedback.ts`
- Create: `C:/Users/rans0/incyclist-devices/src/modes/haptic-feedback.test.ts`

Standalone module that sends 3 WoodenBoards pulses via the adapter's `setRoadFeel` method.

**Step 1: Write failing tests**

```typescript
// haptic-feedback.test.ts
import { HapticShiftFeedback } from './haptic-feedback'

describe('HapticShiftFeedback', () => {
    let mockAdapter: any
    let haptic: HapticShiftFeedback

    beforeEach(() => {
        jest.useFakeTimers()
        mockAdapter = {
            setRoadFeel: jest.fn().mockResolvedValue(true),
            activeRoadFeel: { surface: 1, intensity: 100 } // Concrete
        }
        haptic = new HapticShiftFeedback()
    })

    afterEach(() => {
        jest.useRealTimers()
    })

    test('sends 3 WoodenBoards pulses then restores previous surface', async () => {
        const promise = haptic.trigger(mockAdapter)

        // Pulse 1 immediate
        expect(mockAdapter.setRoadFeel).toHaveBeenCalledWith(9, 80)

        await jest.advanceTimersByTimeAsync(100)
        expect(mockAdapter.setRoadFeel).toHaveBeenCalledTimes(2)

        await jest.advanceTimersByTimeAsync(100)
        expect(mockAdapter.setRoadFeel).toHaveBeenCalledTimes(3)

        await jest.advanceTimersByTimeAsync(100)
        // Should restore: Concrete (1) at intensity 100
        expect(mockAdapter.setRoadFeel).toHaveBeenCalledTimes(4)
        expect(mockAdapter.setRoadFeel).toHaveBeenLastCalledWith(1, 100)
    })

    test('restores to off (0) when no previous road feel', async () => {
        delete mockAdapter.activeRoadFeel
        const promise = haptic.trigger(mockAdapter)

        await jest.advanceTimersByTimeAsync(300)
        expect(mockAdapter.setRoadFeel).toHaveBeenLastCalledWith(0, 0)
    })

    test('does not fire while already pulsing', async () => {
        haptic.trigger(mockAdapter)
        haptic.trigger(mockAdapter) // should be ignored

        await jest.advanceTimersByTimeAsync(300)
        // Only 4 calls total (3 pulses + 1 restore), not 8
        expect(mockAdapter.setRoadFeel).toHaveBeenCalledTimes(4)
    })
})
```

**Step 2: Run to verify failure**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/haptic-feedback.test.ts`

**Step 3: Implement**

```typescript
// haptic-feedback.ts

const WOODEN_BOARDS = 9
const HAPTIC_INTENSITY = 80
const PULSE_INTERVAL_MS = 100
const PULSE_COUNT = 3

export class HapticShiftFeedback {
    private pulsing = false

    async trigger(adapter: any): Promise<void> {
        if (this.pulsing) return
        if (!adapter || typeof adapter.setRoadFeel !== 'function') return

        this.pulsing = true

        // Save current road feel state before overwriting
        const prev = adapter.activeRoadFeel
            ? { surface: adapter.activeRoadFeel.surface, intensity: adapter.activeRoadFeel.intensity }
            : null

        try {
            for (let i = 0; i < PULSE_COUNT; i++) {
                await adapter.setRoadFeel(WOODEN_BOARDS, HAPTIC_INTENSITY)
                if (i < PULSE_COUNT - 1) {
                    await this._delay(PULSE_INTERVAL_MS)
                }
            }

            await this._delay(PULSE_INTERVAL_MS)

            // Restore previous road feel
            if (prev) {
                await adapter.setRoadFeel(prev.surface, prev.intensity)
            } else {
                await adapter.setRoadFeel(0, 0)
            }
        } finally {
            this.pulsing = false
        }
    }

    private _delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms))
    }
}
```

**Step 4: Run tests**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/haptic-feedback.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/haptic-feedback.ts src/modes/haptic-feedback.test.ts
git commit -m "feat(natural-shifting): add haptic shift feedback (3x WoodenBoards pulses)"
```

---

## Task 6: Wire Haptic Feedback into Gear Change

**Files:**
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/antble-smarttrainer.ts`

Add haptic trigger calls in the Natural mode's `checkGearChange()` case, guarded by cadence > 0 and power > 0.

**Step 1: Add HapticShiftFeedback member**

```typescript
import { HapticShiftFeedback } from './haptic-feedback.js'

// In class, add member:
protected hapticFeedback: HapticShiftFeedback = new HapticShiftFeedback()
```

**Step 2: Add haptic trigger after gear change**

In the Natural case of `checkGearChange()`, after each successful shift that sets `newRequest.targetPower`, add:

```typescript
if (changed && this.data.pedalRpm > 0 && this.data.power > 0) {
    this.hapticFeedback.trigger(this.adapter)
}
```

**Step 3: Run all tests**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/antble-smarttrainer.test.ts`
Expected: PASS (haptic is fire-and-forget, won't affect sync test flow)

**Step 4: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/antble-smarttrainer.ts
git commit -m "feat(natural-shifting): wire haptic feedback into gear changes"
```

---

## Task 7: Drivetrain Configuration UI — Settings Page

**Files:**
- Create: `C:/Users/rans0/incyclist-web-ui/src/components/modules/Settings/Gear/DrivetrainConfig.jsx`
- Modify: `C:/Users/rans0/incyclist-web-ui/src/components/modules/Settings/Gear/GearSettingsView.jsx`
- Modify: `C:/Users/rans0/incyclist-web-ui/src/components/modules/Settings/Gear/GearSettings.jsx`

Build the drivetrain configuration UI that appears when "Natural Shifting" is selected.

**Step 1: Create DrivetrainConfig component**

```jsx
// DrivetrainConfig.jsx
import React, { useState, useCallback } from 'react'
import styled from 'styled-components'
import { SingleSelect, EditNumber } from '../../../atoms'

const CASSETTE_PRESETS = [
    { label: '11-28T 11-speed', cogs: [11, 12, 13, 14, 15, 17, 19, 21, 23, 25, 28] },
    { label: '11-32T 11-speed', cogs: [11, 12, 13, 14, 16, 18, 20, 22, 25, 28, 32] },
    { label: '11-34T 11-speed', cogs: [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 34] },
    { label: '11-28T 12-speed', cogs: [11, 12, 13, 14, 15, 16, 17, 19, 21, 24, 26, 28] },
    { label: '11-34T 12-speed', cogs: [11, 13, 15, 17, 19, 21, 24, 27, 30, 34] },
    { label: '11-36T 12-speed', cogs: [11, 13, 15, 17, 19, 21, 24, 27, 30, 32, 34, 36] },
    { label: '10-36T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 27, 30, 33, 36] },
    { label: '10-44T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44] },
    { label: '10-52T 12-speed', cogs: [10, 12, 14, 16, 18, 21, 24, 28, 33, 39, 45, 52] },
    { label: 'Custom', cogs: [] },
]

const ConfigRow = styled.div`
    display: flex;
    align-items: center;
    gap: 0.5vw;
    margin: 0.5vh 0;
    font-size: 1.3vh;
`

const Label = styled.span`
    width: 10ch;
    flex-shrink: 0;
`

const ChainringInputs = styled.div`
    display: flex;
    gap: 0.3vw;
    align-items: center;
`

const CogRow = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 0.3vw;
    margin-top: 0.3vh;
`

const SmallInput = styled.input`
    width: 4ch;
    text-align: center;
    background: rgba(255,255,255,0.1);
    border: 1px solid #444;
    border-radius: 3px;
    color: white;
    font-size: 1.2vh;
    padding: 2px;
`

export const DrivetrainConfig = ({ config, onChange }) => {
    const { type = '1x', chainrings = [40], cassette = [11,13,15,17,19,21,24,27,30,32,34,36], synchroShift = false } = config || {}

    const cassettePresetLabels = CASSETTE_PRESETS.map(p => p.label)
    const currentPreset = CASSETTE_PRESETS.find(p =>
        p.label !== 'Custom' && JSON.stringify(p.cogs) === JSON.stringify(cassette)
    )?.label || 'Custom'

    const chainringCount = type === '1x' ? 1 : type === '2x' ? 2 : 3

    const onTypeChange = useCallback((val) => {
        const newChainrings = val === '1x' ? [40] : val === '2x' ? [50, 34] : [50, 39, 30]
        onChange({ ...config, type: val, chainrings: newChainrings })
    }, [config, onChange])

    const onChainringChange = useCallback((index, val) => {
        const newRings = [...chainrings]
        newRings[index] = Number(val) || 0
        onChange({ ...config, chainrings: newRings })
    }, [config, chainrings, onChange])

    const onCassettePresetChange = useCallback((label) => {
        const preset = CASSETTE_PRESETS.find(p => p.label === label)
        if (preset && preset.label !== 'Custom') {
            onChange({ ...config, cassette: [...preset.cogs] })
        }
    }, [config, onChange])

    const onCogChange = useCallback((index, val) => {
        const newCassette = [...cassette]
        newCassette[index] = Number(val) || 0
        onChange({ ...config, cassette: newCassette })
    }, [config, cassette, onChange])

    const onAddCog = useCallback(() => {
        const last = cassette[cassette.length - 1] || 11
        onChange({ ...config, cassette: [...cassette, last + 2] })
    }, [config, cassette, onChange])

    const onRemoveCog = useCallback(() => {
        if (cassette.length <= 1) return
        onChange({ ...config, cassette: cassette.slice(0, -1) })
    }, [config, cassette, onChange])

    const onSynchroChange = useCallback((val) => {
        onChange({ ...config, synchroShift: val === 'On' })
    }, [config, onChange])

    const common = { labelPosition: 'before', labelWidth: '10ch' }

    return (
        <>
            <SingleSelect label='Drivetrain' options={['1x', '2x', '3x']}
                selected={type} onValueChange={onTypeChange} {...common} />

            <ConfigRow>
                <Label>Chainring{chainringCount > 1 ? 's' : ''}</Label>
                <ChainringInputs>
                    {Array.from({ length: chainringCount }).map((_, i) => (
                        <SmallInput
                            key={i}
                            type="number"
                            value={chainrings[i] || ''}
                            onChange={e => onChainringChange(i, e.target.value)}
                            min={20} max={60}
                        />
                    ))}
                </ChainringInputs>
            </ConfigRow>

            <SingleSelect label='Cassette' options={cassettePresetLabels}
                selected={currentPreset} onValueChange={onCassettePresetChange} {...common} />

            {currentPreset === 'Custom' && (
                <>
                    <ConfigRow>
                        <Label>Cogs</Label>
                        <CogRow>
                            {cassette.map((cog, i) => (
                                <SmallInput
                                    key={i}
                                    type="number"
                                    value={cog}
                                    onChange={e => onCogChange(i, e.target.value)}
                                    min={8} max={60}
                                />
                            ))}
                        </CogRow>
                    </ConfigRow>
                    <ConfigRow>
                        <Label />
                        <button onClick={onAddCog} style={{fontSize:'1vh',padding:'2px 6px'}}>+ Cog</button>
                        <button onClick={onRemoveCog} style={{fontSize:'1vh',padding:'2px 6px'}}>- Cog</button>
                    </ConfigRow>
                </>
            )}

            {chainringCount > 1 && (
                <SingleSelect label='Synchro Shift' options={['Off', 'On']}
                    selected={synchroShift ? 'On' : 'Off'}
                    onValueChange={onSynchroChange} {...common} />
            )}
        </>
    )
}
```

**Step 2: Wire into GearSettings.jsx**

Add to state: `drivetrainConfig`. Load from `this.userSettings.getValue('preferences.drivetrainConfig', null)` on mount. Add handler:

```javascript
onChangeDrivetrainConfig(config) {
    this.userSettings.set('preferences.drivetrainConfig', config)
    this.setState({ drivetrainConfig: config })
    // Also update the cycling mode setting so the mode can read it
    const { udid, mode, settings } = this.state
    let updated = settings ? clone(settings) : {}
    updated.drivetrainConfig = JSON.stringify(config)
    updated.synchroShift = config?.synchroShift ?? false
    this.config.setModeSettings(udid, mode, updated)
}
```

Pass `drivetrainConfig` and `onChangeDrivetrainConfig` as props to `GearSettingsView`.

**Step 3: Wire into GearSettingsView.jsx**

Import `DrivetrainConfig`. After the existing properties loop, add conditional render:

```jsx
{/* Show drivetrain config when Natural Shifting is selected */}
{settings?.virtshift === 'Natural' && (
    <DrivetrainConfig
        config={drivetrainConfig}
        onChange={onChangeDrivetrainConfig}
    />
)}
```

**Step 4: Commit**

```bash
cd C:/Users/rans0/incyclist-web-ui
git add src/components/modules/Settings/Gear/DrivetrainConfig.jsx
git add src/components/modules/Settings/Gear/GearSettings.jsx
git add src/components/modules/Settings/Gear/GearSettingsView.jsx
git commit -m "feat(natural-shifting): add drivetrain configuration UI in gear settings"
```

---

## Task 8: Front Shift Buttons in Ride Shifting Control

**Files:**
- Modify: `C:/Users/rans0/incyclist-web-ui/src/components/modules/shifting/control/component.jsx`
- Modify: `C:/Users/rans0/incyclist-web-ui/src/components/modules/shifting/control/wrapper.jsx`

Add front chainring shift buttons that only appear when the drivetrain is 2x/3x and Natural mode is active.

**Step 1: Update the component**

In `component.jsx`, add `onFrontUp`, `onFrontDown`, and `showFrontShift` props:

```jsx
export const ShiftingControl = ({
    onPowerUp, onPowerDown,
    onFrontUp, onFrontDown,
    showFrontShift,
    showHotkeys,
    pinned, onPin, onUnpin,
    justify,
}) => {
    // ... existing handlers ...

    return (
        <Row justify={justify}>
            <WorkoutButton {...common} id='dec5' hotkey='Shift+↓' text='-5' onClick={() => onDec(5)} />
            <WorkoutButton {...common} id='dec1' hotkey='↓' text='-1' onClick={() => onDec(1)} />
            <WorkoutButton {...common} id='inc1' hotkey='↑' text='+1' onClick={() => onInc(1)} />
            <WorkoutButton {...common} id='inc5' hotkey='Shift+↑' text='+5' onClick={() => onInc(5)} />
            {showFrontShift && (
                <>
                    <WorkoutButton {...common} id='frontDown' hotkey='[' text='▼F'
                        onClick={() => onFrontDown && onFrontDown()} />
                    <WorkoutButton {...common} id='frontUp' hotkey=']' text='▲F'
                        onClick={() => onFrontUp && onFrontUp()} />
                </>
            )}
            {pinned ?
                <WorkoutButton {...common} id='unpin' onClick={onUnpin}><PinSlashIcon /></WorkoutButton> :
                <WorkoutButton {...common} id='pin' onClick={onPin}><PinIcon /></WorkoutButton>
            }
        </Row>
    )
}
```

**Step 2: Update the wrapper**

In `wrapper.jsx`, add front shift handlers and detect whether Natural 2x/3x mode is active:

```jsx
// After existing useCallback hooks:
const onFrontDown = useCallback(() => {
    service.shiftFront(-1)
}, [service])
const onFrontUp = useCallback(() => {
    service.shiftFront(1)
}, [service])

// Detect if front shifting should show (Natural mode with 2x/3x)
// This can be derived from the service or from user settings
const [showFrontShift, setShowFrontShift] = useState(false)

useEffect(() => {
    // Check drivetrain config from user settings
    try {
        const config = service?.getUserSettings?.()?.get('preferences.drivetrainConfig')
        const virtshift = service?.getDeviceRide?.()?.getCyclingMode?.()?.getSetting?.('virtshift')
        setShowFrontShift(virtshift === 'Natural' && config?.type !== '1x')
    } catch {
        setShowFrontShift(false)
    }
}, [service, initialized])
```

Pass `onFrontDown`, `onFrontUp`, `showFrontShift` to the component.

**Step 3: Add keyboard shortcuts**

In `RideDisplayService.onHotKey()` (`C:/Users/rans0/incyclist-services/src/ride/display/service.ts`), add cases for `[` and `]` keys:

```typescript
case 'BracketLeft':
    this.shiftFront(-1)
    return
case 'BracketRight':
    this.shiftFront(1)
    return
```

**Step 4: Commit**

```bash
cd C:/Users/rans0/incyclist-web-ui
git add src/components/modules/shifting/control/component.jsx
git add src/components/modules/shifting/control/wrapper.jsx
git commit -m "feat(natural-shifting): add front chainring shift buttons with [ ] hotkeys"
```

```bash
cd C:/Users/rans0/incyclist-services
git add src/ride/display/service.ts
git commit -m "feat(natural-shifting): add front shift keyboard shortcuts [ and ]"
```

---

## Task 9: Gear Display During Ride

**Files:**
- Modify: `C:/Users/rans0/incyclist-web-ui/src/components/modules/shifting/control/component.jsx` (or create a new `GearDisplay.jsx`)

The gear string from the mode (`gearStr` on `IncyclistBikeData`) is already propagated through the service layer via `gear-change` events and rendered in the dashboard. The `getGearString()` method in Task 3 already returns the correct format.

**What to verify:**
- The existing dashboard gear column (added by `getDashboardColumns()` in `RideModeService`) already shows `gearStr`
- Natural mode's `getGearString()` returns `"7/12"` for 1x or `"50x21 6/11"` for 2x
- The display should work automatically through the existing pipeline

**Step 1: Verify gear display works end-to-end**

Check that `getDashboardColumns()` in `C:/Users/rans0/incyclist-services/src/ride/base/base.ts` adds the gear column when `virtshift !== 'Disabled'`. It should already work since Natural mode sets `virtshift` to `'Natural'` (not `'Disabled'`).

If the display format needs styling (the cassette position style from the design with circles for chainrings), that can be handled as a follow-up enhancement. The text-based display (`"7/12"` or `"50x21 6/11"`) works immediately.

**Step 2: Commit (only if changes needed)**

```bash
# If any changes were made:
git commit -m "feat(natural-shifting): verify gear display integration"
```

---

## Task 10: Add Natural Shifting Option to Mode Config Dropdown

**Files:**
- Modify: `C:/Users/rans0/incyclist-devices/src/modes/antble-smarttrainer.ts` — `getConfig()` method

The `getConfig()` method dynamically builds the virtual shifting dropdown options. We need to add `{key: 'Natural', display: 'Natural Shifting'}` to the options arrays.

**Step 1: Update getConfig()**

In the `getConfig()` method (around lines 88–133), add the Natural option to both the `virtShiftEnabled` and non-`virtShiftEnabled` options arrays:

```typescript
// In the !supportsVirtualShifting() branch:
const options = virtShiftEnabled ? [
    'Disabled',
    { key: 'Incyclist', display: 'App only (beta)' },
    { key: 'Mixed', display: 'App + Bike' },
    { key: 'Natural', display: 'Natural Shifting' },
] : [
    'Disabled',
    { key: 'Mixed', display: 'Enabled' },
    { key: 'Natural', display: 'Natural Shifting' },
]

// In the supportsVirtualShifting() branch:
const options = [
    'Disabled',
    { key: 'Incyclist', display: 'App only (beta)' },
    { key: 'Mixed', display: 'App + Bike' },
    { key: 'SmartTrainer', display: 'SmartTrainer (beta)' },
    { key: 'Natural', display: 'Natural Shifting' },
]
```

**Step 2: Run tests**

Run: `cd C:/Users/rans0/incyclist-devices && npx vitest run src/modes/antble-smarttrainer.test.ts`
Expected: PASS (snapshot tests may need updating — run with `-u` flag if so)

**Step 3: Commit**

```bash
cd C:/Users/rans0/incyclist-devices
git add src/modes/antble-smarttrainer.ts
git commit -m "feat(natural-shifting): add Natural Shifting to mode dropdown options"
```

---

## Task 11: End-to-End Smoke Test

**No new files** — manual verification checklist.

**Step 1: Build all packages**

```bash
cd C:/Users/rans0/incyclist-devices && npm run build
cd C:/Users/rans0/incyclist-services && npm run build
cd C:/Users/rans0/incyclist-web-ui && npm run build
```

**Step 2: Run all tests**

```bash
cd C:/Users/rans0/incyclist-devices && npx vitest run
cd C:/Users/rans0/incyclist-services && npx jest
```

**Step 3: Manual smoke test checklist**

- [ ] Open Settings → Gear → Mode dropdown shows "Natural Shifting"
- [ ] Select "Natural Shifting" → Drivetrain config appears
- [ ] Change drivetrain type dropdown (1x/2x/3x) → chainring fields update
- [ ] Select cassette preset → cogs populate
- [ ] Select "Custom" → individual cog inputs appear
- [ ] Start ride → gear display shows "N/M" format
- [ ] Press ↑/↓ → rear gear changes, display updates
- [ ] Press `[`/`]` → front chainring changes (2x/3x only)
- [ ] Front shift buttons visible only in 2x/3x
- [ ] Resistance changes appropriately with gear ratio
- [ ] Haptic pulse felt on gear change (if Neo 2T connected)
- [ ] Freewheeling downhill: speed governed by gravity, not gear

**Step 4: Final commit if any fixes needed**

```bash
git commit -m "fix(natural-shifting): address issues found during smoke testing"
```

---

## Summary of Repos and Branches

| Repo | Branch | Changes |
|---|---|---|
| `incyclist-devices` | `feature/natural-shifting` | Drivetrain model, mode integration, haptic feedback, UpdateRequest type |
| `incyclist-services` | `feature/natural-shifting` | Front shift method, keyboard shortcuts |
| `incyclist-web-ui` | `feature/natural-shifting` | Drivetrain config UI, front shift buttons, design docs |

## Task Dependency Graph

```
Task 1 (Drivetrain model)
  └→ Task 2 (Gear state machine)
       └→ Task 3 (Mode integration)
            ├→ Task 4 (frontDelta + service layer)
            │    └→ Task 8 (Front shift buttons)
            ├→ Task 5 (Haptic feedback module)
            │    └→ Task 6 (Wire haptic into mode)
            ├→ Task 7 (Drivetrain config UI)
            ├→ Task 9 (Gear display verification)
            └→ Task 10 (Mode dropdown option)
                 └→ Task 11 (Smoke test)
```

Tasks 4–10 can be worked on in parallel after Task 3 is complete.
