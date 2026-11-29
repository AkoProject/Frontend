import {
    Button, ConfigProvider, DatePicker, Form, FormItem, Input, Layout, Menu, message,
    Modal, Pagination, Popconfirm, Select, Spin, Table, TimePicker, Tooltip
} from "ant-design-vue";
import {CloseOutlined, LockOutlined, MenuOutlined, SearchOutlined, UserOutlined} from "@ant-design/icons-vue";
import zhCN from "ant-design-vue/es/locale/zh_CN";
import {Component, defineComponent, h, PropType, ref, Slots, watch} from "vue";
import dayjs from "dayjs";
import {AkoTableColumn, AkoUiProps, defineAkoUi} from "../src/ui/adapter.ts";
import type {MenuAble} from "../src/type/MenuAble.ts";
import type {MenuGroup} from "../src/type/MenuGroup.ts";
import {fieldRules, formRules} from "./rules.ts";
import "@ako-dev/ako/ant-design-vue.css";

const icons = {Menu: MenuOutlined, Search: SearchOutlined, Close: CloseOutlined, User: UserOutlined, Lock: LockOutlined}

function menuItem(item: MenuAble) {
    return {
        key: item.id, label: item.name, icon: () => item.icon,
        children: (item as MenuGroup).children?.map(menuItem)
    }
}

function input(props: AkoUiProps, slots: Slots) {
    const {modelValue, 'onUpdate:modelValue': update, clearable, showPassword, onClear, onChange, ...rest} = props
    const {append, ...otherSlots} = slots
    return h(showPassword ? Input.Password : Input, {
        ...rest, value: modelValue, allowClear: clearable, 'onUpdate:value': update,
        onChange: event => {
            if (event.type === 'click' && event.target.value === '') onClear?.()
            onChange?.(event)
        }
    }, {...otherSlots, addonAfter: append})
}

function button(props: AkoUiProps, slots: Slots) {
    const {type, link, icon, ...rest} = props
    const color = ['success', 'warning', 'info'].includes(type) ? 'ako-ant-' + type : undefined
    let buttonType: 'link' | 'text' | 'primary' | 'default' = 'default'
    if (link) buttonType = 'link'
    else if (type === 'text') buttonType = 'text'
    else if (type === 'primary' || type === 'danger' || color) buttonType = 'primary'

    const image = typeof icon === 'string' ? icons[icon.charAt(0).toUpperCase() + icon.slice(1)] : icon
    return h(Button, {...rest, class: [rest.class, color], type: buttonType, danger: type === 'danger'},
        image ? {...slots, icon: () => h(image)} : slots)
}

function picker(component: Component, props: AkoUiProps) {
    const {type, modelValue, valueFormat, clearable, 'onUpdate:modelValue': update, ...rest} = props
    const milliseconds = valueFormat === 'x'
    const value = milliseconds && modelValue != null && modelValue !== '' ? dayjs(Number(modelValue)) : modelValue
    return h(component, {
        ...rest, value: value === '' ? null : value, valueFormat: milliseconds ? undefined : valueFormat,
        allowClear: clearable, showTime: type === 'datetime',
        'onUpdate:value': v => update?.(milliseconds && v != null ? v.valueOf() : v)
    })
}

function columnLength(value?: string | number) {
    if (value == null) return undefined
    const length = String(value).trim()
    return /^\d+(\.\d+)?$/.test(length) ? length + 'px' : length
}

function showOverflowTitle(event: MouseEvent) {
    const cell = event.currentTarget as HTMLElement
    if (cell.scrollWidth > cell.clientWidth) cell.title = cell.textContent.trim()
    else cell.removeAttribute('title')
}

function tableColumn(col: AkoTableColumn) {
    const width = columnLength(col.width)
    const minWidth = columnLength(col.minWidth ?? col.width ?? (col.field ? 80 : undefined))
    const cellStyle = minWidth ? () => ({style: {minWidth}}) : undefined
    return {
        key: col.key, dataIndex: col.field, title: col.label,
        width, className: col.fixed && !col.field ? 'ako-ant-actions-cell' : undefined,
        customCell: cellStyle, customHeaderCell: cellStyle,
        fixed: col.fixed, sorter: col.sortable, ellipsis: col.overflowTooltip,
        customRender: col.cell || col.overflowTooltip ? ({record, index, text}) => {
            const content = col.cell ? col.cell({row: record, $index: index}) : text
            return col.overflowTooltip ? h('div', {class: 'ako-ant-cell-value', onMouseenter: showOverflowTitle}, content) : content
        } : undefined
    }
}

