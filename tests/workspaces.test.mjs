import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {createContext, runInContext} from "node:vm";
import test from "node:test";
import {build} from "vite";
import {orderedPackages, projectRoot, readWorkspaces, sourceAliases} from "../scripts/workspaces.mjs";

function fixture(t) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'ako-workspaces-')))
    t.after(() => rmSync(root, {recursive: true, force: true}))
    writeFileSync(join(root, 'package.json'), JSON.stringify({
        name: 'workspace-test', private: true, type: 'module', workspaces: {packages: ['lib/*', 'adapters/*/*', 'tools/*']}
    }))
    return root
}

function workspace(root, location, name, fields = {}, source = 'export {}') {
    const dir = join(root, location)
    mkdirSync(dir, {recursive: true})
    writeFileSync(join(dir, 'package.json'), JSON.stringify({
        name, version: '1.0.0', type: 'module', files: ['dist'], main: './dist/index.cjs', types: './dist/types/index.d.ts',
        exports: {'.': {types: './dist/types/index.d.ts', import: './dist/index.js', require: './dist/index.cjs'}},
        ...fields
    }))
    writeFileSync(join(dir, 'index.ts'), source)
    return dir
}

test('工作区支持 peer、可选和开发依赖，发布排除私有开发工具', t => {
    const root = fixture(t)
    workspace(root, 'lib/core-code', '@test/base')
    workspace(root, 'tools/helper', 'helper', {private: true})
    const entry = workspace(root, 'adapters/ui/new', '@test/new', {
        peerDependencies: {'@test/base': '^1.0.0'}, devDependencies: {helper: '^1.0.0'}
    })
    const all = readWorkspaces(root)
    assert.equal(sourceAliases(all)['@test/new'], join(entry, 'index.ts'))
    assert.deepEqual(orderedPackages(all, ['@test/new']).map(it => it.name), ['@test/base', 'helper', '@test/new'])
    assert.deepEqual(orderedPackages(all, [], 'publish').map(it => it.name), ['@test/base', '@test/new'])
    assert.throws(() => orderedPackages(all, ['missing']), /未找到工作区/)

    workspace(root, 'lib/core-code', '@test/base', {optionalDependencies: {'@test/new': '1.0.0'}})
    assert.throws(() => orderedPackages(readWorkspaces(root)), /循环依赖.*@test\/base -> @test\/new -> @test\/base/)
    workspace(root, 'lib/core-code', '@test/base', {dependencies: {helper: '^1.0.0'}})
    assert.throws(() => orderedPackages(readWorkspaces(root), [], 'publish'), /私有工作区.*helper/)
    workspace(root, 'lib/core-code', '@test/base', {peerDependencies: {helper: '^2.0.0'}})
    assert.throws(() => orderedPackages(readWorkspaces(root)), /版本不匹配.*helper/)
})

test('新增适配器只加清单和源码即可联调、定向构建、按序预演发布', async t => {
    const root = fixture(t)
    for (const path of ['scripts', 'vite.config.ts', 'tsconfig.json', 'tsconfig.node.json', 'LICENSE'])
        cpSync(join(projectRoot, path), join(root, path), {recursive: true})
    const tools = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8')).devDependencies
    for (const dep of Object.keys(tools)) {
        const link = join(root, 'node_modules', dep)
        mkdirSync(dirname(link), {recursive: true})
        symlinkSync(join(projectRoot, 'node_modules', dep), link, 'junction')
    }

    const base = workspace(root, 'lib/primitives', '@test/z-base', {}, "export const seed = 'ok'")
    const middle = workspace(root, 'adapters/shared/runtime', '@test/middle', {optionalDependencies: {'@test/z-base': '1.0.0'}},
        "import {seed} from '@test/z-base'; export const middle = seed + '-middle'")
    const unused = workspace(root, 'lib/unrelated', '@test/unrelated', {}, 'export const unused: number = "type error"')

    const run = (...args) => execFileSync(process.execPath, args, {cwd: root, encoding: 'utf8'})
    run('scripts/prepare.mjs')
    const leaf = workspace(root, 'adapters/new/different-directory', '@test/a.new-kit', {dependencies: {'@test/middle': '^1.0.0'}},
        "import {middle} from '@test/middle'; export const value = middle + '-kit'")
    writeFileSync(join(root, 'index.html'), '<script type="module" src="/demo.ts"></script>')
    writeFileSync(join(root, 'demo.ts'), "import {value} from '@test/a.new-kit'; document.title = value")
    const demo = await build({root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', build: {write: false}})
    const inputs = demo.output.flatMap(file => Object.keys(file.modules ?? {}))
    assert.ok(inputs.includes(join(leaf, 'index.ts')), inputs.join('\n'))
    const generated = JSON.parse(readFileSync(join(root, 'node_modules/.cache/ako/workspaces.json'), 'utf8'))
    assert.deepEqual(generated.compilerOptions.paths['@test/a.new-kit'], [join(leaf, 'index.ts')])

    const order = ['@test/z-base', '@test/middle', '@test/a.new-kit']
    const log = run('scripts/build.mjs', '@test/a.new-kit')
    assert.deepEqual(log.split('\n').filter(line => line.startsWith('构建 ')).map(line => line.slice(3)), order)
    assert.ok(!existsSync(join(unused, 'dist')))
    const browser = createContext({})
    for (const dir of [base, middle, leaf]) {
        assert.ok(existsSync(join(dir, 'dist/types/index.d.ts')))
        runInContext(readFileSync(join(dir, 'dist/ako.umd.js'), 'utf8'), browser)
    }
    assert.equal(browser.aNewKit.value, 'ok-middle-kit')
    assert.deepEqual(run('scripts/publish.mjs', '--dry-run', '@test/a.new-kit').trim().split('\n'), order.map(name => name + '@1.0.0'))
})
