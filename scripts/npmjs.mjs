import childProcess from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {basename, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {packWorkspaces} from "./pack.mjs";
import {orderedPackages, projectRoot, readWorkspaces} from "./workspaces.mjs";
import {writeGenerated} from "./write-generated.mjs";

const registry = 'https://registry.npmjs.org'

async function alreadyPublished(pkg) {
    const response = await fetch(registry + '/' + encodeURIComponent(pkg.name) + '/' + encodeURIComponent(pkg.version), {
        cache: 'no-store', signal: AbortSignal.timeout(30000)
    })
    if (response.status === 404) return false
    const id = pkg.name + '@' + pkg.version
    if (!response.ok) throw new Error('查询 npmjs ' + id + ' 失败，HTTP ' + response.status)
    const metadata = await response.json()
    if (metadata.dist?.integrity !== pkg.integrity) throw new Error(id + ' 已在 npmjs 发布且内容不同，请更新包版本')
    return true
}

function pack(dir) {
    const {repository} = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8'))
    if (!repository?.url) throw new Error('npmjs 发布需要根 package.json 声明 repository.url')
    const ordered = orderedPackages(readWorkspaces(), [], 'publish')
    const release = packWorkspaces(ordered, dir, repository).map(({pkg}) => ({
        name: pkg.name, version: pkg.version, filename: pkg.filename, integrity: pkg.integrity
    }))
    writeGenerated(join(dir, 'release.json'), JSON.stringify(release, null, 4) + '\n')
    for (const pkg of release) console.log(pkg.name + '@' + pkg.version)
}

export async function upload(mode, dir) {
    if (mode !== 'stage' && mode !== 'publish') throw new Error('未知 npmjs 上传方式 ' + mode)
    const release = JSON.parse(readFileSync(join(dir, 'release.json'), 'utf8'))
    for (const pkg of release) {
        if (basename(pkg.filename) !== pkg.filename || !pkg.filename.endsWith('.tgz')) throw new Error('无效的 tarball 文件名 ' + pkg.filename)
        const sum = createHash('sha512').update(readFileSync(join(dir, pkg.filename))).digest('base64')
        if (pkg.integrity !== 'sha512-' + sum) throw new Error(pkg.filename + ' 与发布清单的完整性校验不符')
    }
    const pending = []
    for (const pkg of release) {
        if (await alreadyPublished(pkg)) console.log('跳过已发布的 ' + pkg.name + '@' + pkg.version)
        else pending.push(pkg)
    }
    if (pending.length && mode === 'publish' && !(process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN))
        throw new Error('直接发布需要 GitHub Actions 的 id-token: write，首次建包请使用 stage')
    // 暂存发生在维护者本机，npm exec 从缓存运行与发布机一致的 CLI。
    const command = mode === 'stage'
        ? ['exec', '--yes', '--ignore-scripts', '--registry', registry, '--package=npm@11.21.3', '--', 'npm', 'stage', 'publish']
        : ['publish']
    for (const pkg of pending) {
        // 同时指定 scope 的 registry，以免维护者本地的私服配置覆盖公共 registry。
        const scope = pkg.name.startsWith('@') ? ['--' + pkg.name.split('/')[0] + ':registry=' + registry] : []
        const result = childProcess.spawnSync('npm', [...command, join(dir, pkg.filename), '--registry', registry, ...scope,
            '--access', 'public', '--tag', 'latest', '--ignore-scripts'], {cwd: dir, stdio: 'inherit'})
        if (result.error) throw result.error
        if (result.status !== 0 && !await alreadyPublished(pkg)) throw new Error(pkg.name + '@' + pkg.version + ' 上传失败')
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const [mode, directory] = process.argv.slice(2)
    if (!directory || process.argv.length !== 4 || !['pack', 'stage', 'publish'].includes(mode))
        throw new Error('用法: node scripts/npmjs.mjs <pack|stage|publish> <制品目录>')
    if (mode === 'pack') pack(resolve(directory))
    else await upload(mode, resolve(directory))
}
