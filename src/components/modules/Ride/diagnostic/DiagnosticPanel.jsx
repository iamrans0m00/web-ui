import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useRideDisplay, useDeviceConfiguration, useRouteList, useTestRideService } from 'incyclist-services'
import { Dialog } from '../../../molecules'
import {
    PanelContainer, Section, SectionTitle, ControlRow,
    ButtonRow, ActionButton, StatusRow, EventLog, LogEntry, SummaryBox
} from './styles'

const SURFACES = [
    'Road', 'CobblestoneHard', 'CobblestoneEasy', 'BrickRoad',
    'Gravel', 'Ice', 'WoodenPlanks', 'GravelLight', 'GravelDeep', 'Snow'
]

const DiagnosticPanel = ({ onESC }) => {

    const ride = useRideDisplay()
    const deviceConfig = useDeviceConfiguration()
    const routeList = useRouteList()
    const testRide = useTestRideService()

    const [slope, setSlope] = useState(-5)
    const [mode, setMode] = useState('auto')
    const [surface, setSurface] = useState('Road')
    const [intensity, setIntensity] = useState(100)
    const [running, setRunning] = useState(false)
    const [events, setEvents] = useState([])
    const [status, setStatus] = useState({})
    const [summary, setSummary] = useState(null)

    const logRef = useRef(null)

    // Auto-scroll event log
    useEffect(() => {
        if (logRef.current) {
            logRef.current.scrollTop = logRef.current.scrollHeight
        }
    }, [events])

    // Subscribe to testRide events
    useEffect(() => {
        if (!testRide) return

        const onEvent = (ev) => setEvents(prev => [...prev, ev])
        const onUpdate = (s) => setStatus(s)
        const onComplete = (s) => {
            setSummary(s)
            setRunning(false)
        }

        testRide.on('event', onEvent)
        testRide.on('update', onUpdate)
        testRide.on('complete', onComplete)

        return () => {
            testRide.off('event', onEvent)
            testRide.off('update', onUpdate)
            testRide.off('complete', onComplete)
        }
    }, [testRide])

    // Subscribe to surface-change when running
    useEffect(() => {
        if (!running || !ride || !testRide) return

        const observer = ride.getObserver?.()
        if (!observer) return

        const onSurfaceChange = (s) => {
            testRide.onSurfaceChange(s)
        }

        observer.on('surface-change', onSurfaceChange)
        return () => {
            observer.off('surface-change', onSurfaceChange)
        }
    }, [running, ride, testRide])

    const handleStart = useCallback(() => {
        const route = routeList.getSelected()
        const adapter = deviceConfig.getSelected('control')
        const displayService = ride.getDisplayService?.()
        const sendUpdateFn = (req) => {
            ride.getRideModeService?.()?.sendUpdate?.(req)
        }

        setEvents([])
        setSummary(null)
        setRunning(true)

        testRide.start(route, adapter, sendUpdateFn, displayService, {
            slope, mode, surface, intensity
        })
    }, [routeList, deviceConfig, ride, testRide, slope, mode, surface, intensity])

    const handleStop = useCallback(() => {
        testRide.stop()
    }, [testRide])

    const hasTrainer = !!deviceConfig.getSelected?.('control')

    return (
        <Dialog title="Road Feel Diagnostic" level={2} onESC={onESC} width="60%" height="80%">
            <PanelContainer>

                <Section>
                    <SectionTitle>Controls</SectionTitle>
                    <ControlRow>
                        <label>Slope</label>
                        <input type="range" min={-10} max={0} value={slope}
                            disabled={running}
                            onChange={e => setSlope(Number(e.target.value))} />
                        <span>{slope}%</span>
                    </ControlRow>
                    <ControlRow>
                        <label>Mode</label>
                        <select value={mode} disabled={running}
                            onChange={e => setMode(e.target.value)}>
                            <option value="auto">auto</option>
                            <option value="manual">manual</option>
                        </select>
                    </ControlRow>
                    {mode === 'manual' && (
                        <ControlRow>
                            <label>Surface</label>
                            <select value={surface} disabled={running}
                                onChange={e => setSurface(e.target.value)}>
                                {SURFACES.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </ControlRow>
                    )}
                    <ControlRow>
                        <label>Intensity</label>
                        <input type="range" min={0} max={100} value={intensity}
                            disabled={running}
                            onChange={e => setIntensity(Number(e.target.value))} />
                        <span>{intensity}%</span>
                    </ControlRow>
                </Section>

                <ButtonRow>
                    <ActionButton onClick={handleStart} disabled={running || !hasTrainer}>
                        Start
                    </ActionButton>
                    <ActionButton $variant="stop" onClick={handleStop} disabled={!running}>
                        Stop
                    </ActionButton>
                </ButtonRow>

                <Section>
                    <SectionTitle>Status</SectionTitle>
                    <StatusRow>
                        <span className="label">Route</span>
                        <span className="value">{status.routeName || '-'}</span>
                    </StatusRow>
                    <StatusRow>
                        <span className="label">Position</span>
                        <span className="value">
                            {status.position != null ? `${(status.position / 1000).toFixed(2)} km` : '-'}
                        </span>
                    </StatusRow>
                    <StatusRow>
                        <span className="label">Surface</span>
                        <span className="value">{status.surface || '-'}</span>
                    </StatusRow>
                    <StatusRow>
                        <span className="label">Trainer</span>
                        <span className="value">
                            {status.trainerName || '-'}{status.trainerStatus ? ` (${status.trainerStatus})` : ''}
                        </span>
                    </StatusRow>
                </Section>

                <EventLog ref={logRef}>
                    {events.map((ev, i) => (
                        <LogEntry key={i} $type={ev.type} $ok={ev.ok}>
                            {ev.ts ? `[${ev.ts}] ` : ''}{ev.message || JSON.stringify(ev)}
                        </LogEntry>
                    ))}
                </EventLog>

                {summary && (
                    <SummaryBox $pass={summary.pass}>
                        {summary.pass ? 'PASS' : 'FAIL'}: {summary.message || ''}
                    </SummaryBox>
                )}

            </PanelContainer>
        </Dialog>
    )
}

export default DiagnosticPanel
