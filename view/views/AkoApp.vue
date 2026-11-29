<template>
    <ako-ui-host>
        <slot v-if="$slots.default"/>
        <ako-boot-view v-else/>
    </ako-ui-host>
</template>

<script setup lang="ts">
import AkoUiHost from "../components/AkoUiHost.vue";
import {Ako, AkoApiSymbol, AkoOptionsSymbol, AkoSymbol} from "../../src/ako.ts";
import {AkoUiSymbol} from "../../src/ui/adapter.ts";
import {AkoDialogsSymbol} from "../../src/fun/dialog.ts";
import {provide} from "vue";
import AkoBootView from "./AkoBootView.vue";

const {ako} = defineProps<{ ako: Ako }>()
provide(AkoSymbol, ako)
provide(AkoUiSymbol, ako.ui)
provide(AkoDialogsSymbol, ako.dialogs)
provide(AkoOptionsSymbol, ako.options)
provide(AkoApiSymbol, ako.api)
</script>