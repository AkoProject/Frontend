import {
    Aside, Button, Content, DatePicker, Dialog, Form, FormItem, Input, InputGroup, Layout, Loading, Menu,
    MenuItem, Message, Pagination, Popconfirm, Select, Submenu, TimePicker, Tooltip, type DialogProps, type FormRule
} from "tdesign-vue-next";
import {CloseIcon, LockOnIcon, MenuIcon, SearchIcon, UserIcon} from "tdesign-icons-vue-next";
import {h, normalizeStyle, ref, Slots, Teleport} from "vue";
import dayjs from "dayjs";
import {defineAkoUi, type AkoFieldRule, type AkoUiProps, type MenuAble, type MenuGroup} from "@ako-dev/ako-vue";
import {TDesignTable} from "./table.ts";
import "tdesign-vue-next/dist/tdesign.css";
import "@ako-dev/ako-vue/style.css";
import "@ako-dev/ako-tdesign/style.css";

const icons = {Menu: MenuIcon, Search: SearchIcon, Close: CloseIcon, User: UserIcon, Lock: LockOnIcon}

function menuItem(item: MenuAble) {
    const children = (item as MenuGroup).children
    const props = {key: item.id, value: item.id}
    const icon = item.icon && (() => item.icon)
    return children ? h(Submenu, {...props, title: item.name}, {icon, default: () => children.map(menuItem)})
        : h(MenuItem, props, {icon, default: () => item.name})
}

function input(props: AkoUiProps, slots: Slots) {
    const {modelValue, 'onUpdate:modelValue': update, showPassword, style, class: className, ...rest} = props
    const {prefix, append, ...inputSlots} = slots
    const field = h(Input, {...rest, style: append ? undefined : style, class: append ? undefined : className,
        type: showPassword ? 'password' : rest.type, value: modelValue ?? '', 'onUpdate:value': update}, {...inputSlots, prefixIcon: prefix})
    return append ? h(InputGroup, {style, class: [className, 'ako-tdesign-input-group']}, () => [field, append()]) : field
}

function rulesFor(rules?: AkoFieldRule | AkoFieldRule[]): FormRule[] | undefined {
    if (!rules) return
    return (Array.isArray(rules) ? rules : [rules]).flatMap(rule => {
        const {check, trigger, message, ...constraints} = rule
        // TDesign 每条规则只执行一个约束，Ako 的同一条规则可以同时声明上下限。
        const nativeRules: FormRule[] = Object.entries(constraints).filter(([, value]) => value != null)
            .map(([key, value]) => ({[key]: value, trigger, message}))
        if (check) nativeRules.push({trigger, validator: async value => {
            try {
                await check(value)
                return true
            } catch (reason) {
                return {result: false, message: typeof reason?.message === 'string' ? reason.message : String(reason)}
            }
        }})
        return nativeRules
    })
}

function timePicker(props: AkoUiProps) {
    const {modelValue, valueFormat, 'onUpdate:modelValue': update, ...rest} = props
    const date = modelValue == null || modelValue === '' ? dayjs() : dayjs(valueFormat === 'x' ? Number(modelValue) : modelValue)
    const formatted = valueFormat && valueFormat !== 'x'
    const value = modelValue == null || modelValue === '' ? '' : formatted ? modelValue : date.format('HH:mm:ss')
    return h(TimePicker, {...rest, value, format: formatted ? valueFormat : 'HH:mm:ss',
        'onUpdate:value': time => {
            if (!time || formatted) return update?.(time || null)
            const [hour, minute, second] = time.split(':').map(Number)
            const result = date.hour(hour).minute(minute).second(second ?? 0).millisecond(0)
            update?.(valueFormat === 'x' ? result.valueOf() : result.toDate())
        }})
}

