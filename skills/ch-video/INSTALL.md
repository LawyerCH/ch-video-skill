# 环境准备：先配环境，再装技能

CH Video 在本机运行，需要 **Node.js 22+、Chrome 或 Chromium、ffmpeg 与 ffprobe**，以及可用的中文字体。

`npx skills add` 只负责把技能文件装进 AI 助手的技能目录，**不会安装这些工具**；而且 `npx` 本身也要先有 Node.js。第一次使用前，把下面的提示词整段发给你的 AI 助手，让它先检查、再补齐环境，最后安装技能。

## 把这段发给 AI

```text
请帮我配置 CH Video 视频技能需要的本机环境，并在环境就绪后安装这个技能。请按下面的要求执行：

1. 先检查我的系统，以及已有的 Node.js、Chrome/Chromium、ffmpeg/ffprobe 和中文字体，告诉我哪些已满足、哪些缺失。不要重复安装已有的工具。
2. 需要的环境：
   - Node.js 22 或更高版本（node -v）。
   - Google Chrome（macOS 路径为 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome；Windows 可用 Chrome 或 Edge；Linux 需要 google-chrome 命令，或设置 CHROME_PATH 指向 Chrome/Chromium 可执行文件）。
   - ffmpeg 和 ffprobe 都在 PATH 中，并且 ffmpeg 支持 libx264、aac 编码和 drawtext 滤镜。
   - 至少一套可用的中文黑体或宋体字体。
3. 缺什么再装什么。安装前先说明准备执行的命令和影响，经我同意后再执行。优先使用系统包管理器：macOS 用 Homebrew，Windows 用 winget，Linux 用 apt/dnf 等或 nvm/NodeSource。不要用 sudo 安装语言包，除非系统包管理器必须且先告诉我。
4. 如果 ffmpeg 缺少 drawtext 或 libx264/aac，请换成包含这些功能的完整构建，并确认 ffmpeg、ffprobe 仍能从 PATH 找到。
5. 装好后逐项验证：
   - node -v 为 v22 或更高；
   - ffmpeg、ffprobe 可执行；
   - ffmpeg 的 libx264、aac 编码器和 drawtext 滤镜存在；
   - Chrome/Chromium 路径存在（不在默认位置时设置 CHROME_PATH）；
   - 有可用中文字体。
   把验证结果、以及还需要我手动做的事（例如重开终端、设置 CHROME_PATH）告诉我。
6. 环境验证通过后，再执行 npx skills add LawyerCH/ch-video-skill（Windows PowerShell 用 npx.cmd），并告诉我它支持哪些风格。

可选组件现在不要自动安装：配音默认不合成人物配音，只有我明确要求生成配音时再处理 TTS；自建或校验风格才需要 Ruby 和 YAML。
```

## 检查清单

| 项目 | 要求 | 检查方式 | 缺失时 |
| --- | --- | --- | --- |
| Node.js | 22 或更高 | `node -v` | macOS：`brew install node`；Windows：`winget install OpenJS.NodeJS.LTS`；Linux：用 nvm/fnm/NodeSource 安装 22 |
| Chrome / Chromium | 可启动的无头浏览器 | macOS：`test -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`；Windows：检查 Chrome 或 Edge 的默认安装路径；Linux：`command -v google-chrome` | macOS：`brew install --cask google-chrome`；Windows：安装 Chrome，或用 Edge；Linux：安装 Chromium 后设置 `CHROME_PATH` |
| ffmpeg / ffprobe | 都在 PATH 中 | `ffmpeg -version`、`ffprobe -version` | macOS：`brew install ffmpeg`；Windows：`winget install Gyan.FFmpeg` 或 gyan.dev 的 full build；Linux：`sudo apt install ffmpeg` |
| ffmpeg 功能 | libx264、aac、drawtext | `ffmpeg -hide_banner -encoders \| grep -E 'libx264\| aac '`；`ffmpeg -hide_banner -filters \| grep drawtext` | 换成完整构建；macOS 见下方 `ffmpeg-full` |
| 中文字体 | 至少一套中文黑体/宋体 | macOS、Windows 通常自带；Linux：`fc-list :lang=zh \| head` | Linux：`sudo apt install fonts-noto-cjk` |
| Ruby + YAML（可选） | 仅制作/校验自建风格时需要 | `ruby -v`；`ruby -ryaml -e 'puts "YAML OK"'` | 普通使用内置风格不需要 |

> Windows 的 Chrome 查找逻辑会自动尝试 Chrome 和 Edge。如果浏览器装在非默认位置，把 `CHROME_PATH` 设为 `chrome.exe` 或 `msedge.exe` 的完整路径。Linux 下如果没有 `google-chrome` 命令，也需要设置 `CHROME_PATH`。

## 手动安装命令速查

### macOS

```bash
# 如果没有 Homebrew，先按 https://brew.sh 安装，再执行：
brew install node ffmpeg
brew install --cask google-chrome

# 如果 ffmpeg 缺少 drawtext：
brew install ffmpeg-full
export PATH="$(brew --prefix ffmpeg-full)/bin:$PATH"
# 需要长期生效时，把上一行 export 加到 ~/.zshrc
```

