import {fileURLToPath} from "node:url";
import {defineConfig} from "vite";
import vue from "@vitejs/plugin-vue";

const packages = ['ako-vue', 'ako-element', 'ako-antdv']
const source = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
    plugins: [vue()],
    publicDir: 'packages/ako-vue/public',
    resolve: {
        dedupe: ['vue'],
        alias: [
            {find: '@ako-dev/ako-vue/style.css', replacement: source('./packages/ako-vue/style/style.css')},
            ...packages.map(name => ({
                find: new RegExp('^@ako-dev/' + name + '$'),
                replacement: source(`./packages/${name}/index.ts`)
            }))
        ]
    },
    esbuild: {
        jsxFactory: 'h',
        jsxFragment: 'Fragment',
        jsxInject: "import { h, Fragment } from 'vue';"
    },
    server: {
        host: '0.0.0.0',
        port: 7777,
        proxy: {"/api": "http://localhost:17777/"}
    }
})
