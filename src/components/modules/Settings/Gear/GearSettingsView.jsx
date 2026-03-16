import React from 'react';
import styled from 'styled-components';
import { Property } from '../../../molecules/Settings';
import { EditNumber, SingleSelect } from '../../../atoms';
import { EventLogger } from 'gd-eventlog';
import { AppThemeProvider } from '../../../../theme';


const ContentArea = styled.div`
    position:relative;
    width: calc(100% - 2vw);
    // height: calc(100% - 2vh);
    text-align: left;
    margin:auto;
    display: flex;
    flex-direction:column;
    padding-left: 1vw;
    padding-right: 1vw;
    padding-top: 1vh;
    padding-bottom: 1vh;
    padding:1vw;
    top:0;
    left:0;
    background: ${props => props.theme?.dialogContent?.background || 'white'};
    color: ${props => props.theme?.dialogContent?.text };
`;

const ModeSelection = styled.div`
    font-size: 1.5vh;
    display: flex;
    flex-direction: row;
`


const Label = (props) => {
    return (
        <div style={{ width:'20%', }}>
            {props.children}
        </div>
    )
}

const Description = styled.div`
    font-size: 1vh;
    display: flex;
    flex-direction: column;
    min-height: 3vh;
    max-height: 3vh;
    justify-content: center;
    text-align: left;

`


const Header = styled.h2`
    font-size: 2vh;
`

const SectionHeader = styled.h3`
    font-size: 1.6vh;
    margin: 0.8em 0 0.3em 0;
    padding: 0;
    color: ${props => props.theme?.dialogContent?.text || '#aaa'};
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border-bottom: 1px solid ${props => props.theme?.dialogContent?.border || '#444'};
    padding-bottom: 0.3em;
`;

const CASSETTE_PRESETS = [
    '11-28T 11-speed', '11-32T 11-speed', '11-34T 11-speed',
    '11-28T 12-speed', '11-34T 12-speed', '11-36T 12-speed',
    '10-36T 12-speed', '10-44T 12-speed', '10-52T 12-speed',
    '11-42T 10-speed', '11-36T 10-speed',
    'Custom'
]

const SURFACE_OPTIONS = [
    'Concrete', 'CattleGrid', 'CobblestonesHard', 'CobblestonesSoft',
    'BrickRoad', 'OffRoad', 'Gravel', 'Ice', 'WoodenBoards', 'Off',
];

const MODE_OPTIONS = ['auto', 'manual'];


export class GearSettingsView extends React.Component {

    constructor(props){
        super(props)

        this.logger = props?.logger || new EventLogger('Setting');
        this.virtShiftInfoShown = false

    }

    onChangeMode(mode) {
        try {
            this.logger.logEvent( {message: 'list item selected',list:'mode',option: mode, eventSource:'user'})

            if (this.props.onChangeMode)
                this.props.onChangeMode(mode)
        }
        catch(err) {
            this.logger.logEvent( {message: 'error',fn:'onChangeMode', error:err.message, stack:err.stack})
        }
    }

    onSettingsChanged(property,value) {
        try {
            if (this.props.onChangeSetting)
                this.props.onChangeSetting(property,value)
        }
        catch(err) {
            this.logger.logEvent( {message: 'error',fn:'onChangeMode', error:err.message, stack:err.stack})
        }
    }

