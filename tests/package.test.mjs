import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {build} from "vite";

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)

test('独立消费项目可以只安装选中的 UI 并检查发布声明', async t => {
    const dir = mkdtempSync(join(tmpdir(), 'ako-consumer-'))
    t.after(() => rmSync(dir, {recursive: true, force: true}))
    writeFileSync(join(dir, 'package.json'), JSON.stringify({name: 'ako-consumer', private: true, type: 'module'}))
    const modules = join(dir, 'node_modules')
    const pkg = join(modules, '@ako-dev/ako')
    mkdirSync(pkg, {recursive: true})
    const [pack] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts', '--cache', join(dir, 'cache')], {
        cwd: root, encoding: 'utf8'
    }))
    for (const file of pack.files) {
        mkdirSync(dirname(join(pkg, file.path)), {recursive: true})
        cpSync(join(root, file.path), join(pkg, file.path))
    }
    function link(name) {
        symlinkSync(join(root, 'node_modules', name), join(modules, name), 'junction')
    }
    for (const name of ['vue', 'axios', 'dayjs']) link(name)

    const entry = join(dir, 'entry.ts')
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({compilerOptions: {
        target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', strict: true, noEmit: true, types: []
    }, files: ['entry.ts']}))
    async function check(source) {
        writeFileSync(entry, source)
        execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', dir], {stdio: 'inherit'})
        const [result] = await build({
            root: dir, configFile: false, logLevel: 'error',
            build: {write: false, minify: false, target: 'es2020', lib: {entry, formats: ['es']}}
        })
        const resolved = result.output.flatMap(chunk => Object.keys(chunk.modules ?? {}))
        assert.ok(resolved.every(id => !id.includes('/element-plus/') && !id.includes('/@element-plus/')))
        return resolved
    }
    const bare = await check("export {Ako, AkoEntityTablePanel} from '@ako-dev/ako/core'")
    assert.ok(bare.every(id => !id.includes('/ant-design-vue/')))
    assert.doesNotMatch(readFileSync(join(pkg, 'dist/ako.css'), 'utf8'), /\.el-|\.ant-/)
    mkdirSync(join(modules, '@ant-design'), {recursive: true})
    for (const name of ['ant-design-vue', '@ant-design/icons-vue']) link(name)
    await check(`import {createApp, h} from 'vue'
import {Ako, AkoApp, defineAkoUi} from '@ako-dev/ako/core'
import {antDesignVueUi} from '@ako-dev/ako/ant-design-vue'
const ako = new Ako()
const ui = defineAkoUi({...antDesignVueUi, Input: {render: (props, slots) => h('input', props)}})
export const app = createApp(AkoApp, {ako}).use(ako, {ui})`)
    assert.ok(readFileSync(join(pkg, 'dist/ako.umd.js'), 'utf8').includes('ElementPlus'))
})
