import {spawnSync} from "node:child_process";
import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {packWorkspaces} from "./pack.mjs";
import {orderedPackages, readWorkspaces} from "./workspaces.mjs";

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

try {
    const release = packWorkspaces(ordered, temp)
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
