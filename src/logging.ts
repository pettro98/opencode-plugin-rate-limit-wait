import { appendFile, appendFileSync, mkdir, open, openSync } from "node:fs"
import { join, basename } from "node:path"
import { homedir } from "node:os"

const LOG_DIR = join(
  process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"),
  "opencode",
  "log"
)

const LOG_FILENAME = `rate-limit-wait-plugin.log`
const LOG_PATH = join(LOG_DIR, LOG_FILENAME)
const LOG_FILE_FD = openSync(LOG_PATH, "a")
const LOG_HEADER = `${new Date().toISOString()} pid:${process.pid.toString().padEnd(8)}`

enum LogLevel {
  DEBUG,
  INFO,
  WARN,
  ERROR,
  FATAL
}

function GetStackTrace(skipFrames: number = 0): NodeJS.CallSite[] {
  const backupFn = Error.prepareStackTrace
  let tmpObj: any = {}
  Error.prepareStackTrace = (_, st) => st
  Error.captureStackTrace(tmpObj)
  Error.prepareStackTrace = backupFn
  return (tmpObj.stack as NodeJS.CallSite[]).slice(1 + skipFrames)
}

function LogImpl(level: LogLevel, facility: string, message: string) {
  const frame = GetStackTrace(2)[0]
  const funcName = frame.getFunctionName() || "<anonymous>"
  const fileName = basename(frame.getFileName() ?? "<unknown>")
  const frameStr = `${funcName} @ ${fileName}:${frame.getLineNumber()}:${frame.getColumnNumber()}`
  return appendFileSync(LOG_FILE_FD, `${LOG_HEADER} ${LogLevel[level].padEnd(5)} [${facility}] (${frameStr}) ${message}\n`)
}

export class Logger {
  private facility: string

  constructor(facility?: string) {
    if (!facility) {
      this.facility = "MAIN"
    } else {
      this.facility = facility?.toUpperCase()
    }
  }

  debug(message: string) {
    LogImpl(LogLevel.DEBUG, this.facility, message)
  }
  info(message: string) {
    LogImpl(LogLevel.INFO, this.facility, message)
  }
  warn(message: string) {
    LogImpl(LogLevel.WARN, this.facility, message)
  }
  error(message: string) {
    LogImpl(LogLevel.ERROR, this.facility, message)
  }
  fatal(message: string) {
    LogImpl(LogLevel.FATAL, this.facility, message)
  }
}
