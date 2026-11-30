import {
    Button, DatePicker, Input, InputPassword, Layout, LayoutContent, LayoutSider, Menu, MenuItem, Message, Modal,
    Pagination, Popconfirm, Scrollbar, Select, Spin, SubMenu, Textarea, TimePicker, Tooltip, type MessageReturn
} from "@arco-design/web-vue";
import {IconClose, IconLock, IconMenu, IconSearch, IconUser} from "@arco-design/web-vue/es/icon";
import {CSSProperties, getCurrentInstance, h, normalizeStyle, onBeforeUnmount} from "vue";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat.js";
import {defineAkoUi, type AkoUiProps, type MenuAble, type MenuGroup} from "@ako-dev/ako-vue";
import {arcoForm, arcoFormItem} from "./form.ts";
import {ArcoTable} from "./table.ts";
import "@arco-design/web-vue/dist/arco.css";
import "@ako-dev/ako-vue/style.css";
import "@ako-dev/ako-arco/style.css";

const icons = {Menu: IconMenu, Search: IconSearch, Close: IconClose, User: IconUser, Lock: IconLock}
dayjs.extend(customParseFormat)

function menuItem(item: MenuAble) {
    const children = (item as MenuGroup).children
    const icon = item.icon && (() => item.icon)
    return children ? h(SubMenu, {key: item.id}, {icon, title: () => item.name, default: () => children.map(menuItem)})
        : h(MenuItem, {key: item.id}, {icon, default: () => item.name})
}

function pickerValue(value: any, format?: string) {
    if (value == null || value === '') return undefined
    // Arco 将数字 0 作为空值，Date 可以保留 Unix 纪元和字符串形式的毫秒数。
    return format === 'x' ? new Date(Number(value)) : value
}

function timePicker(props: AkoUiProps) {
    const {modelValue, valueFormat, clearable, 'onUpdate:modelValue': update, onChange, ...rest} = props
    const value = pickerValue(modelValue, valueFormat)
    const formatted = valueFormat && valueFormat !== 'x'
    const dateValue = formatted && typeof value === 'string' ? dayjs(value, valueFormat).toDate() : value
    return h(TimePicker, {...rest, modelValue: dateValue, allowClear: clearable, format: rest.format ?? (formatted ? valueFormat : 'HH:mm:ss'),
        onChange: (_text: string, time: Date) => {
            let result: string | number | Date | null = null
            if (time) {
                const date = new Date(dateValue ?? time)
                date.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), 0)
                result = formatted ? dayjs(date).format(valueFormat) : valueFormat === 'x' ? date.getTime() : date
            }
            update?.(result)
            onChange?.(result)
        }})
}

export const arcoUi = defineAkoUi({
    icons,
    Input: {render: ({modelValue, type, clearable, showPassword, ...props}, slots) => {
        const bindings = {...props, modelValue: modelValue == null ? '' : String(modelValue), allowClear: clearable}
        if (type === 'textarea') return h(Textarea, bindings, slots)
        if (showPassword) return h(InputPassword, bindings, slots)
        return h(Input, {...bindings, type}, slots)
    }},
    Select: {render: ({clearable, ...props}) => h(Select, {...props, allowClear: clearable})},
    Button: {render: ({type, link, icon, ...props}, slots) => {
        const image = typeof icon === 'string' ? icons[icon.charAt(0).toUpperCase() + icon.slice(1)] : icon
        const status = ['success', 'warning', 'danger'].includes(type) ? type : undefined
        const buttonType = link || type === 'text' ? 'text' : type === 'primary' || status ? 'primary' : 'secondary'
        return h(Button, {...props, type: buttonType, status}, image ? {...slots, icon: () => h(image)} : slots)
    }},
    DatePicker: {render: ({modelValue, type, valueFormat, clearable, 'onUpdate:modelValue': update, ...props}) =>
        h(DatePicker, {...props, modelValue: pickerValue(modelValue, valueFormat), showTime: type === 'datetime', allowClear: clearable,
            valueFormat: valueFormat === 'x' ? 'timestamp' : valueFormat ?? 'Date', 'onUpdate:modelValue': value => update?.(value ?? null)})},
    TimePicker: {render: timePicker},
    Form: arcoForm,
    FormItem: arcoFormItem,
    Table: {render: table => h(ArcoTable, {table})},
    Pagination: {render: ({currentPage, pageSizes, layout, total, 'onUpdate:currentPage': page, ...props}) =>
        h(Pagination, {...props, total, current: currentPage, 'onUpdate:current': page, pageSizeOptions: pageSizes,
            showPageSize: layout?.includes('sizes'), showTotal: layout?.includes('total')})},
    Dialog: {render: ({open, title, style, showClose, onRequestClose, onAfterClose, ...props}, slots) => h(Modal, {
        ...props, role: 'dialog', 'aria-modal': true, 'aria-label': title, title, visible: open, closable: showClose ?? true,
        modalClass: 'ako-arco-dialog', modalStyle: normalizeStyle([style]) as CSSProperties, footer: false,
        'onUpdate:visible': visible => { if (!visible) onRequestClose() }, onClose: onAfterClose
    }, slots)},
    Popconfirm: {render: ({title, onConfirm, ...props}, slots) => h(Popconfirm, {...props, content: title, onOk: onConfirm}, {default: slots.reference})},
    Tooltip: {render: ({content, ...props}, slots) => h(Tooltip, {...props, content: String(content ?? '')}, slots)},
    Icon: {render: ({name, ...props}, slots) => icons[name] ? h(icons[name], props) : h('span', props, slots.default?.())},
    Menu: {render: ({items, active, onSelect}) => h(Menu, {theme: 'dark', selectedKeys: [active], onMenuItemClick: onSelect},
        () => items.map(menuItem))},
    Container: {render: (props, slots) => h(Layout, {...props, class: [props.class, 'ako-arco-layout'], hasSider: true}, slots)},
    Aside: {render: ({width, ...props}, slots) => h(LayoutSider, {...props, theme: 'dark',
        width: typeof width === 'number' ? width : undefined, style: [typeof width === 'string' && {width}, props.style]}, slots)},
    Main: {component: LayoutContent},
    Scrollbar: {render: ({class: outerClass, style: outerStyle, ...props}, slots) => h(Scrollbar, {...props, outerClass, outerStyle}, slots)},
    Loading: {component: Spin},
    setupMessage() {
        const context = getCurrentInstance().appContext
        const active = new Set<MessageReturn>()
        function show(type: 'success' | 'error', text: string) {
            const item = Message[type]({content: text, onClose: () => active.delete(item)}, context)
            active.add(item)
        }
        onBeforeUnmount(() => active.forEach(item => item.close()))
        return {message: {success: text => show('success', text), error: text => show('error', text)}}
    }
})
