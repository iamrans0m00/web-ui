import styled, { css } from 'styled-components'

export const PanelContainer = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 1.5vh 1.5vw;
    font-family: 'Courier New', Courier, monospace;
    color: #fff;
    box-sizing: border-box;
    overflow: hidden;
`

export const Section = styled.div`
    margin-bottom: 1.5vh;
`

export const SectionTitle = styled.div`
    font-weight: bold;
    text-transform: uppercase;
    color: #aaa;
    letter-spacing: 0.15em;
    font-size: 1.4vh;
    margin-bottom: 0.5vh;
`

export const ControlRow = styled.div`
    display: flex;
    flex-direction: row;
    align-items: center;
    margin-bottom: 0.5vh;
    gap: 0.5vw;

    label {
        width: 8vw;
        color: #aaa;
        font-size: 1.3vh;
    }

    input[type='range'] {
        flex: 1;
        accent-color: #eb6100;
        cursor: pointer;
    }

    select {
        background: #1a1a1a;
        color: #fff;
        border: 1px solid #444;
        padding: 0.3vh 0.5vw;
        font-family: 'Courier New', Courier, monospace;
        font-size: 1.3vh;
    }

    span {
        color: #eb6100;
        min-width: 3vw;
        text-align: right;
        font-size: 1.3vh;
    }
`

export const ButtonRow = styled.div`
    display: flex;
    flex-direction: row;
    gap: 1vw;
    margin-bottom: 1vh;
`

export const ActionButton = styled.button`
    padding: 0.6vh 1.5vw;
    font-family: 'Courier New', Courier, monospace;
    font-size: 1.3vh;
    cursor: pointer;
    border-radius: 3px;
    border: 1px solid;
    transition: opacity 0.2s;

    ${props => props.$variant === 'stop'
        ? css`
            background: transparent;
            border-color: #d32f2f;
            color: #d32f2f;
            &:hover:not(:disabled) { background: #d32f2f; color: #fff; }
        `
        : css`
            background: #eb6100;
            border-color: #eb6100;
            color: #fff;
            &:hover:not(:disabled) { background: #c55200; }
        `
    }

    &:disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }
`

export const StatusRow = styled.div`
    display: flex;
    flex-direction: row;
    align-items: center;
    margin-bottom: 0.3vh;
    font-size: 1.3vh;

    .label {
        color: #aaa;
        width: 8vw;
    }
    .value {
        color: #fff;
    }
`

export const EventLog = styled.div`
    flex: 1;
    overflow-y: auto;
    background: #0d0d0d;
    border: 1px solid #333;
    border-radius: 3px;
    padding: 0.5vh 0.5vw;
    font-family: 'Courier New', Courier, monospace;
    font-size: 1.2vh;
    min-height: 0;
`

export const LogEntry = styled.div`
    white-space: pre-wrap;
    word-break: break-all;
    line-height: 1.6;

    ${props => {
        if (props.$type === 'error') return css`color: #ef5350;`
        if (props.$type === 'surface-change') return css`color: #fdd835;`
        if (props.$type === 'road-feel-sent') return props.$ok ? css`color: #66bb6a;` : css`color: #ef5350;`
        return css`color: #888;`
    }}
`

export const SummaryBox = styled.div`
    margin-top: 1vh;
    padding: 1vh 1vw;
    border-radius: 3px;
    font-size: 1.3vh;

    ${props => props.$pass
        ? css`
            background: rgba(76, 175, 80, 0.15);
            border: 1px solid #4caf50;
            color: #66bb6a;
        `
        : css`
            background: rgba(244, 67, 54, 0.15);
            border: 1px solid #f44336;
            color: #ef5350;
        `
    }
`
