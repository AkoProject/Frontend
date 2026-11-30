import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import test, {after} from "node:test";
import {JSDOM} from "jsdom";
import {build} from "vite";

const dom = new JSDOM('<!doctype html><body></body>', {
    pretendToBeVisual: true, url: 'http://localhost/', runScripts: 'outside-only'
})
const {window} = dom
const {document} = window
const akoStyles = document.createElement('style')
akoStyles.textContent = readFileSync(new URL(import.meta.resolve('@ako-dev/ako-vue/style.css')), 'utf8')
document.head.appendChild(akoStyles)
window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
window.matchMedia = media => ({media, matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}})
const style = window.getComputedStyle.bind(window)
window.getComputedStyle = element => style(element)
window.HTMLElement.prototype.scrollIntoView = () => {}

const bundle = await build({
    configFile: false, logLevel: 'error', define: {'process.env.NODE_ENV': '"production"'},
    build: {write: false, target: 'es2020', minify: false, lib: {
        entry: fileURLToPath(new URL('./consumer.mjs', import.meta.url)), formats: ['iife'], name: 'AkoTest'
    }}
})
window.eval(bundle[0].output.find(it => it.type === 'chunk').code + '\nwindow.AkoTest = AkoTest')
const {vue, core, Ako, AntAko, NaiveAko, TDesignAko, ArcoAko, antDesignVueUi, http} = window.AkoTest
const {createApp, defineComponent, h, inject, nextTick, reactive, shallowRef} = vue
const arco = {name: 'Arco Design Vue', create: () => new ArcoAko(), toast: '.arco-message-content', sort: '.arco-table-cell-with-sorter',
    close: '.arco-modal-close-btn', confirm: '.arco-popconfirm-footer .arco-btn-primary', next: '.arco-pagination-item-next'}
const kits = [
    {name: 'Element Plus', create: () => new Ako(), toast: '.el-message__content', sort: '.caret-wrapper', close: '.el-dialog__headerbtn',
        confirm: '.el-popconfirm .el-button--primary', next: '.btn-next'},
    {name: 'Ant Design Vue', create: () => new AntAko(), toast: '.ant-message-notice-content',
        sort: '.ant-table-column-sorters', close: '.ant-modal-close', confirm: '.ant-popconfirm .ant-btn-primary', next: '.ant-pagination-next button'},
    {name: 'Naive UI', create: () => new NaiveAko(), toast: '.n-message__content', sort: '.n-data-table-th--sortable', orders: ['desc', 'asc', undefined],
        close: '.n-card-header__close', confirm: '.n-popconfirm__panel .n-button--primary-type', next: '.n-pagination-item--button'},
    {name: 'TDesign', create: () => new TDesignAko(), toast: '.t-message', sort: '.t-table-sort-asc', sortDesc: '.t-table-sort-desc',
        close: '.t-dialog__close', confirm: '.t-popconfirm__buttons .t-button--theme-primary', next: '.t-pagination__btn-next'},
    arco
]

async function until(check) {
    const end = Date.now() + 3000
    while (!check() && Date.now() < end) {
        await new Promise(resolve => setTimeout(resolve, 20))
        await nextTick()
    }
    assert.ok(check(), String(check))
}

function mount(kit, content, options = {}) {
    const ako = kit.create()
    const root = document.body.appendChild(document.createElement('div'))
    const app = createApp({setup: () => () => h(core.AkoApp, {ako}, content ? {default: () => content(ako)} : {})})
    app.use(ako, {ui: kit.ui, ...options})
    app.mount(root)
    return {ako, root, unmount() {app.unmount(); root.remove()}}
}

function input(element, value) {
    element.value = value
    element.dispatchEvent(new window.Event('input', {bubbles: true}))
}

const student = {
    id: 'student', name: '学生', pageNode: 'default-entity-page-node', tableNode: 'default-entity-table-node',
    searchNode: 'default-entity-search-node', editNode: 'default-entity-edit-node',
    modelButtons: [{name: '查询', eval: 'await props.search()'}, {name: '新增', edit: {data: '({})'}}],
    operateButtons: [],
    fields: [{
        id: 'name', name: '姓名', type: 'ako:text',
        search: {component: 'default-entity-search-property-node', entries: [{component: 'default-entity-search-input-node', opt: 'eq', width: '180px'}]},
        edit: {propertyComponent: 'default-entity-edit-property-node', inputComponent: 'default-entity-edit-input-node',
            editable: true, require: true, validate: [
                {require: true, message: '请填写姓名'}, {fetch: '/check-name', message: '该姓名已存在'}
            ]},
        column: {component: 'default-entity-table-column-node', width: 100, index: 0}
    }]
}

