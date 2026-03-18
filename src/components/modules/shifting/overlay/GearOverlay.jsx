import React from 'react'

const styles = {
    shell: {
        position: 'absolute',
        bottom: 24,
        left: 20,
        zIndex: 50,
        background: 'rgba(0, 0, 0, 0.25)',
        backdropFilter: 'blur(16px) saturate(1.4)',
        WebkitBackdropFilter: 'blur(16px) saturate(1.4)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 14,
        padding: '12px 18px 10px',
        minWidth: 130,
        fontFamily: "'Barlow Condensed', 'Barlow', sans-serif",
    },
    gearRow: {
        display: 'flex',
        alignItems: 'baseline',
        gap: 4,
        justifyContent: 'center',
    },
    gearNum: {
        fontFamily: "'Barlow Condensed', sans-serif",
        fontWeight: 700,
        fontSize: 40,
        lineHeight: 1,
        color: 'rgba(255,255,255,0.95)',
        letterSpacing: -0.5,
    },
    gearSep: {
        fontFamily: "'DM Mono', monospace",
        fontSize: 18,
        color: 'rgba(255,255,255,0.2)',
        margin: '0 1px',
        alignSelf: 'center',
    },
    gearTotal: {
        fontFamily: "'Barlow Condensed', sans-serif",
        fontWeight: 500,
        fontSize: 22,
        lineHeight: 1,
        color: 'rgba(255,255,255,0.35)',
        letterSpacing: -0.5,
    },
    rangeBar: {
        marginTop: 8,
        height: 3,
        background: 'rgba(255,255,255,0.08)',
        borderRadius: 2,
        position: 'relative',
        overflow: 'visible',
    },
    rangeFill: {
        position: 'absolute',
        left: 0,
        top: 0,
        height: '100%',
        background: 'linear-gradient(90deg, rgba(0,200,120,0.3), rgba(0,200,120,0.6))',
        borderRadius: 2,
        transition: 'width 0.3s ease',
    },
    rangeMarker: {
        position: 'absolute',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: 9,
        height: 9,
        borderRadius: '50%',
        background: 'rgb(0,200,120)',
        boxShadow: '0 0 8px rgba(0,200,120,0.5)',
        transition: 'left 0.3s ease',
    },
    frontRings: {
        display: 'flex',
        gap: 5,
        justifyContent: 'center',
        marginTop: 8,
    },
    frontRing: {
        fontFamily: "'DM Mono', monospace",
        fontSize: 9,
        fontWeight: 500,
        padding: '2px 7px',
        borderRadius: 8,
        color: 'rgba(255,255,255,0.25)',
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.06)',
        transition: 'all 0.25s',
    },
    frontRingActive: {
        color: 'rgba(0,200,120,0.9)',
        background: 'rgba(0,200,120,0.1)',
        border: '1px solid rgba(0,200,120,0.3)',
    },
}

export const GearOverlay = ({ gearInfo }) => {
    if (!gearInfo) return null

    const { cogIndex, cogCount, chainrings, chainringIndex } = gearInfo
    const gearNum = cogIndex + 1
    const pct = cogCount > 1 ? ((cogIndex) / (cogCount - 1)) * 100 : 0
    const hasMultipleChainrings = chainrings && chainrings.length > 1

    return (
        <div style={styles.shell}>
            <div style={styles.gearRow}>
                <span style={styles.gearNum}>{gearNum}</span>
                <span style={styles.gearSep}>/</span>
                <span style={styles.gearTotal}>{cogCount}</span>
            </div>
            <div style={styles.rangeBar}>
                <div style={{ ...styles.rangeFill, width: `${pct}%` }} />
                <div style={{ ...styles.rangeMarker, left: `${pct}%` }} />
            </div>
            {hasMultipleChainrings && (
                <div style={styles.frontRings}>
                    {chainrings.map((teeth, idx) => (
                        <span
                            key={teeth}
                            style={{
                                ...styles.frontRing,
                                ...(idx === chainringIndex ? styles.frontRingActive : {}),
                            }}
                        >
                            {teeth}
                        </span>
                    ))}
                </div>
            )}
        </div>
    )
}
