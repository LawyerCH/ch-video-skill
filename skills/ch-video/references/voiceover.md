# 口播与配音：外部音频优先，默认不合成人物语音

只给主题、用户没有特别说明时，默认**不合成人物配音**：做**画面 + 字幕 + 配乐/音效**（配乐可选，甚至可以没有），技能是口播视频的画面辅助。按以下顺序判断声音怎么来：

- **用户给了口播音频**（或工程里已有 `voice.wav` / 用户自己的 mp3、m4a、wav）：直接规整（§3）后把绝对路径传给 `deliver --vo <音频>`；按音频时长排画面与字幕，**不要重合成**。
- **用户没有给音频，也没有明确要求配音**：不要运行 `tts estimate / synthesize`；正常做画面、字幕和配乐或音效（可静音），成片照样可独立观看。配乐/音效见 §5，不是必选项。
- **只有用户明确要求“帮我配音 / 生成口播 / 用 AI 声音”**时才合成 TTS，走 §2；**默认男声许南川（`--gender male`）**，用户指定女声才用龙安风悦（`--gender female`）。云端付费仍必须先预估、经用户确认；没确认或云端失败用免费本地备用。

需要合成配音时先问价：运行 `node kit/ch.mjs tts estimate 工程目录` 给出费用、预计耗时和本地免费方案（详见 §2）；本地免费备用也能完整产出 `voice.wav`。

## 先定成品规格

- 画幅按用途选：横屏宣讲/政策解读用 16:9、1920×1080、60fps、CRF 12；竖屏发布按用户指定画幅。
- 用户给了口播音频时，按音频总时长排画面；只有用户明确要求合成配音时，才按 20–30 秒、110–160 字写口播稿并分 3–4 幕；每条结论只讲一个事实，数字不超过 3 个。
- 有口播（外部音频或合成配音）时，时间以 `voice.wav` 总时长为上限：`window.DURATION` 等于实际音轨时长，字幕与每一幕都排在这条时间线上。没有口播时，按内容自定 15–30 秒的 `window.DURATION`，画面与字幕按这个时长排。

## 1. 写脚本

需要合成配音或用户给了口播音频时，把口播文字写到 `工程目录/script.txt`（用户音频按实际内容校对），一句一行或一段，按“钩子 → 事实/步骤 → 结论”组织。用能直接念出来的短句；法条、政策名称保留准确全称；举例句与字幕逐字一致，交付前再对一遍。不要写“画面显示……”之类给制作人员看的话。

**只做画面/配乐、不同时使用口播音频也不合成配音时，不需要 `script.txt`**：把画面主文案直接写进页面和字幕，不要因为没有口播稿就去调 TTS。

## 2. 合成口播（仅用户明确要求时；付费前先确认，本地有备用）

云端百炼 TTS 按用量付费，是本技能唯一需要花钱的调用。用户已给录音或别的配音，直接用他的文件，不要重合成。默认不合成人物配音；只有用户明确要求合成时，才按以下顺序：

1. **先预估并问用户**：

   ```bash
   node kit/ch.mjs tts estimate 工程目录
   ```

   输出含云端预估费用（按字数估算，一般 20–30 秒音频约 ¥0.003–0.005）、预计耗时（约 20–70 秒）、本地免费备用方案（¥0，约 1–6 秒）和授权状态。把这几项和“云端更自然 / 本地较机械”一起告诉用户，让用户选。**第一次必须由用户明确选择**，不能先调用云端再问；用户没确认前不要加 `--approved`。
