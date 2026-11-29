import {App, Component, InjectionKey, shallowReactive, Slots, VNode, VNodeChild} from "vue";
import type {AkoOptions} from "../type/AkoOptions.ts";
import type {DialogOption} from "../fun/dialog.ts";

export type AkoUiProps = Record<string, any>
export type AkoUiComponent<P = AkoUiProps> =
    { component: Component } | { render: (props: P, slots: Slots) => VNode }

export interface AkoTableColumn {
    key: string | number
    type?: 'selection'
    field?: string
    label?: string
    width?: string | number
    minWidth?: string | number
    fixed?: 'left' | 'right'
    sortable: boolean
    overflowTooltip: boolean
    cell?: (scope: { row: any, $index: number }) => VNodeChild
}

export interface AkoTableProps extends AkoUiProps {
    data: any[]
    rowKey: (row: any) => string | number
    columns: AkoTableColumn[]
    onCurrentChange: (row: any) => void
    onSelectionChange: (rows: any[]) => void
    onSortChange: (change: AkoSortChange) => void
}

export interface AkoSortChange {
    field: string
    order: 'asc' | 'desc' | null
}

export interface AkoDialogProps extends AkoUiProps, Omit<DialogOption, 'content'> {
    open: boolean
    onRequestClose: () => void
    onAfterClose: () => void
}

export type AkoFieldErrors = Record<string, string[]>
export type AkoValidateCallback = (valid: boolean, fields?: AkoFieldErrors) => void | Promise<void>
export interface AkoFormHandle {
    validate(): Promise<true>
    validate(callback: AkoValidateCallback): Promise<boolean>
}

export class AkoValidationError extends Error {
    constructor(readonly fields: AkoFieldErrors) {
        super("表单校验失败")
        this.name = "AkoValidationError"
    }
}

export interface AkoMessage {
    success(text: string): void
    error(text: string): void
}

export interface AkoUiAdapter {
    Input: AkoUiComponent
    Select: AkoUiComponent
    Button: AkoUiComponent
    DatePicker: AkoUiComponent
    TimePicker: AkoUiComponent
    Form: AkoUiComponent & {
        validate: (form: any) => Promise<unknown>
        fieldErrors: (reason: any) => AkoFieldErrors | undefined
    }
    FormItem: AkoUiComponent
    Table: AkoUiComponent<AkoTableProps>
    Pagination: AkoUiComponent
    Dialog: AkoUiComponent<AkoDialogProps>
    Popconfirm: AkoUiComponent
    Tooltip: AkoUiComponent
    Icon: AkoUiComponent
    Menu: AkoUiComponent
    Container: AkoUiComponent
    Aside: AkoUiComponent
    Main: AkoUiComponent
    Scrollbar: AkoUiComponent
    Loading: AkoUiComponent
    Provider?: Component
    icons?: Record<string, Component>
    install?: (app: App, options: AkoOptions) => void
    setupMessage: () => { message: AkoMessage, renderHost?: () => VNodeChild }
}

export function defineAkoUi(adapter: AkoUiAdapter): AkoUiAdapter {
    return adapter
}

export const AkoUiSymbol = Symbol("AkoUi") as InjectionKey<AkoUi>

export class AkoUi {
    readonly hosts = shallowReactive<symbol[]>([])
    private service?: AkoMessage
    private pending: { type: keyof AkoMessage, text: string }[] = []
    readonly message: AkoMessage = {
        success: text => this.send("success", text),
        error: text => this.send("error", text)
    }

    constructor(readonly adapter: AkoUiAdapter) {}

    private send(type: keyof AkoMessage, text: string) {
        if (this.service) this.service[type](text)
        else this.pending.push({type, text})
    }

    bind(message: AkoMessage) {
        this.service = message
        this.pending.splice(0).forEach(it => message[it.type](it.text))
    }

    unbind(message: AkoMessage) {
        if (this.service === message) this.service = undefined
    }
}
