import {Table, type TableColumnData} from "@arco-design/web-vue";
import {computed, CSSProperties, defineComponent, h, normalizeStyle, PropType, ref, watch} from "vue";
import type {AkoTableColumn, AkoTableProps} from "@ako-dev/ako-vue";

function pixels(width?: string | number) {
    if (typeof width === 'number') return width
    if (width && /^\d+(\.\d+)?(px)?$/.test(width.trim())) return parseFloat(width)
}

interface ArcoSort {
    field: string
    order: 'ascend' | 'descend'
}

function tableColumn(col: AkoTableColumn, sort?: ArcoSort): TableColumnData {
    const width = pixels(col.width)
    const minimum = col.minWidth ?? (col.width == null ? 80 : undefined)
    const minWidth = pixels(minimum)
    return {
        dataIndex: col.field ?? String(col.key), title: col.label, fixed: col.fixed, width, minWidth,
        cellStyle: {width: width == null ? col.width : undefined, minWidth: minWidth == null ? minimum : minWidth + 'px'},
        ellipsis: col.overflowTooltip, tooltip: col.overflowTooltip,
        sortable: col.sortable ? {sortDirections: ['ascend', 'descend'], sorter: true,
            sortOrder: sort && col.field === sort.field ? sort.order : ''} : undefined,
        render: ({record, rowIndex}) => col.cell ? col.cell({row: record.row, $index: rowIndex}) : record.row[col.field]
    }
}

export const ArcoTable = defineComponent({
    props: {table: {type: Object as PropType<AkoTableProps>, required: true}},
    setup(props) {
        const current = ref<string | number>()
        const selected = ref<(string | number)[]>([])
        const sort = ref<ArcoSort>()
        // Arco 接受字段名作为行键，业务数据和 Ako 的行键函数可以独立于这个字段。
        const records = computed(() => props.table.data.map(row => ({akoKey: props.table.rowKey(row), row})))
        watch(() => props.table.data, () => {
            if (current.value != null) props.table.onCurrentChange(null)
            if (selected.value.length) props.table.onSelectionChange([])
            current.value = undefined
            selected.value = []
        })
        return () => {
            const {data, rowKey, columns, highlightCurrentRow, onCurrentChange, onSelectionChange, onSortChange, ...rest} = props.table
            const selection = columns.find(col => col.type === 'selection')
            const hasHeight = !!(normalizeStyle([rest.style]) as CSSProperties).height
            return h(Table, {
                ...rest, class: [rest.class, 'ako-arco-table'], data: records.value, rowKey: 'akoKey',
                columns: columns.filter(col => col !== selection).map(col => tableColumn(col, sort.value)), pagination: false, size: 'small',
                scroll: {x: '100%', y: hasHeight ? '100%' : undefined}, selectedKeys: selected.value,
                rowSelection: selection ? {type: 'checkbox', width: pixels(selection.width), fixed: selection.fixed === 'left',
                    showCheckedAll: true, onlyCurrent: true} : undefined,
                rowClass: record => highlightCurrentRow && record.akoKey === current.value ? 'ako-current-row' : '',
                onRowClick: record => {
                    current.value = record.akoKey
                    onCurrentChange(record.row)
                },
                onSelectionChange: keys => {
                    selected.value = keys
                    const checked = new Set(keys)
                    onSelectionChange(data.filter(row => checked.has(rowKey(row))))
                },
                onSorterChange: (field, order) => {
                    sort.value = order === 'ascend' || order === 'descend' ? {field, order} : undefined
                    onSortChange({field, order: order === 'ascend' ? 'asc' : order === 'descend' ? 'desc' : null})
                }
            })
        }
    }
})
