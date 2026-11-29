import {createApp} from "vue";
import {Ako, AkoBootView} from "@ako-dev/ako-element";

createApp(AkoBootView)
    .use(new Ako(), {baseUrl: "/api/ako/"})
    .mount("#app")
