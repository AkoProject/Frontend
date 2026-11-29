# 组件库适配

`@ako-dev/ako-vue` 提供 Ako 核心、共用视图和组件库接口。Element Plus 和 Ant Design Vue 各有一个工作区包，应用安装使用的适配包和 Vue 3 即可。适配包会引入核心、对应的组件库、图标和样式。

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

### 替换控件

适配包也导出 `elementPlusUi` 或 `antDesignVueUi`，可以通过 `AkoOptions.ui` 给每个实例选择实现。用 `defineAkoUi` 注册符合 Ako 接口的 Vue 组件，或提供返回 VNode 的 `render` 函数。函数接收当前属性、事件监听器和 Vue 插槽。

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
- 业务函数通过 `ako.ui.message.success(text)` 和 `ako.ui.message.error(text)` 显示提示。自定义适配器的 `setupMessage()` 可以同时返回消息宿主的 `renderHost`。
- `ako.dialog({title, content})` 接受 VNode 或 VNode 创建函数，返回带 `close()` 的句柄。弹窗内容可以发出 `title` 和 `close` 事件。单实例项目也可以继续调用导出的 `dialog()`。

嵌入自己的根组件时，用 `<AkoApp :ako="ako">` 包住页面插槽，或在已安装插件的应用中使用 `<AkoUiHost>`。宿主向子组件提供当前组件库的上下文，并承载消息和弹窗。

### 工作区开发

在仓库根目录运行 `yarn install --frozen-lockfile` 后，`yarn dev` 启动开发页面，`yarn build` 构建三个包，`yarn test` 构建并运行回归测试。单包可以用 `yarn workspace @ako-dev/ako-element build` 这样的命令构建，产物位于各包自己的 `dist/`。

从旧入口迁移时，将 `@ako-dev/ako` 换为 `@ako-dev/ako-element`，将 `@ako-dev/ako/core` 换为 `@ako-dev/ako-vue`。原来的 `/element-plus` 和 `/ant-design-vue` 子入口分别对应两个适配包。只使用核心和自定义适配器时，显式引入 `@ako-dev/ako-vue/style.css`。

直接使用浏览器脚本时，先加载 Vue、Axios、Day.js 和核心包的 `dist/ako.umd.js`，再加载对应组件库的浏览器依赖和适配包的 `dist/ako.umd.js`。三个包的全局变量分别为 `akoVue`、`ako`（Element）和 `akoAntdv`。通过 `<link>` 加载核心包的 `dist/style.css`、适配包的 `style.css` 以及组件库所需的样式。
