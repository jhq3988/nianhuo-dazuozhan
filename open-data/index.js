// 开放数据域入口：独立运行环境，不能 require 主域代码。
// 职责：拉好友云存储（key: passes）→ 按通关数排序 → 画到 sharedCanvas 上。
// 好友头像只在这里画（微信规定主域不能直接拿好友头像）；只显示通关数，不含金币等隐私。
// 没有好友数据 / 拉取失败时用模拟好友兜底（与主域 js/rank.js 的模拟榜一致）。
// 开放数据域的 sharedCanvas 是只读的：宽高由主域画布决定，不能直接赋值，
// 以前这里写 sharedCanvas.width = 750 / height = 1334，一加载就抛
// [GameOpenDataContext] Cannot assign to read only canvas，整个开放数据域挂掉。
// 画图改成按 sharedCanvas 实际宽高做换算（见 draw() 开头的 setTransform），
// 后面所有 750×1334 设计坐标的画法都不用改。
var sharedCanvas = wx.getSharedCanvas();
var ctx = sharedCanvas.getContext('2d');

var MOCK_FRIENDS = [
  { name: '阿珍', passes: 8, emoji: '👩' },
  { name: '小明', passes: 5, emoji: '👦' },
  { name: '老王', passes: 3, emoji: '👴' },
  { name: '小芳', passes: 2, emoji: '👧' },
  { name: '阿强', passes: 1, emoji: '👨' }
];
var images = {}; // avatarUrl -> Image，加载好一张重画一次

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function buildList(data, selfPasses, selfInfo) {
  var list = (data || []).map(function (d) {
    var kv = (d.KVDataList || []).filter(function (k) { return k.key === 'passes'; })[0];
    return { name: d.nickname || '好友', passes: parseInt((kv && kv.value) || '0', 10) || 0,
      avatarUrl: d.avatarUrl || null, emoji: '😀', isSelf: false };
  });
  if (list.length === 0) {
    list = MOCK_FRIENDS.map(function (f) {
      return { name: f.name, passes: f.passes, avatarUrl: null, emoji: f.emoji, isSelf: false };
    });
  }
  // 自己那行用主域发来的授权昵称头像（没授权是“游客”），不用模拟名字
  var s = selfInfo || {};
  list.push({ name: s.nickName || '我', passes: selfPasses || 0,
    avatarUrl: s.avatarUrl || null, emoji: '😀', isSelf: true });
  list.sort(function (a, b) {
    if (b.passes !== a.passes) return b.passes - a.passes;
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    return 0;
  });
  list.forEach(function (e, i) { e.rank = i + 1; });
  return list;
}

function drawAvatar(e, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  if (e.avatarUrl && images[e.avatarUrl]) {
    ctx.drawImage(images[e.avatarUrl], x - r, y - r, r * 2, r * 2);
  } else if (e.isSelf && !e.avatarUrl) {
    // 自己那行没头像：授权了画金底“你”，游客画灰底“游”
    if (e.name === '游客') {
      ctx.fillStyle = '#9E9E9E'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = '#FFFFFF';
    } else {
      var gg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      gg.addColorStop(0, '#FFFDE7'); gg.addColorStop(0.5, '#FFD54F'); gg.addColorStop(1, '#FF8F00');
      ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = '#8D6E00';
    }
    ctx.font = 'bold ' + Math.round(r * 0.9) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(e.name === '游客' ? '游' : '你', x, y + 1);
  } else {
    ctx.fillStyle = '#FFE0B2'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.font = Math.round(r * 1.1) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(e.emoji || '😀', x, y + 2);
  }
  ctx.restore();
  if (e.avatarUrl && !images[e.avatarUrl]) {
    var img = wx.createImage();
    img.onload = function () { images[e.avatarUrl] = img; draw(currentList); };
    img.src = e.avatarUrl;
  }
}

var currentList = [];
function draw(list) {
  currentList = list;
  // sharedCanvas 实际宽高由主域画布决定（只读，不能改）：按它换算到 750×1334 设计坐标，
  // 后面所有画法都不用改；宽高还没给出来时按 750×1334 兜底，不让画面缩成 0。
  var sw = sharedCanvas.width || 750, sh = sharedCanvas.height || 1334;
  ctx.setTransform(sw / 750, 0, 0, sh / 1334, 0, 0);
  ctx.fillStyle = '#B71C1C'; ctx.fillRect(0, 0, 750, 1334);
  ctx.fillStyle = '#FFD54F';
  for (var lx = 0; lx < 750; lx += 60) { ctx.beginPath(); ctx.arc(lx + 30, 30, 4, 0, 7); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFD54F'; ctx.font = 'bold 56px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('🏆 好友通关榜', 375, 140);
  // 上面写自己排第几名
  var selfEntry = null;
  list.forEach(function (e) { if (e.isSelf) selfEntry = e; });
  ctx.fillStyle = '#FFD54F'; ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(selfEntry ? '你在好友中排第 ' + selfEntry.rank + ' 名' : '', 375, 200);
  var y = 250;
  list.forEach(function (e) {
    roundRect(40, y, 670, 96, 16);
    ctx.fillStyle = e.isSelf ? '#FFD54F' : 'rgba(0,0,0,0.25)'; ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = e.isSelf ? '#B71C1C' : '#FFF8E1';
    ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(String(e.rank), 62, y + 50);
    drawAvatar(e, 146, y + 48, 30);
    ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(e.name, 190, y + 50);
    ctx.textAlign = 'right';
    ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(String(e.passes) + '关', 690, y + 50);
    y += 108;
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#FFD54F'; ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('只显示通关数', 375, y + 30);
  // “返回”按钮（榜单页底部，点一下回菜单；主域点空白处也返回）
  roundRect(225, 1210, 300, 72, 16);
  ctx.fillStyle = '#FFD54F'; ctx.fill();
  ctx.fillStyle = '#B71C1C'; ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('返回', 375, 1210 + 38);
  // 画完通知主域：sharedCanvas 已就绪，主域贴到榜单页上
  try { wx.postMessage({ type: 'rankReady' }); } catch (e) {}
}

function loadRank(selfPasses, selfInfo) {
  try {
    wx.getFriendCloudStorage({
      keyList: ['passes'],
      success: function (res) { draw(buildList(res.data, selfPasses, selfInfo)); },
      fail: function () { draw(buildList([], selfPasses, selfInfo)); }
    });
  } catch (e) {
    draw(buildList([], selfPasses, selfInfo));
  }
}

// 主域发消息才拉榜：{ type: 'rank', selfPasses: 自己的通关数，selfNick: 授权昵称，selfAvatar: 授权头像 }
wx.onMessage(function (msg) {
  if (msg && msg.type === 'rank') loadRank(msg.selfPasses || 0, { nickName: msg.selfNick, avatarUrl: msg.selfAvatar });
});
