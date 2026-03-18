import React, { useCallback, useEffect, useRef, useState } from 'react'
import { GearOverlay as GearOverlayComponent } from './GearOverlay'
import { useActivityRide, useRideDisplay } from 'incyclist-services'
import { ErrorBoundary } from '../../../atoms'

export const GearOverlay = ({ visible }) => {
    const service = useActivityRide()
    const displayService = useRideDisplay()
    const [gearInfo, setGearInfo] = useState(null)
    const refObserver = useRef(null)

    const shiftingInfo = displayService?.getShiftingInfo?.() ?? { isNatural: false }
    const isNatural = shiftingInfo.isNatural

    const onData = useCallback(() => {
        try {
            const values = service.getCurrentValues?.()
            if (values?.gearInfo) {
                setGearInfo(values.gearInfo)
            }
        } catch {
            // service not ready yet
        }
    }, [service])

    useEffect(() => {
        if (!service || refObserver.current) return

        try {
            const observer = service.getObserver()
            if (observer) {
                refObserver.current = observer
                onData() // load initial data
                observer.on('data', onData)
            }
        } catch {
            // service not initialized yet
        }

        return () => {
            if (refObserver.current) {
                refObserver.current.off('data', onData)
            }
        }
    }, [service, onData])

    if (!visible || !isNatural || !gearInfo) return null

    return (
        <ErrorBoundary hideOnError>
            <GearOverlayComponent gearInfo={gearInfo} />
        </ErrorBoundary>
    )
}
