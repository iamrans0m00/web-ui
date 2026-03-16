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
            settings:{},
            drivetrainConfig: null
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

                const drivetrainConfig = this.userSettings.getValue('preferences.drivetrainConfig', {
                    type: '1x',
                    chainrings: [34],
                    cassette: [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 32, 34],
                    synchroShift: false
                })

                const mounted = true;
                this.setState({udid,settings,mode,options,mounted,hasRoadFeel,rfMode,rfSurface,rfIntensity,drivetrainConfig})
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

    onChangeDrivetrainType(type) {
        const config = {...this.state.drivetrainConfig}
        config.type = type
        if (type === '1x') config.chainrings = [config.chainrings[0] || 34]
        else if (type === '2x') config.chainrings = [config.chainrings[0] || 50, config.chainrings[1] || 34]
        else if (type === '3x') config.chainrings = [config.chainrings[0] || 50, config.chainrings[1] || 39, config.chainrings[2] || 30]
        this.userSettings.set('preferences.drivetrainConfig', config)
        this.setState({drivetrainConfig: config})
    }

    onChangeChainring(index, value) {
        const config = {...this.state.drivetrainConfig}
        config.chainrings = [...config.chainrings]
        config.chainrings[index] = parseInt(value) || 0
        config.chainrings.sort((a, b) => b - a)
        this.userSettings.set('preferences.drivetrainConfig', config)
        this.setState({drivetrainConfig: config})
    }

    onChangeCassette(preset) {
        const config = {...this.state.drivetrainConfig}
        if (preset === 'Custom') {
            config.cassettePreset = 'Custom'
        } else {
            config.cassettePreset = preset
            config.cassette = this._getCassetteFromPreset(preset)
        }
        this.userSettings.set('preferences.drivetrainConfig', config)
        this.setState({drivetrainConfig: config})
    }

    onChangeCustomCog(index, value) {
        const config = {...this.state.drivetrainConfig}
        config.cassette = [...config.cassette]
        config.cassette[index] = parseInt(value) || 0
        config.cassette.sort((a, b) => a - b)
        this.userSettings.set('preferences.drivetrainConfig', config)
        this.setState({drivetrainConfig: config})
    }

    onChangeSynchroShift(value) {
        const config = {...this.state.drivetrainConfig}
        config.synchroShift = value === true || value === 'true' || value === 'On'
        this.userSettings.set('preferences.drivetrainConfig', config)
        this.setState({drivetrainConfig: config})
    }

    _getCassetteFromPreset(presetLabel) {
        const PRESETS = {
            '11-28T 11-speed': [11, 12, 13, 14, 15, 17, 19, 21, 23, 25, 28],
            '11-32T 11-speed': [11, 12, 13, 14, 16, 18, 20, 22, 25, 28, 32],
            '11-34T 11-speed': [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 34],
            '11-28T 12-speed': [11, 12, 13, 14, 15, 16, 17, 19, 21, 23, 25, 28],
            '11-34T 12-speed': [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 32, 34],
            '11-36T 12-speed': [11, 13, 15, 17, 19, 21, 24, 27, 30, 33, 35, 36],
            '10-36T 12-speed': [10, 12, 14, 16, 18, 21, 24, 28, 30, 33, 35, 36],
            '10-44T 12-speed': [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44],
            '10-52T 12-speed': [10, 12, 14, 16, 18, 21, 24, 28, 33, 39, 45, 52],
            '11-42T 10-speed': [11, 13, 15, 18, 22, 26, 30, 34, 38, 42],
            '11-36T 10-speed': [11, 13, 15, 17, 19, 21, 24, 28, 32, 36],
        }
        return PRESETS[presetLabel] || [11, 13, 15, 17, 19, 21, 23, 25, 27, 30, 32, 34]
    }

    render() {
        const {settings,mode,options,hasRoadFeel,rfMode,rfSurface,rfIntensity,drivetrainConfig} = this.state

        const showDrivetrain = settings?.virtshift === 'Natural'

        const props = {
            disabled:false,
            mode,
            settings,
            options,
            hasRoadFeel,
            rfMode,
            rfSurface,
            rfIntensity,
            showDrivetrain,
            drivetrainConfig,
            onChangeMode: this.onChangeMode.bind(this),
            onChangeSetting: this.onChangeSetting.bind(this),
            onChangeRfMode: this.onChangeRfMode.bind(this),
            onChangeRfSurface: this.onChangeRfSurface.bind(this),
            onChangeRfIntensity: this.onChangeRfIntensity.bind(this),
            onChangeDrivetrainType: this.onChangeDrivetrainType.bind(this),
            onChangeChainring: this.onChangeChainring.bind(this),
            onChangeCassette: this.onChangeCassette.bind(this),
            onChangeCustomCog: this.onChangeCustomCog.bind(this),
            onChangeSynchroShift: this.onChangeSynchroShift.bind(this),
        }
        return (
            <GearSettingsView {...props} />
        )

    }
}


