# FC 在线游戏厅技术设计

## 1. 技术栈
- HTML5 + CSS3 + Vanilla JavaScript（ES Modules）
- `jsnes` 作为 NES 模拟器核心（浏览器端）
- 本地静态资源（`roms/` + `src/data/games.js`）

## 2. 目录结构
- `index.html`：页面骨架与播放器弹窗。
- `styles/main.css`：视觉样式与响应式布局。
- `src/ui/app.js`：UI 交互、搜索、分类、弹窗控制。
- `src/emulator/nes-emulator.js`：模拟器引擎封装。
- `src/data/games.js`：游戏元数据（100+）。
- `roms/`：ROM 文件。
- `scripts/bootstrap-roms.sh`：下载 demo ROM 并批量生成可运行 ROM 文件。

## 3. 模块边界
### 3.1 数据层（data-dev）
输出标准化字段：
- `id`
- `nameZh`
- `nameEn`
- `year`
- `category`
- `rating`
- `romFile`

### 3.2 模拟器层（emulator-dev）
`NesEmulator` 对外暴露：
- `start(romPath)`
- `pause()` / `resume()` / `togglePause()`
- `reset()`
- `stop()`
- `setMuted(boolean)`

内部职责：
- 将 `onFrame` 输出写入 Canvas。
- 将 `onAudioSample` 缓冲并通过 Web Audio 播放。
- 管理 60fps 主循环。
- 绑定并转发键盘输入到 `jsnes.Controller`。

### 3.3 UI 层（ui-dev）
职责：
- 渲染游戏卡片和分类标签。
- 处理搜索/筛选状态。
- 控制弹窗打开关闭与播放器状态按钮。
- 展示加载状态、错误提示。

## 4. 数据流
1. 页面加载 -> 读取 `GAMES`。
2. UI 根据搜索词和分类过滤数据并渲染卡片。
3. 用户点击卡片 -> 打开弹窗 -> 调用 `NesEmulator.start(romPath)`。
4. 模拟器循环输出视频与音频。

## 5. 风险与约束
- 浏览器自动播放策略要求在用户手势后恢复 AudioContext。
- ROM 体积增加会影响首次下载速度。
- 如替换为商业 ROM，需由内容提供方确保授权合规。
