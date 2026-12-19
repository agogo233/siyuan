import {ICustomFont, loadCustomFonts, syncCustomFonts, supportsCustomFonts} from "./customFont";
import {loadSystemFonts} from "./systemFont";
import type {IFontItem} from "./systemFontCore";

// 内置字体随 appearance/fonts 目录打包伺服，@font-face 定义见 _typography.scss。
// 不带 id 时设置列表不显示删除项；aliases 供中文搜索命中。
// 用户手动导入同一字体文件会得到同名条目，删除与导出嵌入行为与内置项不同，故不做去重。
const BUILTIN_FONTS: IFontItem[] = [
    {family: "LXGWWenKaiGBLite-Regular", weight: 400, displayName: "LXGW WenKai GB Lite", aliases: ["霞鹜文楷"]},
];

export const loadAvailableFonts = async () => {
    const customFontSupported = supportsCustomFonts();
    const [systemResult, customResult] = await Promise.allSettled([
        loadSystemFonts(),
        customFontSupported ? loadCustomFonts() : Promise.resolve([] as ICustomFont[]),
    ]);
    const systemFonts: IFontItem[] = systemResult.status === "fulfilled" ? systemResult.value : [];
    const customFonts = customResult.status === "fulfilled" ? customResult.value : [];
    if (systemResult.status === "rejected") {
        console.warn("load system fonts failed", systemResult.reason);
    }
    if (customResult.status === "rejected") {
        console.warn("load custom fonts failed", customResult.reason);
    } else if (customFontSupported) {
        syncCustomFonts(customFonts);
    }
    return {customFontSupported, customFonts, fontItems: [...BUILTIN_FONTS, ...customFonts, ...systemFonts]};
};
