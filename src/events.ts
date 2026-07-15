import type { EventSessionError, EventSessionStatus } from "@opencode-ai/sdk"


import { Logger } from "./logging"
const logger = new Logger("EVENT")

export async function session_status(event: EventSessionStatus) {
    const { sessionID } = event.properties
    const { type } = event.properties.status

    logger.debug(`session.status event for session ${sessionID}`)

    if (type === "retry") {
        const { message } = event.properties.status
        logger.debug(`session.status.retry message='${message}'`)
    }
    else {
        logger.debug(`session.status.${type} <no message>`)
    }
}

export async function session_error(event: EventSessionError) {
    const { sessionID } = event.properties

    logger.debug(`session.error event for session ${sessionID}`)

    if (event.properties.error === undefined) {
        logger.warn(`session.error event with no error details`)
        return
    }
    const {error: {name, data}} = event.properties
    switch (name){
        case "APIError":{
            logger.debug(`session.error.APIError statusCode=${data.statusCode} message='${data.message}' response='${data.responseBody}'`)
            break
        }
        case "MessageAbortedError":{
            logger.debug(`session.error.MessageAbortedError message='${data.message}'`)
            break
        }
        case "MessageOutputLengthError":{
            logger.debug(`session.error.MessageOutputLengthError data=${JSON.stringify(data, null, 0)}`)
            break
        }
        case "ProviderAuthError":{
            logger.debug(`session.error.ProviderAuthError providerID=${data.providerID} message='${data.message}'`)
            break
        }
        case "UnknownError":{
            logger.debug(`session.error.UnknownError message='${data.message}'`)
            break
        }
    }
}

