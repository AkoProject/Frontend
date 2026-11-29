import {execFileSync, spawnSync} from "node:child_process";
import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {libraryFiles, orderedPackages, projectRoot, readWorkspaces} from "./workspaces.mjs";

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const ordered = orderedPackages(readWorkspaces(), args.filter(arg => arg !== '--dry-run'), 'publish')
if (!ordered.length) process.exit(0)
const temp = mkdtempSync(join(tmpdir(), 'ako-release-'))

function alreadyPublished(pkg, cwd) {
    const result = spawnSync('yarn', ['info', pkg.id, 'dist.integrity', '--json'], {cwd, encoding: 'utf8'})
    if (result.error) throw result.error
    if (result.status !== 0) return false
    return result.stdout.split('\n').filter(Boolean).some(line => {
        const record = JSON.parse(line)
        return record.type === 'inspect' && record.data === pkg.integrity
    })
}

function exportedFiles(value) {
    if (typeof value === 'string') return value.includes('*') ? [] : [value.replace(/^\.\//, '')]
    return value ? Object.values(value).flatMap(exportedFiles) : []
}

try {
    const packages = JSON.parse(execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', temp, '--cache', join(temp, 'cache'), ...ordered.map(pkg => pkg.dir)], {
        cwd: projectRoot, encoding: 'utf8'
    }))
    const release = ordered.map(workspace => {
        const pkg = packages.find(it => it.name === workspace.name && it.version === workspace.manifest.version)
        const files = new Set(pkg?.files.map(it => it.path))
        const required = Object.values(libraryFiles).map(file => 'dist/' + file)
        for (const entry of [...required, ...exportedFiles(workspace.manifest.exports)]) {
            if (!files.has(entry)) throw new Error(workspace.name + ' 缺少发布文件 ' + entry + '，请先执行 yarn build')
        }
        return {pkg, cwd: workspace.dir}
    })
    for (const {pkg, cwd} of release) {
        if (dryRun) {
            console.log(pkg.id)
            continue
        }
        if (alreadyPublished(pkg, cwd)) continue
        const result = spawnSync('yarn', ['publish', join(temp, pkg.filename), '--non-interactive', '--no-git-tag-version'], {
            cwd, stdio: 'inherit'
        })
        if (result.error) throw result.error
        if (result.status !== 0 && !alreadyPublished(pkg, cwd)) throw new Error(`发布 ${pkg.id} 失败`)
    }
} finally {
    rmSync(temp, {recursive: true, force: true})
}
