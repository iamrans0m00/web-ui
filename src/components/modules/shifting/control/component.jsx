import React from 'react'
import { Row } from "../../../atoms"
import { WorkoutButton } from '../../../molecules/Buttons'
import { PinIcon, PinSlashIcon } from '@primer/octicons-react'

export const ShiftingControl = ( {
    onPowerUp, onPowerDown,
    onFrontUp, onFrontDown,
    showHotkeys,
    pinned, onPin, onUnpin,
    justify,
    naturalMode,
    }) => {

    const onInc = (val) => {
        if (onPowerUp)
            onPowerUp(val)
    }
    const onDec = (val) => {
        if (onPowerDown)
            onPowerDown(val)
    }

    const onFrontInc = () => {
        if (onFrontUp) onFrontUp()
    }
    const onFrontDec = () => {
        if (onFrontDown) onFrontDown()
    }

    const common = {size:40, color:'white', background:'black', opacity:0.5, showHotkey:showHotkeys}
    const frontCommon = {size:40, color:'white', background:'#333', opacity:0.5, showHotkey:showHotkeys}

    return (
        <Row justify={justify}>
            {onFrontDown && <WorkoutButton {...frontCommon} id='frontDown' hotkey='Shift+←' text='F↓' onClick={onFrontDec}/>}
            {!naturalMode && <WorkoutButton {...common} id='dec5' hotkey='Shift+↓' text='-5' onClick={()=>onDec(5)}/>}
            <WorkoutButton {...common} id='dec1' hotkey='↓' text={naturalMode ? 'Easier' : '-1'} onClick={()=>onDec(1)}/>
            <WorkoutButton {...common} id='inc1' hotkey='↑' text={naturalMode ? 'Harder' : '+1'} onClick={()=>onInc(1)}/>
            {!naturalMode && <WorkoutButton {...common} id='inc5' hotkey='Shift+↑' text='+5' onClick={()=>onInc(5)}/>}
            {onFrontUp && <WorkoutButton {...frontCommon} id='frontUp' hotkey='Shift+→' text='F↑' onClick={onFrontInc}/>}
            {pinned ?
                <WorkoutButton {...common} id='unpin' onClick={onUnpin}><PinSlashIcon/></WorkoutButton> :
                <WorkoutButton {...common} id='pin' onClick={onPin}><PinIcon/></WorkoutButton>
            }

        </Row>

    )
}
