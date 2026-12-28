[English](README.en.md) · 中文

# CH Video

给 AI 用的视频制作技能。装好之后，把想做的视频告诉 AI，它会自己完成画面、配音和字幕，最后交给你三样东西：

- **视频** `final.mp4`
- **音频** `final.mp3`
- **字幕** `final.srt`

## 第一步：准备环境并安装

技能需要本机的 Node.js 22+、Chrome 和 ffmpeg/ffprobe。`npx skills add` 只安装技能文件，不会自动装这些工具；`npx` 本身也要先有 Node.js。把下面这段发给 AI，让它先检查并补齐环境，再装技能：

**提示词（复制给 AI）**

```text
请帮我配置 CH Video 视频制作技能的环境，并安装这个技能：
1. 先检查并补齐本机环境：Node.js 22+、Google Chrome（Windows 可用 Edge）、ffmpeg 和 ffprobe（ffmpeg 需支持 libx264、aac、drawtext），以及可用的中文字体。安装前先说明准备执行的命令，经我确认后再执行；不要重复安装已有的工具。
2. 环境验证通过后，运行 npx skills add LawyerCH/ch-video-skill（Windows PowerShell 用 npx.cmd）。
3. 安装完成后逐项验证环境，把结果告诉我，并列出它支持的风格。
```

详细检查清单、各系统手动安装命令和常见问题见 [skills/ch-video/INSTALL.md](skills/ch-video/INSTALL.md)。

## 第二步：挑一种风格，复制提示词

### 预设 1：法律人风格

**提示词**

```text
用 CH Video 的法律人风格，做一条约 25 秒的普法口播短片，讲清《民法典》第 587 条定金罚则。交付成片、配音音频和字幕文件。
```

**做出来的效果**

红笔在案头纸页上圈出问题条款，写批注、划改并盖章：

<img src="./assets/readme/legal-brief.gif" width="100%" alt="法律人风格效果：红笔圈出合同里的问题条款，写批注、划改并落章。">

### 预设 2：无边白板

**提示词**

```text
用 CH Video 的无边白板风格，做一条约 15 秒的科普短片，用照片、纸条、胶片和便签讲清楚 AI 是怎么学会分辨猫和狗的。交付成片、配音音频和字幕文件。
```

**做出来的效果**

照片、纸条、录音、胶片和便签一边讲一边贴到白色画布上：

<img src="./assets/readme/freeform-canvas-zh.gif" width="100%" alt="无边白板风格效果。">

### 预设 3：macOS 风格

**提示词**

```text
用 CH Video 的 macOS 风格，用这几张截图做一条约 15 秒的软件功能演示，保留真实界面。交付成片、配音音频和字幕文件。
```

**做出来的效果**

从电脑桌面看软件窗口操作，真实界面原样呈现：

<img src="./assets/readme/macos-desktop.gif" width="100%" alt="macOS 风格效果。">

### 预设 4：iOS 风格

**提示词**

```text
用 CH Video 的 iOS 风格，做一条约 12 秒的手机短片，演示滑动让 AI 代接陌生来电并自动回复快递消息。交付成片、配音音频和字幕文件。
```

**做出来的效果**

全屏手机操作界面，适合 App 演示和竖屏短片：

<img src="./assets/readme/ios-mobile.gif" width="100%" alt="iOS 风格效果。">

## 许可

非商业用途免费；商业使用需事先取得授权。详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE.md)。
