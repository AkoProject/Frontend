import {dirname, join} from "node:path";
import ts from "typescript";
import vue from "@vitejs/plugin-vue";
import dts from "vite-plugin-dts";
import {libraryFiles, projectRoot} from "./workspaces.mjs";

export function vueConfig() {
    return {
        plugins: [vue()],
        esbuild: {
            jsxFactory: 'h', jsxFragment: 'Fragment', jsxInject: "import { h, Fragment } from 'vue';"
        }
    }
}

export function libraryConfig(pkg, globals, outDir, umd) {
    const runtime = new Set(pkg.runtime)
    const cssPackages = [pkg.name, ...runtime]
    const cssImport = id => id.endsWith('.css') && cssPackages.some(dep => id.startsWith(dep + '/'))
    const paths = pkg.options.commonJsPaths
    const base = vueConfig()
    return {
        ...base, configFile: false, root: pkg.dir,
        plugins: [
            ...base.plugins,
            !umd && dts({
                root: pkg.dir, entryRoot: pkg.dir, tsconfigPath: join(projectRoot, 'tsconfig.json'), include: ['**/*'],
                exclude: ['dist/**', 'node_modules/**'], outDir: join(outDir, dirname(libraryFiles.types)),
                staticImport: true, pathsToAliases: false,
                afterDiagnostic(diagnostics) {
                    if (diagnostics.some(it => it.category === ts.DiagnosticCategory.Error))
                        throw new Error(pkg.name + ' 的类型声明生成失败')
                }
            })
        ],
        build: {
            outDir, emptyOutDir: !umd,
            lib: {
                entry: pkg.entry, name: pkg.global, formats: umd ? ['umd'] : undefined,
                fileName: () => libraryFiles.umd, cssFileName: 'style'
            },
            rollupOptions: {
                external: id => cssImport(id) || (runtime.has(id) && (!umd || Object.hasOwn(globals, id))),
                output: umd ? {paths, globals} : [
                    {format: 'es', entryFileNames: libraryFiles.es},
                    {format: 'cjs', entryFileNames: libraryFiles.cjs, paths}
                ]
            }
        }
    }
}
