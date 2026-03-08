import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { AppThemeProvider } from '../../../../theme';
import { EditNumber, EditText, SingleSelect } from '../../../atoms';
import { ImgField } from './ImgField';
import { useUserSettings, useUserSettingsDisplay } from 'incyclist-services';
import { useUnmountEffect } from '../../../../hooks';

export const ContentArea = styled.div`
    position:relative;
    width: ${props=> props.width || 'calc(100% - 2vw)'};
    height: ${props=>props.height || 'calc(100% - 2vh)'};
    text-align: left ;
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
    overflow-y: auto;
    background: ${props => props.background || props.theme.dialogContent.background || 'white'};
`;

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

const SURFACE_OPTIONS = [
    'Road', 'CobblestoneHard', 'CobblestoneEasy', 'BrickRoad',
    'Gravel', 'GravelLight', 'GravelDeep', 'WoodenPlanks',
    'Ice', 'Snow', 'Off',
];

const MODE_OPTIONS = ['auto', 'manual'];

const DEFAULT_ROAD_FEEL = { mode: 'auto', surface: 'Road', intensity: 100 };

export const UserSettings = ( {width, height,onChange  })=>{

    const service = useUserSettingsDisplay()
    const settings = useUserSettings()
    const [props,setProps] = useState(null)

    const [rfMode, setRfMode] = useState(() => {
        const rf = settings.getValue('preferences.roadFeel', DEFAULT_ROAD_FEEL)
        return rf?.mode ?? 'auto'
    })
    const [rfSurface, setRfSurface] = useState(() => {
        const rf = settings.getValue('preferences.roadFeel', DEFAULT_ROAD_FEEL)
        return rf?.surface ?? 'Road'
    })
    const [rfIntensity, setRfIntensity] = useState(() => {
        const rf = settings.getValue('preferences.roadFeel', DEFAULT_ROAD_FEEL)
        return rf?.intensity ?? 100
    })

    useEffect( ()=> {
        if (props)
            return

        const observer = service.open()
        observer.on( 'units-changed', (updated)=> {
            setProps(updated)
        })
        observer.on( 'changed', (updated)=> {
            if (typeof onChange === 'function') {
                onChange(updated)
            }
        })
        setProps( service.getDisplayProps() )
    },[onChange, props, service])

    useUnmountEffect( ()=> {
        service.close()
    })

    const onChangeRfMode = (mode) => {
        settings.set('preferences.roadFeel.mode', mode)
        setRfMode(mode)
    }

    const onChangeRfSurface = (surface) => {
        settings.set('preferences.roadFeel.surface', surface)
        setRfSurface(surface)
    }

    const onChangeRfIntensity = (intensity) => {
        settings.set('preferences.roadFeel.intensity', intensity)
        setRfIntensity(intensity)
    }

    if (!props) {
        return <UserSettingsView width={width} height={height} loading />
    }

    return <UserSettingsView width={width} height={height} {...props}
        rfMode={rfMode} rfSurface={rfSurface} rfIntensity={rfIntensity}
        onChangeRfMode={onChangeRfMode}
        onChangeRfSurface={onChangeRfSurface}
        onChangeRfIntensity={onChangeRfIntensity}
    />

}


export const UserSettingsView = ( { imageUrl, username, weight, ftp, units, unitsOptions, width,height,
        onChangeWeight,onChangeFtp,onChangeName,onChangeUnits,
        rfMode='auto', rfSurface='Road', rfIntensity=100,
        onChangeRfMode, onChangeRfSurface, onChangeRfIntensity }) => {


    const setFtp = (newFtp) => {

        const change = (v) => {
            if (!onChangeFtp || typeof onChangeFtp!=='function')
                return
            onChangeFtp(v)
        }

        if (newFtp===null || newFtp===undefined || newFtp==='') {
            change( null)
            return
        }

        if (isNaN(newFtp))
            return;
        if ( newFtp>999)
            return;

        change(newFtp??null)
    }

    const setWeight = (newWeight) => {

        const change = (v) => {
            if (!onChangeWeight || typeof onChangeWeight!=='function')
                return
            onChangeWeight(v)
        }

        if (newWeight===null || newWeight===undefined || newWeight==='') {
            change( null)
            return
        }

        if (isNaN(newWeight))
            return;
        if ( newWeight>999)
            return;

        change(newWeight)
    }

    const setName = (newName) => {

        const change = (v) => {
            if (!onChangeName || typeof onChangeName!=='function')
                return
            onChangeName(v)
        }

        if (newName===null || newName===undefined || (typeof newName==='string' && newName.trim()==='') ) {
            change( null)
            return;
        }
        change( newName??null )
    }

    const setUnits = (newUnits) => {
        if (onChangeUnits && typeof onChangeUnits==='function')
            onChangeUnits(newUnits)
    }

    const setRfMode = (v) => { if (onChangeRfMode && typeof onChangeRfMode === 'function') onChangeRfMode(v) }
    const setRfSurface = (v) => { if (onChangeRfSurface && typeof onChangeRfSurface === 'function') onChangeRfSurface(v) }
    const setRfIntensity = (v) => { if (onChangeRfIntensity && typeof onChangeRfIntensity === 'function') onChangeRfIntensity(v) }

    const common = {labelPosition:'before', labelWidth:'10ch' }
    const surfaceLabel = rfMode === 'manual' ? 'Surface' : 'Fallback'



    return (
        <AppThemeProvider>
            <ContentArea className='user-settings' width={width} height={height}>
                {imageUrl && <ImgField label='Image' value={imageUrl}/>}
                <EditText label='Name' onValueChange={ setName} value={username} allowEmpty {...common} />
                <EditNumber label='FTP' onValueChange={ setFtp} digits={0} max={999} value={ftp} unit='W' {...common} allowEmpty />
                <EditNumber label='Weight' onValueChange={ setWeight} digits={1} max={999} allowEmpty value={weight?.value} unit={weight?.unit??'kg'} {...common} />
                {units? <SingleSelect label='Units' onValueChange={setUnits} options={unitsOptions} selected={units} {...common} /> : null}

                <SectionHeader>Road Feel (Tacx Neo)</SectionHeader>
                <SingleSelect label='Mode' onValueChange={setRfMode} options={MODE_OPTIONS} selected={rfMode} {...common} />
                <SingleSelect label={surfaceLabel} onValueChange={setRfSurface} options={SURFACE_OPTIONS} selected={rfSurface} {...common} />
                <EditNumber label='Intensity' onValueChange={setRfIntensity} digits={0} min={0} max={100} value={rfIntensity} unit='%' {...common} />
            </ContentArea>
        </AppThemeProvider>
    )

}


