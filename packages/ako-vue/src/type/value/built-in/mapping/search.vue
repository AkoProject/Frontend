<template>
    <AkoCustomComponentInput clearable :disabled="!disabled" :model-value="input" @clear="model = input = ''">
        <template #append>
            <AkoCustomComponentButton icon="search" :disabled="!disabled" @click="openDialog"/>
        </template>
    </AkoCustomComponentInput>
</template>

<script setup lang="ts">
import {AkoCustomComponentButton, AkoCustomComponentInput} from "../../../../ui/components.ts";
import {computed, inject, ref} from "vue";
import {MappingOptions} from "./options.ts";
import {AkoSymbol} from "../../../../ako.ts";
import {openMappingDialog} from "../../../../fun/mappings.ts";

const {options, information, data} = defineProps<{
    options: MappingOptions,
    information?: Record<string, any[]>,
    data: {}
}>()
const mapping = computed(() => options.values[options.cascader ? data[options.cascader] : '__blank__'])
const disabled = computed(() => options.cascader == null || !!data[options.cascader])

const model = defineModel()
const input = ref(information?.[mapping.value.model]?.find(it => it[mapping.value.field] == model.value)?.[mapping.value.display])

const ako = inject(AkoSymbol)

function openDialog() {
    const target = mapping.value
    openMappingDialog(ako, ako.models.find(it => it.id == target.model), row => {
        input.value = row[target.field] + ':' + row[target.display]
        model.value = row[target.field]
    })
}
</script>
