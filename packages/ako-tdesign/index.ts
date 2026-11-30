import {Ako as CoreAko} from "@ako-dev/ako-vue";
import {tdesignUi} from "./src/adapter.ts";

export * from "@ako-dev/ako-vue";
export {tdesignUi}

export class Ako extends CoreAko {
    constructor() {
        super(tdesignUi)
    }
}
