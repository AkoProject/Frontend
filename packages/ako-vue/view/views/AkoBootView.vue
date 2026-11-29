<template>
    <ako-ui-host>
        <AkoCustomComponentLoading v-if="!view" class="hFull" :loading="true"/>
        <component v-else :is="view" @loginSuccess="view = AkoMainView"/>
    </ako-ui-host>
</template>

<script setup lang="ts">
import {AkoCustomComponentLoading} from "../../src/ui/components.ts";
import AkoUiHost from "../components/AkoUiHost.vue";
import {inject, onMounted, shallowRef} from "vue";
import {AkoApiSymbol, AkoSymbol} from "../../src/ako.ts";
import AkoMainView from "./AkoMainView.vue";
import AkoAuthView from "./AkoAuthView.vue";

const view = shallowRef()
const api = inject(AkoApiSymbol)
const ako = inject(AkoSymbol)
onMounted(async () =>{
    const isAuth = await api.auth.isAuth()
    if (isAuth) await ako.options.loginCallback()
    view.value =  isAuth? AkoMainView : AkoAuthView
})
</script>

<style scoped>

</style>