2. **用户选云端付费后**：

   ```bash
   node kit/ch.mjs tts synthesize 工程目录 --provider cloud --approved --gender male --rate 1.06
   # 用户指定女声时才改为 --gender female
   # 用户明确说“以后不用再问”时再加 --remember；撤销：node kit/ch.mjs tts forget
   ```

   - `--approved` 只能在用户明确同意本次费用后传入；没有授权时 `--provider cloud` 会返回 `needs-consent`（退出码 2），不调用云端、不扣费。
   - 默认 `--provider auto` 更安全：有授权（本次 `--approved` 或已记住偏好）才走云端；未授权只走本地免费备用；云端失败自动回退本地（`--no-fallback` 可关闭）。
   - 云端默认音色：男声 `--gender male` → 许南川（`xunanchuan_v3.1`）；用户指定女声才用 `--gender female` → 龙安风悦（`longanfengyue_v3.1`）。不写 `--gender` 或 `--voice` 时默认男声许南川。需要别的音色用 `--voice <音色 ID>`（写 `female` / `male` 作用同 `--gender`）。环境变量可覆盖默认：`CH_VIDEO_CLOUD_VOICE_FEMALE`、`CH_VIDEO_CLOUD_VOICE_MALE`、`CH_VIDEO_CLOUD_VOICE`（通用覆盖）。
   - 当前 `qwen-audio-3.1-tts-flash` 共 20 个系统音色，官方试听页：<https://help.aliyun.com/zh/model-studio/qwen-audio-tts-voice-list>（每个音色有试听音频可直接播放/下载，页面覆盖多个模型，注意选当前模型支持的那些）。音色必须属于当前模型，不能跨模型混用，否则会报 `InvalidParameter` / `Engine error [411]`。
3. **免费本地备用**（随时可用，无需确认）：

   ```bash
   node kit/ch.mjs tts synthesize 工程目录 --provider local
   ```

   macOS 用内置 `say`（默认优先男声 `Reed`，可 `--local-voice Tingting` 等指定女声或别的音色；`--local-voice Reed` 也能识别）；Linux 需先装 `espeak-ng`（默认音色 `cmn`）。`--local-rate` 为每分钟词数，默认 210。无网络、无登录也能产出可用 `voice.wav`，只是音色与停顿较机械；本地引擎不可用时自录 `voice.wav`，交付同样可用。
4. **输出与规整**：`tts synthesize` 把原声写到 `工程目录/out/cache/voice-raw*`，并自动用 ffmpeg 规整为 `工程目录/voice.wav`（48kHz 立体声 pcm_s16le，云端按 `--rate` 做 `atempo` + `adelay=550|550,apad=pad_dur=1.05`，本地做同样延迟/尾气）。不需要再手工规整；`ffprobe` 得到的时长就是 D，画面和字幕都排在 D 内。
5. 不要反复重试云端：同一工程最多两次（含换音色）；先看 `ffprobe` 时长，语速只微调一次。

偏好文件在 `~/.ch-video/preferences.json`（可用 `CH_VIDEO_PREFERENCES` 指定其他路径）：只有云端口播成功前加了 `--approved --remember` 才会记住“以后不再问”；`tts preferences` 可查看，`tts forget` 撤销。

排障或需要手动理解底层调用时，等价的百炼 CLI 命令与音色列表（正常流程直接用上面的 `tts synthesize` 即可）：

```bash
bl speech synthesize --list-voices --model qwen-audio-3.1-tts-flash
bl speech synthesize --model qwen-audio-3.1-tts-flash \
  --voice longanlingxin_v3.1 --rate 1.06 --format wav \
  --text-file 工程目录/script.txt --out 工程目录/out/cache/voice-raw.wav
```

- 实测女声 `longanlingxin_v3.1`（龙安灵心）温暖清楚，`longanfengyue_v3.1`（龙安风悦，女声，用户指定才用）自然亲切，`loongbella_v3.1`（Bella）干练；男声 `xunanchuan_v3.1`（许南川，默认男声）沉稳；`--rate 1.06–1.08` 接近短视频口播节奏。
- 不要用 `xunanchuan`：它不在 `qwen-audio-3.1-tts-flash` 的音色表内，实测会返回 `Engine error [411]: TTS speak operation failed` / HTTP 400。可用音色以 `bl speech synthesize --list-voices --model qwen-audio-3.1-tts-flash` 的当前输出为准，官方试听页见 <https://help.aliyun.com/zh/model-studio/qwen-audio-tts-voice-list>。
- 用户已给录音或别的配音，直接用他的文件，不要重合成。
- 合成后不要反复重试；先 `ffprobe` 看时长，语速只微调一次。口播是付费调用，同一工程最多试两次。
- 云端授权按用户偏好记忆，不跨设备共享；用户没说“以后不用再问”时，每次云端调用都要确认。用户同意后反悔的，运行 `node kit/ch.mjs tts forget` 恢复逐次询问。

