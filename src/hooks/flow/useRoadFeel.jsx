import { useEffect, useRef } from 'react'
import { useRideDisplay, useDeviceConfiguration } from 'incyclist-services'

/**
 * Subscribes to surface-change events forwarded through the ride observer
 * and applies road feel commands to the Tacx Neo (or any control adapter).
 *
 * Flow:
 *  RouteDisplayService emits 'surface-change'
 *   → forwarded by RideDisplayService to its observer
 *   → this hook resolves surface+intensity via IPC (reads user prefs)
 *   → calls adapter.setRoadFeel(surface, intensity)
 *
 * Must be called with the ride page's initState so that subscription is
 * deferred until the ride observer is fully initialised.
 *
 * @param {string|null} initState  Ride page init state; only subscribes when 'initialized'
 */
export function useRoadFeel(initState) {
    const ride = useRideDisplay()
    const deviceConfig = useDeviceConfiguration()
    const cleanupRef = useRef(null)

    useEffect(() => {
        if (initState !== 'initialized') return

        const observer = ride?.getObserver?.()
        if (!observer) return

        const applyRoadFeel = async (surfaceName) => {
            try {
                const roadFeel = window?.electron?.roadFeel
                if (!roadFeel?.resolve) return

                // Main process resolves surface name → { surface (enum int), intensity }
                // taking user prefs (mode=auto/manual, fallback surface, intensity%) into account
                const resolved = await roadFeel.resolve(surfaceName)
                if (!resolved) return

                // Get the trainer control adapter (e.g. Tacx Neo)
                const adapter = deviceConfig?.getSelected?.('control')
                if (!adapter || typeof adapter.setRoadFeel !== 'function') return

                adapter.setRoadFeel(resolved.surface, resolved.intensity)
            } catch (_err) {
                // Road feel is best-effort; never crash the ride
            }
        }

        observer.on('surface-change', applyRoadFeel)
        cleanupRef.current = () => observer.off('surface-change', applyRoadFeel)

        return () => {
            cleanupRef.current?.()
            cleanupRef.current = null
        }
    }, [initState, ride, deviceConfig])
}
