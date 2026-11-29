<template>
    <AkoCustomComponentTooltip :content="data">
        <span>{{ toByteStr(data) }}</span>
    </AkoCustomComponentTooltip>
</template>

<script setup lang="ts">
import {AkoCustomComponentTooltip} from "../../../../ui/components.ts";
import {toByteStr} from "../../../../fun/binary.ts";

defineProps(['data'])
</script>