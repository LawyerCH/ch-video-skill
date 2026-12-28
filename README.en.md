[中文](README.md) · English

# CH Video

A video-making skill for AI assistants. Once installed, just tell your AI what video you want; it builds the visuals, voiceover and subtitles and gives you three files:

- **Video**: `final.mp4`
- **Audio**: `final.mp3`
- **Subtitles**: `final.srt`

## Step 1: Prepare the environment and install

The skill runs on your machine and needs Node.js 22+, Chrome (Edge is fine on Windows) and ffmpeg/ffprobe. `npx skills add` only installs the skill files; it does not install these tools, and `npx` itself needs Node.js first. Send this prompt to your AI:

**Prompt (copy to your AI)**

```text
Please set up the environment for the CH Video skill and install it:
1. Check and complete my local environment: Node.js 22+, Google Chrome (Edge is fine on Windows), ffmpeg and ffprobe on PATH (ffmpeg must support libx264, aac and drawtext), and at least one Chinese font. Tell me which commands you will run and wait for my approval before installing anything; do not reinstall tools that already exist.
2. Once the environment passes verification, run npx skills add LawyerCH/ch-video-skill (use npx.cmd on Windows PowerShell).
3. Verify each requirement after installation, report the results, and list the available styles.
```

See [skills/ch-video/INSTALL.md](skills/ch-video/INSTALL.md) for the detailed checklist, manual commands and troubleshooting.

## Step 2: Pick a style and copy a prompt

Prompts are in Chinese because the default voiceover is Chinese.

### Style 1: legal-brief (法律人风格)

**Prompt**

```text
用 CH Video 的法律人风格，做一条约 25 秒的普法口播短片，讲清《民法典》第 587 条定金罚则。交付成片、配音音频和字幕文件。
```

**What you get**

Red-pen notes, edits and a stamp on a contract page:

<img src="./assets/readme/legal-brief.gif" width="100%" alt="legal-brief style example: red-pen notes, edits and a stamp on a contract page.">

### Style 2: freeform-canvas

**Prompt**

```text
用 CH Video 的无边白板风格，做一条约 15 秒的科普短片，用照片、纸条、胶片和便签讲清楚 AI 是怎么学会分辨猫和狗的。交付成片、配音音频和字幕文件。
```

**What you get**

Photos, paper strips, recordings, film and sticky notes added to a white canvas as the story unfolds:

<img src="./assets/readme/freeform-canvas-en.gif" width="100%" alt="freeform-canvas style example.">

### Style 3: macOS style

**Prompt**

```text
用 CH Video 的 macOS 风格，用这几张截图做一条约 15 秒的软件功能演示，保留真实界面。交付成片、配音音频和字幕文件。
```

**What you get**

Software windows shown from a desktop view, with the real interface kept intact:

<img src="./assets/readme/macos-desktop.gif" width="100%" alt="macos-desktop style example.">

### Style 4: iOS style

**Prompt**

```text
用 CH Video 的 iOS 风格，做一条约 12 秒的手机短片，演示滑动让 AI 代接陌生来电并自动回复快递消息。交付成片、配音音频和字幕文件。
```

**What you get**

A full-screen phone interface for app demos and vertical clips:

<img src="./assets/readme/ios-mobile.gif" width="100%" alt="ios-mobile style example.">

## License

Free for non-commercial use. Commercial use requires prior authorization. See [LICENSE](LICENSE) and [NOTICE](NOTICE.md).
