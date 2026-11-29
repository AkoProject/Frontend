<template>
    <AkoCustomComponentSelect clearable v-model="model" :disabled="!cascadeValue">
        <AkoCustomComponentOption v-for="option in cascadeElements" :key="option.value" :label="option.label" :value="option.value"/>
    </AkoCustomComponentSelect>
</template>

<script setup lang="ts">
import {AkoCustomComponentOption, AkoCustomComponentSelect} from "../../../../ui/components.ts";
import {EnumOptions} from "./options.ts";
import {computed} from "vue";

const {options, data} = defineProps<{ options: EnumOptions, data?: {} }>()
const cascadeValue = computed(() => options.cascader ? data?.[options.cascader] : '__blank__')
const cascadeElements = computed(() => options.values?.[cascadeValue.value] ?? [])
const model = defineModel()
</script>