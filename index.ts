import {Ako as CoreAko} from "./src/ako.ts";
import {elementPlusUi} from "./adapters/element-plus.ts";

export * from "./export.ts";
export {elementPlusUi}

export class Ako extends CoreAko {
    constructor() {
        super(elementPlusUi)
    }
}
