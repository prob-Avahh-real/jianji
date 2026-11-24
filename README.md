# 简记

灵感捕捉记录软件，支持 **iOS** 与 **Android**。

打开即写：文字、语音、智能戒指/手杖快捷操作。本地存储，无需账号。

## 功能

- 一键捕捉灵感（文字 / 语音）
- 标签、搜索、置顶
- 本地持久化（localStorage）
- 智能设备：戒指倾斜浏览、晃动打开；手杖轻敲新建/保存
- 手表小屏适配

## 开发

```bash
npm install
npm test
npm run build
```

浏览器预览：打开 `www/index.html`，或用任意静态服务器指向 `www/`。

## 移动端

```bash
# Android
npm run sync:android
npm run open:android
# 或在 android/ 下：./gradlew assembleDebug

# iOS（需 macOS + Xcode）
npm run sync:ios
npm run open:ios
```

修改 `index.html` / `src/` 后执行 `npm run build`，再 `npx cap sync`。

## 项目结构

```
index.html          # UI
src/app.js          # 交互
src/store.js        # 笔记存储
src/wearable-input.js
android/ / ios/     # Capacitor 原生工程
www/                # 构建产物
```
