// 共享控制器：菜单 / 游玩 / 胜利 / 失败，浏览器与微信共用
// 金币规则（2026-11-23 新版，海清定）：
// 赚——开局 0 金币，不送初始金币、不送每日奖励；金币只在通关时给，每关固定 +1。
// 消除一组只加分数，不给金币；红包只加分数，不给金币（点红包 +20 分）。
// 花——🧹清空篮子2/关（金币/视频/分享三选一共用每关1次上限）；
// 🌪️龙卷风就是唯一的洗牌道具（重置已并进来）：捡到的免费洗；没捡到点一下花 3 金币买一次洗牌；
// L30 除夕终关第一次免费；金币不够时看视频/分享免费得一次，每关限 1 次。
// 解锁新空框（2026-11-23 三选一新版，Haiqing 定：每关 1 次三选一）：
// 篮子后面 3 个锁住的框，7 个正常格 + 3 个锁框 = 一排 10 格，每关最多 10 格；
// 每关开局都是 7 格，解锁的框只在当前关卡能用，下一关重新锁住，上一关解锁的不带到下一关，不存档。
// 三个锁框都能直接点，任选一个解锁，不按顺序、不能跳过的限制已取消：
// 第 8 格分享免费解锁（分享到朋友圈或好友），第 9 格 3 金币，第 10 格 5 金币。
// 本关只能解锁一个框：分享 / 3 / 5 三种方式共用每关 1 次上限（对局标记 game.usedUnlock，进新关清零）；
// 解锁过 1 个后剩下 2 个锁框变灰，点一下提示“本关只能解锁一个框”，不扣钱、不解锁。
// 龙卷风🌪️：每消一组 8% 概率掉 1 个，每关最多掉 1 个；飘在牌区上方点一下收进道具栏（最多存 1 个）；
// 点道具栏的🌪️就用掉，免费重洗桌面剩余牌；没捡到也能花 3 金币买一次洗牌，
// L30 除夕终关第一次免费；金币不够时看视频/分享免费得一次，每关限 1 次；
// 洗牌 0.8 秒动画，动画期间不能点牌。
// 关卡：共 30 关，难度递增（L30 除夕终关 45 秒/8 层/72 张），打完 30 关显示“通关啦”回菜单。
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoApp = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var CLEAR_COST = 2, TORNADO_COST = 3, MAX_TRAY = 10, TOTAL_LEVELS = 30;
  // 每关最多 10 格（7 正常 + 3 锁框），不是永久上限：解锁只改本关对局，不存档
  // 锁框价格表（按本关格数下标）：7 格时下一个是第 1 个框（分享免费），8 格时第 2 个框 3，9 格时第 3 个框 5
  var LOCK_SLOTS = [
    { kind: 'share', price: 0, label: '分享解锁' },
    { kind: 'coins', price: 3, label: '3金币' },
    { kind: 'coins', price: 5, label: '5金币' }
  ];
  function createApp(core, storage, ad, renderer, rank, audio) {
    var coins = storage.get('nianhuo_coins', 0);
    var unlocked = storage.get('nianhuo_unlocked', 0);
    var seenTip = storage.get('nianhuo_seen_tip', false);
    // 每关临时解锁：每关开局都是 7 格，旧存档里的永久格数（nianhuo_base_tray_cap）不再读取，
    // 上一关解锁的不带到下一关；本关解锁只改当前对局的 game.baseTrayCap / game.trayCap
    var baseTrayCap = 7;
    // 累计通关次数（每次过关 +1），用来上榜；只上报通关数，不上报金币
    var totalPasses = storage.get('nianhuo_total_passes', 0) || 0;
    // 微信登录用户（2026-11-23，Haiqing 定：用户登入要授权微信信息）：
    // 头像 + 昵称存在本地（nianhuo_user），下次进游戏不用再点，直接显示；
    // 没授权 / 拒绝授权就是游客 { nickName: '游客', avatarUrl: null, authed: false }，
    // 拒绝了也能继续玩，菜单上还能再点授权。微信里头像昵称由 wx.getUserProfile 拿，
    // 浏览器试玩里点授权直接模拟成功，昵称“试玩玩家”。
    var savedUser = storage.get('nianhuo_user', null);
    var user = (savedUser && typeof savedUser === 'object')
      ? { nickName: savedUser.nickName || '游客', avatarUrl: savedUser.avatarUrl || null, authed: !!savedUser.authed }
      : { nickName: '游客', avatarUrl: null, authed: false };
    // 新版不送初始金币、不送每日奖励：新号开局金币就是 0（存档里没有就是 0）
    var app = {
      core: core, game: null, renderer: renderer || null,
      screen: 'menu', coins: coins, unlocked: unlocked,
      baseTrayCap: baseTrayCap,
      totalPasses: totalPasses,
      user: user, loginCode: null, // loginCode：wx.login 拿的 code，只放内存备用，不发服务器、不存档
      toast: null, toastAt: 0, tipShown: seenTip,
      // 关卡明细卡：screen='detail' 时正在看哪一关（点菜单小格子弹出，只有“开始”按钮，点卡外回菜单）
      detailLevel: null,
      // 明细卡抽好的那一份（开卡时抽一次存起来）：卡上任务和进关后玩到的完全一致；
      // draw() 每帧都调，明细卡不能每帧重抽（会闪变），所以只在 openDetail 时抽一次
      detailDraw: null,
      // 胜利只计一次：通关数/解锁进度/金币结算在点胜/败页按钮时只算一次，点空白处不算
      winCounted: false,
      // 免费二选一：null | 'tornado' | 'clear'（金币不够时出现，📺看视频 / ↗️分享）
      freeChoice: null,
      // 好友榜状态：rankFrom 菜单/胜利页进来；rankAuth mock=本地模拟榜，
      // ok=微信已授权，no=没授权（显示“去授权看好友榜”，不强制弹授权）
      rankFrom: 'menu', rankAuth: 'mock', rankDirty: false,
      authRequest: false, rankAuthChecked: false, sharedCanvas: null,
      // 音频（v1.0.1，第 6 个参数可选，不传也不影响老调用；v1.0.2 音乐/音效开关分开）
      audio: audio || null, bgmMuted: false, sfxMuted: false
    };
    if (audio && audio.init) { try { audio.init(storage); } catch (e) {} }
    // 音乐/音效各记各的；没传 audio 模块时读本地键，老键 nianhuo_muted 顶一次
    app.bgmMuted = (audio && audio.isBgmMuted) ? !!audio.isBgmMuted()
      : !!storage.get('nianhuo_bgm_muted', storage.get('nianhuo_muted', false));
    app.sfxMuted = (audio && audio.isSfxMuted) ? !!audio.isSfxMuted()
      : !!storage.get('nianhuo_sfx_muted', storage.get('nianhuo_muted', false));
    // 特效音小助手：没传 audio 模块时静默跳过，绝不反咬游戏逻辑
    function sfx(name) { if (audio && audio.play) { try { audio.play(name); } catch (e) {} } }
    // 音乐开关：菜单左上角 🎵 点一下切换，只管 BGM，状态存本地，下次进游戏还记得
    app.toggleBgmMute = function () {
      app.bgmMuted = !app.bgmMuted;
      if (audio && audio.setBgmMuted) { try { audio.setBgmMuted(app.bgmMuted); } catch (e) {} }
      else { try { storage.set('nianhuo_bgm_muted', app.bgmMuted); } catch (e) {} }
      return app.bgmMuted;
    };
    // 音效开关：音乐钮右边 🔊 点一下切换，只管特效音，状态存本地；
    // 从静音切回来时响一声 click，让用户立刻听到它开了
    app.toggleSfxMute = function () {
      app.sfxMuted = !app.sfxMuted;
      if (audio && audio.setSfxMuted) { try { audio.setSfxMuted(app.sfxMuted); } catch (e) {} }
      else { try { storage.set('nianhuo_sfx_muted', app.sfxMuted); } catch (e) {} }
      if (!app.sfxMuted) sfx('click');
      return app.sfxMuted;
    };
    // 兼容老调用：两个一起切（v1.0.1 单开关语义）
    app.toggleMute = function () {
      var m = !(app.bgmMuted && app.sfxMuted);
      app.bgmMuted = m; app.sfxMuted = m;
      if (audio && audio.setMuted) { try { audio.setMuted(m); } catch (e) {} }
      if (!m) sfx('click');
      return m;
    };
    app.save = function () {
      storage.set('nianhuo_coins', app.coins);
      storage.set('nianhuo_unlocked', app.unlocked);
      storage.set('nianhuo_seen_tip', app.tipShown);
      // 注意：不存 baseTrayCap——解锁是每关临时的，下一关重新锁住
      storage.set('nianhuo_total_passes', app.totalPasses);
      storage.set('nianhuo_user', app.user); // 授权来的头像昵称存本地，下次不用再点
    };
    // 设置登录用户：授权成功调这里（微信 getUserProfile / 浏览器模拟都走这里）；
    // 拒绝授权也调这里，传 { authed: false }，变回游客，能继续玩。
    // 授权成功后好友榜直接走开放数据域（rankAuth='ok'），不用再查 scope.userInfo。
    app.setUser = function (u) {
      u = u || {};
      app.user = { nickName: u.nickName || '游客', avatarUrl: u.avatarUrl || null, authed: !!u.authed };
      if (app.user.authed) { app.rankAuth = 'ok'; app.rankDirty = true; }
      app.save();
    };
    // 请求授权：只置标记，不直接弹框——弹框由入口（main-wechat.js / main-browser.js）
    // 在点按手势里同步调 wx.getUserProfile / 模拟成功，保证是用户点的那一下触发的。
    app.requestAuth = function () { app.authRequest = true; };
    // 好友榜自己那行用的名字头像：授权了用真昵称头像，没授权用“游客”，浏览器模拟用“试玩玩家”
    app.selfInfo = function () {
      return { name: app.user.authed ? app.user.nickName : '游客', avatarUrl: app.user.avatarUrl };
    };
    app.save();
    // 上报自己的通关数到微信云存储（key: passes）；无 wx 时静默跳过
    app.reportPasses = function () {
      try {
        if (typeof wx !== 'undefined' && wx.setUserCloudStorage) {
          wx.setUserCloudStorage({ KVDataList: [{ key: 'passes', value: String(app.totalPasses) }] });
        }
      } catch (e) {}
    };
    app.getUi = function () {
      var rankList = [];
      if (app.screen === 'rank' && rank && rank.buildRankList) {
        // 自己那行用授权来的头像昵称（没授权是“游客”，浏览器模拟是“试玩玩家”），不用模拟名字
        rankList = rank.buildRankList(app.totalPasses, null, app.selfInfo());
      }
      return { screen: app.screen, coins: app.coins, unlocked: app.unlocked,
        user: app.user, bgmMuted: app.bgmMuted, sfxMuted: app.sfxMuted,
        toast: app.toast, baseTrayCap: app.baseTrayCap,
        freeChoice: app.freeChoice, detailLevel: app.detailLevel, detailDraw: app.detailDraw,
        rankList: rankList, rankAuth: app.rankAuth, sharedCanvas: app.sharedCanvas };
    };
    app.openRank = function (from) {
      app.rankFrom = from || 'menu';
      app.screen = 'rank';
      app.rankDirty = true; // 微信主入口看到后发消息给开放数据域拉榜
    };
    app.closeRank = function () {
      app.screen = (app.rankFrom === 'win' && app.game && app.game.status === 'win') ? 'playing' : 'menu';
    };
    app.showToast = function (msg) { app.toast = msg; app.toastAt = Date.now(); };
    // 关卡明细卡（2026-11-23 精简版）：只留一个“▶ 开始”按钮，点一下进游戏；
    // 没解锁的关按钮位是灰色“🔒 先通关前一关”，点一下只提示、不进游戏；
    // “返回”按钮已删掉，点卡外空白处回菜单。
    // 开卡时把这关的种类 + 清单抽好存起来（detailDraw）：卡上任务和进关后玩到的完全一致；
    // 每次点开都重新抽，点“开始”进关就用这一份，不再重抽。
    app.openDetail = function (no) {
      app.detailLevel = no; app.screen = 'detail';
      app.detailDraw = (core.drawLevel ? core.drawLevel(no) : null);
    };
    // 胜利结算只算一次：通关数 +1 并上报、解锁进度推进、金币同步（金币本身已在 core 里 +1）
    app.countWinOnce = function () {
      var g = app.game;
      if (!g || g.status !== 'win' || app.winCounted) return;
      app.winCounted = true;
      app.coins = g.coins;
      app.totalPasses++;
      if (g.levelNo < TOTAL_LEVELS) app.unlocked = Math.max(app.unlocked, g.levelNo);
      else app.unlocked = TOTAL_LEVELS; // 打完 30 关：解锁进度到顶，菜单显示“30 关已通关”
      app.save(); app.reportPasses();
    };
    // 花金币：不够不扣、不断成负数；花了就同步到对局里
    app.spend = function (n) {
      if (app.coins < n) return false;
      app.coins -= n;
      if (app.game) app.game.coins = app.coins;
      app.save(); return true;
    };
    app.startLevel = function (no) {
      if (no - 1 > app.unlocked) return false;
      // 每关开局都是 7 格：上一关解锁的框不带过来，锁住的框重新锁住
      app.baseTrayCap = 7;
      // 从明细卡点“开始”进来：用开卡时抽好的那一份（卡上任务 = 玩到的任务）；
      // 从胜利页“下一关/再玩一次”进来：没有抽好的份，现抽一份（每次进关都重新随机抽）
      var draw = (app.detailLevel === no && app.detailDraw) ? app.detailDraw : null;
      app.game = core.createGame(no, { coins: app.coins, baseTrayCap: 7, draw: draw });
      app.game.unlockedLock = null; // 三选一：本关还没解锁任何锁框，3 个都能点
      app.screen = 'playing';
      app.freeChoice = null;
      app.detailLevel = null;
      app.detailDraw = null;
      app.winCounted = false;
      sfx('start');
      if (!app.tipShown) {
        app.tipShown = true; app.save();
        app.showToast('点年货进篮子，3个一样就收好啦');
      }
      return true;
    };
    // 龙卷风洗牌（2026-11-23 合并版）：道具栏没有龙卷风时点 🌪️ 按钮调这里，
    // L30 第 1 次免费（core 里扣 freeTornadoLeft），其他时候花 3 金币（扣钱在 tap 里先做）
    app.doTornadoBuy = function () {
      var g = app.game;
      if (!g) return false;
      var r = core.buyTornado(g);
      if (!r) return false;
      sfx('whoosh'); app.showToast(r === 'free' ? '免费龙卷风！' : '🌪️ 龙卷风！'); app.save(); return true;
    };
    // 看视频 / 分享免费得一次洗牌：每关限 1 次，金币不够点 🌪️ 时才弹这个口子
    app.doTornadoFree = function () {
      var g = app.game;
      if (!g || !core.useTornadoFree(g)) return false;
      sfx('whoosh'); app.showToast('免费龙卷风！'); app.save(); return true;
    };
    // 清空篮子：篮子里已有的年货全部清掉，牌区不动
    app.doClear = function () {
      var g = app.game;
      if (!g || !core.clearTray(g)) return false;
      sfx('click'); app.showToast('已清空'); app.save(); return true;
    };
    // 下一个待解锁的锁框（2026-11-23 三选一新版）：三个锁框都能直接点，
    // 不按顺序——第 8 格分享免费、第 9 格 3 金币、第 10 格 5 金币，任选一个解锁；
    // 每关只能解锁 1 个（game.usedUnlock，进新关清零），解锁过 1 个后剩下 2 个变灰。
    // lockIdx：0=第 8 格（分享），1=第 9 格（3 金币），2=第 10 格（5 金币）
    // 实际解锁：置本关标记、记下解的是哪一个锁框、本关 +1 格
    // （只改当前对局，下一关重新锁住，不存档；分享 / 3 金币 / 5 金币三种入口都调这里）
    app.applyUnlock = function (lockIdx) {
      var g = app.game;
      if (g) g.usedUnlock = true; // 本关已解锁 1 个框，三种方式共用这个上限
      if (g) g.unlockedLock = lockIdx; // 记下解的是第几个锁框，剩下 2 个变灰
      if (g) { g.baseTrayCap = 8; g.trayCap = 8; }
      app.baseTrayCap = g ? g.baseTrayCap : app.baseTrayCap; // 只同步内存，不存档
      app.showToast('本关篮子+1格'); return true;
    };
    // 解锁指定的一个锁框（三选一）：分享框直接走分享，3/5 框扣金币；
    // 本关已解锁过就拒绝，不扣钱；金币不够只提示“金币不够，过关赚金币”，
    // 不扣钱、不弹视频/分享（视频/分享只给清空和龙卷风用，解锁里分享就是第 8 格那个免费选项）
    app.unlockSlot = function (lockIdx) {
      var g = app.game;
      if (!g || app.baseTrayCap >= MAX_TRAY) { app.showToast('篮子已满格'); return false; }
      if (g.usedUnlock) { app.showToast('本关只能解锁一个框'); return false; }
      var lock = LOCK_SLOTS[lockIdx];
      if (!lock) return false;
      if (lock.kind === 'share') {
        var self = app;
        ad.share(function (ok) {
          if (ok) self.applyUnlock(lockIdx);
          else self.showToast('分享一下就能解锁');
        });
        return true; // 分享回调里再真正解锁
      }
      if (app.coins < lock.price) { app.showToast('金币不够，过关赚金币'); return false; }
      if (!app.spend(lock.price)) return false;
      return app.applyUnlock(lockIdx);
    };
    app.tap = function (x, y) {
      if (app.toast && Date.now() - app.toastAt > 2500) app.toast = null;
      // 音频解锁：第一次点按才开始播 BGM（微信/浏览器都要求手势触发），之后每次点按都顺带恢复被挂起的音频
      if (audio && audio.unlock) { try { audio.unlock(); } catch (e) {} }
      // 好友榜页：有“返回”按钮，点一下回菜单；没授权时点“授权”按钮才发授权请求；
      // 其他点空白处也返回（老习惯保留）
      if (app.screen === 'rank') {
        if (app.renderer && app.renderer.rankBackButton) {
          var rb = app.renderer.rankBackButton();
          if (x >= rb.x && x <= rb.x + rb.w && y >= rb.y && y <= rb.y + rb.h) {
            app.closeRank(); return;
          }
        }
        if (app.rankAuth === 'no' && app.renderer) {
          var az = app.renderer.authZone();
          if (x >= az.x && x <= az.x + az.w && y >= az.y && y <= az.y + az.h) {
            app.requestAuth(); return;
          }
        }
        app.closeRank(); return;
      }
      // 关卡明细卡：点“▶ 开始”进游戏，点卡外空白处回菜单；
      // 没解锁的关按钮是灰色“🔒 先通关前一关”，点一下只提示、不进游戏
      if (app.screen === 'detail') {
        if (app.renderer) {
          var db = app.renderer.detailButtons(app.getUi());
          for (var di = 0; di < db.length; di++) {
            var dbb = db[di];
            if (x >= dbb.x && x <= dbb.x + dbb.w && y >= dbb.y && y <= dbb.y + dbb.h) {
              if (dbb.id === 'start') { var dno = app.detailLevel; app.startLevel(dno); }
              else app.showToast('先通关前一关');
              return;
            }
          }
          var cr = app.renderer.detailCardRect();
          if (x < cr.x || x > cr.x + cr.w || y < cr.y || y > cr.y + cr.h) {
            app.detailLevel = null; app.detailDraw = null; app.screen = 'menu';
          }
        } else { app.detailLevel = null; app.detailDraw = null; app.screen = 'menu'; }
        return;
      }
      if (app.screen === 'menu') {
        // 音乐开关（左上角 🎵）和音效开关（音乐钮右边 🔊），各管各的，状态存本地
        if (app.renderer && app.renderer.musicButton) {
          var mb = app.renderer.musicButton();
          if (x >= mb.x && x <= mb.x + mb.w && y >= mb.y && y <= mb.y + mb.h) {
            app.toggleBgmMute(); return;
          }
        }
        if (app.renderer && app.renderer.sfxButton) {
          var fb = app.renderer.sfxButton();
          if (x >= fb.x && x <= fb.x + fb.w && y >= fb.y && y <= fb.y + fb.h) {
            app.toggleSfxMute(); return;
          }
        }
        // “微信授权登录”按钮（没授权时才显示，点一下才弹微信授权框，不自动弹）；
        // 授权成功后这里变成头像 +“你好，昵称”，不用再点
        if (!app.user.authed && app.renderer && app.renderer.authButton) {
          var ab = app.renderer.authButton(app.getUi());
          if (ab && x >= ab.x && x <= ab.x + ab.w && y >= ab.y && y <= ab.y + ab.h) {
            app.requestAuth(); return;
          }
        }
        // “🏆 好友排名”大按钮（菜单中间，关卡格子下面，一眼就能看到，点一下打开好友榜）
        if (app.renderer && app.renderer.menuRankButton) {
          var mb = app.renderer.menuRankButton();
          if (x >= mb.x && x <= mb.x + mb.w && y >= mb.y && y <= mb.y + mb.h) {
            app.openRank('menu'); return;
          }
        }
        // 🏆 榜单入口（主菜单右上角小奖杯，老入口保留）
        if (app.renderer) {
          var tz = app.renderer.trophyZones('menu');
          for (var ti = 0; ti < tz.length; ti++) {
            if (x >= tz[ti].x && x <= tz[ti].x + tz[ti].w && y >= tz[ti].y && y <= tz[ti].y + tz[ti].h) {
              sfx('click'); app.openRank('menu'); return;
            }
          }
        }
        // 30 关菜单：5 列 × 6 行小按钮（坐标与 renderer.menuLevelZones 同一套）；
        // 点小格子先弹关卡明细卡（只有“开始”按钮），不直接进游戏；没解锁的关也弹明细（锁住态）
        var zones = (app.renderer && app.renderer.menuLevelZones)
          ? app.renderer.menuLevelZones(app.unlocked)
          : null;
        if (zones) {
          for (var zi = 0; zi < zones.length; zi++) {
            var z = zones[zi];
            if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
              sfx('click'); app.openDetail(z.no); return;
            }
          }
        } else {
          for (var i = 0; i < TOTAL_LEVELS; i++) {
            var lx = 27 + (i % 5) * 142, ly = 600 + Math.floor(i / 5) * 88;
            if (x >= lx && x <= lx + 128 && y >= ly && y <= ly + 76) {
              app.openDetail(i + 1); return;
            }
          }
        }
        return;
      }
      if (!app.game) return;
      var g = app.game;
      // 洗牌动画（龙卷风 0.8 秒）期间不能点牌，动画结束才能继续
      if (core.isShuffling && core.isShuffling(g)) return;
      if (g.status === 'win') {
        // “🏆 好友排名”按钮（胜利页，下一关下面，点一下打开好友榜；trophyZones('win') 就是这个按钮的区）
        if (app.renderer) {
          var wz = app.renderer.trophyZones('win');
          for (var wi = 0; wi < wz.length; wi++) {
            if (x >= wz[wi].x && x <= wz[wi].x + wz[wi].w && y >= wz[wi].y && y <= wz[wi].y + wz[wi].h) {
              app.openRank('win'); return;
            }
          }
          // 胜利页按钮：大的金色“下一关”进下一关，“再玩一次”重打本关，“回菜单”回菜单；
          // 第 30 关没有下一关；点空白处什么都不做；通关数/解锁进度只算一次
          var wb = app.renderer.winButtons(g);
          for (var wbi = 0; wbi < wb.length; wbi++) {
            var wbb = wb[wbi];
            if (x >= wbb.x && x <= wbb.x + wbb.w && y >= wbb.y && y <= wbb.y + wbb.h) {
              sfx('click'); app.countWinOnce();
              if (wbb.id === 'next') app.startLevel(g.levelNo + 1);
              else if (wbb.id === 'replay') app.startLevel(g.levelNo);
              else app.screen = 'menu';
              return;
            }
          }
        }
        return;
      }
      if (g.status === 'fail') {
        // 失败页按钮：大的金色“📺 复活”看视频复活（每关 1 次，用过变灰），
        // “再玩一次”重打本关，“回菜单”回菜单；点空白处不再复活
        if (app.renderer) {
          var fb = app.renderer.failButtons(g);
          for (var fbi = 0; fbi < fb.length; fbi++) {
            var fbb = fb[fbi];
            if (x >= fbb.x && x <= fbb.x + fbb.w && y >= fbb.y && y <= fbb.y + fbb.h) {
              sfx('click');
              if (fbb.id === 'revive') {
                if (g.revived) { app.showToast('本关已用过复活'); return; }
                var self = app;
                ad.showRewarded('revive', function (ok, msg) {
                  if (ok) {
                    if (core.revive(g)) { self.showToast(msg || '复活啦'); }
                    else self.showToast('本关已用过复活');
                  } else self.showToast(msg || '视频没看完');
                });
                return;
              }
              if (fbb.id === 'replay') { app.startLevel(g.levelNo); return; }
              app.screen = 'menu'; return;
            }
          }
        }
        return;
      }
      // 免费二选一（金币不够点 🌪️/🧹 时出现）：📺 看视频 / ↗️ 分享
      if (app.freeChoice) {
        var kind = app.freeChoice;
        var choice = (app.renderer ? app.renderer.freeTornadoButtons() : []);
        for (var ci = 0; ci < choice.length; ci++) {
          var cb = choice[ci];
          if (x >= cb.x && x <= cb.x + cb.w && y >= cb.y && y <= cb.y + cb.h) {
            app.freeChoice = null;
            var doIt = kind === 'clear' ? function () { app.doClear(); }
              : function () { app.doTornadoFree(); };
            if (cb.id === 'freeVideo') {
              ad.showRewarded(kind === 'clear' ? 'clearFree' : 'tornadoFree', function (ok, msg) {
                if (ok) doIt();
                else app.showToast(msg || '视频没看完');
              });
            } else {
              ad.share(function (ok) { if (ok) doIt(); });
            }
            return;
          }
        }
        app.freeChoice = null; // 点别处取消
        return;
      }
      // 龙卷风🌪️掉落（牌区上方飘着）：点一下收进道具栏，最多存 1 个
      if (g.tornadoDrop && core.tapTornadoDrop(g, x, y)) {
        sfx('whoosh'); app.showToast('🌪️ 收到龙卷风啦'); app.save(); return;
      }
      // 红包先点（只加分数，不给金币）
      if (g.redPacket && core.tapRedPacket(g, x, y)) { sfx('coin'); app.coins = g.coins; app.save(); app.showToast('+20分'); return; }
      // 道具条（y=1000，篮子旁边，一行 3 个）：🧹清空2 | 🌪️龙卷风 | ⏱️+10s 1金币；
      // 重置已并进龙卷风，不再单独占一个按钮（点按坐标与 renderer.propButtons 同一套）。
      // ➕解锁按钮已取消，解锁直接点篮子后面的锁框
      if (app.renderer) {
        var btns = app.renderer.propButtons(g, app.getUi());
        for (var bi = 0; bi < btns.length; bi++) {
          var b = btns[bi];
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
            if (b.id === 'tornado') {
              // 🌪️ 唯一的洗牌道具：捡到的直接用掉（免费）；没捡到时 L30 第 1 次免费，
              // 其他时候花 3 金币买一次；金币不够弹看视频/分享免费得一次（每关限 1 次，
              // 用过就只提示“金币不够，过关赚金币”，不再弹）；洗牌只重排桌面剩余牌，篮子不动
              if (g.tornadoHeld) {
                if (core.useTornado(g)) { sfx('whoosh'); app.showToast('🌪️ 龙卷风！'); }
                return;
              }
              if ((g.freeTornadoLeft || 0) > 0) { app.doTornadoBuy(); return; }
              if (app.coins >= TORNADO_COST) {
                if (app.spend(TORNADO_COST)) app.doTornadoBuy();
                return;
              }
              if (g.usedVideoTornado) { app.showToast('金币不够，过关赚金币'); return; }
              app.freeChoice = 'tornado';
              app.showToast('金币不够，看视频/分享免费得一次');
              return;
            }
            if (b.id === 'clear') {
              if (g.usedClear) { app.showToast('本关已清过篮子'); return; }
              if (app.coins >= CLEAR_COST) {
                if (app.spend(CLEAR_COST)) app.doClear();
              } else {
                app.freeChoice = 'clear';
                app.showToast('金币不够，看视频/分享免费得一次');
              }
              return;
            }
            if (b.id === 'addTime') {
              // ⏱️ 1 金币加 10 秒：花金币买时间，可以反复点，时间多时也能点；
              // 金币不够只提示“金币不够，过关赚金币”，不扣钱、不加时间。
              // 原来 +40 秒免费、每关限 1 次、剩 ≤30 秒才能用的规则已取消。
              if (app.coins < 1) { app.showToast('金币不够，过关赚金币'); return; }
              if (app.spend(1) && core.useAddTime(g)) { sfx('click'); app.showToast('+10s'); }
              else app.showToast('还没到加时间的时候');
              return;
            }
          }
        }
      }
      // 锁住的框（待解锁，三选一）：7 个正常格后面排 3 个，第 8 格分享免费、第 9 格 3 金币、第 10 格 5 金币，
      // 三个都能直接点，任选一个解锁，不按顺序、不能跳过的限制已取消；
      // 本关只能解锁一个框：已解锁过 1 个（game.usedUnlock）就提示，不扣钱、不解锁、不弹视频/分享；
      // 金币不够只提示“金币不够，过关赚金币”，不扣钱、不弹视频/分享
      if (app.renderer && app.renderer.lockedSlots) {
        var ls = app.renderer.lockedSlots(g, app.getUi());
        for (var li = 0; li < ls.length; li++) {
          var lb = ls[li];
          if (x >= lb.x && x <= lb.x + lb.w && y >= lb.y && y <= lb.y + lb.h) {
            if (g.usedUnlock) { app.showToast('本关只能解锁一个框'); return; }
            app.unlockSlot(lb.lockIdx);
            return;
          }
        }
      }
      var r = core.tapTile(g, x, y);
      if (r.ok && r.win) sfx('win');
      else if (r.ok && r.fail) sfx('fail');
      else if (r.ok && r.cleared) sfx('match');
      else if (r.ok) sfx('tap');
      else if (r.reason === 'locked' || r.reason === 'covered' || r.reason === 'tray-full') sfx('error');
      if (r.ok && r.thawed) app.showToast('❄️ 解冻啦，再点一次');
      else if (r.ok && r.cleared) app.showToast(r.win ? '备齐啦！' : '收好啦');
      else if (r.ok && r.fail) app.showToast(g.failReason === 'time-up' ? '时间到啦' : '篮子满啦');
      else if (!r.ok && r.reason === 'locked') app.showToast('🔒 先清掉上面压着的牌');
      else if (!r.ok && r.reason === 'covered') app.showToast('上面还压着呢');
      app.coins = g.coins; app.save();
    };
    app.tick = function (dtMs) {
      if (app.screen === 'playing' && app.game) {
        var before = app.game.status;
        core.tick(app.game, dtMs);
        // 飞金币动画时钟：胜利后 core.tick 不再走（status 不是 playing），
        // game.now 会停住，飞金币飞不起来，这里手动推进，只推这个动画用的时钟
        if (app.game.status === 'win' && app.game.coinFly) app.game.now += dtMs;
        if (before === 'playing' && app.game.status === 'fail' && app.game.failReason === 'time-up') { sfx('fail'); app.showToast('时间到啦'); }
        app.coins = app.game.coins; app.save();
      }
    };
    return app;
  }
  return { createApp: createApp, CLEAR_COST: CLEAR_COST, TORNADO_COST: TORNADO_COST,
    LOCK_SLOTS: LOCK_SLOTS, MAX_TRAY: MAX_TRAY,
    TOTAL_LEVELS: TOTAL_LEVELS };
});