for (const kit of kits) {
    test(kit.name + ' 实体页的查询、远程排序和弹窗保存', async t => {
        const queries = [], saves = [], selections = [], confirmations = []
        const requests = []
        const transport = http.defaults.adapter
        t.after(() => { http.defaults.adapter = transport })
        http.defaults.adapter = async request => {
            const body = JSON.parse(request.data)
            requests.push(body)
            return {data: {success: body.value !== '重名'}, status: 200, headers: {}, config: request}
        }
        const rows = [{id: 11, name: '乙'}, {id: 22, name: '甲'}]
        const model = {...student, modelButtons: [...student.modelButtons, {
            name: '应用选择', eval: "await props.api.model.save('selection', {single: single.id, multi: multi.map(it => it.id)})"
        }, {
            name: '确认执行', reconfirm: '确定执行本次操作？', eval: "await props.api.model.save('confirmed', {})"
        }]}
        const view = mount(kit, ako => ako.createEntityView(model), {api: () => ({model: {
            page: async (_model, params, sort, page, size) => {
                queries.push({params: {...params}, sort: {...sort}, page, size})
                return {total: 64, entities: [...rows], information: {}}
            },
            save: async (model, value) => {
                if (model === 'selection') selections.push({...value})
                else if (model === 'confirmed') confirmations.push(value)
                else saves.push({...value})
            }
        }})})
        t.after(view.unmount)
        const button = (root, label) => [...root.querySelectorAll('button')].find(it => it.textContent.trim().replace(/\s/g, '') === label)
        const {root} = view
        await until(() => root.querySelector('tbody')?.textContent.includes('乙'))
        const searchPanel = root.querySelector('.searchPanel')
        const filters = searchPanel.querySelector('.form')
        const gap = searchPanel.nextElementSibling
        assert.equal(style(searchPanel).minHeight, '150px')
        assert.equal(style(filters).display, 'block')
        assert.equal(filters.nextElementSibling, searchPanel.querySelector('.btn'))
        assert.ok(searchPanel.querySelector('.btn').contains(button(root, '查询')))
        assert.equal(filters.querySelector('input').closest('[style*="180px"]').style.width, '180px')
        assert.equal(style(gap).height, '20px')
        assert.equal(gap.nextElementSibling.style.height, 'calc(100% - 170px)')
        const nameCell = [...root.querySelectorAll('tbody td')].find(it => it.textContent.trim() === '乙')
        nameCell.click()
        nameCell.closest('tr').querySelector('input[type=checkbox], [role=checkbox]').click()
        await nextTick()
        button(root, '应用选择').click()
        await until(() => selections.length === 1)
        assert.equal(selections[0].single, 11)
        assert.deepEqual([...selections[0].multi], [11])
        button(root, '确认执行').click()
        const confirmButton = () => document.querySelector(kit.confirm)
        await until(confirmButton)
        assert.equal(confirmations.length, 0)
        confirmButton().click()
        await until(() => confirmations.length === 1)
        input(root.querySelector('input[placeholder="姓名"]'), '查询值')
        await nextTick()
        button(root, '查询').click()
        await until(() => queries.at(-1).params.name === '查询值')
        for (const order of kit.orders ?? ['asc', 'desc', undefined]) {
            const before = queries.length
            root.querySelector('thead ' + (order === 'asc' ? kit.sort : kit.sortDesc ?? kit.sort)).click()
            await until(() => queries.length > before && queries.at(-1).sort.name === order)
        }
        Array.from(root.querySelectorAll(kit.next)).at(-1).click()
        await until(() => queries.at(-1).page === 2)
        assert.equal(queries.at(-1).size, 20)

        button(root, '新增').click()
        await until(() => document.querySelector('[role=dialog] input[placeholder="姓名"]'))
        const modal = document.querySelector('[role=dialog]')
        assert.equal(modal.querySelector('form').style.width, '580px')
        button(modal, '保存').click()
        await until(() => modal.textContent.includes('请填写姓名'))
        assert.equal(saves.length, 0)
        input(modal.querySelector('input'), '重名')
        await nextTick()
        button(modal, '保存').click()
        await until(() => modal.textContent.includes('该姓名已存在'))
        assert.equal(saves.length, 0)
        assert.equal(requests.at(-1).model, 'student')
        assert.equal(requests.at(-1).field, 'name')
        input(modal.querySelector('input'), '新学生')
        await nextTick()
        button(modal, '保存').click()
        await until(() => saves.length === 1 && view.ako.dialogs.list.value.length === 0)
        assert.deepEqual(saves[0], {name: '新学生'})
    })

    test(kit.name + ' 内置枚举、日期和关联选择回填', async t => {
        const state = reactive({enum: '1', date: new Date(2024, 3, 8, 13, 15).getTime(), id: null})
        const view = mount(kit, ako => [
            h(ako.findTypeProvider('ako:enum').search, {
                modelValue: state.enum, options: {values: {__blank__: [{value: '1', label: '启用'}]}}
            }),
            h(ako.findTypeProvider('ako:timestamp').search, {modelValue: state.date, options: 'YYYY-MM-DD'}),
            h(ako.findTypeProvider('ako:timestamp').search, {modelValue: state.date, options: 'HH:mm:ss'}),
            h('div', {class: 'mapping-picker'}, [h(ako.findTypeProvider('ako:mapping').search, {
                data: {}, options: {values: {__blank__: {model: 'student', field: 'id', display: 'name'}}},
                modelValue: state.id, 'onUpdate:modelValue': id => state.id = id
            })])
        ], {api: () => ({model: {page: async () => ({total: 1, information: {}, entities: [{id: 19, name: '小明'}]})}})})
        t.after(view.unmount)
        view.ako.models = [student]
        await until(() => view.root.textContent.includes('启用') || Array.from(view.root.querySelectorAll('input')).some(it => it.value === '启用'))
        assert.ok([...view.root.querySelectorAll('input')].some(it => it.value === '2024-04-08'))
        assert.ok([...view.root.querySelectorAll('input')].some(it => it.value === '13:15:00'))
        view.root.querySelector('.mapping-picker button').click()
        await until(() => [...document.querySelectorAll('[role=dialog] tbody')].some(it => it.textContent.includes('小明')))
        const select = [...document.querySelectorAll('[role=dialog] tbody button')].find(it => it.textContent.replace(/\s/g, '') === '选择')
        assert.equal(view.ako.dialogs.list.value.at(-1).style['min-width'], '1400px')
        select.click()
        await until(() => state.id === 19 && view.ako.dialogs.list.value.length === 0)
        assert.ok([...view.root.querySelectorAll('input')].some(it => it.value === '19:小明'))
    })

    test(kit.name + ' 表单回调、异步校验与消息', async t => {
        const form = shallowRef(), data = reactive({name: '重复'})
        const rules = [
            {required: true, message: '请输入姓名'}, {min: 2, max: 4, message: '长度应为 2 到 4'},
            {trigger: 'blur', async check(value) {
                await Promise.resolve()
                if (value === '重复') throw Error('姓名已使用')
            }}
        ]
        const view = mount(kit, () => h(core.AkoCustomComponentForm, {ref: form, model: data}, {
            default: () => h(core.AkoCustomComponentFormItem, {prop: 'name', rules}, {default: () =>
                h(core.AkoCustomComponentInput, {modelValue: data.name, 'onUpdate:modelValue': v => data.name = v})})
        }))
        t.after(view.unmount)
        await assert.rejects(form.value.validate(), error =>
            error instanceof core.AkoValidationError && error.fields.name.length === 1 && error.fields.name[0] === '姓名已使用')
        const results = []
        assert.equal(await form.value.validate((ok, fields) => results.push([ok, fields.name[0]])), false)
        assert.deepEqual(results, [[false, '姓名已使用']])
        for (const value of ['a', 'abcde']) {
            data.name = value
            await nextTick()
            await assert.rejects(form.value.validate(), error =>
                error instanceof core.AkoValidationError && error.fields.name[0] === '长度应为 2 到 4')
        }
        data.name = '可用'
        await nextTick()
        assert.equal(await form.value.validate(), true)
        await Promise.resolve().then(() => view.ako.ui.message.error(kit.name + ' 提示'))
        await until(() => [...document.querySelectorAll(kit.toast)].some(el => el.textContent.includes(kit.name)))
    })

    test(kit.name + ' 启动页登录后进入菜单', async t => {
        const logins = []
        const view = mount(kit, null, {api: () => ({
            auth: {isAuth: async () => false, login: async (...args) => logins.push(args)},
            menu: {all: async () => []}
        })})
        t.after(view.unmount)
        await until(() => view.root.querySelector('input[placeholder="请输入账号"]'))
        input(view.root.querySelector('input[placeholder="请输入账号"]'), 'admin')
        input(view.root.querySelector('input[placeholder="请输入密码"]'), 'pass')
        await nextTick()
        view.root.querySelector('.login-btn').click()
        await until(() => view.root.querySelector('.menu-wrapper')?.textContent.includes('仪表盘'))
        assert.deepEqual(logins, [['admin', 'pass']])
    })
}

