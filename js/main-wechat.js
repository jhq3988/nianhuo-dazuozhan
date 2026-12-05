// 微信入口：wx.createCanvas + systemInfo 换算，点按与渲染同一比例
// 换算公式（与《种个地吧》同一套）：
//   sys = wx.getSystemInfoSync()
//   canvas.width  = windowWidth  * devicePixelRatio
//   canvas.height = windowHeight * devicePixelRatio
//   渲染：ctx.setTransform(canvas.width/750, 0, 0, canvas.height/1334, 0, 0)
//   点按：designX = clientX * 750 / windowWidth
//         designY = clientY * 1334 / windowHeight
// 好友榜胶水：主域只发消息、不直接拿好友头像；
//   打开榜单 → wx.getOpenDataContext().postMessage({ type: 'rank', selfPasses, selfNick, selfAvatar })
//   收到回贴 → 把 sharedCanvas 贴到主画布榜单区（见 renderer.drawRank 的 sharedCanvas 分支）
//   授权：不自动弹，点了菜单/榜单上的“微信授权登录”/“授权”才在点按手势里同步调 wx.getUserProfile
//   拿头像昵称（废掉的 wx.getUserInfo 不用）；拒绝了变游客，能继续玩
var core = require('./game-core.js');
var renderer = require('./renderer.js');
var storage = require('./storage.js');
var ad = require('./ad.js');
var rank = require('./rank.js');
var audio = require('./audio.js');
var App = require('./app.js');

var sys = wx.getSystemInfoSync();
var canvas = wx.createCanvas();
canvas.width = sys.windowWidth * sys.devicePixelRatio;
canvas.height = sys.windowHeight * sys.devicePixelRatio;
var ctx = canvas.getContext('2d');
var app = App.createApp(core, storage, ad, renderer, rank, audio);

// --- 开放数据域胶水 ---
var odc = null;
try { odc = wx.getOpenDataContext(); } catch (e) { odc = null; }
// 主域轮询开放数据域回贴：开放数据域把画好的榜单发回主域时，主域拿到 sharedCanvas
if (odc) {
  wx.onMessage(function (msg) {
    if (msg && msg.type === 'rankReady') {
      app.sharedCanvas = odc.canvas;
    }
  });
}
// 每帧检查：打开榜单就通知开放数据域拉好友数据；已授权（本地存着头像昵称）直接走开放数据域，
// 没授权时先查一次授权状态（老用户以前授权过 scope.userInfo 也算数），显示“去授权看好友榜”
var rankMsgSent = false;
function rankGlue() {
  if (app.screen !== 'rank') { rankMsgSent = false; return; }
  if (app.user && app.user.authed) app.rankAuth = 'ok';
  if (app.rankAuth === 'mock') {
    // 第一次进榜单：先查授权，有授权走开放数据域，没授权显示“去授权看好友榜”
    if (!app.rankAuthChecked) {
      app.rankAuthChecked = true;
      try {
        wx.getSetting({
          success: function (res) {
            if (res.authSetting && res.authSetting['scope.userInfo']) {
              app.rankAuth = 'ok';
            } else {
              app.rankAuth = 'no';
            }
          },
          fail: function () { app.rankAuth = 'mock'; }
        });
      } catch (e) { app.rankAuth = 'mock'; }
    }
  }
  if (app.rankAuth === 'ok' && odc && !rankMsgSent) {
    rankMsgSent = true;
    // 自己那行用的昵称头像也发过去：授权了发真昵称头像，没授权发“游客”（开放数据域不拿模拟名字当自己）
    try { odc.postMessage({ type: 'rank', selfPasses: app.totalPasses,
      selfNick: app.user.authed ? app.user.nickName : '游客',
      selfAvatar: app.user.avatarUrl || null }); } catch (e) {}
  }
}

// 点按手势里同步处理授权请求：必须是用户点的那一下触发，wx.getUserProfile 才能弹框，
// 所以不在 rAF 里调，app.tap 置起 app.authRequest 后这里马上调。
// 成功：头像昵称存本地，下次不用再点，菜单显示“你好，昵称”；wx.login 拿 code 只放内存备用，不发服务器。
// 拒绝：变游客，能继续玩，下次进菜单还能再点授权。
function handleAuthRequest() {
  if (!app.authRequest) return;
  app.authRequest = false;
  try {
    wx.getUserProfile({
      desc: '用于显示你的头像和昵称',
      success: function (res) {
        var u = (res && res.userInfo) || {};
        app.setUser({ nickName: u.nickName || '微信用户', avatarUrl: u.avatarUrl || null, authed: true });
        app.showToast('你好，' + app.user.nickName);
        try { wx.login({ success: function (r) { app.loginCode = (r && r.code) || null; } }); } catch (e2) {}
      },
      fail: function () {
        app.setUser({ nickName: '游客', avatarUrl: null, authed: false });
        app.showToast('已拒绝授权，可继续以游客身份玩');
      }
    });
  } catch (e) {
    app.setUser({ nickName: '游客', avatarUrl: null, authed: false });
  }
}

