import {execFileSync, spawnSync} from "node:child_process";
import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const root = fileURLToPath(new URL('../', import.meta.url))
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
    const packages = JSON.parse(execFileSync('npm', ['pack', '--workspaces', '--json', '--pack-destination', temp], {
        cwd: root, encoding: 'utf8'
    }))
    for (const name of ['ako-vue', 'ako-element', 'ako-antdv']) {
        const pkg = packages.find(it => it.name === '@ako-dev/' + name)
        const cwd = join(root, 'packages', name)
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
