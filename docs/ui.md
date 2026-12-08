# 组件库适配

`@ako-dev/ako-vue` 提供 Ako 核心、共用视图和组件库接口。Element Plus、Ant Design Vue、Naive UI、TDesign Vue Next 和 Arco Design Vue 各有一个工作区包，应用安装使用的适配包和 Vue 3 即可。适配包会引入核心、对应的组件库、图标和样式。

面板尺寸、筛选区和按钮的排版由 Ako 的共用视图决定。切换适配器时沿用这些设置，字段宽度继续使用模型中的配置。

### Element Plus

```sh
yarn add @ako-dev/ako-element vue@^3.5.13
```

```ts
import {createApp} from "vue";
import {Ako, AkoBootView} from "@ako-dev/ako-element";

createApp(AkoBootView).use(new Ako(), {baseUrl: "/api/ako/"}).mount("#app")
```

### Ant Design Vue

```sh
yarn add @ako-dev/ako-antdv vue@^3.5.13
```

```ts
import {createApp} from "vue";
import {Ako, AkoBootView} from "@ako-dev/ako-antdv";

createApp(AkoBootView).use(new Ako(), {baseUrl: "/api/ako/"}).mount("#app")
```

### Naive UI、TDesign Vue Next 和 Arco Design Vue

| 组件库 | 安装 | 默认适配对象 |
| --- | --- | --- |
| Naive UI | `yarn add @ako-dev/ako-naive vue@^3.5.13` | `naiveUi` |
| TDesign Vue Next | `yarn add @ako-dev/ako-tdesign vue@^3.5.13` | `tdesignUi` |
| Arco Design Vue | `yarn add @ako-dev/ako-arco vue@^3.5.13` | `arcoUi` |

```ts
import {createApp} from "vue";
import {Ako, AkoBootView} from "@ako-dev/ako-naive";

createApp(AkoBootView).use(new Ako(), {baseUrl: "/api/ako/"}).mount("#app")
```

使用 TDesign 或 Arco 时，从表中对应的包导入同样的 `Ako` 和 `AkoBootView`。

### 替换控件

适配包也导出 `elementPlusUi`、`antDesignVueUi`、`naiveUi`、`tdesignUi` 或 `arcoUi`，可以通过 `AkoOptions.ui` 给每个实例选择实现。用 `defineAkoUi` 注册符合 Ako 接口的 Vue 组件，或提供返回 VNode 的 `render` 函数。函数接收当前属性、事件监听器和 Vue 插槽。

```ts
import {h} from "vue";
import {defineAkoUi, antDesignVueUi} from "@ako-dev/ako-antdv";
import MyButton from "./MyButton.vue";
import MyInput from "./MyInput.vue";

export const ui = defineAkoUi({
    ...antDesignVueUi,
    Button: {component: MyButton},
    Input: {render: ({modelValue, 'onUpdate:modelValue': update, ...props}, slots) =>
        h(MyInput, {...props, value: modelValue, 'onUpdate:value': update}, slots)}
})
```

### 表格、校验和反馈

- `AkoCustomComponentTableColumn` 声明的字段、宽度和作用域插槽会传给 `Table`。适配器上报当前行、勾选的行对象，以及 `{field, order}` 排序变更。取消排序时 `order` 为 `null`。
- `AkoFormHandle.validate()` 成功返回 `true`，字段校验失败时抛出带有 `fields` 的 `AkoValidationError`。兼容的 `validate(callback)` 向回调传入布尔值和字段错误。
- Arco 按字段设置校验时机。同一字段混用 `blur` 和 `change` 时，两种事件都会触发该字段的整组规则，错误信息取该字段的第一条校验错误。
- 业务函数通过 `ako.ui.message.success(text)` 和 `ako.ui.message.error(text)` 显示提示。自定义适配器的 `setupMessage()` 可以同时返回消息宿主的 `renderHost`。
- `ako.dialog({title, content})` 接受 VNode 或 VNode 创建函数，返回带 `close()` 的句柄。弹窗内容可以发出 `title` 和 `close` 事件。单实例项目也可以继续调用导出的 `dialog()`。

