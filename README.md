# FC Online Arcade

一个可在浏览器直接运行的 FC（红白机）在线游戏厅原型，支持从 `roms/` 目录自动同步游戏数据与封面，提供分类、搜索与弹窗游玩。

## 快速启动

```bash
# 1) 把 .nes ROM 放到 roms/ 目录（已支持批量）

# 2) 同步 ROM -> 游戏数据/封面（每次增删 ROM 后执行）
node scripts/generate-games.mjs

# 3) 生成游戏截图封面（可选，推荐）
# 未支持 mapper 的 ROM 会自动回退到 SVG 封面
node scripts/generate-screen-covers.mjs

# 4) 从 libretro 拉取封面（可选，推荐）
node scripts/fetch-libretro-boxarts.mjs

# 5) 启动静态服务
python3 -m http.server 8080
```

打开：`http://127.0.0.1:8080`

## 角色分工对应

- `product`
  - `docs/PRD.md`
  - `docs/ARCH.md`
- `emulator-dev`
  - `src/emulator/nes-emulator.js`
- `ui-dev`
  - `index.html`
  - `styles/main.css`
  - `src/ui/app.js`
- `data-dev`
  - `src/data/games.js`
  - `scripts/generate-games.mjs`
  - `scripts/generate-screen-covers.mjs`
  - `scripts/fetch-libretro-boxarts.mjs`
  - `scripts/rom-map.tsv`
  - `assets/boxarts/*.png`
  - `assets/covers/*.svg`
  - `assets/screens/*.png`
  - `roms/*.nes`

## 功能清单

- 按 `roms/` 自动生成游戏卡片（中英文名、年份、分类、评分、封面）
- 搜索（中文/英文）
- 分类筛选
- 弹窗播放器
  - 启动
  - 暂停/继续
  - 重置
  - 静音
  - 全屏
- 键盘映射
  - `方向键`：移动
  - `Z`：A
  - `X`：B
  - `Enter`：Start
  - `Shift`：Select

## 数据与 ROM 说明

- `scripts/generate-games.mjs` 会扫描 `roms/*.nes`，自动把 ROM 整合进 `src/data/games.js`。
- 每个条目都会生成独立封面文件：`assets/covers/fc-xxx.svg`，并通过 `coverFile` 字段渲染。
- 前端封面优先级：`assets/boxarts/fc-xxx.png` -> `assets/screens/fc-xxx.png` -> `assets/covers/fc-xxx.svg`。
- 已存在条目会尽量保留原有元数据；新 ROM 会自动分配 `id`、分类、评分和封面。
- 支持文件名带空格的 ROM（前端已做 URL 编码加载）。
- 同步时会解析 ROM 的 mapper，卡片会标记 `Mxx` 以及是否受当前 `jsnes` 内核支持。
- 对于不支持的 mapper，页面会显示“查看原因”，并在弹窗里提示不支持原因，避免误以为卡死。
- 当检测到真实命名 ROM 时，会自动忽略历史 `fc-xxx.nes` 镜像文件，避免重复卡片。
- 同步时会按 ROM 内容哈希去重，相同内容只保留一个条目。
