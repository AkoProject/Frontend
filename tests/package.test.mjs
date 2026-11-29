import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {createContext, runInContext} from "node:vm";
import {build} from "vite";

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const core = '@ako-dev/ako-vue'
const element = '@ako-dev/ako-element'
const antdv = '@ako-dev/ako-antdv'
const elementDeps = ['element-plus', '@element-plus/icons-vue']
const antDeps = ['ant-design-vue', '@ant-design/icons-vue']

test('三个工作区的发布包可分别消费', async t => {
    const temp = mkdtempSync(join(tmpdir(), 'ako-packages-'))
    t.after(() => rmSync(temp, {recursive: true, force: true}))
    const packed = JSON.parse(execFileSync('npm', [
        'pack', '--workspaces', '--json', '--ignore-scripts', '--pack-destination', temp, '--cache', join(temp, 'cache')
    ], {cwd: root, encoding: 'utf8'}))
    assert.deepEqual(packed.map(pkg => pkg.name).sort(), [core, element, antdv].sort())

    for (const name of [core, element, antdv]) {
        await t.test(name, async () => {
            const dir = join(temp, 'consumer-' + name.split('/')[1])
            const modules = join(dir, 'node_modules')
            const included = name === core ? [core] : [core, name]
            const deps = new Set(['vue'])
            for (const pkg of packed.filter(it => included.includes(it.name))) {
                const dest = join(modules, pkg.name)
                mkdirSync(dest, {recursive: true})
                execFileSync('tar', ['-xzf', join(temp, pkg.filename), '-C', dest, '--strip-components=1'])
                const manifest = JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8'))
                const dependencies = Object.keys({...manifest.dependencies, ...manifest.peerDependencies})
                assert.deepEqual(dependencies.filter(dep => dep.startsWith('@ako-dev/')), pkg.name === core ? [] : [core])
                for (const dep of dependencies) {
                    if (dep !== core) deps.add(dep)
                }
                assert.ok(existsSync(join(dest, 'dist/LICENSE')))
                assert.ok(existsSync(join(dest, 'dist/ako.umd.js')))
            }
            for (const dep of deps) {
                const dest = join(modules, dep)
                mkdirSync(dirname(dest), {recursive: true})
                symlinkSync(join(root, 'node_modules', dep), dest, 'junction')
            }
            const forbidden = [...(name === element ? [] : elementDeps), ...(name === antdv ? [] : antDeps)]
            for (const dep of forbidden) assert.equal(existsSync(join(modules, dep)), false, dep)

            writeFileSync(join(dir, 'package.json'), JSON.stringify({name: 'ako-consumer', private: true, type: 'module'}))
            writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({compilerOptions: {
                target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', strict: true, noEmit: true, types: []
            }, files: ['entry.ts']}))
            const entry = join(dir, 'entry.ts')
            const source = name === core
                ? `import '${core}/style.css'; export {Ako, AkoEntityTablePanel} from '${core}'`
                : `import {createApp} from 'vue'
import {Ako, AkoApp} from '${name}'
const ako = new Ako()
export const app = createApp(AkoApp, {ako}).use(ako)`
            writeFileSync(entry, source)
            execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', dir], {stdio: 'inherit'})
            const [result] = await build({
                root: dir, configFile: false, logLevel: 'error',
                build: {write: false, minify: false, target: 'es2020', lib: {entry, formats: ['es']}}
            })
            const resolved = result.output.flatMap(chunk => Object.keys(chunk.modules ?? {}))
            for (const dep of forbidden) assert.ok(resolved.every(id => !id.includes('/' + dep + '/')), dep)
            const css = result.output.find(file => file.fileName.endsWith('.css')).source
            assert.match(css, /\.searchPanel\[/)
            if (name === core) assert.doesNotMatch(css, /\.el-|\.ant-/)
            if (name === element) assert.match(css, /\.ako-menu \.el-/)
            if (name === antdv) assert.match(css, /\.ako-ant-table/)
            assert.equal(createRequire(entry).resolve(name), realpathSync(join(modules, name, 'dist/index.cjs')))
        })
    }
})

test('浏览器脚本入口复用同一个 Ako 核心', () => {
    const browser = createContext({
        Vue: require('vue'), axios: require('axios'), dayjs: require('dayjs'),
        ElementPlus: require('element-plus/dist/index.full.js'), ElementPlusIconsVue: require('@element-plus/icons-vue'),
        antd: require('ant-design-vue')
    })
    for (const name of [core, element, antdv])
        runInContext(readFileSync(require.resolve(name + '/dist/ako.umd.js'), 'utf8'), browser)
    for (const kit of [browser.ako, browser.akoAntdv]) {
        assert.equal(kit.AkoSymbol, browser.akoVue.AkoSymbol)
        assert.ok(new kit.Ako() instanceof browser.akoVue.Ako)
    }
})