test('Ant 表格保留固定列宽和数据列最小宽度', async t => {
    const row = {id: 1, name: '很长的字段内容'.repeat(20), code: 'A'}
    const view = mount(kits[1], () => h(core.AkoCustomComponentTable, {data: [row]}, {default: () => [
        h(core.AkoCustomComponentTableColumn, {type: 'selection', width: '55'}),
        h(core.AkoCustomComponentTableColumn, {prop: 'name', minWidth: 110, showOverflowTooltip: true}),
        h(core.AkoCustomComponentTableColumn, {prop: 'code', width: '20%'}),
        h(core.AkoCustomComponentTableColumn, {label: '操作', fixed: 'right', minWidth: '100'}, {default: () => '编辑'})
    ]}))
    t.after(view.unmount)

    const body = view.root.querySelector('.ant-table-body')
    await until(() => body?.textContent.includes(row.name))
    const widths = [...body.querySelectorAll('col')].map(col => col.style.width)
    assert.deepEqual(widths.slice(0, 3), ['55px', '', '20%'])
    assert.ok(!widths[3])
    assert.equal([...body.querySelectorAll('td')].find(cell => cell.textContent === '编辑').style.minWidth, '100px')
    const value = [...body.querySelectorAll('td')].find(cell => cell.textContent === row.name)
    assert.equal(value.style.minWidth, '110px')
    const text = value.querySelector('.ako-ant-cell-value')
    Object.defineProperties(text, {clientWidth: {value: 110}, scrollWidth: {get: () => text.textContent.length * 14}})
    text.dispatchEvent(new window.MouseEvent('mouseenter'))
    assert.equal(text.title, row.name)
})

