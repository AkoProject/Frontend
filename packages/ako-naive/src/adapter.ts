import {
    dateZhCN, NButton, NConfigProvider, NDatePicker, NForm, NFormItem, NIcon, NInput, NInputGroup,
    NLayout, NLayoutContent, NLayoutSider, NMenu, NMessageProvider, NModal, NPagination, NPopconfirm,
    NScrollbar, NSelect, NSpin, NTimePicker, NTooltip, useMessage, zhCN
} from "naive-ui";
import {CloseOutline, LockClosedOutline, MenuOutline, PersonOutline, SearchOutline} from "@vicons/ionicons5";
import {Component, defineComponent, h, Slots} from "vue";
import {defineAkoUi, fieldRules, formRules, type AkoFieldErrors, type AkoUiProps, type MenuAble, type MenuGroup} from "@ako-dev/ako-vue";
import {NaiveTable} from "./table.ts";
import "@ako-dev/ako-vue/style.css";
import "@ako-dev/ako-naive/style.css";

const icons = {Menu: MenuOutline, Search: SearchOutline, Close: CloseOutline, User: PersonOutline, Lock: LockClosedOutline}

function menuItem(item: MenuAble) {
    return {key: item.id, label: item.name, icon: item.icon && (() => item.icon), children: (item as MenuGroup).children?.map(menuItem)}
}

function input(props: AkoUiProps, slots: Slots) {
    const {modelValue, 'onUpdate:modelValue': update, showPassword, style, class: className, ...rest} = props
    const {append, ...inputSlots} = slots
    const field = h(NInput, {
        ...rest, style: append ? undefined : style, class: append ? undefined : className,
        value: modelValue == null ? null : String(modelValue), 'onUpdate:value': update,
        type: showPassword ? 'password' : rest.type, showPasswordOn: showPassword ? 'click' : undefined
    }, inputSlots)
    return append ? h(NInputGroup, {style, class: className}, () => [field, append()]) : field
}

function picker(component: Component, props: AkoUiProps) {
    const {modelValue, 'onUpdate:modelValue': update, valueFormat, ...rest} = props
    if (valueFormat && valueFormat !== 'x') {
        const format = valueFormat.replace(/YYYY/g, 'yyyy').replace(/DD/g, 'dd')
        return h(component, {...rest, valueFormat: format, formattedValue: modelValue || null, 'onUpdate:formattedValue': update})
    }
    return h(component, {...rest, value: modelValue == null || modelValue === '' ? null : Number(modelValue),
        'onUpdate:value': value => update?.(value == null || valueFormat === 'x' ? value : new Date(value))})
}

export const naiveUi = defineAkoUi({
    icons,
    Provider: defineComponent({setup: (_, {slots}) => () => h(NConfigProvider, {abstract: true, locale: zhCN, dateLocale: dateZhCN},
        () => h(NMessageProvider, null, slots))}),
    Input: {render: input},
    Select: {render: ({modelValue, 'onUpdate:modelValue': update, ...props}) =>
        h(NSelect, {...props, value: modelValue ?? null, 'onUpdate:value': update})},
    Button: {render: ({type, link, icon, ...props}, slots) => {
        const image = typeof icon === 'string' ? icons[icon.charAt(0).toUpperCase() + icon.slice(1)] : icon
        return h(NButton, {...props, type: type === 'danger' ? 'error' : type === 'text' ? 'default' : type,
            text: link || type === 'text'}, image ? {...slots, icon: () => h(image)} : slots)
    }},
    DatePicker: {render: props => picker(NDatePicker, props)},
    TimePicker: {render: props => picker(NTimePicker, props)},
    Form: {
        render: ({labelPosition, rules, ...props}, slots) => h(NForm, {...props, class: [props.class, 'ako-naive-form'],
            labelPlacement: labelPosition === 'top' ? 'top' : 'left', labelAlign: labelPosition === 'left' ? 'left' : 'right',
            rules: formRules(rules)}, slots),
        validate: form => form.validate(),
        fieldErrors(reason) {
            if (!Array.isArray(reason) || !reason.length || !reason.every(Array.isArray)) return
            const fields: AkoFieldErrors = Object.create(null)
            for (const error of reason.flat()) (fields[error.field] ??= []).push(error.message)
            return fields
        }
    },
    FormItem: {render: ({prop, rules, ...props}, slots) =>
        h(NFormItem, {...props, path: prop, rule: fieldRules(rules)}, slots)},
    Table: {render: table => h(NaiveTable, {table})},
    Pagination: {render: ({currentPage, pageSize, pageSizes, layout, total,
        'onUpdate:currentPage': page, 'onUpdate:pageSize': size, ...props}) => h(NPagination, {
        ...props, page: currentPage, pageSize, pageSizes, itemCount: total, showSizePicker: layout?.includes('sizes'),
        'onUpdate:page': page, 'onUpdate:pageSize': size
    }, layout?.includes('total') ? {prefix: () => '共 ' + total + ' 条'} : {})},
    Dialog: {render: ({open, showClose, onRequestClose, onAfterClose, ...props}, slots) => h(NModal, {
        ...props, class: [props.class, 'ako-naive-dialog'], preset: 'card', show: open, closable: showClose ?? true,
        'onUpdate:show': visible => { if (!visible) onRequestClose() }, onAfterLeave: onAfterClose
    }, slots)},
    Popconfirm: {render: ({title, onConfirm, ...props}, slots) =>
        h(NPopconfirm, {...props, onPositiveClick: onConfirm}, {trigger: slots.reference, default: () => title})},
    Tooltip: {render: ({content, ...props}, slots) => h(NTooltip, props, {trigger: slots.default, default: () => String(content ?? '')})},
    Icon: {render: ({name, ...props}, slots) => h(NIcon, props, icons[name] ? () => h(icons[name]) : slots)},
    Menu: {render: ({items, active, onSelect}) =>
        h(NMenu, {inverted: true, options: items.map(menuItem), value: active, 'onUpdate:value': onSelect})},
    Container: {render: (props, slots) => h(NLayout, {...props, hasSider: true, class: [props.class, 'ako-naive-layout']}, slots)},
    Aside: {component: NLayoutSider},
    Main: {component: NLayoutContent},
    Scrollbar: {render: (props, slots) => h(NScrollbar, {...props, xScrollable: true}, slots)},
    Loading: {render: ({loading, ...props}, slots) => h(NSpin, {...props, show: loading}, slots)},
    setupMessage() { return {message: useMessage()} }
})
