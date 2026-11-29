import {ButtonEntry} from "../type/model/button/ButtonEntry.ts";
import type {AkoMessage} from "../ui/adapter.ts";
import axios from "axios";
import {AkoOptions} from "../type/AkoOptions.ts";
import {Ako} from "../ako.ts";
import {BaseModel} from "../type/model/base/BaseModel.ts";
import {EditModel} from "../type/model/edit/EditModel.ts";
import {createVNode} from "vue";

export interface ProButton extends ButtonEntry {
    loading: boolean
    execute: (single: any | undefined, multi: any[]) => Promise<void>
}

interface UrlParam {
    name: string
    type: string
    location: 'path' | 'body'
    data?: any
}

function buttonUrl(url: string, messageService: AkoMessage) {
    const paramMap: UrlParam[] = []
    let paramBuilder = ''
    let ks = false
    let i = 0

    let body = false

    function error(message: string) {
        messageService.error(message)
        throw new Error(message)
    }

    function buildParam() {
        if (paramBuilder.length < 2 || paramBuilder[0] != '{')
            error('URL 解析失败！在' + url + '位置' + (i - paramBuilder.length) + ' - ' + i + '处，参数必须以 "{" 开头，以 "}" 结尾')
        const name = paramBuilder.substring(1)
        let type = 'single'
        if (name.startsWith('__')) type = 'env'
        if (name == 'ids' || name == 'multi' || name.startsWith('multi.')) type = 'multi'

        paramMap.push({
            name: name,
            type: type,
            location: body ? 'body' : 'path'
        })
        paramBuilder = ''
    }

    for (; i < url.length; i++) {
        let char = url.charAt(i)
        let zy = false
        if (char == '\\') {
            i++
            zy = true
            char = url.charAt(i)
        }
        if (!ks) {
            if (!zy && char == '$') ks = true
            if (!zy && char == '#') body = true
        } else {
            if (char == '}') {
                buildParam()
                ks = false
                body = false
            } else paramBuilder += char
        }
    }
    if (paramBuilder != '') error('URL 解析失败！URL 尾存在无法解析的参数！')

    return paramMap
}

function object2path(data: any) {

}

function toPathParam(data: any | undefined) {
    if (data == undefined) return 'null'
    if (typeof data == 'string') return data
    if (Array.isArray(data)) return data.map(it => toPathParam(it)).join(',')
    if (typeof data == 'object') return JSON.stringify(data)
    return String(data)
}

function buttonUrl2(url: string, params: UrlParam[], single: any | undefined, multi: any[] | undefined, options: AkoOptions) {
    // const paramMap: Record<string, string> = {}

    if (!multi) multi = []

    params.forEach(item => {
        const it = item.name
        let data: any
        if (it == 'id') data = single?.id
        else if (it == 'ids') data = multi.map(it => it.id)
        else if (it.startsWith('multi.')) {
            const field = it.substring(6)
            data = multi.map(it => it[field])
        } else if (it.startsWith('__BASE_URL')) data = options.baseUrl
        else if (it == 'multi') data = multi
        else if (it == 'single') data = single
        else data = single ? single[it] : undefined

        if (item.location == 'path') item.data = toPathParam(data)
        else item.data = JSON.stringify(data)
    })

    let body = undefined
    params.forEach(it => {
        if (it.location == 'path')
            url = url.replace('${' + it.name + '}', it.data)
    })
    if (url.includes('#')) {
        const data = url.split('#', 2)
        url = data[0]
        body = data[1]
    }

    return {url, body}
}

export function toProButton(
    button: ButtonEntry,
    ako: Ako,
    model: BaseModel,
    search: () => void,
    edit: (e: any, options?: {
        width?: string,
        title?: string,
        model?: EditModel,
        save?: (data: any) => Promise<void>
    }) => void
): ProButton {
    let execute
    if (button.url) {
        const params = buttonUrl(button.url, ako.ui.message)
        const mustSingle = params.some(it => it.type == 'single')
        const mustMulti = params.some(it => it.type == 'multi')

        execute = async (single: any | undefined, multi: any[] | undefined) => {
            if (mustMulti && !multi?.length) {
                ako.ui.message.error('请至少勾选一条记录！')
                return
            }
            if (mustSingle && !single) {
                ako.ui.message.error('请单选选中一条记录！')
                return
            }

            const {url, body} = buttonUrl2(button.url!, params, single, multi, ako.options)


            if (button.method == "popup") {
                window.open(url)
                return
            }
            const result = axios.request({url: url, method: button.method, data: body})

            const data = (await result).data
            const code = data?.code ?? 0
            const message = data?.message ?? (code == 0 ? '操作成功！' : '操作失败！')
            if (code == 0) ako.ui.message.success(message)
            else ako.ui.message.error(message)
        }
    }
    if (button.edit) {
        const dataFun = button.edit.data ? eval("(it) => " + button.edit.data) : (it: any) => it
        execute = async (single: any | undefined, multi: any[] | undefined) => {
            return edit(dataFun(single ?? {}), button.edit)
        }
    }
    if (button.dialog) {
        execute = async (single: any | undefined, multi: any[] | undefined) => {
            if (button.dialog?.needSingle && !single) {
                ako.ui.message.error('请单选选中一条记录！')
                return
            }
            if (button.dialog?.needMulti && (!multi || multi.length == 0)) {
                ako.ui.message.error('请至少勾选一条记录！')
                return
            }
            ako.dialog({
                title: button.dialog.title,
                style: button.dialog.style,
                showClose: button.dialog.close ?? false,
                content: () => createVNode(ako.findComponent(button.dialog?.component), {
                    single: single,
                    multi: multi,
                    model: model,
                    search: search,
                    edit: edit,
                })
            })
        }
    }
    if (button.eval) {
        const fun = eval("async(single,multi,props) => {" + button.eval + "}")
        execute = async (single: any | undefined, multi: any[] | undefined) => await fun(single, multi, {
            model: model,
            search: search,
            edit: edit,
            api: ako.api,
            dialog: options => ako.dialog(options),
        })
    }
    if (button.panel) {
        const panel = button.panel
        const dataFun = panel.data ? eval("(it) => " + panel.data) : (it: any) => it
        const params = panel.url ? buttonUrl(panel.url, ako.ui.message) : []
        const mustSingle = params.some(it => it.type == 'single')

        let save: (data: any, single?: any) => Promise<void>
        if (panel.id == "" && panel.url == undefined) {
            const errorMsg = `请配置按钮 ${button.name} 的 panel.url 或 panel.id！`
            save = async () => ako.ui.message.error(errorMsg)
            ako.ui.message.error(errorMsg)
        } else {
            if (panel.url != undefined) {
                const method = panel.method ?? 'post'
                save = async (data: any, single: any) => {
                    const {url} = buttonUrl2(panel.url, params, single, undefined, ako.options)
                    const result = axios.request({url: url, method: method, data: data})
                    const resData = (await result).data
                    const code = resData?.code ?? 0
                    const message = resData?.message ?? (code == 0 ? '操作成功！' : '操作失败！')
                    if (code == 0) ako.ui.message.success(message)
                    else ako.ui.message.error(message)
                }
            } else save = ako.createSaveFun(button.panel)
        }


        execute = async (single: any | undefined, multi: any[] | undefined) => {
            if (mustSingle && !single) {
                ako.ui.message.error('请单选选中一条记录！')
                return
            }

            return edit(dataFun(single ?? {}), {
                model: button.panel,
                title: button.name,
                save: async (data) => {
                    await save(data, single)
                    search()
                }
            })
        }
    }
    return {
        ...button,
        loading: false,
        execute: execute
    }
}
