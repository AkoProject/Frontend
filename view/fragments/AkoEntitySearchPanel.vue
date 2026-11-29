<template>
    <div class="search-toolbar">
        <div class="filters">
            <AkoCustomComponentForm class="ako-search-form" inline label-width="auto" label-position="left">
                <template v-for="field in fields">
                    <component
                        v-if="field.search"
                        :is="ako.findComponent(field.search.component)"
                        :model="model"
                        :field="field"
                        v-model="searchData"
                    />
                </template>
            </AkoCustomComponentForm>
        </div>
        <div class="ako-search-actions">
            <template v-if="viewMode == 'search'">
                <AkoCustomComponentButton type="primary" @click="searchFun">查询</AkoCustomComponentButton>
            </template>
            <template v-else v-for="button in buttons">
                <AkoCustomComponentLoading v-if="button.component" :loading="button.loading">
                    <component
                        :is="ako.findComponent(button.component)"
                        :model="model"
                        :searchData="searchData"
                        :single="singleSelect"
                        :multi="multiSelect"
                        @search="searchFun"
                        @edit="editFun"
                    />
                </AkoCustomComponentLoading>
                <AkoCustomComponentPopconfirm
                    v-else-if="button.reconfirm"
                    :title="button.reconfirm"
                    @confirm="callButton(button)"
                >
                    <template #reference>
                        <AkoCustomComponentButton :type="button.type" :loading="button.loading">{{ button.name }}</AkoCustomComponentButton>
                    </template>
                </AkoCustomComponentPopconfirm>
                <AkoCustomComponentButton v-else :type="button.type" @click="callButton(button)" :loading="button.loading">
                    {{ button.name }}
                </AkoCustomComponentButton>
            </template>
        </div>
    </div>
</template>

<script setup lang="ts">
import {
    AkoCustomComponentButton,
    AkoCustomComponentForm,
    AkoCustomComponentLoading,
    AkoCustomComponentPopconfirm
} from "../../src/ui/components.ts";
import {inject, ref} from "vue";
import {AkoSymbol} from "../../src/ako.ts";
import {ButtonEntry} from "../../src/type/model/button/ButtonEntry.ts";
import {ProButton, toProButton} from "../../src/fun/ProButton.ts";
import {SearchModel} from "../../src/type/model/search/SearchModel.ts";

const ako = inject(AkoSymbol)
defineOptions({inheritAttrs: false})

const singleSelect = defineModel<any>('single', {required: true})
const multiSelect = defineModel<any[]>('multi', {required: true})

const props = defineProps<{
    model: SearchModel,
    searchFun: () => Promise<void>,
    viewMode: 'manager' | 'search',
    editFun: (entity: {}) => void
}>()


const searchData = defineModel<{}>()

const model = props.model
const fields = model.fields
const buttons = ref(props.model.modelButtons.map(it => toProButton(it, ako, model, props.searchFun, props.editFun)))

async function modelButton(button: ButtonEntry) {
    window.open(button.url.replace('$id', singleSelect.value.id))
}


// function renderColumn(field: DbField): () => VNode[] {
//     return () => field.searchEntry.map(it => {
//         const [component, opt, placeholder, width] = it.split("|")
//         const paramName = opt == "eq" ? field.id : field.id + "_" + opt
//         return createVNode(
//             ako.findComponent(component),
//             {
//                 model: model,
//                 field: field,
//                 placeholder: placeholder,
//                 width: width,
//                 searchData: searchData.value,
//                 modelValue: searchData.value[paramName],
//                 'onUpdate:modelValue': (value) => searchData.value[paramName] = value
//             }
//         )
//     })
// }


async function callButton(button: ProButton) {
    button.loading = true
    try {
        await button.execute(singleSelect.value, multiSelect.value)
    } finally {
        button.loading = false
    }
}
</script>

<style scoped>
.search-toolbar, .ako-search-form, .ako-search-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
}

.search-toolbar {
    gap: 12px 24px;
    padding: 6px;
}

.filters {
    min-width: 0;
    flex: 1 1 auto;
    max-height: 32vh;
    overflow: auto;
}

.ako-search-form {
    gap: 8px 20px;
}

.ako-search-actions {
    margin-inline-start: auto;
    gap: 8px;
}
</style>
