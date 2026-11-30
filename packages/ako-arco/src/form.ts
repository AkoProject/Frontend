import {Form, FormItem, type FieldRule, type ValidatedError} from "@arco-design/web-vue";
import {defineComponent, h, inject, InjectionKey, PropType, provide} from "vue";
import type {AkoFieldRule, AkoUiAdapter} from "@ako-dev/ako-vue";

type Rules = AkoFieldRule | AkoFieldRule[]
const formRulesKey: InjectionKey<(field: string) => Rules | undefined> = Symbol("ArcoFormRules")

function ruleList(rules: Rules = []) {
    return Array.isArray(rules) ? rules : [rules]
}

function nativeRules(rules?: Rules): FieldRule[] | undefined {
    if (!rules) return
    return ruleList(rules).flatMap(({required, pattern, min, max, check, message}) => {
        const result: FieldRule[] = []
        if (required || pattern) result.push({required, match: pattern, message})
        if (min != null || max != null) result.push({validator(value, done) {
            if (value == null || value === '') return done()
            const size = typeof value === 'number' ? value : value.length
            if (min != null && size < min) return done(message ?? '不能小于 ' + min)
            if (max != null && size > max) return done(message ?? '不能大于 ' + max)
            done()
        }})
        if (check) result.push({async validator(value, done) {
            try {
                await check(value)
                done()
            } catch (reason) {
                done(reason?.message ?? message ?? String(reason))
            }
        }})
        return result
    })
}

// Arco 在表单项上配置校验时机，表单级规则的 trigger 也需要传给对应的项。
const FormRules = defineComponent({
    props: {rules: Object as PropType<Record<string, Rules>>},
    setup(props, {slots}) {
        provide(formRulesKey, field => props.rules?.[field])
        return () => slots.default?.()
    }
})

export const arcoForm: AkoUiAdapter['Form'] = {
    render: ({model, inline, labelWidth, labelPosition, rules, ...props}, slots) => {
        const width = typeof labelWidth === 'number' ? labelWidth + 'px' : labelWidth
        return h(Form, {...props, class: [props.class, 'ako-arco-form'], model: model ?? {},
            layout: inline ? 'inline' : labelPosition === 'top' ? 'vertical' : 'horizontal',
            labelAlign: labelPosition === 'left' ? 'left' : 'right', labelColProps: {flex: width && width !== 'auto' ? width : 'none'},
            wrapperColProps: {flex: inline ? 'none' : 1},
            rules: rules && Object.fromEntries(Object.keys(rules).map(key => [key, nativeRules(rules[key])]))
        }, {...slots, default: () => h(FormRules, {rules}, slots)})
    },
    async validate(form) {
        const errors = await form.validate()
        if (errors) throw errors
        return true
    },
    fieldErrors(reason) {
        if (!reason || typeof reason !== 'object') return
        const fields = Object.entries(reason) as [string, ValidatedError][]
        if (!fields.length || !fields.every(([, error]) => typeof error?.message === 'string')) return
        return Object.fromEntries(fields.map(([name, error]) => [name, [error.message]]))
    }
}

export const arcoFormItem: AkoUiAdapter['FormItem'] = {
    render: ({prop, rules, validateTrigger, ...props}, slots) => {
        const formRules = inject(formRulesKey, undefined)
        const triggers = [...new Set(ruleList(rules ?? formRules?.(prop)).map(rule => rule.trigger ?? 'change'))]
        return h(FormItem, {...props, field: prop, rules: nativeRules(rules),
            validateTrigger: validateTrigger ?? (triggers.length ? triggers : undefined)}, slots)
    }
}
