<template>
    <AkoCustomComponentTable
        :data="tableData"
        stripe
        highlight-current-row
        style="width: 100%"
        @current-change="(e) => singleSelect = e"
        @selectionChange="(e) => multiSelect = e"
        @sort-change="handleSortChange"
    >
        <AkoCustomComponentTableColumn type="selection" width="55"/>
        <AkoCustomComponentTableColumn
            v-for="field in fields"
            :key="field.id"
            :prop="field.id"
            :label="field.name"
            show-overflow-tooltip
            sortable="custom"
            :min-width="field.column.width"
        >
            <template #default="scope">
                <component
                    :is="ako.findComponent(field.column.component)"
                    :model="model"
                    :field="field"
                    :page="page"
                    :row="scope.row"
                    :data="scope.row[field.id]"
                />
            </template>
        </AkoCustomComponentTableColumn>

        <AkoCustomComponentTableColumn v-if="prop.viewMode === 'search'" fixed="right" label="操作" min-width="50">
            <template #default="scope">
                <span class="ako-row-actions">
                    <AkoCustomComponentButton link type="primary" size="small" @click="prop.selectFun(scope.row)">选择</AkoCustomComponentButton>
                </span>
            </template>
        </AkoCustomComponentTableColumn>
        <AkoCustomComponentTableColumn v-else-if="model.operateButtons.length" fixed="right" label="操作" min-width="100">
            <template #default="scope">
                <div class="ako-row-actions">
                    <template v-for="button in buttons">
                        <component
                            v-if="button.component"
                            :is="ako.findComponent(button.component)"
                            :model="model"
                            :page="page"
                            :row="scope.row"
                            @search="searchFun"
                            @edit="editFun"
                        />
                        <AkoCustomComponentPopconfirm
                            v-else-if="button.reconfirm"
                            :title="button.reconfirm"
                            @confirm="callButton(button, scope.row)"
                        >
                            <template #reference>
                                <AkoCustomComponentButton link :type="button.type" size="small">{{ button.name }}</AkoCustomComponentButton>
                            </template>
                        </AkoCustomComponentPopconfirm>
                        <AkoCustomComponentButton v-else link :type="button.type" size="small" @click="callButton(button, scope.row)">
                            {{ button.name }}
                        </AkoCustomComponentButton>
                    </template>
                </div>
            </template>
        </AkoCustomComponentTableColumn>
    </AkoCustomComponentTable>
</template>

<script setup lang="tsx">
import {
    AkoCustomComponentButton,
    AkoCustomComponentPopconfirm,
    AkoCustomComponentTable,
    AkoCustomComponentTableColumn
} from "../../src/ui/components.ts";
import {inject, nextTick, ref, watch} from "vue";
import {AkoApiSymbol, AkoSymbol} from "../../src/ako.ts";
import {ProButton, toProButton} from "../../src/fun/ProButton.ts";
import type {AkoSortChange} from "../../src/ui/adapter.ts";
import {TableModel} from "../../src/type/model/table/TableModel.ts";
import {ModelPage} from "../../src/type/resp/ModelPage.ts";

const ako = inject(AkoSymbol)
const api = inject(AkoApiSymbol)

const singleSelect = defineModel<any>('single', {required: true})
const multiSelect = defineModel<any[]>('multi', {required: true})

const orderData = defineModel<any>({required: true})

function handleSortChange(data: AkoSortChange) {
    if (data.order) orderData.value[data.field] = data.order
    else delete orderData.value[data.field]
}

const prop = defineProps<{
    model: TableModel,
    page: ModelPage,
    searchFun: () => Promise<any>,
    selectFun?: (data: {}) => any,
    editFun: (data: {}) => any,
    viewMode: "manager" | "search"
}>()

const buttons = ref(prop.model.operateButtons.map(it => toProButton(it, ako, prop.model, prop.searchFun, prop.editFun)))

const tableData = ref<any[]>(prop.page.entities)
watch(() => prop.page.entities, value => {
    tableData.value = []
    nextTick(() => tableData.value = value)
})


const fields = prop.model.fields.filter(it => it.column)
fields.forEach((it, index) => {
    if (it.column.index == undefined) it.column.index = index
})

fields.sort((a, b) => a.column.index - b.column.index)

async function deleteEntry(id: number) {
    await api.model.delete(prop.model.id, [id])
    await prop.searchFun()
}

async function callButton(button: ProButton, entity: {}) {
    button.loading = true
    try {
        await button.execute(entity, null)
    } finally {
        button.loading = false
    }
}

</script>

<style scoped>
.ako-row-actions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
}
</style>