// 点按：主监听是 wx.onTouchStart（真机 + 开发者工具模拟器鼠标点按都会触发）。
// 兜底再挂一个 wx.onTouchEnd：极少数环境吞掉 touchstart 时，touchend 还能把这次点按接住。
// 保险再挂一个 canvas.addEventListener('touchstart')：个别环境 wx 全局触摸监听不触发时兜底；
// 同一次点按只处理一次——一次点击的 touchend 一律是同一 gesture 的收尾，
// 不能再当一次新点按：模拟器里 start/end 的手指 identifier 可能不一致、
// end 坐标也可能跑偏（比如报成 0,0），旧逻辑（只认同 id 或 500ms 内 10px 内）
// 拦不住这种 end，end 会在 detail 屏上按卡外坐标把刚打开的明细卡又关掉，
// 用户看到的就是“点第 1 关不弹明细卡”。所以改成按“上一次是不是 touchstart”认：
// 上一次刚处理过 touchstart 且在 500ms 内，这次 touchend 直接跳过；
// 上一次不是 touchstart（start 被吞了），这次 touchend 才当一次点按处理。
// wx.onTouchStart 和 canvas touchstart 可能各送一次同一点按：100ms 内同一位置
// （20 设计像素内）的第二个 start 当重复投递跳过；真人快速连点间隔一般 >100ms，仍都生效。
// 坐标取值放宽到最松：clientX/clientY、x/y、pageX/pageY 都认；
// touches[0]/changedTouches[0] 只要存在就认，哪怕没有任何坐标字段；
// 坐标缺失时用 -1 占位、hasCoord=false，照样往下走（只刷屏，不静默丢掉）。
var lastTapAt = 0, lastWasStart = false, lastStartX = -1, lastStartY = -1;
function pickTouch(e) {
  var cands = [];
  if (e) {
    if (e.touches && e.touches[0]) cands.push(e.touches[0]);
    if (e.changedTouches && e.changedTouches[0]) cands.push(e.changedTouches[0]);
    cands.push(e);
  }
  for (var i = 0; i < cands.length; i++) {
    var c = cands[i];
    if (!c) continue;
    if (typeof c.clientX === 'number' && typeof c.clientY === 'number') return { cx: c.clientX, cy: c.clientY, hasCoord: true };
    if (typeof c.x === 'number' && typeof c.y === 'number') return { cx: c.x, cy: c.y, hasCoord: true };
    if (typeof c.pageX === 'number' && typeof c.pageY === 'number') return { cx: c.pageX, cy: c.pageY, hasCoord: true };
    // 只有横坐标或只有纵坐标：缺失的那一边用 -1 占位，照样认
    if (typeof c.clientX === 'number' || typeof c.clientY === 'number' || typeof c.x === 'number' ||
        typeof c.y === 'number' || typeof c.pageX === 'number' || typeof c.pageY === 'number') {
      var cx = (typeof c.clientX === 'number') ? c.clientX
        : (typeof c.x === 'number' ? c.x : (typeof c.pageX === 'number' ? c.pageX : -1));
      var cy = (typeof c.clientY === 'number') ? c.clientY
        : (typeof c.y === 'number' ? c.y : (typeof c.pageY === 'number' ? c.pageY : -1));
      return { cx: cx, cy: cy, hasCoord: true };
    }
  }
  // 触摸对象存在但没有任何坐标字段：返回 -1 占位，hasCoord=false，往下走记“无坐标”
  return { cx: -1, cy: -1, hasCoord: false };
}
function handleTapEvent(e, fromEnd) {
  var pk = pickTouch(e);
  var now = Date.now();
  if (!pk.hasCoord) {
    // 同一手势的收尾（end）没坐标：直接跳过，不覆盖上一笔好的记录
    if (fromEnd && lastWasStart && now - lastTapAt < 500) return;
    lastTapAt = now; lastWasStart = !fromEnd;
    forceDraw(); // 循环死了也靠点按刷一帧
    return;
  }
  var cx = pk.cx, cy = pk.cy;
  var x = cx * 750 / sys.windowWidth;
  var y = cy * 1334 / sys.windowHeight;
  if (!isFinite(x) || !isFinite(y)) {
    // 坐标算出来不是数：同样只刷屏，不静默丢掉
    if (fromEnd && lastWasStart && now - lastTapAt < 500) return;
    lastTapAt = now; lastWasStart = !fromEnd;
    forceDraw(); // 同上，循环死了也靠点按刷出来
    return;
  }
  if (fromEnd) {
    // 同一次点击的收尾：上一次刚处理过 touchstart 就跳过，不管 id 和坐标
    if (lastWasStart && now - lastTapAt < 500) return;
  } else {
    // wx.onTouchStart 和 canvas touchstart 的重复投递：100ms 内同一位置跳过
    if (lastWasStart && now - lastTapAt < 100 && Math.abs(x - lastStartX) < 20 && Math.abs(y - lastStartY) < 20) return;
    lastStartX = x; lastStartY = y;
  }
  lastTapAt = now; lastWasStart = !fromEnd;
  try {
    app.tap(x, y);
    handleAuthRequest();
  } catch (err) {
    try { console.error('[nianhuo] 点按处理出错', err && err.message); } catch (e3) {}
  }
  // 强制刷屏（第五轮）：点按处理完立刻同步画一帧，不等 requestAnimationFrame；
  // 循环死了也能靠每点一下刷新一次，明细卡一定能弹出来（放 try/catch 外面，
  // app.tap 抛错了也照样刷，forceDraw 自己包了 try/catch，绝不反咬点按逻辑）
  forceDraw();
}
wx.onTouchStart(function (e) { handleTapEvent(e, false); });
try { wx.onTouchEnd(function (e) { handleTapEvent(e, true); }); } catch (e2) {}
// 保险：canvas 自身的 touchstart 监听（wx 全局触摸监听个别环境不触发时兜底；
// canvas 不支持 addEventListener 时静默跳过；重复投递由上面 100ms 同位置去重拦住）
try {
  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('touchstart', function (e) { handleTapEvent(e, false); });
  }
} catch (e3) {}

