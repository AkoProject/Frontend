import {join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {generateExports} from "./gen-exports.mjs";
import {projectRoot, readWorkspaces, sourceAliases} from "./workspaces.mjs";
import {writeGenerated} from "./write-generated.mjs";

export function prepareProject(packages, entries = packages.values()) {
    generateExports(entries)
    // 编辑器、vue-tsc 和声明生成共用同一份源码映射。
    const paths = Object.fromEntries(Object.entries(sourceAliases(packages)).map(([name, path]) => [name, [path]]))
    const include = [join(projectRoot, 'src/**/*'), ...Array.from(packages.values(), pkg => join(pkg.dir, '**/*'))]
    writeGenerated(join(projectRoot, 'node_modules/.cache/ako/workspaces.json'),
        JSON.stringify({compilerOptions: {paths}, include}, null, 4) + '\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
    prepareProject(readWorkspaces())
