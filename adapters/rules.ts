import type {AkoFieldRule} from "../src/ui/validation.ts";

export function fieldRules(rules?: AkoFieldRule | AkoFieldRule[], method: 'validator' | 'asyncValidator' = 'asyncValidator') {
    if (!rules) return undefined
    return (Array.isArray(rules) ? rules : [rules]).map(rule => {
        if (!rule.check) return rule
        const {check, message, ...options} = rule
        return {...options, [method]: async (_rule: any, value: any) => check(value)}
    })
}

export function formRules(rules?: Record<string, AkoFieldRule | AkoFieldRule[]>, method: 'validator' | 'asyncValidator' = 'asyncValidator') {
    if (!rules) return undefined
    return Object.fromEntries(Object.entries(rules).map(([field, values]) => [field, fieldRules(values, method)]))
}