var last = Date.now();
// 画一帧（第五轮抽出来）：循环和点按强制刷屏共用——点按处理完立刻同步画一帧，
// 不依赖 requestAnimationFrame，循环死了也能靠点按把屏刷出来
function drawFrame() {
  var now = Date.now();
  app.tick(now - last); last = now;
  rankGlue();
  ctx.setTransform(canvas.width / 750, 0, 0, canvas.height / 1334, 0, 0);
  ctx.clearRect(0, 0, 750, 1334);
  renderer.draw(app.game, ctx, core, app.getUi());
}
// 强制刷屏：点按后立刻同步画一帧，自己包 try/catch，绝不反咬点按逻辑
function forceDraw() {
  try { drawFrame(); } catch (e) {}
}
// 排下一帧，双保险（第五轮）：优先全局 requestAnimationFrame（小游戏 JS 环境的全局函数），
// 再兜底 canvas.requestAnimationFrame；两个都排不上（抛错或不存在）就降级 setTimeout(loop, 16)，
// 保证循环不停——以前只用 canvas.requestAnimationFrame，它一抛错就被 try/catch 吃掉，
// 下一帧永远排不上，游戏只画一帧就冻住：点按进了游戏也不重画，看起来就是“无反应”，
// 计数也永远停在 0。三种方式哪个能用用哪个，只排一次，不重复排。
function scheduleNext() {
  try {
    if (typeof requestAnimationFrame === 'function') { requestAnimationFrame(loop); return 'global'; }
  } catch (e0) {}
  try {
    if (canvas && typeof canvas.requestAnimationFrame === 'function') { canvas.requestAnimationFrame(loop); return 'canvas'; }
  } catch (e1) {}
  try { setTimeout(loop, 16); return 'timeout'; } catch (e2) {}
  return 'none';
}
function loop() {
  // 先排下一帧再画：某一帧画图抛错也不能让循环死掉——以前 requestAnimationFrame
  // 写在 draw() 之后，画错一次就永远不再画，画面冻结在菜单上，点什么都没反应。
  scheduleNext();
  try {
    drawFrame();
  } catch (err) {
    try { console.error('[nianhuo] 帧渲染出错', err && err.message); } catch (e2) {}
  }
}
loop();
