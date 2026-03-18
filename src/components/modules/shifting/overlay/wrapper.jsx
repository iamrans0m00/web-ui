import React, { useEffect, useState } from 'react'
import { GearOverlay as GearOverlayComponent } from './GearOverlay'
import { useActivityRide, useRideDisplay } from 'incyclist-services'
import { ErrorBoundary } from '../../../atoms'

export const GearOverlay = ({ visible }) => {
    const service = useActivityRide()
    const displayService = useRideDisplay()
    const [gearInfo, setGearInfo] = useState(null)

    const shiftingInfo = displayService?.getShiftingInfo?.() ?? { isNatural: false }
    const isNatural = shiftingInfo.isNatural

    useEffect(() => {
        if (!service) return

        const handler = (data) => {
            if (data?.gearInfo) {
                setGearInfo(data.gearInfo)
            }
        }

        service.on('data', handler)
        return () => service.off('data', handler)
    }, [service])

    if (!visible || !isNatural || !gearInfo) return null

    return (
        <ErrorBoundary hideOnError>
            <GearOverlayComponent gearInfo={gearInfo} />
        </ErrorBoundary>
    )
}
