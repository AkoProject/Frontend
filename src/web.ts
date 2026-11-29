import {createApp} from "vue";
import {Ako} from "./ako.ts";
import {elementPlusUi} from "../adapters/element-plus.ts";
import AkoBootView from "../view/views/AkoBootView.vue";

createApp(AkoBootView)
    .use(new Ako(), {baseUrl: "/api/ako/", ui: elementPlusUi})
    .mount("#app")
