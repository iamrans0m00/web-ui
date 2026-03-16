# Natural Shifting — Design Document

**Date:** 2026-03-14
**Status:** Approved

## Overview

Add a new virtual shifting mode called "Natural Shifting" that simulates a real bicycle drivetrain with configurable chainrings, cassette, and realistic gear ratio physics. This mode sits alongside existing virtual shifting modes (Disabled, SlopeDelta, Simulated, Adapter) without modifying them.

## Configuration (Settings Page)

### Drivetrain Type
- **Dropdown select** (not radio buttons) with options: 1x, 2x, 3x
- Compact, consistent with existing settings UI

### Chainring(s)
- Number input per chainring based on drivetrain type:
  - 1x: one field (e.g., 40)
  - 2x: two fields (e.g., 50 / 34)
  - 3x: three fields (e.g., 50 / 39 / 30)

### Cassette
- Dropdown of common presets:
  - 11-28T 11-speed
  - 11-34T 12-speed
  - 11-36T 12-speed
  - 10-36T 12-speed
  - 10-44T 12-speed
  - 10-52T 12-speed
  - (and other common configurations)
- "Custom" option at the end

### Custom Cassette
- When "Custom" is selected, individual number inputs for each cog tooth count
- User can add/remove cogs to match their setup

### Synchro Shift
- Toggle, **off by default**
- When enabled: automatically shifts the front chainring when the rider reaches the top/bottom of the rear cassette and continues pressing shift

## Shifting Mechanics

### Gear Ratio Calculation
- **gear ratio = front chainring teeth / rear cog teeth**
- Calculated from actual configured component specs, not abstract indices

### Virtual Speed & Resistance (Realistic Physics)
- **virtual wheel speed = cadence x gear ratio x wheel circumference**
- Resistance follows from virtual speed + slope + rider weight + rolling resistance + aero drag
- Higher gear ratio at same cadence = faster virtual speed = more resistance on climbs
- **Freewheeling/downhill**: gravity and momentum govern speed; gear is irrelevant until pedaling resumes
- **Coasting**: no pedal input means no gear effect on speed
- Gear choice directly impacts ride pace — bigger gear at same cadence = faster

### Starting Gear
- **3rd easiest gear** (3rd largest rear cog), smallest chainring
- No user configuration for this — just a sensible default
- Implementation: `initialCogIndex = cassette.length - 3`

## Shift Controls

### Rear Shifting
- ±1 buttons for shifting one cog up/down the cassette
- Repurposes existing shifting UI buttons

### Front Shifting
- **Separate dedicated buttons** for chainring up/down
- Shown only in 2x/3x mode (hidden for 1x)

### Synchro Shift (Optional)
- When enabled and rider reaches cassette limit and keeps pressing:
  - Shifts front chainring up/down
  - Optionally adjusts rear position to maintain similar gear ratio (smooth transition)

## Gear Display (During Ride)

### Style: Cassette Position
- Shows current rear cog position: **"7/12"** (position / total)
- Large, clear number for current position

### Front Chainring Indicator (2x/3x only)
- Small circles showing each chainring with tooth count
- Active chainring highlighted (green border/fill)
- Hidden entirely for 1x setups

## Haptic Feedback

Based on Berg0162/Tacx-Virtual-Shifting (the only open-source implementation of shift haptics):

| Parameter | Value |
|---|---|
| Surface type | WoodenBoards (0x09) |
| Pulses per shift | 3 |
| Interval between pulses | 100 ms |
| Total duration | ~300 ms |
| Intensity | 80 / 100 |
| Fires on | Every gear change (front and rear) |
| Guard | Only when trainer is moving (cadence > 0, power > 0) |
| Skip | Initial gear setup on ride start |

### Improvement over Berg0162
- **Restore previous active road feel surface** after haptic pulses instead of resetting to NONE/off
- Since incyclist already tracks the current road feel state, we can seamlessly resume surface simulation after the shift click

### Haptic Sequence
1. Store current road feel surface state
2. Send `roadFeel(WOODEN_BOARDS, 80)` x3 at 100ms intervals
3. Wait 100ms
4. Restore previous road feel surface state

## Integration

### Mode Registration
- New mode name: **"Natural Shifting"**
- Added to the existing virtual shifting mode dropdown
- Existing modes (Disabled, SlopeDelta, Simulated, Adapter) remain untouched

### Settings Storage
- Drivetrain config stored in user preferences
- Persisted across sessions

### Files Affected (Anticipated)
- `src/modes/antble-smarttrainer.ts` (or equivalent in incyclist-devices) — new shifting mode logic
- `src/components/modules/Settings/Gear/` — drivetrain configuration UI
- `src/components/modules/shifting/` — updated shift controls for front/rear
- New drivetrain calculation utility module

## Out of Scope (Future)
- Bluetooth remote support for shifting (user deferred)
- Brand-based drivetrain presets
- Configurable starting gear
- Different haptic patterns for upshift vs downshift
