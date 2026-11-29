# 组件库适配

每个 Ako 实例在安装时选择一套组件库。两种入口都可以引入 `@ako-dev/ako/style.css` 来使用框架布局样式。

面板尺寸、筛选区和按钮的排版由 Ako 的共用视图决定。切换适配器时沿用这些设置，字段宽度继续使用模型中的配置。

### Element Plus

项目安装 `element-plus` 和 `@element-plus/icons-vue` 后，可以继续从默认入口启动。

```ts
import {createApp} from "vue";
import {Ako, AkoBootView} from "@ako-dev/ako";
import "@ako-dev/ako/style.css";

createApp(AkoBootView).use(new Ako(), {baseUrl: "/api/ako/"}).mount("#app")
```

### Ant Design Vue

项目安装 `ant-design-vue` 和 `@ant-design/icons-vue`，从 `core` 入口引入 Ako。适配器会加载对应的控件样式。

```ts
import {createApp} from "vue";
import {Ako, AkoBootView} from "@ako-dev/ako/core";
import {antDesignVueUi} from "@ako-dev/ako/ant-design-vue";
import "@ako-dev/ako/style.css";

createApp(AkoBootView).use(new Ako(), {ui: antDesignVueUi}).mount("#app")
```

### 替换控件

用 `defineAkoUi` 注册符合 Ako 接口的 Vue 组件，或提供返回 VNode 的 `render` 函数。函数接收当前属性、事件监听器和 Vue 插槽。

```ts
import {h} from "vue";
import {defineAkoUi} from "@ako-dev/ako/core";
import {antDesignVueUi} from "@ako-dev/ako/ant-design-vue";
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
