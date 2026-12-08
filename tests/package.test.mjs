import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {dirname, join, relative, sep} from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {createContext, runInContext} from "node:vm";
import {build} from "vite";
import {orderedPackages, readWorkspaces} from "../scripts/workspaces.mjs";

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const core = '@ako-dev/ako-vue'
const element = '@ako-dev/ako-element'
const antdv = '@ako-dev/ako-antdv'
const naive = '@ako-dev/ako-naive'
const tdesign = '@ako-dev/ako-tdesign'
const arco = '@ako-dev/ako-arco'
const uiDeps = new Map([
    [element, ['element-plus', '@element-plus/icons-vue']], [antdv, ['ant-design-vue', '@ant-design/icons-vue']],
    [naive, ['naive-ui', '@vicons/ionicons5']], [tdesign, ['tdesign-vue-next', 'tdesign-icons-vue-next']],
    [arco, ['@arco-design/web-vue']]
])

test('每个发布工作区都可以从独立消费项目导入', async t => {
    const workspaces = readWorkspaces()
    const published = orderedPackages(workspaces, [], 'publish')
    const temp = mkdtempSync(join(tmpdir(), 'ako-packages-'))
    t.after(() => rmSync(temp, {recursive: true, force: true}))
    execFileSync(process.execPath, ['scripts/npmjs.mjs', 'pack', temp], {cwd: root})
    const packed = JSON.parse(readFileSync(join(temp, 'release.json'), 'utf8'))
    const {repository} = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    assert.deepEqual(packed.map(pkg => pkg.name), published.map(pkg => pkg.name))
    for (const pkg of published) assert.deepEqual(JSON.parse(readFileSync(join(pkg.dir, 'package.json'), 'utf8')), pkg.manifest)

    for (const {name} of published) {
        await t.test(name, async () => {
            const dir = join(temp, 'consumer-' + encodeURIComponent(name))
            const modules = join(dir, 'node_modules')
            const included = orderedPackages(workspaces, [name], 'publish')
            for (const workspace of included) {
                const pkg = packed.find(it => it.name === workspace.name)
                const dest = join(modules, workspace.name)
                mkdirSync(dest, {recursive: true})
                execFileSync('tar', ['-xzf', join(temp, pkg.filename), '-C', dest, '--strip-components=1'])
                const manifest = JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8'))
                assert.deepEqual(manifest.repository, {...repository, directory: relative(root, workspace.dir).split(sep).join('/')})
                const dependencies = Object.keys({...manifest.dependencies, ...manifest.peerDependencies})
                assert.deepEqual(dependencies.filter(dep => workspaces.has(dep)).sort(), workspace.localRuntime)
                const resolveFrom = createRequire(join(workspace.dir, 'package.json'))
                for (const dep of dependencies.filter(dep => !workspaces.has(dep))) {
                    const source = resolveFrom.resolve.paths(dep).map(path => join(path, dep)).find(existsSync)
                    if (!source && (manifest.optionalDependencies?.[dep] || manifest.peerDependenciesMeta?.[dep]?.optional)) continue
                    assert.ok(source, workspace.name + ': ' + dep)
                    let link = join(modules, dep)
                    if (existsSync(link) && realpathSync(link) !== realpathSync(source)) link = join(dest, 'node_modules', dep)
                    if (!existsSync(link)) {
                        mkdirSync(dirname(link), {recursive: true})
                        symlinkSync(source, link, 'junction')
                    }
                }
                assert.ok(existsSync(join(dest, 'dist/LICENSE')))
                assert.ok(existsSync(join(dest, 'dist/ako.umd.js')))
            }
            const forbidden = [...uiDeps].filter(([kit]) => kit !== name && (name === core || uiDeps.has(name))).flatMap(([, deps]) => deps)
            for (const dep of forbidden) assert.equal(existsSync(join(modules, dep)), false, dep)

            writeFileSync(join(dir, 'package.json'), JSON.stringify({name: 'ako-consumer', private: true, type: 'module'}))
            writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({compilerOptions: {
                target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', strict: true, noEmit: true, types: []
            }, files: ['entry.ts']}))
            const entry = join(dir, 'entry.ts')
            let source = `export * from '${name}'`
            if (name === core) source = `import '${core}/style.css'; export {Ako, AkoEntityTablePanel} from '${core}'`
            if (uiDeps.has(name)) source = `import {createApp} from 'vue'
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
            const css = result.output.filter(file => file.fileName.endsWith('.css')).map(file => file.source).join('\n')
            if (name === core || uiDeps.has(name)) assert.match(css, /\.searchPanel\[/)
            if (name === core) assert.doesNotMatch(css, /\.el-|\.ant-/)
            if (name === element) assert.match(css, /\.ako-menu \.el-/)
            if (name === antdv) assert.match(css, /\.ako-ant-table/)
            if (name === naive) assert.match(css, /\.ako-naive-table/)
            if (name === tdesign) assert.match(css, /\.ako-tdesign-table/)
            if (name === arco) assert.match(css, /\.ako-arco-table/)
            assert.equal(createRequire(entry).resolve(name), realpathSync(join(modules, name, 'dist/index.cjs')))
        })
    }
})

test('浏览器脚本入口复用同一个 Ako 核心', () => {
    const browser = createContext({
        Vue: require('vue'), axios: require('axios'), dayjs: require('dayjs'),
        ElementPlus: require('element-plus/dist/index.full.js'), ElementPlusIconsVue: require('@element-plus/icons-vue'),
        antd: require('ant-design-vue'), naive: require('naive-ui'), TDesign: require('tdesign-vue-next'),
        ArcoVue: require('@arco-design/web-vue')
    })
    for (const name of [core, ...uiDeps.keys()])
        runInContext(readFileSync(require.resolve(name + '/dist/ako.umd.js'), 'utf8'), browser)
    for (const kit of [browser.ako, browser.akoAntdv, browser.akoNaive, browser.akoTdesign, browser.akoArco]) {
        assert.equal(kit.AkoSymbol, browser.akoVue.AkoSymbol)
        assert.ok(new kit.Ako() instanceof browser.akoVue.Ako)
    }
})
