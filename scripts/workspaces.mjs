import {execFileSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const projectRoot = fileURLToPath(new URL('../', import.meta.url))
export const libraryFiles = {es: 'index.js', cjs: 'index.cjs', umd: 'ako.umd.js', types: 'types/index.d.ts'}
const require = createRequire(import.meta.url)

function defaultGlobal(name) {
    return name.split('/').at(-1).replace(/[^a-zA-Z0-9]+(.)?/g, (_, next) => next?.toUpperCase() ?? '')
}

export function readWorkspaces(root = projectRoot) {
    // 由 Yarn 确定工作区的实际目录和匹配本地版本的依赖。
    const info = JSON.parse(execFileSync('yarn', ['--silent', 'workspaces', 'info'], {cwd: root, encoding: 'utf8'}))
    const packages = new Map()
    for (const name of Object.keys(info).sort()) {
        const {location, workspaceDependencies, mismatchedWorkspaceDependencies} = info[name]
        const dir = resolve(root, location)
        const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
        const options = manifest.akoBuild ?? {}
        const runtime = Object.keys({...manifest.dependencies, ...manifest.optionalDependencies, ...manifest.peerDependencies})
        const localRuntime = runtime.filter(dep => Object.hasOwn(info, dep)).sort()
        const style = resolve(dir, options.styleSource ?? 'style.css')
        packages.set(name, {
            name, dir, manifest, options, entry: resolve(dir, 'index.ts'),
            style: existsSync(style) ? style : undefined,
            global: options.umdName ?? defaultGlobal(name),
            runtime, localRuntime, mismatchedWorkspaceDependencies,
            dependencies: [...new Set([...workspaceDependencies, ...localRuntime])].sort()
        })
    }
    return packages
}

export function sourceAliases(packages) {
    const aliases = {}
    for (const pkg of packages.values()) {
        aliases[pkg.name] = pkg.entry
        if (pkg.style) aliases[pkg.name + '/style.css'] = pkg.style
    }
    return aliases
}

export function orderedPackages(packages, targets = [], phase = 'build') {
    const satisfies = require('semver/functions/satisfies.js')
    const ordered = []
    const complete = new Set()
    const stack = []

    function visit(pkg) {
        if (complete.has(pkg.name)) return
        const index = stack.indexOf(pkg.name)
        if (index >= 0) throw new Error('工作区循环依赖: ' + [...stack.slice(index), pkg.name].join(' -> '))
        if (phase === 'publish' && pkg.manifest.private)
            throw new Error('发布依赖包含私有工作区: ' + [...stack, pkg.name].join(' -> '))
        const mismatched = pkg.mismatchedWorkspaceDependencies.filter(name => phase === 'build' || pkg.localRuntime.includes(name))
        // Yarn Classic 的 workspaces info 将 peer 留给消费方解析，仓内联调时也需要匹配本地版本。
        for (const [name, range] of Object.entries(pkg.manifest.peerDependencies ?? {})) {
            const peer = packages.get(name)
            if (peer && !satisfies(peer.manifest.version, range)) mismatched.push(name)
        }
        if (mismatched.length) throw new Error(pkg.name + ' 的工作区依赖版本不匹配: ' + mismatched.join(', '))
        stack.push(pkg.name)
        const deps = phase === 'publish' ? pkg.localRuntime : pkg.dependencies
        for (const dep of deps) visit(packages.get(dep))
        stack.pop()
        complete.add(pkg.name)
        ordered.push(pkg)
    }

    if (targets.length) {
        for (const name of targets) {
            const pkg = packages.get(name)
            if (!pkg) throw new Error('未找到工作区 ' + name)
            visit(pkg)
        }
    } else {
        for (const pkg of packages.values()) if (!pkg.manifest.private) visit(pkg)
    }
    return ordered
}
