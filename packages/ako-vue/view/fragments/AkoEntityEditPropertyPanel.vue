<template>
    <AkoCustomComponentFormItem
        :label="field.name"
        :rules="rules"
        :prop="field.id"
        :style="field.description ? 'margin-bottom: 8px' : ''"
    >
        <div class="wFull">
            <div>
                <component
                    :is="ako.findComponent(edit.inputComponent)"
                    :model="model"
                    :field="field"
                    :edit="edit"
                    :page="page"
                    :data="data"
                    v-model="modelValue"
                />
            </div>
            <div class="fs-12 col-999 mg-t2 lh-14" v-if="field.description">{{ field.description }}</div>
        </div>
    </AkoCustomComponentFormItem>
</template>

<script setup lang="ts">
import {AkoCustomComponentFormItem} from "../../src/ui/components.ts";
import {inject} from "vue";
import {AkoSymbol} from "../../src/ako.ts";
import {EditModel} from "../../src/type/model/edit/EditModel.ts";
import {EditField} from "../../src/type/model/edit/EditField.ts";
import {EditInfo} from "../../src/type/model/edit/EditInfo.ts";
import {ModelPage} from "../../src/type/resp/ModelPage.ts";
import {editRules} from "../../src/ui/validation.ts";

const ako = inject(AkoSymbol)
const modelValue = defineModel()

const props = defineProps<{
    model: EditModel,
    field: EditField,
    edit: EditInfo,
    page: ModelPage,
    data: {},
}>()
const edit = props.field.edit

const rules = editRules(props.model, props.field, () => props.data)
</script>
