import {execFileSync} from "node:child_process";
import {copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join, relative, sep} from "node:path";
import {libraryFiles, projectRoot} from "./workspaces.mjs";

function exportedFiles(value) {
    if (typeof value === 'string') return value.includes('*') ? [] : [value.replace(/^\.\//, '')]
    return value ? Object.values(value).flatMap(exportedFiles) : []
}

export function packWorkspaces(ordered, destination, repository) {
    if (!ordered.length) return []
    mkdirSync(destination, {recursive: true})
    const temp = mkdtempSync(join(tmpdir(), 'ako-pack-'))
    function pack(dirs, flags = []) {
        const result = JSON.parse(execFileSync('npm', [
            'pack', '--json', '--ignore-scripts', '--pack-destination', destination, '--cache', join(temp, 'cache'), ...flags, ...dirs
        ], {cwd: projectRoot, encoding: 'utf8'}))
        return new Map(result.map(pkg => [pkg.id, pkg]))
    }
    try {
        let dirs = ordered.map(pkg => pkg.dir)
        if (repository) {
            // 以 npm 的文件清单准备发布副本，所有工作区共用根仓库地址。
            const contents = pack(dirs, ['--dry-run'])
            dirs = ordered.map(({name, dir, manifest}, index) => {
                const stage = join(temp, 'packages', String(index))
                for (const {path} of contents.get(name + '@' + manifest.version).files) {
                    const target = join(stage, path)
                    mkdirSync(dirname(target), {recursive: true})
                    copyFileSync(join(dir, path), target)
                }
                writeFileSync(join(stage, 'package.json'), JSON.stringify({
                    ...manifest, repository: {...repository, directory: relative(projectRoot, dir).split(sep).join('/')}
                }, null, 4) + '\n')
                return stage
            })
        }
        const packed = pack(dirs)
        return ordered.map(workspace => {
            const pkg = packed.get(workspace.name + '@' + workspace.manifest.version)
            const files = new Set(pkg?.files.map(file => file.path))
            for (const path of [...Object.values(libraryFiles).map(file => 'dist/' + file), ...exportedFiles(workspace.manifest.exports)]) {
                if (!files.has(path)) throw new Error(workspace.name + ' 缺少发布文件 ' + path + '，请先执行 yarn build')
            }
            return {pkg, cwd: workspace.dir}
        })
    } finally {
        rmSync(temp, {recursive: true, force: true})
    }
}
