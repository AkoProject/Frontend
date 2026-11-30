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

`ako-vue` 在自己的 `package.json` 中设置了 `"akoBuild": {"generateExports": true}`。根脚本递归扫描包内的 `src/` 和 `view/`，把 TypeScript 源文件（`.ts`、`.tsx`）的命名导出和以文件名命名的 Vue 视图写入包根的 `index.ts`。扫描时跳过 `index.ts`、`.d.ts` 和 `src/` 内部使用的 Vue 组件。开发服务运行期间增删或重命名公开文件后，可以运行 `yarn generate`，把入口变更和源码一起提交。安装依赖、启动开发服务、类型检查和构建时也会自动同步。

各适配器的 `index.ts` 通过 `export * from "@ako-dev/ako-vue"` 转出核心 API，并显式导出各自的 UI 和预置该 UI 的 `Ako`。新适配器可以沿用这个入口写法。

`master` 的 CI 构建成功后执行 `yarn release`。发布沿运行时依赖、可选依赖和工作区内的 peer 依赖排序，构建还考虑开发依赖。私有工作区可以提供构建工具。发布预演和实际发布使用同一份计划，已发布且校验一致的 tarball 会跳过。

### 增加适配器

在 `packages/*` 下添加一个目录，放入 npm 的 `package.json` 和公共入口 `index.ts`。清单声明包名、版本、运行时依赖、Vue peer 和对外的 npm 入口。CSS 可以跟随适配器放在 `style.css`。包名取自清单，与目录名可以不同。

安装依赖时会更新 TypeScript 路径，开发服务在启动时读取最新的源码别名。类型映射生成在 `node_modules/.cache/ako/workspaces.json`，浏览器端的编译选项统一写在根 `tsconfig.json`。

普通适配器沿用根构建约定。需要兼容特定浏览器全局名时，在该包清单的 `akoBuild` 中填写 `umdName` 或 `umdGlobals`。默认 UMD 名取包短名的驼峰形式。UMD 复用工作区全局变量及 Vue、Axios、Day.js，其余无全局名的第三方模块随用随打包。Element 还在自己的 `commonJsPaths` 中声明了官方 CommonJS 入口。

从旧入口迁移时，将 `@ako-dev/ako` 换为 `@ako-dev/ako-element`，将 `@ako-dev/ako/core` 换为 `@ako-dev/ako-vue`。原来的 `/element-plus` 和 `/ant-design-vue` 子入口分别对应两个适配包。只使用核心和自定义适配器时，显式引入 `@ako-dev/ako-vue/style.css`。

直接使用浏览器脚本时，先加载 Vue、Axios、Day.js 和核心包的 `dist/ako.umd.js`，再加载对应组件库的浏览器依赖和适配包的 `dist/ako.umd.js`。核心包的全局变量为 `akoVue`，五个适配包分别为 `ako`（Element）、`akoAntdv`、`akoNaive`、`akoTdesign` 和 `akoArco`。Naive UI、TDesign Vue Next 和 Arco Design Vue 的浏览器包分别提供 `naive`、`TDesign` 和 `ArcoVue`。通过 `<link>` 加载核心包的 `dist/style.css`、适配包的 `style.css` 以及组件库所需的样式。TDesign 使用 `tdesign-vue-next/dist/tdesign.css`，Arco 使用 `@arco-design/web-vue/dist/arco.css`。