export const tdesignUi = defineAkoUi({
    icons,
    Input: {render: input},
    Select: {render: ({modelValue, 'onUpdate:modelValue': update, ...props}) =>
        h(Select, {...props, value: modelValue, 'onUpdate:value': update})},
    Button: {render: ({type, link, icon, ...props}, slots) => {
        const image = typeof icon === 'string' ? icons[icon.charAt(0).toUpperCase() + icon.slice(1)] : icon
        const theme = ['primary', 'danger', 'warning', 'success'].includes(type) ? type : 'default'
        return h(Button, {...props, theme, variant: link || type === 'text' ? 'text' : 'base'},
            image ? {...slots, icon: () => h(image)} : slots)
    }},
    DatePicker: {render: ({type, modelValue, valueFormat, 'onUpdate:modelValue': update, ...props}) => {
        const value = valueFormat === 'x' && modelValue != null && modelValue !== '' ? Number(modelValue) : modelValue
        return h(DatePicker, {...props, value, enableTimePicker: type === 'datetime',
            valueType: valueFormat === 'x' ? 'time-stamp' : valueFormat ?? 'Date',
            'onUpdate:value': value => update?.(value === '' ? null : value)})
    }},
    TimePicker: {render: timePicker},
    Form: {
        render: ({model, inline, labelPosition, rules, ...props}, slots) => h(Form, {
            ...props, class: [props.class, 'ako-tdesign-form'], data: model ?? {}, layout: inline ? 'inline' : 'vertical',
            labelAlign: labelPosition, rules: rules && Object.fromEntries(Object.keys(rules).map(key => [key, rulesFor(rules[key])]))
        }, slots),
        async validate(form) {
            const result = await form.validate()
            if (result === true) return true
            throw result
        },
        fieldErrors(reason) {
            if (!reason || typeof reason !== 'object' || reason instanceof Error) return
            const fields = Object.entries(reason)
            if (!fields.length || !fields.every(([, issues]) => Array.isArray(issues))) return
            return Object.fromEntries(fields.map(([name, issues]) => [name, (issues as {result: boolean, message?: string}[])
                .filter(it => !it.result).map(it => it.message ?? name + '校验失败')]))
        }
    },
    FormItem: {render: ({prop, rules, ...props}, slots) => h(FormItem, {...props, name: prop, rules: rulesFor(rules)}, slots)},
    Table: {render: table => h(TDesignTable, {table})},
    Pagination: {render: ({currentPage, pageSize, pageSizes, layout, 'onUpdate:currentPage': page, 'onUpdate:pageSize': size, ...props}) =>
        h(Pagination, {...props, class: [props.class, 'ako-tdesign-pagination'], current: currentPage, pageSize, pageSizeOptions: pageSizes,
            totalContent: layout?.includes('total'), showPageSize: layout?.includes('sizes'), onChange: info => {
                if (info.current !== currentPage) page?.(info.current)
                if (info.pageSize !== pageSize) size?.(info.pageSize)
            }})},
    Dialog: {render: ({open, title, style, showClose, onRequestClose, onAfterClose, ...props}, slots) => h(Dialog, {
        ...props, role: 'dialog', 'aria-modal': true, 'aria-label': title, header: title, visible: open, closeBtn: showClose ?? true,
        dialogClassName: 'ako-tdesign-dialog', dialogStyle: normalizeStyle([style]) as DialogProps['dialogStyle'], footer: false,
        onClose: onRequestClose, onClosed: onAfterClose
    }, slots)},
    Popconfirm: {render: ({title, ...props}, slots) => h(Popconfirm, {...props, content: title}, {default: slots.reference})},
    Tooltip: {render: ({content, ...props}, slots) => h(Tooltip, {...props, content: String(content ?? '')}, slots)},
    Icon: {render: ({name, ...props}, slots) => icons[name] ? h(icons[name], props) : h('span', props, slots.default?.())},
    Menu: {render: ({items, active, onSelect}) => h(Menu, {value: active, theme: 'dark', width: '100%', onChange: onSelect},
        () => items.map(menuItem))},
    Container: {render: (props, slots) => h(Layout, {...props, class: [props.class, 'ako-tdesign-layout'], direction: 'horizontal'}, slots)},
    Aside: {component: Aside},
    Main: {component: Content},
    Scrollbar: {render: (props, slots) => h('div', {...props, style: [{overflow: 'auto'}, props.style]}, slots.default?.())},
    Loading: {render: ({loading, ...props}, slots) => h(Loading, {...props, loading}, slots)},
    setupMessage() {
        const items = ref<{id: number, theme: 'success' | 'error', content: string}[]>([])
        let nextId = 0
        function show(theme: 'success' | 'error', content: string) {
            items.value.push({id: ++nextId, theme, content})
        }
        return {
            message: {success: text => show('success', text), error: text => show('error', text)},
            renderHost: () => h(Teleport, {to: 'body'}, [
                h('div', {class: 't-message__list ako-tdesign-messages', 'aria-live': 'polite'}, items.value.map(item =>
                    h(Message, {key: item.id, theme: item.theme, content: item.content,
                        onClose: () => { items.value = items.value.filter(it => it.id !== item.id) }})))
            ])
        }
    }
})
