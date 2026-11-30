import {Table, type PrimaryTableCol} from "tdesign-vue-next";
import {computed, CSSProperties, defineComponent, h, normalizeStyle, PropType, ref, watch} from "vue";
import type {AkoTableColumn, AkoTableProps} from "@ako-dev/ako-vue";

interface TableRow {
    key: string | number
    record: any
}

function tableColumn(col: AkoTableColumn): PrimaryTableCol<TableRow> {
    const {width, minWidth, fixed} = col
    if (col.type === 'selection') return {colKey: 'row-select', type: 'multiple', width, minWidth, fixed}
    return {
        colKey: col.field ?? String(col.key), title: col.label, width, minWidth, fixed,
        sorter: col.sortable, ellipsis: col.overflowTooltip,
        cell: (_, {row, rowIndex}) => col.cell ? col.cell({row: row.record, $index: rowIndex}) : row.record[col.field]
    }
}

export const TDesignTable = defineComponent({
    props: {table: {type: Object as PropType<AkoTableProps>, required: true}},
    setup(props) {
        const current = ref<string | number>()
        const checked = ref<(string | number)[]>([])
        // TDesign 的 rowKey 接收属性名，保留原始业务行供插槽和事件使用。
        const rows = computed(() => props.table.data.map(record => ({key: props.table.rowKey(record), record})))
        watch(() => props.table.data, () => {
            if (current.value != null) props.table.onCurrentChange(null)
            if (checked.value.length) props.table.onSelectionChange([])
            current.value = undefined
            checked.value = []
        })
        return () => {
            const {data, columns, rowKey, highlightCurrentRow, onCurrentChange, onSelectionChange, onSortChange, ...rest} = props.table
            return h(Table, {
                ...rest, class: [rest.class, 'ako-tdesign-table'], size: 'small', tableLayout: 'auto',
                height: (normalizeStyle([rest.style]) as CSSProperties).height ? '100%' : undefined,
                data: rows.value, columns: columns.map(tableColumn), rowKey: 'key', selectedRowKeys: checked.value,
                rowClassName: ({row}) => highlightCurrentRow && current.value === row.key ? 'ako-current-row' : '',
                onRowClick: ({row}) => {
                    current.value = row.key
                    onCurrentChange(row.record)
                },
                onSelectChange: (keys, {selectedRowData}) => {
                    checked.value = keys
                    onSelectionChange(selectedRowData.map(row => row.record))
                },
                onSortChange: sort => {
                    const sorted = Array.isArray(sort) ? sort[0] : sort
                    onSortChange({field: sorted?.sortBy, order: sorted ? (sorted.descending ? 'desc' : 'asc') : null})
                }
            })
        }
    }
})
