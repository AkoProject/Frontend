import {NDataTable, type DataTableColumn, type DataTableSortState} from "naive-ui";
import {CSSProperties, defineComponent, h, normalizeStyle, PropType, ref, watch} from "vue";
import type {AkoTableColumn, AkoTableProps} from "@ako-dev/ako-vue";

function columnWidth(value?: number | string) {
    return typeof value === 'string' && /^\d+(\.\d+)?$/.test(value) ? Number(value) : value
}

function tableColumn(col: AkoTableColumn): DataTableColumn {
    const width = columnWidth(col.width ?? (col.fixed ? col.minWidth ?? 80 : undefined))
    if (col.type === 'selection') return {type: 'selection', width, fixed: col.fixed}
    return {
        key: col.field ?? col.key, title: col.label, fixed: col.fixed, width,
        minWidth: columnWidth(col.minWidth), sorter: col.sortable || undefined,
        ellipsis: col.overflowTooltip && {tooltip: true},
        render: col.cell ? (row, index) => col.cell({row, $index: index}) : undefined
    }
}

export const NaiveTable = defineComponent({
    props: {table: {type: Object as PropType<AkoTableProps>, required: true}},
    setup(props) {
        const current = ref<string | number>()
        const checked = ref<(string | number)[]>([])
        watch(() => props.table.data, () => {
            if (current.value != null) props.table.onCurrentChange(null)
            if (checked.value.length) props.table.onSelectionChange([])
            current.value = undefined
            checked.value = []
        })
        return () => {
            const {data, columns, rowKey, stripe, highlightCurrentRow, onCurrentChange, onSelectionChange, onSortChange, ...rest} = props.table
            const minWidth = columns.reduce((sum, col) => {
                const width = String(col.width ?? col.minWidth ?? 80)
                return sum + (/^\d+(\.\d+)?(px)?$/.test(width) ? parseFloat(width) : 0)
            }, 0)
            return h(NDataTable, {
                ...rest, class: [rest.class, 'ako-naive-table'], data, columns: columns.map(tableColumn), rowKey,
                remote: true, pagination: false, striped: stripe, checkedRowKeys: checked.value,
                scrollX: minWidth || undefined, flexHeight: !!(normalizeStyle([rest.style]) as CSSProperties).height,
                rowClassName: row => highlightCurrentRow && rowKey(row) === current.value ? 'ako-current-row' : '',
                rowProps: row => ({onClick: () => {
                    current.value = rowKey(row)
                    onCurrentChange(row)
                }}),
                onUpdateCheckedRowKeys: (keys, rows) => {
                    checked.value = keys
                    onSelectionChange(rows)
                },
                onUpdateSorter: (sorter: DataTableSortState | DataTableSortState[] | null) => {
                    const sorted = Array.isArray(sorter) ? sorter[0] : sorter
                    onSortChange({field: sorted && String(sorted.columnKey),
                        order: sorted?.order === 'ascend' ? 'asc' : sorted?.order === 'descend' ? 'desc' : null})
                }
            })
        }
    }
})