## 3. 规整音频并量时间

用 `tts synthesize` 生成 `voice.wav` 时已自动完成这一步，直接 `ffprobe` 量时长即可；只有手动调用 `bl` 或自备原始录音时才需要手工执行：

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 工程目录/out/cache/voice-raw.wav
ffmpeg -y -i 工程目录/out/cache/voice-raw.wav \
  -af "atempo=1.06,adelay=550|550,apad=pad_dur=1.05" \
  -ar 48000 -ac 2 -c:a pcm_s16le 工程目录/voice.wav
```

- `atempo` 只取 1.0–1.08；不自然就回到 1.0，把字幕和停留拉长。
- `adelay=550|550` 让声音在第 0.55 秒开口，给片头字和镜头半秒呼吸；`apad` 留 1 秒尾气。
- 成片时 `voice.wav` 应是 48kHz 立体声 pcm_s16le，`ffprobe` 时长就是 D。
- 句界时间：按实际句读在小样里对齐；若有字幕文件可 `node kit/ch.mjs timing-from-srt ...`，没有就按句长比例先排，再用 `look --range` 看图、看字幕换句时口型是否对得上。每句给 0.1–0.2 秒余量。

## 4. 先写整页再统一验

按底座先写 `工程目录/board.json` 并运行 `node kit/ch.mjs board 工程目录` 把画布打开给用户看，说一句“画布打开了，大概是这样，想改就在上面改”后继续写页面，不停下来等确认。

页面写 `window.DURATION`、`window.renderAt(t)`，底部一只统一字幕胶囊（`[data-oil-subtitle]`），每幕 3–5 个明确时间点，**不要整屏文字卡片重复口播**。颜色、字体、对象只要服务这一条：有一个贯通的视觉母题（徽章、印章、卡片、时间轴等都行），每一幕换构图而不是换 PPT。

**字幕元素与独立字幕文件同源**：字幕胶囊里只放当前这一句字（不要把所有句子都留在 DOM 里），每次 `renderAt(t)` 同步更新文字和不透明度/显隐；`deliver` 会整片按真实 `renderAt(t)` 采样这个元素生成 `out/final.srt`，不需要再维护一份时间轴。想手写分句时，也可以把标准 SRT 放在工程根目录 `subtitles.srt`，导出器会优先用它（画面上的字幕仍照常显示）。

**字幕安全区**：成片底部 1/4（约 75%–100% 高度）不放需要读的元素。字幕胶囊占这一带，所有标题、正文、图表、印章、卡片、脚注都排在 75% 线以上；页脚小字若不是必要就删掉，背景/楼体/光晕等环境层可以延伸到底。设计分镜时先画一条 `75%` 参考线，再看有没有内容越线；每个画幅和每种字幕字号都按同一条线留空。

**提速**：
- 一次写完整个 HTML、全部时间函数和样式，不要边写边渲染。
- 最多 `look --range` 2–3 个最不确定的区间，每次只看总览和 1–2 张点名图；其余交给 `deliver` 自带的文字碰撞和成片审计。
- 渲染和审计合成一次 `deliver`；不要先手工 `audio`/`mix.wav` 再转 `_internal/deliver.mjs`。`--crf`、`--fps`、`--workers`、`--vo` 都直接传给 `deliver`。

## 5. 声音

成片声音按用户需要：有口播（用户自带音频或明确要求合成的）就合入；默认不合成人物语音。配乐/音效可选，甚至可以静音；有配乐时不要压话：

```json
{
  "schemaVersion": 1,
  "duration": 29.97,
  "events": [
    {"id":"open","type":"silk-shift","at":0.08,"weight":"sweep"},
    {"id":"key","type":"card-drop","at":14.88,"weight":"tap"}
  ],
  "groove": {"preset":"crisp-tech","bpm":92,"harmony":"minimal-fifth","db":-19,"startAt":0,"endAt":29.97}
}
```

- 有口播的片子用 `warm-pulse` / `crisp-tech` / `dry-cinema` 低增益底噪，`db` 取 -18 到 -20；`--vo` 会自动在说话时压低，并把音效上限压到 -24 dBFS。没有口播的纯画面片可选轻配乐或只留音效，`db` 取 -22 到 -19（也可完全静音，不给 `groove`）。
- 音效只钉画面里真实发生的事（印章落章、卡片落位、数字停住、切幕），用 `ui-pop/pen-stroke/card-lift/card-drop/pointer-click/brush-sweep/silk-shift` 就够；不要每移一下都响。
- 交付命令里的 `--vo` 传**绝对路径**：

```bash
node kit/ch.mjs deliver 工程目录 --ratio 16:9 --fps 60 --crf 12 --workers 4 \
  --vo /绝对路径/工程目录/voice.wav
