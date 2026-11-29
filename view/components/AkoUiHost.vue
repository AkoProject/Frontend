<script lang="ts">
import {defineComponent, Fragment, h, inject, provide} from "vue";
import {AkoUiSymbol} from "../../src/ui/adapter.ts";
import DialogManager from "../views/DialogManager.vue";

const hostKey = Symbol("AkoUiHost")

export default defineComponent({
    name: "AkoUiHost",
    setup(_, {slots}) {
        const ui = inject(AkoUiSymbol)
        const parent = inject(hostKey, null)
        provide(hostKey, ui)
        if (parent === ui) return () => slots.default?.()

        const content = () => [h(DialogManager), ...(slots.default?.() ?? [])]
        const provider = ui.adapter.Provider
        return () => provider ? h(provider, null, {default: content}) : h(Fragment, content())
    }
})
</script>
