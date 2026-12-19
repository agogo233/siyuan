import * as assert from "node:assert/strict";
import {test} from "node:test";
import {loadModule} from "../testSupport/loadModule";

const builtinFont = {
    family: "LXGWWenKaiGBLite-Regular",
    weight: 400,
    displayName: "LXGW WenKai GB Lite",
    aliases: ["霞鹜文楷"],
};
const systemFont = {family: "System Sans", displayName: "System Sans", weight: 400};
const customFont = {
    id: "a".repeat(64),
    family: "SiYuanCustomFont-" + "a".repeat(64),
    weight: 400,
    displayName: "Imported Font",
    url: "/custom-fonts/" + "a".repeat(64),
};

interface IAvailableFontItem {
    family: string;
    weight: number;
    displayName?: string;
    aliases?: string[];
    id?: string;
}

interface IAvailableFonts {
    loadAvailableFonts: () => Promise<{
        customFontSupported: boolean;
        customFonts: unknown[];
        fontItems: IAvailableFontItem[];
    }>;
}

interface ILoadOptions {
    customFontSupported?: boolean;
    systemFonts?: () => Promise<unknown[]>;
    customFonts?: () => Promise<unknown[]>;
}

const load = (options: ILoadOptions = {}) => {
    let synced: unknown[] | undefined;
    const systemLoader = options.systemFonts ?? (async () => [systemFont]);
    const customLoader = options.customFonts ?? (async () => [customFont]);
    const supported = options.customFontSupported ?? true;
    return {
        synced: () => synced && Array.from(synced),
        load: () => loadModule<IAvailableFonts>("src/util/availableFont.ts", {
            require: (name: string) => {
                if (name === "./customFont") {
                    return {
                        supportsCustomFonts: () => supported,
                        loadCustomFonts: customLoader,
                        syncCustomFonts: (fonts: unknown[]) => {
                            synced = fonts;
                        },
                    };
                }
                if (name === "./systemFont") {
                    return {loadSystemFonts: systemLoader};
                }
                return {};
            },
        }).loadAvailableFonts(),
    };
};

test("builtin fonts lead the selectable list without a removable id", async () => {
    const harness = load();
    const fonts = await harness.load();
    assert.equal(fonts.fontItems[0].family, builtinFont.family);
    assert.equal(fonts.fontItems[0].displayName, builtinFont.displayName);
    assert.equal(fonts.fontItems[0].weight, 400);
    assert.deepEqual(Array.from(fonts.fontItems[0].aliases ?? []), builtinFont.aliases);
    assert.ok(!("id" in fonts.fontItems[0]));
});

test("custom and system fonts follow the builtin entries", async () => {
    const harness = load();
    const fonts = await harness.load();
    // 被测模块运行在 vm 上下文中，数组需拷贝回主上下文再比较。
    assert.deepEqual(Array.from(fonts.fontItems.map((font) => font.family)),
        [builtinFont.family, customFont.family, systemFont.family]);
    assert.equal(fonts.customFontSupported, true);
    assert.deepEqual(harness.synced(), [customFont]);
});

test("unsupported custom fonts keep the builtin entries selectable", async () => {
    const harness = load({customFontSupported: false});
    const fonts = await harness.load();
    assert.equal(fonts.customFontSupported, false);
    assert.deepEqual(Array.from(fonts.customFonts), []);
    assert.equal(fonts.fontItems[0].family, builtinFont.family);
});

test("loader failures degrade without losing the builtin entries", async () => {
    const failing = load({systemFonts: () => Promise.reject(new Error("unavailable"))});
    const fonts = await failing.load();
    assert.deepEqual(Array.from(fonts.fontItems.map((font) => font.family)), [builtinFont.family, customFont.family]);
});