嵌入自己的根组件时，用 `<AkoApp :ako="ako">` 包住页面插槽，或在已安装插件的应用中使用 `<AkoUiHost>`。宿主向子组件提供当前组件库的上下文，并承载消息和弹窗。

### 工作区开发

仓库根目录拥有 Vite、TypeScript 和构建生命周期。根程序从 Yarn 的 `workspaces` 读取包名、位置和依赖，按依赖顺序执行。各包的产物仍位于自己的 `dist/`。

| 根目录命令 | 用途 |
| --- | --- |
| `yarn install --frozen-lockfile` | 安装依赖，生成编辑器和类型检查使用的工作区路径映射 |
| `yarn generate` | 同步所有启用全量导出的包入口。传入包名可以限定到该包及其工作区依赖 |
| `yarn dev` | 用工作区源码启动开发页面 |
| `yarn typecheck` / `yarn build` | 全仓类型检查 / 检查并构建所有发布包 |
| `yarn build @ako-dev/ako-element` | 只构建指定包及其工作区依赖，可以传入多个包名 |
| `yarn build --dry-run` | 查看构建顺序 |
| `yarn test` | 构建并运行工作区、发布包和 UI 回归测试 |
| `yarn release --dry-run` | 本地打包并验证待发布文件，打印发布顺序，也可以传入目标包名 |
| `yarn npmjs pack <目录>` | 将已构建的公开工作区打成 npmjs tarball，并生成有序的 `release.json` |

`ako-vue` 在自己的 `package.json` 中设置了 `"akoBuild": {"generateExports": true}`。根脚本递归扫描包内的 `src/` 和 `view/`，把 TypeScript 源文件（`.ts`、`.tsx`）的命名导出和以文件名命名的 Vue 视图写入包根的 `index.ts`。扫描时跳过 `index.ts`、`.d.ts` 和 `src/` 内部使用的 Vue 组件。开发服务运行期间增删或重命名公开文件后，可以运行 `yarn generate`，把入口变更和源码一起提交。安装依赖、启动开发服务、类型检查和构建时也会自动同步。

各适配器的 `index.ts` 通过 `export * from "@ako-dev/ako-vue"` 转出核心 API，并显式导出各自的 UI 和预置该 UI 的 `Ako`。新适配器可以沿用这个入口写法。

CNB 在 `master` 构建成功后执行 `yarn release`，目标是 `IceCream/npm` 制品库。发布沿运行时依赖、可选依赖和工作区内的 peer 依赖排序，构建还考虑开发依赖。

### GitHub Actions 发布到 npmjs

`publish-npm.yml` 在推送 `v*` 标签时发布，也可以在 Actions 的 **Publish to npmjs** 中手动运行。手动运行默认只打包，勾选 `publish` 才上传。版本取自各工作区的 `package.json`，公开发布使用 `latest` 标签，包括现有的 `-DEV` 版本。

构建 job 使用冻结的 Yarn 锁文件运行 `yarn test`，按工作区依赖顺序生成 `npmjs-packages-<运行次数>` 制品。每个 tarball 的包清单自动带上根 `package.json` 的仓库地址和该工作区的相对目录。发布 job 下载本次构建的制品，核对 SHA-512，通过 GitHub OIDC 逐包上传。同版本同内容会跳过，同版本不同内容会在上传前报错。部分发布成功后，可以在 Actions 重跑失败的 job。

**首次在 npm 创建包并授权**

