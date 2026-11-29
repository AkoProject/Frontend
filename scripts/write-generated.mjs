import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from "node:fs";
import {dirname} from "node:path";

export function writeGenerated(file, content) {
    if (existsSync(file) && readFileSync(file, 'utf8') === content) return false
    mkdirSync(dirname(file), {recursive: true})
    const temp = file + '.' + process.pid
    writeFileSync(temp, content)
    renameSync(temp, file)
    return true
}
