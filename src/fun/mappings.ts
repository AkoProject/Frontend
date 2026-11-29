import {enumMapOf} from "./enum.ts";
import type {Ako} from "../ako.ts";
import type {DbModel} from "../type/DbModel.ts";

export interface LegacyMappingField {
    subtype?: number
    content?: string
    enum?: string[]
}

export function openMappingDialog(ako: Ako, model: DbModel, select: (row: {}) => void) {
    const dialog = ako.dialog({
        title: `选择${model.name}`,
        style: {width: 'min(1400px, calc(100% - 32px))', height: 'calc(100% - 200px)'},
        content: () => ako.createEntityView(model, row => {
            select(row)
            dialog.close()
        })
    })
}

export function findMappingEntity(id: number, content: string, mappings: {}): string {
    const [mapping, matchField, display] = content.split("|")
    const mappingEntities = mappings[mapping]
    const mappingEntity = mappingEntities?.find(it => it[matchField] === id)
    return mappingEntity ? mappingEntity[display] : `找不到 ${mapping}: ${matchField} = ${id}`
}

export function findEnumMappingEntity(id: number, enumField: any, contents: string[], mappings: {}) {
    return findMappingEntity(id, enumMapOf(contents, enumField), mappings)
}
