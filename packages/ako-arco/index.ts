import {Ako as CoreAko} from "@ako-dev/ako-vue";
import {arcoUi} from "./src/adapter.ts";

export * from "@ako-dev/ako-vue";
export {arcoUi}

export class Ako extends CoreAko {
    constructor() {
        super(arcoUi)
    }
}
