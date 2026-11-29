import {camelize, defineComponent, Fragment, h, inject, isVNode, shallowRef, Slots, VNode} from "vue";
import {AkoFormHandle, AkoSortChange, AkoTableColumn, AkoUiAdapter, AkoUiComponent, AkoUiProps, AkoUiSymbol, AkoValidateCallback, AkoValidationError} from "./adapter.ts";

function render<P extends AkoUiProps>(entry: AkoUiComponent<P>, props: P, slots: Slots) {
    return 'component' in entry ? h(entry.component, props, slots) : entry.render(props, slots)
}

const flags = new Set(["clearable", "disabled", "showPassword", "loading", "link", "inline", "stripe", "highlightCurrentRow"])

function bindings(attrs: AkoUiProps): AkoUiProps {
    const props: AkoUiProps = {}
    for (const [key, value] of Object.entries(attrs)) {
        const name = key.startsWith("aria-") || key.startsWith("data-") ? key : camelize(key)
        props[name] = value === '' && flags.has(name) ? true : value
    }
    return props
}

// 未声明的属性由代理一次性转发，具名插槽保留在原组件的渲染作用域中。
type SimpleComponent = Exclude<keyof AkoUiAdapter, 'install' | 'setupMessage' | 'icons' | 'Provider' | 'Table' | 'Form' | 'Select' | 'Dialog'>

function component(name: SimpleComponent) {
    return defineComponent({
        name: "AkoCustomComponent" + name,
        inheritAttrs: false,
        setup(_, {attrs, slots}) {
            const entry = inject(AkoUiSymbol).adapter[name]
            return () => render(entry, bindings(attrs), slots)
        }
    })
}

export const AkoCustomComponentInput = component("Input")
export const AkoCustomComponentButton = component("Button")
export const AkoCustomComponentFormItem = component("FormItem")
export const AkoCustomComponentPagination = component("Pagination")
export const AkoCustomComponentDatePicker = component("DatePicker")
export const AkoCustomComponentTimePicker = component("TimePicker")
export const AkoCustomComponentPopconfirm = component("Popconfirm")
export const AkoCustomComponentTooltip = component("Tooltip")
export const AkoCustomComponentIcon = component("Icon")
export const AkoCustomComponentMenu = component("Menu")
export const AkoCustomComponentContainer = component("Container")
export const AkoCustomComponentAside = component("Aside")
export const AkoCustomComponentMain = component("Main")
export const AkoCustomComponentScrollbar = component("Scrollbar")
export const AkoCustomComponentLoading = component("Loading")

export const AkoCustomComponentDialog = defineComponent({
    name: "AkoCustomComponentDialog",
    inheritAttrs: false,
    props: {open: Boolean, title: String, showClose: {type: Boolean, default: undefined}},
    emits: ['request-close', 'after-close'],
    setup(props, {attrs, slots, emit}) {
        const entry = inject(AkoUiSymbol).adapter.Dialog
        return () => render(entry, {
            ...attrs, ...props,
            onRequestClose: () => emit('request-close'),
            onAfterClose: () => emit('after-close')
        }, slots)
    }
})

const formComponent = defineComponent({
    name: "AkoCustomComponentForm",
    inheritAttrs: false,
    setup(_, {attrs, slots, expose}) {
        const entry = inject(AkoUiSymbol).adapter.Form
        const form = shallowRef()
        async function validate(callback?: AkoValidateCallback) {
            try {
                if (await entry.validate(form.value) === false) throw new AkoValidationError({})
            } catch (reason) {
                const fields = reason instanceof AkoValidationError ? reason.fields : entry.fieldErrors(reason)
                if (!fields) throw reason
                if (!callback) throw new AkoValidationError(fields)
                await callback(false, fields)
                return false
            }
            await callback?.(true)
            return true
        }
        expose({validate})
        return () => render(entry, {...bindings(attrs), ref: form}, slots)
    }
})

export const AkoCustomComponentForm = formComponent as typeof formComponent & (new () => AkoFormHandle)

export const AkoCustomComponentOption = defineComponent({name: "AkoCustomComponentOption", render: () => null})
export const AkoCustomComponentTableColumn = defineComponent({name: "AkoCustomComponentTableColumn", render: () => null})

function declarations(nodes: VNode[], type: typeof AkoCustomComponentOption): VNode[] {
    return nodes.flatMap(node => {
        if (!isVNode(node)) return []
        if (node.type === Fragment && Array.isArray(node.children)) return declarations(node.children as VNode[], type)
        return node.type === type ? [node] : []
    })
}

export const AkoCustomComponentSelect = defineComponent({
    name: "AkoCustomComponentSelect",
    inheritAttrs: false,
    setup(_, {attrs, slots}) {
        const entry = inject(AkoUiSymbol).adapter.Select
        return () => {
            const options = declarations(slots.default?.() ?? [], AkoCustomComponentOption).map(it => it.props)
            return render(entry, {...bindings(attrs), options}, {})
        }
    }
})

function columnOf(node: VNode, index: number): AkoTableColumn {
    const props = node.props ?? {}
    const tooltip = props.showOverflowTooltip ?? props['show-overflow-tooltip']
    return {
        key: typeof node.key === 'symbol' ? String(node.key) : node.key ?? props.prop ?? index,
        type: props.type, field: props.prop, label: props.label,
        width: props.width, minWidth: props.minWidth ?? props['min-width'], fixed: props.fixed,
        sortable: props.sortable === 'custom' || props.sortable === true,
        overflowTooltip: tooltip === '' || tooltip === true,
        cell: (node.children as Slots)?.default
    }
}

export const AkoCustomComponentTable = defineComponent({
    name: "AkoCustomComponentTable",
    inheritAttrs: false,
    props: {
        data: {type: Array, required: true},
        rowKey: {type: [String, Function], default: 'id'}
    },
    emits: ['current-change', 'selection-change', 'sort-change'],
    setup(props, {attrs, slots, emit}) {
        const entry = inject(AkoUiSymbol).adapter.Table
        let sortedField: string
        function sort(change: AkoSortChange) {
            const field = change.field || sortedField
            sortedField = change.order ? field : undefined
            if (field) emit('sort-change', {field, order: change.order})
        }
        return () => render(entry, {
            ...bindings(attrs), data: props.data,
            rowKey: row => typeof props.rowKey == 'function' ? props.rowKey(row) : row[props.rowKey],
            columns: declarations(slots.default?.() ?? [], AkoCustomComponentTableColumn).map(columnOf),
            onCurrentChange: row => emit('current-change', row ?? null),
            onSelectionChange: rows => emit('selection-change', rows),
            onSortChange: sort
        }, {})
    }
})