const AntTable = defineComponent({
    inheritAttrs: false,
    props: {
        data: {type: Array, required: true},
        columns: {type: Array as PropType<AkoTableColumn[]>, required: true},
        rowKey: {type: Function as PropType<(row: any) => string | number>, required: true}
    },
    emits: ['current-change', 'selection-change', 'sort-change'],
    setup(props, {attrs, emit}) {
        const current = ref<string | number>()
        const checked = ref<(string | number)[]>([])
        watch(() => props.data, () => {
            if (current.value != null) emit('current-change', null)
            if (checked.value.length) emit('selection-change', [])
            current.value = undefined
            checked.value = []
        })
        return () => {
            const {stripe, highlightCurrentRow, ...rest} = attrs
            const selection = props.columns.find(it => it.type === 'selection')
            const selectionWidth = columnLength(selection?.width)
            const columns = props.columns.filter(it => it !== selection).map(tableColumn)
            return h(Table, {
                size: 'small', tableLayout: 'auto', scroll: {x: '100%', y: '100%'},
                ...rest, class: [rest.class, 'ako-ant-table'], style: [rest.style, {'--ako-selection-width': selectionWidth}],
                dataSource: props.data, rowKey: props.rowKey,
                columns, pagination: false,
                rowSelection: selection ? {
                    selectedRowKeys: checked.value, columnWidth: selectionWidth,
                    onChange: (keys, rows) => {
                        checked.value = keys
                        emit('selection-change', rows)
                    }
                } : undefined,
                customRow: row => ({onClick: () => {
                    current.value = props.rowKey(row)
                    emit('current-change', row)
                }}),
                rowClassName: (row, index) => {
                    if (highlightCurrentRow && current.value === props.rowKey(row)) return 'ako-current-row'
                    return stripe && index % 2 ? 'ako-stripe-row' : ''
                },
                onChange: (_page, _filters, result) => {
                    const sorter = Array.isArray(result) ? result[0] : result
                    emit('sort-change', {
                        field: sorter?.field, order: sorter?.order === 'ascend' ? 'asc' : sorter?.order === 'descend' ? 'desc' : null
                    })
                }
            })
        }
    }
})

export const antDesignVueUi = defineAkoUi({
    icons,
    Provider: defineComponent({setup: (_, {slots}) => () => h(ConfigProvider, {locale: zhCN}, slots)}),
    Input: {render: input},
    Select: {render: ({modelValue, 'onUpdate:modelValue': update, clearable, ...props}) =>
        h(Select, {...props, value: modelValue, 'onUpdate:value': update, allowClear: clearable})},
    Button: {render: button},
    DatePicker: {render: props => picker(DatePicker, props)},
    TimePicker: {render: props => picker(TimePicker, props)},
    Form: {
        render: ({inline, labelWidth, labelPosition, rules, ...props}, slots) => h(Form, {
            ...props, rules: formRules(rules, 'validator'), layout: inline ? 'inline' : 'horizontal',
            class: [props.class, 'ako-ant-form'],
            style: [props.style, {'--ako-label-width': labelWidth === 'auto' ? undefined : columnLength(labelWidth)}],
            labelAlign: labelPosition, labelCol: labelWidth ? {style: {width: labelWidth}} : undefined
        }, slots),
        validate: form => form.validateFields(),
        fieldErrors: reason => !reason?.outOfDate && reason?.errorFields?.length
            ? Object.fromEntries(reason.errorFields.map(it => [Array.isArray(it.name) ? it.name.join('.') : it.name, it.errors]))
            : undefined
    },
    FormItem: {render: ({prop, rules, ...props}, slots) =>
        h(FormItem, {...props, name: prop, rules: fieldRules(rules, 'validator'), validateTrigger: ['blur', 'change']}, slots)},
    Table: {component: AntTable},
    Pagination: {render: props => {
        const {currentPage, pageSize, pageSizes, layout, 'onUpdate:currentPage': page, 'onUpdate:pageSize': size, ...rest} = props
        return h(Pagination, {
            ...rest, current: currentPage, pageSize, pageSizeOptions: pageSizes?.map(String),
            showSizeChanger: layout?.includes('sizes'), showTotal: layout?.includes('total') ? total => `共 ${total} 条` : undefined,
            'onUpdate:current': page, 'onUpdate:pageSize': size
        })
    }},
    Dialog: {render: ({open, showClose, onRequestClose, onAfterClose, ...props}, slots) => h(Modal, {
        ...props, class: [props.class, 'ako-ant-dialog'], open, closable: showClose,
        footer: null, onCancel: onRequestClose, afterClose: onAfterClose
    }, slots)},
    Popconfirm: {render: (props, slots) => h(Popconfirm, props, {default: slots.reference})},
    Tooltip: {render: ({content, ...props}, slots) => h(Tooltip, {...props, title: content}, slots)},
    Icon: {render: ({name, ...props}, slots) => h('span', props, name ? [h(icons[name])] : slots.default?.())},
    Menu: {render: ({items, active, onSelect}) => h(Menu, {
        mode: 'inline', theme: 'dark', selectedKeys: [active], items: items.map(menuItem), onClick: ({key}) => onSelect(key)
    })},
    Container: {render: (props, slots) => h(Layout, {...props, class: [props.class, 'ako-ant-layout'], hasSider: true}, slots)},
    Aside: {component: Layout.Sider},
    Main: {component: Layout.Content},
    Scrollbar: {render: (props, slots) => h('div', {...props, style: [{overflow: 'auto'}, props.style]}, slots.default?.())},
    Loading: {render: ({loading, ...props}, slots) => h(Spin, {...props, spinning: loading}, slots)},
    setupMessage() {
        const [api, renderHost] = message.useMessage()
        return {renderHost, message: {
            success: text => { api.success(text) },
            error: text => { api.error(text) }
        }}
    }
})
