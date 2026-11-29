import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from "vite-plugin-dts";

// Element Plus 的完整构建包含正确的 CommonJS 校验器入口。
const commonJsPaths = {'element-plus': 'element-plus/dist/index.full.js'}

// https://vitejs.dev/config/
export default defineConfig(({mode}) => ({
    plugins: [
        vue(),
        mode !== 'umd' && dts({
            outDir: "dist/types",
            include: ['index.ts', 'export.ts', 'adapters/**/*.ts', 'src/**/*.ts', 'src/**/*.vue', 'view/**/*.vue'],
            staticImport: true
        }),
    ],
    esbuild: {
        jsxFactory: 'h',
        jsxFragment: 'Fragment',
        jsxInject: "import { h, Fragment } from 'vue';",
    },
    build: {
        emptyOutDir: mode !== 'umd',
        lib: {
            entry: mode === 'umd' ? 'index.ts' : {
                ako: 'index.ts', core: 'export.ts',
                'element-plus': 'adapters/element-plus.ts', 'ant-design-vue': 'adapters/ant-design-vue.ts'
            },
            name: 'ako',
            formats: mode === 'umd' ? ['umd'] : undefined,
            fileName: (format) => `ako.${format}.js`,
            cssFileName: mode === 'umd' ? 'ako.umd' : 'ako'
        },
        rollupOptions: {
            external: ['vue', 'element-plus', '@element-plus/icons-vue', 'element-plus/dist/index.css',
                'ant-design-vue', '@ant-design/icons-vue', 'axios', 'dayjs',
                ...(mode === 'umd' ? [] : ['@ako-dev/ako/element-plus.css', '@ako-dev/ako/ant-design-vue.css'])],
            output: mode === 'umd' ? {
                paths: commonJsPaths,
                globals: {
                    vue: 'Vue', 'element-plus': 'ElementPlus', '@element-plus/icons-vue': 'ElementPlusIconsVue',
                    axios: 'axios', dayjs: 'dayjs'
                }
            } : [
                {format: 'es', entryFileNames: '[name].es.js'},
                {format: 'cjs', entryFileNames: '[name].cjs', paths: commonJsPaths}
            ]
        }
    },
    server: {
        host: '0.0.0.0',
        port: 7777,
        proxy: {
            "/api": "http://localhost:17777/",
        }
    }
}))
