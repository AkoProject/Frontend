import {existsSync, readdirSync} from "node:fs";
import {basename, extname, join, relative, resolve, sep} from "node:path";
import {pathToFileURL} from "node:url";
import {orderedPackages, readWorkspaces} from "./workspaces.mjs";
import {writeGenerated} from "./write-generated.mjs";

function filesIn(root, extensions) {
    const files = []
    function walk(dir) {
        for (const entry of readdirSync(dir, {withFileTypes: true})) {
            const file = join(dir, entry.name)
            if (entry.isDirectory()) walk(file)
            else if (extensions.includes(extname(file))) files.push(relative(root, file).split(sep).join('/'))
        }
    }
    if (existsSync(root)) walk(root)
    return files.sort()
}

function specifier(path) {
    // 保留现有入口的单引号，同时转义文件名中的引号和控制字符。
    return "'" + JSON.stringify(path).slice(1, -1).replaceAll("'", "\\'") + "'"
}

export function entryContent(root) {
    const lines = []
    for (const file of filesIn(join(root, 'src'), ['.ts', '.tsx'])) {
        if (basename(file) === 'index.ts' || file.endsWith('.d.ts')) continue
        lines.push(`export * from ${specifier('./src/' + file)};`)
    }

    const views = new Map()
    for (const file of filesIn(join(root, 'view'), ['.vue'])) {
        const name = basename(file, '.vue').replace(/[^a-zA-Z0-9]/g, '_').replace(/^\d/, '_$&')
        if (views.has(name)) throw new Error(`${root} 的导出名 ${name} 同时来自 view/${views.get(name)} 和 view/${file}`)
        views.set(name, file)
        lines.push(`export { default as ${name} } from ${specifier('./view/' + file)};`)
    }
    return (lines.length ? lines.join('\n') : 'export {};') + '\n'
}

export function generateExports(entries) {
    for (const pkg of entries) {
        if (pkg.options.generateExports !== true) continue
        if (writeGenerated(pkg.entry, entryContent(pkg.dir))) console.log('更新导出入口 ' + pkg.name)
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const packages = readWorkspaces()
    const targets = process.argv.slice(2)
    generateExports(targets.length ? orderedPackages(packages, targets) : packages.values())
}
