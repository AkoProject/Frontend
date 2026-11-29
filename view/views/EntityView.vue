<template>
    <div class="entity-view hFull">
        <ako-ui-host>
            <panel>
                <component
                    :is="ako.findComponent(props.searchNode)"
                    v-bind="subNodeProps"
                    v-model="searchData"
                    v-model:single="singleSelect"
                    v-model:multi="multiSelect"
                />
            </panel>
            <panel class="results-panel">
                <div class="results">
                    <div class="table-viewport">
                        <component
                            :is="ako.findComponent(props.tableNode)"
                            v-bind="subNodeProps"
                            v-model="orderData"
                            :page="page"
                            v-model:single="singleSelect"
                            v-model:multi="multiSelect"
                            style="height: 100%"
                        />
                    </div>
                    <div class="pagination">
                        <AkoCustomComponentPagination
                            v-model:current-page="pid"
                            v-model:page-size="size"
                            layout="total, sizes, prev, pager, next"
                            :total="entityNum"
                            :page-sizes="[10, 20, 50, 100]"
                        />
                    </div>
                </div>
            </panel>
        </ako-ui-host>
    </div>
</template>

<script setup lang="ts">
import {AkoCustomComponentPagination} from "../../src/ui/components.ts";
import AkoUiHost from "../components/AkoUiHost.vue";
import {DbModel} from "../../src/type/DbModel.ts";
import {computed, createVNode, inject, onMounted, ref, watch} from "vue";
import Panel from "../components/Panel.vue";
import {AkoApiSymbol, AkoSymbol} from "../../src/ako.ts";
import {EditModel} from "../../src/type/model/edit/EditModel.ts";
import {ModelPage} from "../../src/type/resp/ModelPage.ts";

const ako = inject(AkoSymbol)
const api = inject(AkoApiSymbol)

const props = defineProps<{
    model: DbModel,
    tableNode: any,
    searchNode: any,
    editNode: any,
    selectFun?: (data: {}) => any,
}>()

const viewMode = !props.selectFun ? 'manager' : 'search'


const pid = ref(1)
const size = ref(20)

const searchData = ref({})
const orderData = ref({})
const singleSelect = ref()
const multiSelect = ref([])

const page = ref<ModelPage>({total: 0, entities: [], information: {}})

const entityNum = computed(() => page.value?.total ?? 0)

const subNodeProps = {
    model: props.model,
    editFun: openEditPanel,
    searchFun: search,
    selectFun: props.selectFun,
    saveOne: save,
    deleteOne: deleteOne,
    viewMode: viewMode
}

function openEditPanel(
    data: {},
    options: { width?: string, title?: string, model?: EditModel, save?: (data: any) => Promise<void> } = {}
) {
    const model = options.model ?? props.model
    ako.dialog({
        title: options.title ?? (data['id'] != null ? '编辑' : '新增'),
        style: {'width': options.width ?? '640px'},
        content: ako.createEditView(model, data, options.save ?? save, page.value)
    })
}

async function search() {
    const data = {}
    Object.keys(searchData.value)
        .filter(key => searchData.value[key] !== '' && searchData.value[key] != null && searchData.value[key] != undefined)
        .forEach(key => data[key] = searchData.value[key])

    page.value = await api.model.page(props.model.id, data, orderData.value, pid.value, size.value)
}
const saveFun = ako.createSaveFun(props.model)
async function save(data: {}) {
    await saveFun(data)
    await search()
}

async function deleteOne(id: number) {
    await api.model.delete(props.model.id, [id])
    await search()
}

watch([pid, size], async () => await search())
watch(orderData, async () => await search(), {deep: true})
onMounted(async () => await search())

</script>

<style scoped>
.entity-view, .results {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
}

.entity-view {
    grid-template-rows: auto minmax(0, 1fr);
    gap: 16px;
}

.results-panel {
    min-height: 0;
}

.results {
    height: 100%;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 12px;
}

.table-viewport {
    min-width: 0;
    overflow: auto;
}

.pagination {
    display: flex;
    justify-content: flex-end;
    align-items: center;
}

</style>
