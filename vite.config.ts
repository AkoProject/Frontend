import {resolve} from "node:path";
import {defineConfig} from "vite";
import {prepareProject} from "./scripts/prepare.mjs";
import {vueConfig} from "./scripts/vite.mjs";
import {readWorkspaces, sourceAliases} from "./scripts/workspaces.mjs";

const packages = readWorkspaces()
prepareProject(packages)
const assets = [...packages.values()].find(pkg => pkg.options.playgroundPublic)

export default defineConfig({
    ...vueConfig(),
    publicDir: assets ? resolve(assets.dir, assets.options.playgroundPublic) : 'public',
    resolve: {
        dedupe: ['vue'],
        alias: Object.entries(sourceAliases(packages)).map(([name, path]) => ({
            find: new RegExp('^' + name.replace(/\W/g, '\\$&') + '$'), replacement: path
        }))
    },
    server: {
        host: '0.0.0.0',
        port: 7777,
        proxy: {"/api": "http://localhost:17777/"}
    }
})