1. 将 workflow 合入 GitHub 默认分支。手动运行一次，只打包，下载并解压制品。使用有权在 `@ako-dev` 下创建公开包的 npm 维护者账号，开启 2FA。本地暂存通过 `npm exec` 使用固定的 npm 11.21.3，首次使用时下载到 npm 缓存，并沿用维护者现有的 npm 登录配置。Node 23.11.0 搭配 npm 10 也可以直接运行下一步。
2. 对于首次创建的包，在项目根目录运行下面的命令。然后在 npmjs 的 **Staged Packages** 核对版本和标签，先批准核心包，再批准适配器。暂存中断时，先批准已提交的条目，再用同一份制品重试。[npm 首次暂存发布说明](https://github.blog/changelog/2026-10-02-npm-staged-publishing-now-supports-creating-new-packages/)

   ```sh
   npm login --registry=https://registry.npmjs.org
   yarn npmjs stage /path/to/unpacked-artifact
   ```

3. 准备好每个包的首个 **OIDC 新版本** 后，在该包的 **Settings → Trusted Publisher → GitHub Actions** 中填入以下值。每个新包各授权一次，六个包共用同一文件。也可以用新版 npm 的 `npm trust github` 批量设置。[npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) · [npm trust 命令](https://docs.npmjs.com/cli/v11/commands/npm-trust/)

   | npm 设置 | 值 |
   | --- | --- |
   | Organization or user | `AkoProject` |
   | Repository | `Frontend` |
   | Workflow filename | `publish-npm.yml` |
   | Environment | 留空 |
   | Allowed actions | 勾选 **Allow npm publish** |

   用 CLI 时，可以在解压后的制品目录一次遍历这些包，并在 npm 提示时完成 2FA。

   ```sh
   for name in $(node -p "require('./release.json').map(pkg => pkg.name).join(' ')"); do
       npm exec --yes --ignore-scripts --registry=https://registry.npmjs.org --package=npm@11.21.3 -- npm trust github "$name" --repo AkoProject/Frontend --file publish-npm.yml --allow-publish --yes --registry=https://registry.npmjs.org || break
   done
   ```

4. 在建立绑定后的 **2 天内**，推送版本标签或手动勾选 `publish`，让每个新绑定完成一次实际 OIDC 发布。第二步批准的版本已占用，重跑同版本只会跳过。若计划让 `0.0.1-DEV15` 本身走 OIDC，可先用一个更早的实际版本完成建包，再通过流水线发布 DEV15。常规发版只需更新有变更的包版本及相应仓内依赖，然后触发同一 workflow。GitHub 使用 job 的 `id-token: write` 获取短期凭据，无需配置 `NPM_TOKEN`。[npm 绑定验证时限](https://docs.npmjs.com/trusted-publishers/#managing-trusted-publisher-configurations)

### 增加适配器

在 `packages/*` 下添加一个目录，放入 npm 的 `package.json` 和公共入口 `index.ts`。清单声明包名、版本、运行时依赖、Vue peer 和对外的 npm 入口。CSS 可以跟随适配器放在 `style.css`。包名取自清单，与目录名可以不同。

安装依赖时会更新 TypeScript 路径，开发服务在启动时读取最新的源码别名。类型映射生成在 `node_modules/.cache/ako/workspaces.json`，浏览器端的编译选项统一写在根 `tsconfig.json`。

普通适配器沿用根构建约定。需要兼容特定浏览器全局名时，在该包清单的 `akoBuild` 中填写 `umdName` 或 `umdGlobals`。默认 UMD 名取包短名的驼峰形式。UMD 复用工作区全局变量及 Vue、Axios、Day.js，其余无全局名的第三方模块随用随打包。Element 还在自己的 `commonJsPaths` 中声明了官方 CommonJS 入口。

从旧入口迁移时，将 `@ako-dev/ako` 换为 `@ako-dev/ako-element`，将 `@ako-dev/ako/core` 换为 `@ako-dev/ako-vue`。原来的 `/element-plus` 和 `/ant-design-vue` 子入口分别对应两个适配包。只使用核心和自定义适配器时，显式引入 `@ako-dev/ako-vue/style.css`。

直接使用浏览器脚本时，先加载 Vue、Axios、Day.js 和核心包的 `dist/ako.umd.js`，再加载对应组件库的浏览器依赖和适配包的 `dist/ako.umd.js`。核心包的全局变量为 `akoVue`，五个适配包分别为 `ako`（Element）、`akoAntdv`、`akoNaive`、`akoTdesign` 和 `akoArco`。Naive UI、TDesign Vue Next 和 Arco Design Vue 的浏览器包分别提供 `naive`、`TDesign` 和 `ArcoVue`。通过 `<link>` 加载核心包的 `dist/style.css`、适配包的 `style.css` 以及组件库所需的样式。TDesign 使用 `tdesign-vue-next/dist/tdesign.css`，Arco 使用 `@arco-design/web-vue/dist/arco.css`。
