<template>
    <AkoCustomComponentForm label-width="120px" style="width: 100%" :ref="setForm" :model="data">
        <template v-for="field in fields">
            <component
                v-if="field.edit"
                :is="ako.findComponent(field.edit.propertyComponent)"
                :model="model"
                :field="field"
                :edit="field.edit"
                :page="page"
                :data="data"
                v-model="data[field.id]"
            />
        </template>

        <div class="ako-edit-actions">
            <AkoCustomComponentButton type="primary" @click="save">保存</AkoCustomComponentButton>
            <AkoCustomComponentButton @click="emits('close')">取消</AkoCustomComponentButton>
        </div>
    </AkoCustomComponentForm>
</template>

<script setup lang="ts">
import {AkoCustomComponentButton, AkoCustomComponentForm} from "../../src/ui/components.ts";
import {AkoFormHandle, AkoValidationError} from "../../src/ui/adapter.ts";
import {inject, ref, shallowRef} from "vue";
import {AkoSymbol} from "../../src/ako.ts";
import {EditModel} from "../../src/type/model/edit/EditModel.ts";
import {ModelPage} from "../../src/type/resp/ModelPage.ts";

const emits = defineEmits(['close'])

const props = defineProps<{
    model: EditModel,
    data: {}
    save: (data: {}) => Promise<void>,
    page: ModelPage,
}>()

const ako = inject(AkoSymbol)

const model = props.model
const fields = model.fields
const data = ref(props.data)

const form = shallowRef<AkoFormHandle>()
function setForm(value: unknown) {
    form.value = value as AkoFormHandle
}

async function save() {
    try {
        await form.value.validate()
    } catch (error) {
        if (error instanceof AkoValidationError) return
        throw error
    }
    await props.save(data.value)
    emits('close')
}

</script>

<style scoped>
.ako-edit-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
}
</style>
