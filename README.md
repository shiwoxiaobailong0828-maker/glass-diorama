# 玻璃微景观 · Glass Diorama

一个封存在透明玻璃方盒里的浮空微缩世界 —— 雪山、瀑布、池塘、森林、发光云朵，
纯 WebGL 手写，单文件 HTML，双击即看，完全离线可用。

![预览](media/preview.jpg)

> 🌧 雨天效果预览：[media/preview-rain.jpg](media/preview-rain.jpg)
> 🎬 8 秒巡览视频：[media/tour.mp4](media/tour.mp4)

## 在线看

**https://shiwoxiaobailong0828-maker.github.io/glass-diorama/**

## 里面有什么

| 部分 | 做法 |
|---|---|
| **玻璃方盒** | 低透明度物理材质 + 菲涅尔边缘光 + 细亮棱边；雨天表面会自动挂水珠并往下滑 |
| **浮空圆岛** | 极坐标高度场，顶点哈希抖动打散网格环带，平面着色出切面感 |
| **岛底断面** | 碗形收口，草根 → 表土 → 深土 → 岩层分层，叠横向岩层与纵向裂隙 |
| **低多边形雪山** | 四座独立尖峰网格，径向噪声做锯齿轮廓，雪线随高度与坡度变化 |
| **瀑布** | 沿岩面法线外推的水带，自定义 shader 做流动条纹、泡沫与边缘渐隐 |
| **池塘** | 自定义水面 shader，含视角相关天光反射、瀑布落点同心涟漪、雨天雨点涟漪 |
| **荷叶荷花** | 带 V 形缺口与上卷边缘的圆盘；四层花瓣（9/8/6/4）由深粉渐变到瓣尖浅粉 |
| **森林** | 约 460 棵针叶/阔叶树混合，按高度与坡度做矮化，带橙色果实 |
| **草地** | 11000 株实例化草叶，5 片一簇，逐顶点渐变色 |
| **雨系统** | 1200 条 GPU 驱动的雨丝 + 水汽 + 玻璃挂水 + 湖面涟漪，一键开关、平滑过渡 |
| **氛围** | 夜空渐晕、三朵悬空发光云、光柱、浮尘、浮空碎石 |
| **后期** | ACES 色调映射、两级 Bloom、暗角、色散、饱和度补偿、8-bit 抖动去色带 |

## 操作

| 操作 | 效果 |
|---|---|
| 拖动 / 滚轮 | 环绕、缩放 |
| ☀ 白昼 / ◑ 黄昏 / ☾ 深夜 | 三套光色预设 |
| ▶ 巡览 | 8 秒电影运镜，中途自动下雨再放晴 |
| ☂ 下雨 | 雨系统开关 |
| ⟳ 环绕 | 自动旋转 |
| ⏸ 静止 | 冻结时间（瀑布、云、草、雨都停） |
| ⌂ 复位 / ⤓ 截图 / ⛶ 全屏 | 复位机位、存 PNG、全屏 |

## 快速开始

直接打开构建好的单文件：

```
docs/index.html
```

## 从源码构建

需要 Windows PowerShell（需要联网，会从 jsDelivr 拉取 three.js 0.169.0 并内联）：

```powershell
powershell -ExecutionPolicy Bypass -File tools\build.ps1
```

产物写入 `docs/index.html`，约 1.38 MB，把 three.js 整个打进 HTML，**没有任何外部请求**。

> 为什么内联而不是走 CDN：单文件发给别人、断网演示、放进 GitHub Pages 都不会因为 CDN 出问题而白屏。

## 目录结构

```
glass-diorama/
├─ docs/index.html        构建产物（GitHub Pages 直接托管这个目录）
├─ src/
│  ├─ app.js              全部场景逻辑（约 2400 行）
│  └─ shell.html          页面骨架与 UI
├─ tools/
│  ├─ build.ps1           打包成单文件
│  ├─ capture.js          CDP 逐帧抓取（巡览视频用）
│  └─ record.ps1          抓帧驱动脚本
└─ media/                 预览图与视频
```

## 技术要点

- **three.js r169**，全部手写几何体，没有加载任何模型文件或贴图，所以整个项目只有代码
- **离线单文件**：`tools/build.ps1` 把 `three.module.js` 的 export 表展开成一个 IIFE 全局，不需要打包器
- **后期自绘**：没用 EffectComposer，直接手写 bloom 链（亮度提取 → 两级模糊 → 合成）
- **确定性时间轴**：所有动画只依赖 `elapsed`，配合 `seekTourFrame(i, n)` 可以逐帧精确渲染，视频就是这么录的
- **踩过的坑**：极坐标网格曾出现一个 NaN 法线导致整片渲染成黑块；ridged 噪声在山体上产生等值线纹；ACES 会把高光洗灰 —— 都有对应处理

## 录制巡览视频

```powershell
powershell -ExecutionPolicy Bypass -File tools\record.ps1 -Frames 200 -Width 1280 -Height 720
```

逐帧抓取后得到 `frames.bin`（连续 JPEG 流），再用 ffmpeg 编码：

```bash
ffmpeg -y -f image2pipe -framerate 25 -i frames.bin \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart tour.mp4
```

## License

MIT © 小白龙（[shiwoxiaobailong0828-maker](https://github.com/shiwoxiaobailong0828-maker)）