for (const kit of kits.slice(2)) {
    test(kit.name + ' 按自定义行键回传原始行，翻页后清理选择', async t => {
        const first = {identifier: {key: 'first'}, name: '第一页'}
        const data = shallowRef([first])
        let current, checked
        const view = mount(kit, () => h(core.AkoCustomComponentTable, {
            data: data.value, rowKey: row => row.identifier.key,
            onCurrentChange: row => current = row, onSelectionChange: rows => checked = rows
        }, {default: () => [
            h(core.AkoCustomComponentTableColumn, {type: 'selection', width: '55'}),
            h(core.AkoCustomComponentTableColumn, {prop: 'name', fixed: 'right', minWidth: 110},
                {default: ({row, $index}) => row.name + '-' + $index})
        ]}))
        t.after(view.unmount)
        await until(() => view.root.querySelector('tbody')?.textContent.includes('第一页-0'))
        const row = view.root.querySelector('tbody tr')
        row.querySelector('td:last-child').click()
        row.querySelector('input[type=checkbox], [role=checkbox]').click()
        assert.equal(vue.toRaw(current), first)
        assert.equal(vue.toRaw(checked[0]), first)
        data.value = [{identifier: {key: 'next'}, name: '第二页'}]
        await until(() => view.root.querySelector('tbody')?.textContent.includes('第二页-0'))
        assert.equal(current, null)
        assert.equal(checked.length, 0)
    })
}

test('Arco 接受零时间戳，修改时间保留日期，清空回传 null', async t => {
    const state = reactive({date: '0', time: String(new Date(2024, 3, 8, 13, 15).getTime()), formatted: '162030'})
    const view = mount(arco, () => [
        h(core.AkoCustomComponentDatePicker, {modelValue: state.date, valueFormat: 'x', clearable: true,
            'onUpdate:modelValue': value => state.date = value}),
        h(core.AkoCustomComponentTimePicker, {modelValue: state.time, valueFormat: 'x', clearable: true,
            'onUpdate:modelValue': value => state.time = value}),
        h(core.AkoCustomComponentTimePicker, {modelValue: state.formatted, valueFormat: 'HHmmss', format: 'HH:mm', clearable: true,
            'onUpdate:modelValue': value => state.formatted = value})
    ])
    t.after(view.unmount)
    const [date, time, formatted] = view.root.querySelectorAll('input')
    const epoch = new Date(0)
    const day = [epoch.getFullYear(), epoch.getMonth() + 1, epoch.getDate()].map(n => String(n).padStart(2, '0')).join('-')
    assert.equal(date.value, day)
    assert.equal(time.value, '13:15:00')
    assert.equal(formatted.value, '16:20')
    time.click()
    await nextTick()
    input(time, '02:04:06')
    await nextTick()
    time.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
    await until(() => state.time === new Date(2024, 3, 8, 2, 4, 6).getTime())
    formatted.click()
    await nextTick()
    input(formatted, '20:45')
    await nextTick()
    formatted.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
    await until(() => state.formatted === '204500')
    for (const clear of view.root.querySelectorAll('.arco-picker-clear-icon')) clear.click()
    await until(() => state.time === null && state.date === null && state.formatted === null)
})

