import axios from "axios";
import {EditField} from "../type/model/edit/EditField.ts";
import {EditModel} from "../type/model/edit/EditModel.ts";

export interface AkoFieldRule {
    required?: boolean
    pattern?: RegExp
    min?: number
    max?: number
    message?: string
    trigger?: 'blur' | 'change'
    check?: (value: any) => void | Promise<void>
}

export function editRules(model: EditModel, field: EditField, data: () => {}): AkoFieldRule[] {
    const rules: AkoFieldRule[] = []
    for (const v of field.edit.validate) {
        const rule: AkoFieldRule = {trigger: 'blur', message: v.message}
        if (v.require) rule.required = true
        else if (v.regexp) rule.pattern = new RegExp(v.regexp)
        else if (v.min != null || v.max != null) {
            rule.min = v.min
            rule.max = v.max
        } else if (v.fetch) {
            rule.check = async value => {
                const resp = await axios.post(v.fetch, {model: model.id, field: field.id, data: data(), value})
                    .catch(err => { throw new Error(`参数远程验证失败: ${err.message}`) })
                if (!resp.data.success) throw new Error(v.message)
            }
        } else if (v.eval) {
            rule.check = async value => {
                const fun = eval("async (value, data, model, field) => {" + v.eval + "}")
                const error = await fun(value, data(), model, field).catch(() => { throw new Error(v.message) })
                if (error) throw error instanceof Error ? error : new Error(String(error))
            }
        } else continue
        rules.push(rule)
    }
    return rules
}
