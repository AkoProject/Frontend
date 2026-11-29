import {Ako as CoreAko} from "@ako-dev/ako-vue";
import {elementPlusUi} from "./src/adapter.ts";

export * from "@ako-dev/ako-vue";
export {elementPlusUi}

export class Ako extends CoreAko {
    constructor() {
        super(elementPlusUi)
    }
}
