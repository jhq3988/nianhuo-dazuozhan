# 年货大作战 · Nianhuo Dazuo Zhan

A Chinese New Year themed match-3 mini game: stacked tiles, a 7-slot tray, a collection checklist and a countdown. Portrait 750×1334, red-and-gold, single-player, offline, no in-app purchases — monetised with rewarded video ads only. Pure JavaScript + Canvas, no dependencies, no build step. The same code runs in a browser and in a WeChat Mini Game.

中国年主题小游戏：叠层消除 + 收集清单 + 倒计时。竖屏 750×1334，大红大金，单机离线，不做内购，纯广告变现。纯 JS + Canvas，零依赖、不用打包；浏览器和微信小游戏同一套代码。

## Play 玩法

- Tiles are stacked 4–8 layers deep; a tile covered by another cannot be taken. 4~8 层年货牌叠放，上面压着的拿不走。
- Tap a tile to put it in the 7-slot tray below. 3 identical tiles clear into the checklist automatically. 点一张放进下面 7 格年货篮，3 张相同自动收进清单。
- Tray full (7 tiles) = fail. 篮子满 7 格失败。
- 8 item types: lantern 🏮, red envelope 🧧, dumpling 🥟, cake 🍰, roast chicken 🍗, couplet 📜, firecracker 🎆, new clothes 👕. Each level draws a random subset (L1: 3 types, L2: 4, L3: 5, L4+: 6); the checklist is drawn from the same subset. 每关种类从 8 种里随机抽，清单也从本关种类里出。
- Complete the checklist before the timer runs out to clear the level and earn coins. 集齐清单、倒计时内过关，按关卡给金币。
- 30 levels, difficulty ramps: L1 is 72 seconds, L30 is 36 seconds; later levels add locked tiles and frozen tiles ❄️. 共 30 关，难度递增：L1 72 秒、L30 36 秒，后面有关锁牌和冰冻牌。
- One revive per run via a rewarded video (free while no ad unit is configured). 撞关可看激励视频复活一次，没接广告时免费送。
- Best progress and coins are saved locally; friend ranking uses the WeChat open-data context. 进度、金币存本机；好友排行走微信开放数据域。

## Run in a browser 浏览器试玩

```bash
python3 -m http.server 8901
# open http://localhost:8901
```

No build, no install — any static server works.

## Run as a WeChat Mini Game 微信小游戏

1. Import this folder in WeChat DevTools.
2. Replace `YOUR_WECHAT_MINIGAME_APPID` in `project.config.json` with your own Mini Game AppID.
3. Fill in your rewarded-video ad unit id in `js/ad.js` (`AD_UNIT_ID`, empty by default — rewards are given for free while it is empty).
4. Build and preview on a phone.

把 `project.config.json` 里的 `YOUR_WECHAT_MINIGAME_APPID` 换成你自己的小游戏 AppID，`js/ad.js` 里的 `AD_UNIT_ID` 填你的激励视频广告单元（空着时复活免费送），导入微信开发者工具即可编译预览。

## Audio 音频

- 9 sound effects (tap / clear / win / lose / red envelope / tornado / start / button / wrong tap) are synthesised live with WebAudio — no audio files needed. 9 种特效音用 WebAudio 现场合成，不用音频文件。
- Background music is a looped track at `audio/bgm.mp3`, which is **not included** in this repo — drop any loopable track of your own there and it will play after the first tap. 背景音乐文件 `audio/bgm.mp3` **不在仓库里**，自己放一首可循环的音乐进去即可，第一次点按后开始播。
- Music and sound effects have separate toggles (top-left of the menu), each remembered locally. 音乐和音效开关分开，各存本地。

## How it works 技术

- `js/game-core.js` — pure game logic, no DOM/WeChat dependency (unit-testable with Node). 纯逻辑，可 node 测试。
- `js/renderer.js` — Canvas scene + UI. 画面 + 界面。
- `js/app.js` — menu / playing / pause / win / lose, input handling. 菜单/进行/暂停/胜负、输入。
- `js/audio.js` — BGM (InnerAudioContext / HTML5 Audio) + synthesised SFX, separate mute keys. 音频。
- `js/ad.js` — rewarded-video placeholder (empty ad unit = free reward, game never blocks on ads). 激励视频占位。
- `js/rank.js` + `open-data/` — friend leaderboard via the WeChat open-data context. 好友排行。
- `js/main-browser.js` / `js/main-wechat.js` — two entry points; only canvas context and platform APIs differ. 双入口。
- Fairness by construction: every level is generated solvable — each deal is checked before play starts. 每关开局必可解，生成时已校验。

## License

MIT — see [LICENSE](LICENSE).
