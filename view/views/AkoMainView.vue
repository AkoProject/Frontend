<template>
    <ako-ui-host>
        <AkoCustomComponentContainer class="hFull">
            <AkoCustomComponentAside width="240px" class="hFull menu ako-menu">
                <div class="logo">
                    <component :is="ako.options.mainLogo"/>
                </div>
                <div class="menu-wrapper">
                    <AkoCustomComponentMenu :items="sortedMenus" :active="currentSelect.id" @select="clickMenu"/>
                </div>
            </AkoCustomComponentAside>
            <AkoCustomComponentMain style="padding: 0">
                <div class="header">
                    <AkoCustomComponentScrollbar class="tab">
                        <div class="scrollbar-flex-content">
                            <ako-tab-button
                                v-for="item in openMenus"
                                :key="item.id"
                                :name="item.name"
                                :is-selected="currentSelect === item"
                                :closeable="item.closeable"
                                @click="clickTab(item)"
                                @close="closeTab(item)"
                            />
                        </div>
                    </AkoCustomComponentScrollbar>
                </div>
                <div class="body">

                    <div class="page">
                        <component v-for="item in openMenus" :key="item.id" :is="item.page" v-show="currentSelect === item"/>
                    </div>
                </div>
            </AkoCustomComponentMain>
        </AkoCustomComponentContainer>
    </ako-ui-host>
</template>

<script setup lang="ts">
import {
    AkoCustomComponentAside,
    AkoCustomComponentContainer,
    AkoCustomComponentMain,
    AkoCustomComponentMenu,
    AkoCustomComponentScrollbar
} from "../../src/ui/components.ts";
import AkoUiHost from "../components/AkoUiHost.vue";
import {computed, inject, onMounted, ref} from "vue";
import AkoTabButton from "../components/AkoTabButton.vue";
import {MenuItem} from "../../src/type/MenuItem.ts";
import {MenuAble} from "../../src/type/MenuAble.ts";
import {MenuGroup} from "../../src/type/MenuGroup.ts";
import {AkoApiSymbol, AkoOptionsSymbol, AkoSymbol} from "../../src/ako.ts";

const ako = inject(AkoSymbol)
const api = inject(AkoApiSymbol)

const options = inject(AkoOptionsSymbol)
const menuTree = ref<MenuAble[]>([options.dashboard, ...options.menuItems])
const menus = ref<MenuItem[]>([])
const openMenus = ref<MenuItem[]>([options.dashboard])
const currentSelect = ref<MenuItem>(options.dashboard)

function flattenMenuTree(items: MenuAble[]) {
    items.forEach(item => {
        if (item['children'] == undefined) menus.value.push(item as MenuItem)
        else flattenMenuTree((item as MenuGroup).children)
    })
}

function sortMenus(items: MenuAble[]): MenuAble[] {
    return [...items].sort((a, b) => a.index - b.index).map(it => {
        const children = (it as MenuGroup).children
        return children ? {...it, children: sortMenus(children)} : it
    })
}

const sortedMenus = computed(() => sortMenus(menuTree.value))

onMounted(async () => {
    menuTree.value.push(...(await api.menu.all()))
    flattenMenuTree(menuTree.value)
})

function changePage(item: MenuItem) {
    currentSelect.value = item
}

function clickMenu(id: string) {
    const item = menus.value.find(value => value.id == id)
    if (item == undefined) return;
    if (currentSelect.value == item) return
    if (!openMenus.value.some(value => value == item))
        openMenus.value.push(item)
    changePage(item)
}

function clickTab(item: MenuItem) {
    changePage(item)
}

function closeTab(item: MenuItem) {
    openMenus.value = openMenus.value.filter(value => value != item)
    changePage(options.dashboard)
}


</script>

<style scoped>

.menu {
    background: #171717;
    overflow-y: auto;
}

.menu :deep(.menu-item-name){
    margin-left: 5px;
}

.menu-wrapper{
    padding: 0 12px;
}


.logo {
    height: 56px;
    border-bottom: 1px solid rgba(174,187,204,.2);
    -ms-flex-direction: row;
    flex-direction: row;
    -ms-flex-align: center;
    align-items: center;
    -ms-flex-pack: center;
    justify-content: center
}
.header{
    height: 56px;
    background: #fff;
    box-shadow: 0 2px 7px 0 rgba(5, 34, 97, .1);
    position: relative;
    z-index: 2;
}

.body {
    box-sizing: border-box;
    height: calc(100% - 56px);
    width: 100%;
    background: #f4f7f9;
    padding: 20px;
}

.tab {
    box-sizing: border-box;
    border-radius: 4px;
    background-color: #fff;
    height: 100%;
    padding: 8px 24px;
    width: 100%;
}
.scrollbar-flex-content {
    display: flex;
    align-items: center;
    min-height: 100%;
}

.page {
    height: 100%;
}
</style>
