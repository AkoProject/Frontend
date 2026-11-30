import {Ako as CoreAko} from "@ako-dev/ako-vue";
import {naiveUi} from "./src/adapter.ts";

export * from "@ako-dev/ako-vue";
export {naiveUi}

export class Ako extends CoreAko {
    constructor() {
        super(naiveUi)
    }
}
