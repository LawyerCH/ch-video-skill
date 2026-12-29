---
name: ch-video
description: 做视频时使用，画面和做法由你自己定，做完用它看片、听声音、查错，改好再交付。也可以只检查一条现成的视频。不用于静态图文或普通网页开发。
license: LicenseRef-CH-Video-NonCommercial-1.0
compatibility: 需 Node.js 22+、ffmpeg、ffprobe 与 Chrome。认屏上的字和给视频抠图另需 macOS 14 与 swiftc，没有时前者跳过。照片三个系统都能自动抠，精细抠图第一次要联网下载约 250 MB 的模型。
metadata:
  version: "1.1.2"
---

# CH Video

**怎么做由你定，先把整片做出来。** 只给题目、用户没有特别说明时，默认**不合成人物配音**：做画面、字幕和配乐/音效（配乐可选，甚至可无），把技能当作口播视频的辅助。用户自带口播音频时，按音频时长排画面，交付时用 `deliver --vo <他的音频>` 合入，不要重合成。只有用户明确要求生成配音/口播时，才走云端或本地 TTS；动手前先读[口播与配音快路](references/voiceover.md)，**默认男声许南川**，用户指定女声才用龙安风悦。普法、政策、知识解说、产品介绍、教程这类说明型主题都走这条主路。用网页做动画时，先看半尺寸、原帧率的粗片，改好再出全尺寸。

**确实要合成配音时，付费前先问用户，本地必须能兜底：** 云端百炼 TTS 是付费调用，也是本技能唯一需要花钱的步骤。用户明确要求合成配音时，先运行 `node kit/ch.mjs tts estimate 工程目录`，把预估费用（约几分钱）、预计耗时和两种方案（云端更自然 / 本地免费备用）告诉用户，等用户确认后才继续。不需要合成配音时不要运行 TTS，也不要把“没有口播文件”当成缺口去补。**第一次必须由用户明确确认**，不得跳过或默认调用云端；只有用户明确说“以后不用再问”时，才在云端命令加 `--approved --remember` 记住偏好（`node kit/ch.mjs tts forget` 可撤销）。没有确认时，`tts synthesize` 默认只走本地免费备用（macOS `say` / Linux `espeak-ng`），不会扣费；云端失败也会自动回退本地。本地备用音色不如云端自然，但能独立完成口播；实在没有可用引擎时可自录 `voice.wav`，交付同样可用。细则见[口播快路](references/voiceover.md)。

**版面先给字幕留位：** 成片底部 1/4（75%–100% 高度）只放背景、环境装饰或可被遮住的氛围元素；关键文字、图表、按钮、卡片、字幕以外的信息一律放在 75% 线以上。字幕占在底部 8%–12% 处，有时两行，会遮住这里。

**动手前先给每一屏挑主角：镜头前只能摆一样摸得到的东西，摆什么最能讲这件事？** 讲软件、讲 AI 也一样，想谁在用、手边放着什么。然后搜一次照片，按编号拿一张，抠图和署名它都做好：

```bash
node kit/ch.mjs stock search --kind image --query "vintage camera" --limit 12 --sheet 候选.jpg
node kit/ch.mjs stock take 工程目录 --sheet 候选.jpg --no 1 --as camera    # 得到 assets/camera.png
```

主角放大，旁边两三样小的都跟它有关系，字只写它说不出的，界面只留正在点的那一处。讲产品再加官网的 logo。换两次词还没有合适的，就自己画，接着往下做。[怎么找、怎么抠、怎么放](references/media-sourcing.md)。

**新做一条片子，素材收好、分镜想好，先打开画布给用户看，再做动画。** 长片短片都一样，只改现成片子的一小处不用。把想好的分镜记成 `工程目录/board.json`，一幕一条，写标题、口播、画面上的字，和哪样素材摆在哪，写法见[脚本画布](references/board.md)，已经写了 `分镜.md` 就不用再写。然后运行 `node kit/ch.mjs board 工程目录`，网页会直接在他眼前打开。跟他说一句“画布打开了，大概是这样，想改就在上面改，点右上角复制给我”，**然后接着做，不停下来等**。他说过先给他看、等他确认，才停。他贴回修改，以改后的为准。

