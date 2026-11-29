import {Ako as CoreAko} from "@ako-dev/ako-vue";
import {antDesignVueUi} from "./src/adapter.ts";

export * from "@ako-dev/ako-vue";
export {antDesignVueUi}

export class Ako extends CoreAko {
    constructor() {
        super(antDesignVueUi)
    }
}
