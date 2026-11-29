import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {defineConfig} from "vite";
import vue from "@vitejs/plugin-vue";
import dts from "vite-plugin-dts";

const root = process.cwd()
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const umdNames: Record<string, string> = {
    '@ako-dev/ako-vue': 'akoVue',
    '@ako-dev/ako-element': 'ako',
    '@ako-dev/ako-antdv': 'akoAntdv'
}

export default defineConfig(({mode}) => {
    const umd = mode === 'umd'
    const external = new Set([
        ...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies),
        '@ako-dev/ako-vue/style.css', pkg.name + '/style.css', 'element-plus/dist/index.css'
    ])
    // Ant 的图标包只提供模块入口，浏览器脚本将用到的图标一并打包。
    if (umd) external.delete('@ant-design/icons-vue')
    const commonJsPaths = {'element-plus': 'element-plus/dist/index.full.js'}
    return {
        root,
        plugins: [
            vue(),
            !umd && dts({
                root, entryRoot: root, tsconfigPath: resolve(root, 'tsconfig.json'),
                outDir: 'dist/types', staticImport: true, pathsToAliases: false
            }),
            {
                name: 'ako-package-license',
                generateBundle() {
                    this.emitFile({type: 'asset', fileName: 'LICENSE', source: readFileSync(new URL('../LICENSE', import.meta.url))})
                }
            }
        ],
        esbuild: {
            jsxFactory: 'h',
            jsxFragment: 'Fragment',
            jsxInject: "import { h, Fragment } from 'vue';"
        },
        build: {
            emptyOutDir: !umd,
            lib: {
                entry: resolve(root, 'index.ts'), name: umdNames[pkg.name],
                formats: umd ? ['umd'] : undefined,
                fileName: () => 'ako.umd.js', cssFileName: 'style'
            },
            rollupOptions: {
                external: id => external.has(id),
                output: umd ? {
                    paths: commonJsPaths,
                    globals: {'@ako-dev/ako-vue': 'akoVue', vue: 'Vue', axios: 'axios', dayjs: 'dayjs',
                        'element-plus': 'ElementPlus', '@element-plus/icons-vue': 'ElementPlusIconsVue', 'ant-design-vue': 'antd'}
                } : [
                    {format: 'es', entryFileNames: 'index.js'},
                    {format: 'cjs', entryFileNames: 'index.cjs', paths: commonJsPaths}
                ]
            }
        }
    }
})
