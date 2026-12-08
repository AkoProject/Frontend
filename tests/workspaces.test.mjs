import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync} from "node:fs";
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
        name: 'workspace-test', private: true, type: 'module', workspaces: {packages: ['lib/*', 'adapters/*/*', 'tools/*']},
        repository: {type: 'git', url: 'git+https://github.com/example/workspace-test.git'}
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

test('全量导出同步公开文件，保留手写入口并报告重复的视图名', t => {
    const root = fixture(t)
    cpSync(join(projectRoot, 'scripts'), join(root, 'scripts'), {recursive: true})
    const core = workspace(root, 'lib/core-code', '@test/base', {akoBuild: {generateExports: true}})
    const manual = 'export * from "@test/base"\nexport class Ako {}\n'
    const adapter = workspace(root, 'adapters/ui/kit', '@test/kit', {dependencies: {'@test/base': '1.0.0'}}, manual)
    const src = join(core, 'src')
    const view = join(core, 'view/pages')
    mkdirSync(join(src, 'nested'), {recursive: true})
    mkdirSync(view, {recursive: true})
    for (const file of ['nested/widget.tsx', 'nested/index.ts', 'reindex.ts', 'env.d.ts', 'internal.vue'])
        writeFileSync(join(src, file), '')
    writeFileSync(join(view, 'Search-Panel.vue'), '')
    const generate = () => execFileSync(process.execPath, ['scripts/gen-exports.mjs'], {cwd: root, stdio: 'pipe'})
    const entry = join(core, 'index.ts')
    const expected = "export * from './src/nested/widget.tsx';\nexport * from './src/reindex.ts';\n" +
        "export { default as Search_Panel } from './view/pages/Search-Panel.vue';\n"
    generate()
    assert.equal(readFileSync(entry, 'utf8'), expected)
    assert.equal(readFileSync(join(adapter, 'index.ts'), 'utf8'), manual)

    utimesSync(entry, 1000, 1000)
    generate()
    assert.equal(statSync(entry).mtimeMs, 1000000)
    renameSync(join(src, 'reindex.ts'), join(src, 'renamed.ts'))
    generate()
    const renamed = expected.replace('reindex.ts', 'renamed.ts')
    assert.equal(readFileSync(entry, 'utf8'), renamed)

    writeFileSync(join(view, 'Search_Panel.vue'), '')
    assert.throws(generate, /Search_Panel 同时来自 view\/pages\/Search-Panel.vue 和 view\/pages\/Search_Panel.vue/)
    assert.equal(readFileSync(entry, 'utf8'), renamed)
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

    const base = workspace(root, 'lib/primitives', '@test/z-base', {akoBuild: {generateExports: true}})
    mkdirSync(join(base, 'src'))
    writeFileSync(join(base, 'src/seed.ts'), "export const seed = 'ok'")
    const middle = workspace(root, 'adapters/shared/runtime', '@test/middle', {optionalDependencies: {'@test/z-base': '1.0.0'}},
        "import {seed} from '@test/z-base'; export const middle = seed + '-middle'")
    const unused = workspace(root, 'lib/unrelated', '@test/unrelated', {akoBuild: {generateExports: true}})
    mkdirSync(join(unused, 'src'))
    writeFileSync(join(unused, 'src/unused.ts'), 'export const unused: number = "type error"')

    const run = (...args) => execFileSync(process.execPath, args, {cwd: root, encoding: 'utf8'})
    run('scripts/gen-exports.mjs', '@test/middle')
    assert.equal(readFileSync(join(base, 'index.ts'), 'utf8'), "export * from './src/seed.ts';\n")
    assert.equal(readFileSync(join(unused, 'index.ts'), 'utf8'), 'export {}')
    run('scripts/prepare.mjs')
    assert.equal(readFileSync(join(unused, 'index.ts'), 'utf8'), "export * from './src/unused.ts';\n")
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

    const unusedManifest = join(unused, 'package.json')
    writeFileSync(unusedManifest, JSON.stringify({...JSON.parse(readFileSync(unusedManifest, 'utf8')), private: true}))
    const output = join(root, 'artifacts')
    run('scripts/npmjs.mjs', 'pack', output)
    const plan = JSON.parse(readFileSync(join(output, 'release.json'), 'utf8'))
    assert.deepEqual(plan.map(pkg => pkg.name), order)
    const manifest = JSON.parse(execFileSync('tar', ['-xOzf', join(output, plan.at(-1).filename), 'package/package.json'], {encoding: 'utf8'}))
    assert.equal(manifest.repository.directory, 'adapters/new/different-directory')
})
