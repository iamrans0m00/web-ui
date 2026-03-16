import React from 'react';
import {clone} from '../../../../utils/coding'
import { useDeviceConfiguration, useUserSettings } from 'incyclist-services';
import { GearSettingsView }  from './GearSettingsView';
import { EventLogger } from 'gd-eventlog';

const DEFAULT_ROAD_FEEL = { mode: 'auto', surface: 'Concrete', intensity: 100 }

export class GearSettings extends React.PureComponent {

    constructor() {

        super()
        this.state={
            mounted: false,
            settings:{}
        }
        this.configChangedHandler = this.onConfigChanged.bind(this)
        this.logger = new EventLogger('GearSettings')
    }

    _getHasRoadFeel() {
        try {
            // Hardware must support road feel
            const adapter = this.config?.getSelected?.('control')
            if (typeof adapter?.setRoadFeel !== 'function') return false
            // Road feel is only meaningful in SIM (slope simulation) mode.
            // In ERG mode the trainer targets a power watt, not a route surface.
            // In PowerMeter mode there is no active trainer control at all.
            const {mode, options} = this.config.getModeSettings() ?? {}
            const selectedMode = options?.find(o => o?.getName() === mode)
            return selectedMode?.isSIM?.() === true
        } catch {
            return false
        }
    }

    componentDidMount() {
        try {
            this.config = useDeviceConfiguration()
            this.userSettings = useUserSettings()
            this.config.on('mode-changed', this.configChangedHandler)

            //it is dafe to assume that the config was already initialized
            //but just to be sure ....
            if (!this.config.isInitialized()) {

            }
            else {
                const {udid,mode,settings,options} = this.config.getModeSettings()??{}

                const rf = this.userSettings.getValue('preferences.roadFeel', DEFAULT_ROAD_FEEL)
                const rfMode = rf?.mode ?? 'auto'
                const rfSurface = rf?.surface ?? 'Road'
                const rfIntensity = rf?.intensity ?? 100
                const hasRoadFeel = this._getHasRoadFeel()

                const mounted = true;
                this.setState({udid,settings,mode,options,mounted,hasRoadFeel,rfMode,rfSurface,rfIntensity})
                this.logger.set({udid})
            }

        }
        catch(err) {
            this.logger.logEvent( {message:'component error', error:err.message, stack:err.stack})
        }

    }

    componentWillUnmount() {
        this.config.off('mode-changed', this.configChangedHandler)
    }

    componentDidCatch(err) {
        this.logger.logEvent({message:'component error', error:err.message, stack:err.stack})
    }

    onConfigChanged(udid,mode,settings) {
        // React does not recognize if changes within the settings object were made
        // therefore we use tsLastChange to enfore re-render
        const hasRoadFeel = this._getHasRoadFeel()
        this.setState({udid,mode,settings,hasRoadFeel,tsLastChange:Date.now()})
    }

    onChangeMode(mode) {
        this.logger.logEvent( {message:'cycling mode selected',mode,eventSource:'user'})
        const {udid} = this.state;
        this.config.setMode(udid,mode)
    }

    onChangeSetting(property, value) {
        const {udid,mode,settings} = this.state;
        this.logger.logEvent( {message:'cycling mode property changed',mode,property,value,eventSource:'user'})

        let updatedSettings = settings? clone(settings) : {}

        updatedSettings[property] = value;
        this.config.setModeSettings(udid,mode,updatedSettings)
    }

    onChangeRfMode(mode) {
        this.userSettings.set('preferences.roadFeel.mode', mode)
        this.setState({rfMode: mode})
        // When switching to manual, apply the configured surface immediately
        if (mode === 'manual') {
            this._applyRoadFeel(this.state.rfSurface, this.state.rfIntensity)
        }
    }

    onChangeRfSurface(surface) {
        this.userSettings.set('preferences.roadFeel.surface', surface)
        this.setState({rfSurface: surface})
        this._applyRoadFeel(surface, this.state.rfIntensity)
    }

    onChangeRfIntensity(intensity) {
        this.userSettings.set('preferences.roadFeel.intensity', intensity)
        this.setState({rfIntensity: intensity})
        this._applyRoadFeel(this.state.rfSurface, intensity)
    }

    _applyRoadFeel(surfaceName, intensity) {
        try {
            const adapter = this.config?.getSelected?.('control')
            this.logger.logEvent({
                message: 'applyRoadFeel',
                surfaceName,
                intensity,
                hasAdapter: !!adapter,
                hasSetRoadFeel: typeof adapter?.setRoadFeel,
                adapterName: adapter?.getName?.(),
            })
            if (!adapter || typeof adapter.setRoadFeel !== 'function') return

            // Values must match Tacx Neo protocol (page 0xFC / pycycling RoadSurface enum)
            const SURFACE_VALUES = {
                Off: 0, Concrete: 1, CattleGrid: 2, CobblestonesHard: 3,
                CobblestonesSoft: 4, BrickRoad: 5, OffRoad: 6, Gravel: 7,
                Ice: 8, WoodenBoards: 9,
            }

            const surfaceVal = SURFACE_VALUES[surfaceName] ?? 1
            this.logger.logEvent({message: 'calling setRoadFeel', surface: surfaceVal, intensity: intensity ?? 100})
            adapter.setRoadFeel(surfaceVal, intensity ?? 100)
                .then(ok => this.logger.logEvent({message: 'setRoadFeel result', ok}))
                .catch(err => this.logger.logEvent({message: 'setRoadFeel error', error: err?.message}))
        } catch (err) {
            this.logger.logEvent({message: 'applyRoadFeel exception', error: err?.message, stack: err?.stack})
        }
    }

    render() {
        const {settings,mode,options,hasRoadFeel,rfMode,rfSurface,rfIntensity} = this.state

        const props = {
            disabled:false,
            mode,
            settings,
            options,
            hasRoadFeel,
            rfMode,
            rfSurface,
            rfIntensity,
            onChangeMode: this.onChangeMode.bind(this),
            onChangeSetting: this.onChangeSetting.bind(this),
            onChangeRfMode: this.onChangeRfMode.bind(this),
            onChangeRfSurface: this.onChangeRfSurface.bind(this),
            onChangeRfIntensity: this.onChangeRfIntensity.bind(this),
        }
        return (
            <GearSettingsView {...props} />
        )

    }
}


