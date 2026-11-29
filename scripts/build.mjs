import {execFileSync} from "node:child_process";
import {copyFileSync, existsSync, mkdtempSync, renameSync, rmSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {build} from "vite";
import {libraryConfig} from "./vite.mjs";
import {prepareProject} from "./prepare.mjs";
import {orderedPackages, projectRoot, readWorkspaces} from "./workspaces.mjs";

const require = createRequire(import.meta.url)
const cache = join(projectRoot, 'node_modules/.cache/ako')
const tsconfig = join(projectRoot, 'tsconfig.json')

function typecheck(targets) {
    const temp = targets && mkdtempSync(join(cache, 'check-'))
    try {
        let config = tsconfig
        if (temp) {
            config = join(temp, 'tsconfig.json')
            writeFileSync(config, JSON.stringify({extends: tsconfig, include: targets.map(pkg => join(pkg.dir, '**/*'))}))
        }
        execFileSync(process.execPath, [require.resolve('vue-tsc/bin/vue-tsc.js'), '--noEmit', '-p', config], {cwd: projectRoot, stdio: 'inherit'})
        execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.node.json', '--noEmit'], {cwd: projectRoot, stdio: 'inherit'})
    } finally {
        if (temp) rmSync(temp, {recursive: true, force: true})
    }
}

async function bundle(pkg, workspaceGlobals) {
    console.log('构建 ' + pkg.name)
    const globals = {vue: 'Vue', dayjs: 'dayjs', axios: 'axios', ...pkg.options.umdGlobals, ...workspaceGlobals}
    const temp = mkdtempSync(join(cache, 'bundle-'))
    const next = join(temp, 'dist')
    const previous = join(temp, 'previous')
    const dest = join(pkg.dir, 'dist')
    try {
        await build(libraryConfig(pkg, globals, next, false))
        await build(libraryConfig(pkg, globals, next, true))
        copyFileSync(join(projectRoot, 'LICENSE'), join(next, 'LICENSE'))
        if (existsSync(dest)) renameSync(dest, previous)
        try {
            renameSync(next, dest)
        } catch (error) {
            if (!existsSync(dest) && existsSync(previous)) renameSync(previous, dest)
            throw error
        }
    } finally {
        rmSync(temp, {recursive: true, force: true})
    }
}

const args = process.argv.slice(2)
const targets = args.filter(arg => arg !== '--typecheck' && arg !== '--dry-run')
const packages = readWorkspaces()
const ordered = orderedPackages(packages, targets)
if (args.includes('--dry-run')) {
    console.log(ordered.map(pkg => pkg.name).join('\n'))
} else {
    prepareProject(packages, targets.length ? ordered : packages.values())
    typecheck(targets.length ? ordered : undefined)
    if (!args.includes('--typecheck')) {
        const globals = Object.fromEntries(Array.from(packages.values(), pkg => [pkg.name, pkg.global]))
        for (const pkg of ordered) await bundle(pkg, globals)
    }
}