**生成物统一收在 `out/`：** 交付件（`out/final.mp4`、`out/final.mp3`、`out/final.srt`、`out/review.html`、`out/CREDITS.md`）在 `out/` 顶层；检查报告和审计 JSON 在 `out/report/`（`qa-summary.md`、`audit.json`、`draft-audit.json`、`dom-audit.json`、`events.json`、`grid.jpg` 等）；草稿、混音和中间缓存（`mix.wav`、`sfx-stem.wav`、`draft.mp4`、`range.mp4`、`script-rehearsal.html`、`.audio-cache.json` 等）在 `out/cache/`；看片结果在 `out/look/`，上一版交付在 `out/versions/`。工程根只放自己写的源文件（`index.html`、`cues.json`、`events.json`、`voice.wav`、`subtitles.srt`、`assets/` 等）。

**正式交付一次给三样：** `out/final.mp4`（成片）、`out/final.mp3`（播客音频，整条混音，有声音时自动生成）、`out/final.srt`（独立字幕，优先取工程根目录的 `subtitles.srt`，否则从页面可见的 `[data-oil-subtitle]` 字幕实时采样）。只跑 `deliver` 就会一起产出，不用另外转码；字幕元素写法和三件套核验见[口播快路](references/voiceover.md)。单出字幕用 `node kit/ch.mjs subtitles 工程目录`。

**先确认本机环境：** 需要 Node.js 22+、Chrome 或 Chromium、ffmpeg 与 ffprobe（ffmpeg 需支持 libx264、aac、drawtext）以及中文字体。环境没装齐时先读 [INSTALL.md](INSTALL.md)，把里面的 AI 提示词交给用户，或按检查清单帮用户安装并验证；不要直接硬跑渲染。

在本 Skill 目录运行，工程和成片写完整路径。最后用带声音的成片再查一次，任何 mp4 都行。

```bash
node kit/ch.mjs look 工程目录              # 网页工程先看粗片，改完再跑同一句，自动核对可沿用的片段
node kit/ch.mjs look 成片.mp4              # 找可疑的地方，图和文字放在成片旁的 look/<片名>/
node kit/ch.mjs look 改前.mp4 改后.mp4      # 改完对比，看毛病还在不在
```

先看总览图 `00-overview.jpg`，再看报告点名的图。

- **屏上的字** `00-text.jpg`：下半张是手机上的大小，读不清就放大或删掉。提示来不及读，就删字或多停一会儿。
- **声音图** `00-sound.png`：柱子是每一下新的声音，越高越重。一样高就是没有重点，红条是画面大变了却没有声音。
- **可疑时刻**：黄色时间码是出问题的那一帧，和前后几格比。写“像是”的多半是真的，写“请看”的看完图再定。

它量不出画面好不好看、事实对不对、谁挡住了谁，这些你自己看图。编出来的数字、界面、前后对比会让人当真，在旁边标“示意”，一看就是想象的不用标。只改真的会让观众看不清、听不清或出戏的地方，你有意这么做的就留着。改一到两轮就停，不要为了清空提示把片子改平，也不要因此换掉原来的做法。最后从头到尾看一遍再交付。

**用户点了某种风格，或想挑一种**：用 `node kit/ch.mjs style list` 查看，再读那一套的 `SKILL.md`。用户没提风格，就不要替用户选。

想要时再看：[口播快路](references/voiceover.md)、[修动效](references/debugging.md)、[排节奏](references/craft-and-flow.md)、[网页动画引擎](references/api-cheatsheet.md)、[查网页出片慢在哪](references/render-performance.md)、[内置配乐与音效](references/troubleshooting.md)。
