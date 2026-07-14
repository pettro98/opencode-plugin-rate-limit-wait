import type { EventSessionStatus } from "@opencode-ai/sdk"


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