```

- 正式交付一次产出三件套：`out/final.mp4`、`out/final.mp3`（整条混音：口播 + 配乐 + 音效，48kHz 立体声 192kbps，按视频总帧数裁齐，可直接上传播客）、`out/final.srt`（UTF-8 标准 SRT）。`deliver` 的 JSON 结果里对应 `outputs.video / outputs.audio / outputs.subtitles`；下一版交付时旧的 `final.mp4 / final.mp3 / final.srt` 会一起收进 `out/versions/`。
- 无声成片不生成 mp3；页面没有字幕元素且根目录没有 `subtitles.srt` 时不生成 srt；带 `--vo` 的口播片若两者都没有，`deliver` 会以 `missing-subtitles` 拦下，补齐或确实不要字幕时加 `--allow-no-subtitles`。
- 只补字幕或改字幕：`node kit/ch.mjs subtitles 工程目录 --out 工程目录/out/extra.srt`（`--out` 可省，默认 `out/final.srt`；工程根有 `subtitles.srt` 时优先用它）。

## 6. 交付闸门

一次看这 7 项，全部过了再交给用户：

1. `out/report/audit.json` 的 `ok === true`，`blocking` 为空；有 error 先改再重导。
2. `out/report/grid.jpg` 从头看到尾：每幕有变化，构图不空、不挤，文字压字幕或互相叠的直接改；检查底部 1/4 字幕带里没有关键内容（除了背景/装饰）。
3. 场景切换有 0.1–0.15 秒叠化或遮挡，不能出现 1–2 帧整屏空白闪白。
4. 有口播时，口播句界与字幕切换差不超过 0.15 秒；念法（数字、专名）与文字一致。没有口播时跳过这一项。
5. 声音图 `00-sound.png`：有口播时口播清楚、每幕至少一处轻敲或重音，没有长时间静音；典型口播混音均值约 -17 到 -20 dB，峰值低于 -2.5 dB。无口播（纯画面/配乐或静音）时确认配乐/音效有层次、不突然断音；完全静音的片子不要求有声音图。
6. 成片 `ffprobe`：H.264 + AAC，1920×1080、60fps、时长等于 D；文件能直接播放。
7. 三件套齐全：`out/final.mp4`、有声音时的 `out/final.mp3`、有字幕时的 `out/final.srt` 都在交付 JSON 的 `outputs` 里；`ffprobe out/final.mp3` 为 mp3、48kHz、立体声、时长与视频一致（差值不超过 0.05 秒）；打开 `out/final.srt` 抽 2–3 条对一下屏幕上的字幕，首条从 0 秒后开始、最后一条不越过 D、没有空白条或逐帧闪烁碎条（没有字幕文件时跳过）。