    render() {
        const {disabled, mode, options=[],settings,logger,
               hasRoadFeel, rfMode='auto', rfSurface='Concrete', rfIntensity=100,
               onChangeRfMode, onChangeRfSurface, onChangeRfIntensity,
               showDrivetrain, drivetrainConfig,
               onChangeDrivetrainType, onChangeChainring, onChangeCassette, onChangeCustomCog, onChangeSynchroShift} = this.props??{};

        const selected = mode
        const selectedMode = options?.find( o=> o?.getName()===selected)
        const properties = selectedMode?.getProperties() ?? [];

        try {
            const virtShift = properties?.find( p=> p.key==='virtshift')
            if (virtShift && !this.virtShiftInfoShown) {
                this.logger.logEvent({message:'Virtual Shifting options: ',virtshiftOpts: virtShift.options.map(o=>o.key??o).join(',')})
                this.virtShiftInfoShown = true

            }
        }
        catch {}

        if (disabled || !mode )
            return null;

        const rfCommon = {labelPosition:'before', labelWidth:'10ch'}
        const surfaceLabel = rfMode === 'manual' ? 'Surface' : 'Fallback'

        return(
            <AppThemeProvider>
            <ContentArea>
                <div><Header>Bike Preference</Header></div>
                <ModeSelection>
                    <Label>Mode</Label>
                    <select name='mode' id='mode' value={selected} onChange={ (e)=>this.onChangeMode(e.target.value)} >
                    {options.map( (o,index) =>
                        <option key={index} value={o?.getName()} label={o?.getName()} />

                    )}
                    </select>
                </ModeSelection>
                <Description>
                    {selectedMode? selectedMode.getDescription() : null}
                </Description>

                {properties.map( (p,index) =>
                    <div key={index}>
                        <Property property={p} noLog logger={logger}value={(settings? settings[p.key]:undefined) || p.default} settings={settings} onChange={ (p,value) => this.onSettingsChanged(p,value)} />
                    </div>
                )}

                {showDrivetrain && drivetrainConfig && (
                    <>
                        <SectionHeader>Drivetrain</SectionHeader>
                        <SingleSelect label='Type' options={['1x', '2x', '3x']}
                            selected={drivetrainConfig.type}
                            onValueChange={(v) => onChangeDrivetrainType(v)}
                            {...rfCommon} />

                        {drivetrainConfig.chainrings?.map((ring, i) => (
                            <EditNumber key={`chainring-${i}`}
                                label={drivetrainConfig.chainrings.length > 1 ? `Chainring ${i+1}` : 'Chainring'}
                                value={ring} min={20} max={60} digits={0}
                                onValueChange={(v) => onChangeChainring(i, v)}
                                unit='T' {...rfCommon} />
                        ))}

                        <SingleSelect label='Cassette' options={CASSETTE_PRESETS}
                            selected={drivetrainConfig.cassettePreset || 'Custom'}
                            onValueChange={(v) => onChangeCassette(v)}
                            {...rfCommon} />

                        {(drivetrainConfig.cassettePreset === 'Custom' || !drivetrainConfig.cassettePreset) && (
                            <div style={{fontSize: '1.2vh', marginTop: '0.5em', marginBottom: '0.5em'}}>
                                <div style={{marginBottom: '0.3em'}}>Cog teeth: {drivetrainConfig.cassette?.join(', ')}</div>
                            </div>
                        )}

                        {drivetrainConfig.type !== '1x' && (
                            <SingleSelect label='Synchro Shift' options={['Off', 'On']}
                                selected={drivetrainConfig.synchroShift ? 'On' : 'Off'}
                                onValueChange={(v) => onChangeSynchroShift(v)}
                                {...rfCommon} />
                        )}
                    </>
                )}

                {hasRoadFeel && (
                    <>
                        <SectionHeader>Road Feel</SectionHeader>
                        <SingleSelect label='Mode' onValueChange={ (v) => { if (typeof onChangeRfMode === 'function') onChangeRfMode(v) }} options={MODE_OPTIONS} selected={rfMode} {...rfCommon} />
                        <SingleSelect label={surfaceLabel} onValueChange={ (v) => { if (typeof onChangeRfSurface === 'function') onChangeRfSurface(v) }} options={SURFACE_OPTIONS} selected={rfSurface} {...rfCommon} />
                        <EditNumber label='Intensity' onValueChange={ (v) => { if (typeof onChangeRfIntensity === 'function') onChangeRfIntensity(v) }} digits={0} min={0} max={100} value={rfIntensity} unit='%' {...rfCommon} />
                    </>
                )}

                <div></div>

            </ContentArea>
            </AppThemeProvider>
        )
    }
}