### Windows（PowerShell）

```powershell
winget install OpenJS.NodeJS.LTS
winget install Google.Chrome
winget install Gyan.FFmpeg

# 如果 Chrome/Edge 不在默认目录，或者 ffmpeg 找不到：
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
# 需要长期生效时，把 CHROME_PATH 写入“系统环境变量”
```

如果 `winget` 找不到 ffmpeg 包，可以到 gyan.dev 下载 **full build**，解压后把其中的 `bin` 目录加入 PATH。

### Linux（Debian / Ubuntu 参考）

```bash
# Node.js 22+：可用 nvm、fnm 或 NodeSource，下面以 nvm 为例
nvm install 22
nvm use 22

sudo apt update
sudo apt install -y ffmpeg fonts-noto-cjk chromium

# Linux 下 Chromium 不叫 google-chrome，需要告诉技能浏览器在哪里
export CHROME_PATH="$(command -v chromium || command -v chromium-browser || command -v google-chrome)"
```

Linux 目前尚未列入已验证平台；装好后建议先用一个很小的工程试跑一次 `look` 和 `deliver`。

## 验证命令

### macOS / Linux（bash / zsh）

```bash
node -e "const n=+process.versions.node.split('.')[0]; console.log('Node', process.versions.node); process.exit(n>=22?0:1)"
command -v ffmpeg ffprobe
ffmpeg -hide_banner -encoders 2>/dev/null | grep -Eq 'libx264' && echo "libx264 OK"
ffmpeg -hide_banner -encoders 2>/dev/null | grep -Eq ' aac ' && echo "aac OK"
ffmpeg -hide_banner -filters 2>/dev/null | grep -q drawtext && echo "drawtext OK"
```

Chrome 检查：

- macOS：`test -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" && echo "Chrome OK"`
- Linux：`test -n "${CHROME_PATH:-$(command -v google-chrome || true)}" && echo "Chrome OK"`

### Windows（PowerShell）

```powershell
node -v
Get-Command ffmpeg, ffprobe | Select-Object Name, Source
ffmpeg -hide_banner -encoders | Select-String 'libx264| aac '
ffmpeg -hide_banner -filters | Select-String 'drawtext'
Test-Path "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
```

全部通过后，再安装技能：

```bash
npx skills add LawyerCH/ch-video-skill
```

Windows PowerShell 使用 `npx.cmd skills add LawyerCH/ch-video-skill`。

## 可选组件（按需，不要默认安装）

- **配音 TTS**：技能默认不合成人物配音；你有自己的口播音频时用 `deliver --vo <音频>` 合入即可。只有你明确要求生成配音时才需要 TTS：云端走百炼 CLI（`bl`），按量付费，第一次必须先确认费用；本地免费备用在 macOS 使用内置 `say`（默认优先男声 Reed），Linux 需要 `espeak-ng`，Windows 可自录 `voice.wav` 或使用云端 TTS。详见 `references/voiceover.md`。
- **认屏文字 / 视频抠像**：需要 macOS 14+ 和 `swiftc`（安装 Xcode Command Line Tools：`xcode-select --install`）；没有时技能会跳过或使用照片抠图。
- **照片抠图**：三个系统都可用；第一次会自动联网下载约 250MB 模型。
- **外部图库**：`PEXELS_API_KEY`、`PIXABAY_API_KEY` 可选；不配置也能用内置 CC0 音效、曲库和网页抓拍。
- **自建风格校验**：需要 Ruby 与 YAML；只使用内置风格时不需要。

## 常见问题

- **`npx` 找不到 / 命令不存在**：Node.js 还没装好，或者 Node 的 `bin` 不在 PATH。先安装 Node.js 22+，重开终端再试。
- **`node -v` 版本低于 22**：升级到 Node 22 或更高；用 nvm 的话执行 `nvm install 22 && nvm use 22`。
- **提示 Chrome unavailable / 未找到浏览器**：确认已安装 Chrome（Windows 可装 Edge）；非默认路径时设置 `CHROME_PATH`。macOS 的默认路径是 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。
- **ffmpeg 报错缺少 drawtext**：当前 ffmpeg 不是完整构建。macOS 安装 `ffmpeg-full` 并把它的 `bin` 放到 PATH 前面；Windows 用 gyan.dev full build；Linux 安装带 libfreetype 的 ffmpeg 或使用完整静态构建。
- **中文显示成方块**：安装中文字体；Linux 推荐 `fonts-noto-cjk`。
- **技能装好了但一运行就失败**：先按上面的验证命令检查环境；缺什么补什么，再重新运行。
- **需要我提供授权 / 付费吗**：默认流程不需要。只有明确要求云端 TTS 时才涉及百炼授权和按量费用，且会先让你确认。

环境验证通过、技能安装完成后，回到根目录 README 选一种风格，把提示词发给 AI 就可以开始做视频。
