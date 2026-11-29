import ElementPlus, {
    ElAside, ElButton, ElContainer, ElDatePicker, ElDialog, ElForm, ElFormItem, ElIcon, ElInput,
    ElLoadingDirective, ElMain, ElMenu, ElMenuItem, ElMessage, ElOption, ElPagination, ElPopconfirm,
    ElScrollbar, ElSelect, ElSubMenu, ElTable, ElTableColumn, ElTimePicker, ElTooltip
} from "element-plus";
import * as icons from "@element-plus/icons-vue";
import zhCn from "element-plus/es/locale/lang/zh-cn.mjs";
import "element-plus/dist/index.css";
import "@ako-dev/ako/element-plus.css";
import {cloneVNode, Component, getCurrentInstance, h, withDirectives} from "vue";
import {defineAkoUi} from "../src/ui/adapter.ts";
import {fieldRules, formRules} from "./rules.ts";
import type {MenuGroup} from "../src/type/MenuGroup.ts";
import type {MenuAble} from "../src/type/MenuAble.ts";

function icon(name: string) {
    return icons[name] ?? icons[name.charAt(0).toUpperCase() + name.slice(1)]
}

function menuItem(item: MenuAble) {
    const children = (item as MenuGroup).children
    const title = () => [h(ElIcon, null, () => item.icon), h("span", {class: "menu-item-name"}, item.name)]
    if (children) return h(ElSubMenu, {index: item.id, key: item.id}, {title, default: () => children.map(menuItem)})
    return h(ElMenuItem, {index: item.id, key: item.id}, title)
}

export const elementPlusUi = defineAkoUi({
    icons,
    install(app, options) {
        app.use(ElementPlus, {locale: zhCn})
        if (options.registerElementIcon)
            for (const [name, component] of Object.entries(icons)) app.component(name, component)
    },
    Input: {component: ElInput},
    Button: {render: ({icon: name, ...props}, slots) =>
        h(ElButton, {...props, icon: typeof name === 'string' ? icon(name) : name}, slots)},
    Select: {render: ({options, ...props}) => h(ElSelect, props, () => options.map(it =>
        h(ElOption, {...it, key: it.value})))},
    DatePicker: {component: ElDatePicker},
    TimePicker: {component: ElTimePicker},
    Form: {
        render: ({rules, ...props}, slots) => h(ElForm, {...props, rules: formRules(rules)}, slots),
        validate: form => form.validate(),
        fieldErrors(reason) {
            if (!reason || typeof reason !== 'object' || reason instanceof Error) return
            const fields = Object.entries(reason)
            if (!fields.length || !fields.every(([, issues]) => Array.isArray(issues))) return
            return Object.fromEntries(fields.map(([field, issues]) => [field, (issues as Error[]).map(it => it.message)]))
        }
    },
    FormItem: {render: ({rules, ...props}, slots) => h(ElFormItem, {...props, rules: fieldRules(rules)}, slots)},
    Table: {render: ({columns, onSortChange, ...props}) => h(ElTable as Component, {
        ...props,
        onSortChange: ({prop, order}) => onSortChange({
            field: prop, order: order === 'ascending' ? 'asc' : order === 'descending' ? 'desc' : null
        })
    }, () => columns.map(col => h(ElTableColumn, {
        key: col.key, type: col.type ?? 'default', prop: col.field, label: col.label,
        width: col.width, minWidth: col.minWidth, fixed: col.fixed,
        sortable: col.sortable ? 'custom' : false, showOverflowTooltip: col.overflowTooltip
    }, col.cell ? {default: col.cell} : {})))},
    Pagination: {component: ElPagination},
    Dialog: {render: ({open, onRequestClose, onAfterClose, ...props}, slots) => h(ElDialog, {
        ...props, modelValue: open, appendToBody: true, onClose: onRequestClose, onClosed: onAfterClose
    }, slots)},
    Popconfirm: {component: ElPopconfirm},
    Tooltip: {component: ElTooltip},
    Icon: {render: ({name, ...props}, slots) => h(ElIcon, props, name ? () => h(icon(name)) : slots)},
    Menu: {render: ({items, active, onSelect}) => h(ElMenu, {
        defaultActive: active, onSelect, backgroundColor: 'transparent', style: {borderRight: 'none'}
    }, () => items.map(menuItem))},
    Container: {component: ElContainer},
    Aside: {component: ElAside},
    Main: {component: ElMain},
    Scrollbar: {component: ElScrollbar},
    Loading: {render: ({loading, ...props}, slots) => {
        const child = slots.default?.()[0]
        return withDirectives(child ? cloneVNode(child, props) : h('div', props), [[ElLoadingDirective, loading]])
    }},
    setupMessage() {
        const context = getCurrentInstance().appContext
        return {message: {
            success: text => { ElMessage.success(text, context) },
            error: text => { ElMessage.error(text, context) }
        }}
    }
})
