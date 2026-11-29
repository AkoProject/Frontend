<script lang="ts">
import {cloneVNode, defineComponent, h, inject, onBeforeUnmount, onMounted} from "vue";
import {AkoDialogsSymbol, DialogEntry} from "../../src/fun/dialog.ts";
import {AkoUiSymbol} from "../../src/ui/adapter.ts";
import {AkoCustomComponentDialog} from "../../src/ui/components.ts";

const DialogHost = defineComponent({
    setup() {
        const ui = inject(AkoUiSymbol)
        const dialogs = inject(AkoDialogsSymbol)
        const {message, renderHost} = ui.adapter.setupMessage()
        onMounted(() => ui.bind(message))
        onBeforeUnmount(() => ui.unbind(message))

        function renderEntry(it: DialogEntry) {
            return h(AkoCustomComponentDialog, {
                key: it.id, open: it.showRef, title: it.title, style: it.style, showClose: it.showClose,
                onVnodeMounted: () => dialogs.mount(it.id),
                onVnodeUnmounted: () => dialogs.unmount(it),
                onRequestClose: it.close,
                onAfterClose: () => dialogs.remove(it.id)
            }, {default: () => cloneVNode(typeof it.content === 'function' ? it.content() : it.content, {
                onClose: it.close,
                onTitle: (title: string) => it.title = title
            })})
        }
        return () => [renderHost?.(), ...dialogs.list.value.map(renderEntry)]
    }
})

export default defineComponent({
    name: "DialogManager",
    setup() {
        const ui = inject(AkoUiSymbol)
        const id = Symbol()
        ui.hosts.push(id)
        onBeforeUnmount(() => ui.hosts.splice(ui.hosts.indexOf(id), 1))
        return () => ui.hosts[0] === id ? h(DialogHost) : null
    }
})
</script>
