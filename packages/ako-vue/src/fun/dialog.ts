import {App, computed, CSSProperties, hasInjectionContext, inject, InjectionKey, ref, Ref, shallowRef, VNode} from "vue";

export interface DialogOption {
    content: VNode | (() => VNode)
    style?: string | CSSProperties
    title?: string
    showClose?: boolean
}

export interface Dialog {
    close: () => void
}

export interface DialogEntry extends Dialog, DialogOption {
    id: number
    showRef: boolean
}

export class AkoDialogs {
    readonly list: Ref<DialogEntry[]> = ref([])
    private nextId = 0
    private mounted = new Set<number>()

    open(options: DialogOption): Dialog {
        const id = ++this.nextId
        const close = () => {
            const entry = this.list.value.find(it => it.id === id)
            if (!entry) return
            if (this.mounted.has(id)) entry.showRef = false
            else this.remove(id)
        }
        this.list.value.push({...options, id, showRef: true, close})
        return {close}
    }

    mount(id: number) {
        this.mounted.add(id)
    }

    unmount(entry: DialogEntry) {
        this.mounted.delete(entry.id)
        if (!entry.showRef) this.remove(entry.id)
    }

    remove(id: number) {
        this.mounted.delete(id)
        const index = this.list.value.findIndex(it => it.id === id)
        if (index >= 0) this.list.value.splice(index, 1)
    }

    clear() {
        this.mounted.clear()
        this.list.value = []
    }
}

export const AkoDialogsSymbol = Symbol("AkoDialogs") as InjectionKey<AkoDialogs>
const legacy = new AkoDialogs()
const active = shallowRef<AkoDialogs[]>([])

export function attachDialogs(app: App): AkoDialogs {
    const dialogs = active.value.length ? new AkoDialogs() : legacy
    active.value = [...active.value, dialogs]
    app.onUnmount(() => {
        dialogs.clear()
        active.value = active.value.filter(it => it !== dialogs)
    })
    return dialogs
}

function defaultDialogs() {
    if (active.value.length > 1) throw new Error("多个 Ako 实例同时运行时，请使用对应实例的 ako.dialog()")
    return active.value[0] ?? legacy
}

export const dialogList: Ref<DialogEntry[]> = computed({
    get: () => defaultDialogs().list.value,
    set: value => defaultDialogs().list.value = value
})

export function dialog(options: DialogOption): Dialog {
    const owner = hasInjectionContext() ? inject(AkoDialogsSymbol, null) : null
    return (owner ?? defaultDialogs()).open(options)
}