test('Arco 实例卸载只关闭自己的消息', async t => {
    const first = mount(arco, () => h('div'))
    const second = mount(arco, () => h('div'))
    t.after(second.unmount)
    const messages = () => [...document.querySelectorAll(arco.toast)].map(el => el.textContent)
    try {
        first.ako.ui.message.success('第一个实例')
        second.ako.ui.message.error('第二个实例')
        await until(() => messages().includes('第一个实例') && messages().includes('第二个实例'))
    } finally {
        first.unmount()
    }
    await until(() => !messages().includes('第一个实例'))
    assert.ok(messages().includes('第二个实例'))
})

test('自定义 Input 创建函数接收字段 v-model、属性和插槽', async t => {
    const ui = core.defineAkoUi({...antDesignVueUi, Input: {render(props, slots) {
        return h('label', [
            h('input', {placeholder: props.placeholder, value: props.modelValue,
                onInput: e => props['onUpdate:modelValue'](e.target.value)}),
            slots.append?.()
        ])
    }}})
    const data = reactive({text: '初始值'})
    const view = mount({...kits[1], create: () => new core.Ako(), ui}, ako => [
        h(ako.findTypeProvider('ako:text').search, {field: {name: '备注'}, modelValue: data.text,
            'onUpdate:modelValue': text => data.text = text}),
        h(core.AkoCustomComponentInput, {'model-value': data.text}, {append: () => h('b', '附加项')})
    ])
    t.after(view.unmount)
    input(view.root.querySelector('[placeholder="备注"]'), '已修改')
    await nextTick()
    assert.equal(data.text, '已修改')
    assert.equal(view.root.querySelectorAll('input')[1].value, '已修改')
    assert.equal(view.root.querySelector('b').textContent, '附加项')
})

test('单实例的 dialog 和 dialogList 使用当前弹窗宿主', async t => {
    const view = mount(kits[0], () => h('div'), {registerElementIcon: false})
    t.after(view.unmount)
    assert.equal(view.ako.app.component('User'), undefined)
    const early = core.dialog({content: h('div')})
    early.close()
    assert.equal(core.dialogList.value.length, 0)
    const handle = core.dialog({content: h('div', {id: 'legacy-dialog'})})
    await until(() => document.getElementById('legacy-dialog'))
    assert.equal(core.dialogList.value, view.ako.dialogs.list.value)
    handle.close()
    handle.close()
    await until(() => core.dialogList.value.length === 0)
})

test('嵌套弹窗按实例和条目关闭', async t => {
    const views = kits.map(kit => mount(kit, () => h('div')))
    t.after(() => views.forEach(it => it.unmount()))
    const content = defineComponent({
        props: ['label'], emits: ['close', 'title'],
        setup(props, {emit}) {
            const ako = inject(core.AkoSymbol)
            return () => h('button', {id: props.label, onClick: () => emit('title', ako.options.channel + props.label)}, props.label)
        }
    })
    for (const [i, view] of views.entries()) {
        view.ako.dialog({content: h(content, {label: 'outer' + i})})
        const inner = view.ako.dialog({content: () => h(content, {label: 'inner' + i})})
        await until(() => document.getElementById('inner' + i))
        const body = document.getElementById('inner' + i).closest('[role=dialog]')
        document.getElementById('inner' + i).click()
        await until(() => body.textContent.includes('managerinner' + i))
        body.querySelector(kits[i].close).click()
        await until(() => view.ako.dialogs.list.value.length === 1)
        inner.close()
        assert.ok(document.getElementById('outer' + i))
    }
    assert.throws(() => core.dialog({content: h('div')}), /ako.dialog/)
    views[0].ako.dialogs.list.value[0].close()
    await until(() => views[0].ako.dialogs.list.value.length === 0)
    assert.equal(views[1].ako.dialogs.list.value.length, 1)
})

after(() => dom.window.close())
