# DexUMI RGB

**View the [interactive gallery](https://zachary-duan.github.io/dexumi-rgb/)** · [查看三视角回放](https://zachary-duan.github.io/dexumi-rgb/)

Nine bimanual demonstration recordings with head, left wrist and right wrist RGB views. Select an episode, press play and click either secondary view to switch the main camera. The diamond markers indicate reviewed action moments. The interface supports Chinese and English, variable playback speed, single-frame stepping and fullscreen viewing.

站点包含九个任务的三视角展示视频。点击缩略图切换任务，点击副画面切换主视角。时间轴上的菱形表示关键动作。可选择连续播放、单条循环或播完停止。

## Media

Each preview is a single H.264 video at 30 fps. A 960 × 540 head image and two 480 × 270 wrist images share one presentation timeline. The three sources are aligned by clip start and trimmed to their common duration. This presentation does not provide sensor timestamp alignment.

Only compressed, silent previews are published. Detected faces and portions of the background have been obscured. The original camera files, private storage references and non-RGB data are not included.

## Run locally

Serve this folder with a static web server that supports MP4 range requests. No build step or external API is needed. Open a specific episode using the URL fragment `#01` through `#09`.
