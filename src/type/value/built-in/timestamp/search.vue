<template>
    <AkoCustomComponentDatePicker
        v-if="options.includes('YYYY-MM-DD')"
        :type="options.includes('HH:mm:ss') ? 'datetime' : 'date'"
        v-model="model"
        value-format="x"
        clearable
    />
    <AkoCustomComponentTimePicker v-else v-model="model" value-format="x" clearable/>
</template>

<script setup lang="ts">
import {AkoCustomComponentDatePicker, AkoCustomComponentTimePicker} from "../../../../ui/components.ts";
const model = defineModel()
defineProps<{ options: string }>()
</script>