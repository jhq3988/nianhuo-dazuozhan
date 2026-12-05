// Canvas 渲染：大红大金中国年风，极简——顶栏只留倒计时+金币，清单只用图标+数字
// 2026-11-23 篮子重做：竹编年货篮（梯形篮身+竹编横纹+两边提手+金边篮口），
// 尺寸先算再画，格子绝不溢出外框；牌区上提 60px 收掉中间大片红空地
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoRenderer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // 篮子改小（2026-11-23）：高 140（Y=1120~1260）；
  // 后面再排 3 个锁住的框（待解锁），一排共 10 格，格子 68×68（78 放不下 10 格），见 basketLayout()
  var TRAY_Y = 1120, TRAY_H = 140;
  var PROP_Y = 1000, PROP_H = 56;
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // 金币：金黄渐变 + 金边 + 中间“金”字 + 高光，一眼就是金币（原银灰 🪙 已全换掉）
  // 注意：里面会改 font/textAlign/fillStyle，必须包 save/restore，不然会漏到调用方——
  // 明细卡奖励行就是这么被压小的：先设了 44px，画完金币图标后字体变成 19px，
  // “×1”只剩一半大；顶栏金币数、菜单金币数、道具条 +10s 的价格也是同病。
  function drawGoldCoin(ctx, cx, cy, r) {
    ctx.save();
    var g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#FFFDE7'); g.addColorStop(0.45, '#FFD54F');
    g.addColorStop(0.8, '#FFB300'); g.addColorStop(1, '#FF8F00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(184,134,11,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, 0, 7); ctx.stroke();
    ctx.fillStyle = '#8D6E00';
    ctx.font = 'bold ' + Math.round(r * 0.95) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('金', cx, cy + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(cx - r * 0.32, cy - r * 0.42, r * 0.28, r * 0.14, -0.5, 0, 7); ctx.fill();
    ctx.restore();
  }
  // 头像：圆形裁剪；有头像地址且加载好了就画真头像，没加载好 / 没地址时画默认圆：
  // 授权过的画金底圆 +“你”字，游客画灰底圆 +“游”字；好友行传 fallbackEmoji 时画表情兜底。
  // 图片加载是异步的，加载好之前先画默认圆，下一帧画真头像（浏览器 new Image / 微信 wx.createImage）。
  var avatarImgs = {};
  function avatarImg(url) {
    if (!url) return null;
    if (avatarImgs[url]) return avatarImgs[url];
    try {
      var img = (typeof wx !== 'undefined' && wx.createImage) ? wx.createImage()
        : (typeof Image !== 'undefined' ? new Image() : null);
      if (!img) return null;
      img.src = url; avatarImgs[url] = img; return img;
    } catch (e) { return null; }
  }
  function drawAvatar(ctx, avatarUrl, authed, cx, cy, r, fallbackEmoji) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    var img = avatarImg(avatarUrl);
    var loaded = img && ((img.naturalWidth && img.naturalWidth > 0) || (img.width && img.width > 0) || img.complete);
    if (loaded) {
      ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    } else if (fallbackEmoji) {
      ctx.fillStyle = '#FFE0B2'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#4E342E';
      ctx.font = Math.round(r * 1.1) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(fallbackEmoji, cx, cy + 2);
    } else if (authed) {
      var gg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      gg.addColorStop(0, '#FFFDE7'); gg.addColorStop(0.5, '#FFD54F'); gg.addColorStop(1, '#FF8F00');
      ctx.fillStyle = gg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#8D6E00';
      ctx.font = 'bold ' + Math.round(r * 0.9) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('你', cx, cy + 1);
    } else {
      ctx.fillStyle = '#9E9E9E'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(r * 0.9) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('游', cx, cy + 1);
    }
    ctx.restore();
    ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  }
  // 道具条布局（y=1000，篮子旁边，app.js 点按用同一套坐标）：
  // 2026-11-23 合并版：一行 3 个按钮，大小一样、间距一样：🧹清空2 | 🌪️龙卷风 | ⏱️+10s 1金币；
  // 3×230 + 2×10 间隙 + 2×20 边距 = 750，x=20/260/500，右留 20 边距，绝不溢出 750，不留空位。
  // 🌪️ 是唯一的洗牌道具：捡到了就亮着，点一下免费洗牌；没捡到时 L30 第 1 次显示“🌪️ 免费”，
  // 其他时候显示“🌪️ + 3金币”，点一下花 3 金币买一次洗牌；金币不够变灰，点一下弹看视频/分享。
  // ⏱️ 1 金币加 10 秒，可以反复点，时间多时也能点（原来 +40 秒免费、每关限 1 次、
  // 剩 ≤30 秒才能用的规则已取消）。🔄重置按钮已删掉，并进龙卷风了，不再单独占位。
  // ➕解锁按钮已取消（2026-11-23 新版）：解锁直接点篮子后面的锁框，三选一——
  // 第 8 格分享免费、第 9 格 3 金币、第 10 格 5 金币，三个都能直接点，任选一个解锁，不按顺序。
  var PROP_Y = 1000, PROP_H = 56;
  function propButtons(game, ui) {
    if (!game || game.status !== 'playing') return [];
    var coins = ui.coins || 0;
    var held = !!game.tornadoHeld;
    var free = !held && (game.freeTornadoLeft || 0) > 0;
    return [
      { id: 'clear', x: 20, y: PROP_Y, w: 230, h: PROP_H, emoji: '🧹', price: 2,
        grey: game.usedClear || coins < 2, disabled: game.usedClear, visible: true },
      { id: 'tornado', x: 260, y: PROP_Y, w: 230, h: PROP_H, emoji: '🌪️', price: 3,
        free: free, held: held,
        grey: !held && !free && coins < 3, disabled: false, visible: true },
      { id: 'addTime', x: 500, y: PROP_Y, w: 230, h: PROP_H, emoji: '⏱️', label: '+10s', price: 1,
        grey: coins < 1, disabled: coins < 1, visible: true }
    ].filter(function (b) { return b.visible; });
  }
  // 🔄重置按钮已删掉（2026-11-23 合并版）：重置并进龙卷风，道具条只剩 3 个按钮，
  // 牌区上方也没有重置按钮了；想洗牌就点 🌪️（捡到的免费 / L30 第 1 次免费 / 3 金币买一次）。
  // 免费洗牌二选一：📺 看视频 / ↗️ 分享（金币不够点 🌪️/🧹 时出现）
  function freeTornadoButtons() {
    return [
      { id: 'freeVideo', x: 195, y: PROP_Y, w: 160, h: PROP_H, emoji: '📺' },
      { id: 'freeShare', x: 395, y: PROP_Y, w: 160, h: PROP_H, emoji: '↗️' }
    ];
  }
  // 道具条按钮里的一组内容居中画：emoji + 中间文字（可无）+ 金币 + 价格（可无）；
  // 按钮变宽到 230 后，旧的左对齐固定偏移会偏一边，这里按实测宽度居中算。
  // 注意：drawGoldCoin 内部包 save/restore，不会漏字体；画完把 textAlign 复位回 center。
  function drawPropGroup(ctx, b, emoji, midText, price) {
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    var midW = midText ? ctx.measureText(midText).width : 0;
    var priceW = (price == null) ? 0 : ctx.measureText(String(price)).width;
    var total = 34 + 8 + midW + (midText ? 8 : 0) + 24 + (price == null ? 0 : 4 + priceW);
    var sx = b.x + (b.w - total) / 2;
    ctx.font = '30px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(emoji, sx, b.y + b.h / 2 + 2);
    var tx = sx + 34 + 8;
    if (midText) {
      ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(midText, tx, b.y + b.h / 2 + 2);
      tx += midW + 8;
    }
    drawGoldCoin(ctx, tx + 12, b.y + b.h / 2, 12);
    if (price != null) {
      ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(String(price), tx + 24 + 4, b.y + b.h / 2 + 2);
    }
    ctx.textAlign = 'center';
  }
  // 上下金色横幅卷轴，底部三条红流苏——一眼就是过年贴的对联，不是卷轴
  function drawDuilian(ctx, cx, cy, r) {
    var bw = r * 0.54, bh = r * 1.16, gap = r * 0.06;
    var xL = cx - gap / 2 - bw, xR = cx + gap / 2;
    var y0 = cy - bh / 2, y1 = cy + bh / 2;
    // 联纸：红底竖渐变 + 金边
    [xL, xR].forEach(function (x) {
      var lg = ctx.createLinearGradient(0, y0, 0, y1);
      lg.addColorStop(0, '#E53935'); lg.addColorStop(1, '#B71C1C');
      ctx.fillStyle = lg;
      roundRect(ctx, x, y0, bw, bh, 4); ctx.fill();
      ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 3; ctx.stroke();
    });
    // 上下横幅卷轴：金色横杆，两头圆钮
    [-1, 1].forEach(function (s) {
      var ry = s < 0 ? y0 - r * 0.10 : y1 - r * 0.04;
      var rg = ctx.createLinearGradient(0, ry, 0, ry + r * 0.14);
      rg.addColorStop(0, '#FFE082'); rg.addColorStop(1, '#FF8F00');
      ctx.fillStyle = rg;
      roundRect(ctx, xL - r * 0.05, ry, (xR + bw) - (xL - r * 0.05), r * 0.14, r * 0.07); ctx.fill();
      ctx.fillStyle = '#B8860B';
      ctx.beginPath(); ctx.arc(xL - r * 0.05, ry + r * 0.07, r * 0.07, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(xR + bw + r * 0.05, ry + r * 0.07, r * 0.07, 0, 7); ctx.fill();
    });
    // 金字：左“福”右“春”，金色加粗带深红描边，看得清
    ctx.font = 'bold ' + Math.round(r * 0.46) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = '#7F0000';
    [['福', xL + bw / 2], ['春', xR + bw / 2]].forEach(function (p) {
      ctx.strokeText(p[0], p[1], cy);
      ctx.fillStyle = '#FFD54F';
      ctx.fillText(p[0], p[1], cy);
    });
    // 底部红流苏：三条红线垂下带金珠
    [-0.25, 0, 0.25].forEach(function (off) {
      var sx = cx + off * r;
      ctx.strokeStyle = '#D32F2F'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sx, y1 + r * 0.10); ctx.lineTo(sx, y1 + r * 0.34); ctx.stroke();
      ctx.fillStyle = '#FFD54F';
      ctx.beginPath(); ctx.arc(sx, y1 + r * 0.38, 4, 0, 7); ctx.fill();
    });
  }
  // 新衣：红色棉衣——厚棉袄，衣身鼓，领口一圈白毛领，中间一排金盘扣，袖口白毛边
  function drawXinyi(ctx, cx, cy, r) {
    // 袖子（先画，在衣身后面）：左右斜袖 + 白毛袖口
    ctx.lineCap = 'round';
    [-1, 1].forEach(function (s) {
      ctx.strokeStyle = '#C62828'; ctx.lineWidth = r * 0.30;
      ctx.beginPath();
      ctx.moveTo(cx + s * r * 0.30, cy - r * 0.28);
      ctx.lineTo(cx + s * r * 0.68, cy + r * 0.22);
      ctx.stroke();
      ctx.strokeStyle = '#FFF8E1'; ctx.lineWidth = r * 0.34;
      ctx.beginPath();
      ctx.moveTo(cx + s * r * 0.62, cy + r * 0.14);
      ctx.lineTo(cx + s * r * 0.74, cy + r * 0.30);
      ctx.stroke();
    });
    // 衣身：鼓起来的棉袄轮廓，红底竖渐变
    var bg = ctx.createLinearGradient(0, cy - r * 0.45, 0, cy + r * 0.60);
    bg.addColorStop(0, '#EF5350'); bg.addColorStop(1, '#B71C1C');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.30, cy - r * 0.42);
    ctx.quadraticCurveTo(cx - r * 0.55, cy - r * 0.10, cx - r * 0.48, cy + r * 0.30);
    ctx.quadraticCurveTo(cx - r * 0.46, cy + r * 0.58, cx - r * 0.30, cy + r * 0.58);
    ctx.lineTo(cx + r * 0.30, cy + r * 0.58);
    ctx.quadraticCurveTo(cx + r * 0.46, cy + r * 0.58, cx + r * 0.48, cy + r * 0.30);
    ctx.quadraticCurveTo(cx + r * 0.55, cy - r * 0.10, cx + r * 0.30, cy - r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7F0000'; ctx.lineWidth = 3; ctx.stroke();
    // 绗缝线：两道横弧，显出棉花的厚度
    ctx.strokeStyle = 'rgba(127,0,0,0.45)'; ctx.lineWidth = 3;
    [0.08, 0.32].forEach(function (dy) {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.44, cy + dy * r);
      ctx.quadraticCurveTo(cx, cy + (dy + 0.10) * r, cx + r * 0.44, cy + dy * r);
      ctx.stroke();
    });
    // 中门襟 + 金盘扣：一排三个金结
    ctx.strokeStyle = '#8D6E00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.30); ctx.lineTo(cx, cy + r * 0.55); ctx.stroke();
    [-0.14, 0.10, 0.34].forEach(function (dy) {
      ctx.fillStyle = '#FFD54F';
      ctx.beginPath(); ctx.arc(cx, cy + dy * r, r * 0.09, 0, 7); ctx.fill();
      ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 2; ctx.stroke();
    });
    // 白毛领：领口一圈白毛，蓬松边
    ctx.fillStyle = '#FFF8E1';
    roundRect(ctx, cx - r * 0.36, cy - r * 0.52, r * 0.72, r * 0.24, r * 0.12); ctx.fill();
    ctx.strokeStyle = '#E0E0E0'; ctx.lineWidth = 2; ctx.stroke();
    [-0.24, 0, 0.24].forEach(function (off) {
      ctx.beginPath(); ctx.arc(cx + off * r, cy - r * 0.52, r * 0.09, 0, 7); ctx.fill();
    });
  }
  // 年货小图标：对联 / 新衣画手绘整件（不留旧 📜 卷轴 / 👕 短袖），其他 6 种用 emoji；
  // 清单行、明细卡任务都走这里同步
  function drawTypeIcon(ctx, type, cx, cy, size, core) {
    // 用 save/restore 包住：这里会改 font/textAlign，不复位会漏到调用方——
    // 明细卡任务行就是这么被压住的：图标画完 textAlign 变成 center，
    // 后面的任务文字就以居中方式画在图标上，灯笼压“任务”、礼炮压“礼”。
    ctx.save();
    if (type === 'duilian' || type === 'xinyi') { drawGood(ctx, type, cx, cy, size, false); ctx.restore(); return; }
    ctx.font = Math.round(size) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(core.TYPES[type].emoji, cx, cy);
    ctx.restore();
  }
  // 年货立体画法：emoji 做底，上面叠手绘——彩色底光 + 阴影 + 高光 + 每种专属细节
  function drawGood(ctx, type, cx, cy, size, covered) {
    var r = size / 2;
    // 底光：每种一个暖色径向光晕
    var glow = {
      jiaozi: ['#FFFDE7', '#FFE0B2'], dangao: ['#FFF8E1', '#FFCC80'],
      duilian: ['#FF5252', '#B71C1C'], hongbao: ['#FF7043', '#C62828'],
      denglong: ['#FF8A65', '#D84315'], lipao: ['#7E57C2', '#4527A0'],
      shaoji: ['#FFE0B2', '#E65100'], xinyi: ['#FFCDD2', '#C62828']
    }[type] || ['#FFF8E1', '#FFCC80'];
    var g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 0.95);
    g.addColorStop(0, glow[0]); g.addColorStop(1, glow[1]);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, 7); ctx.fill();
    // 底部软阴影（托住年货，像放在盘子上）
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.72, r * 0.62, r * 0.14, 0, 0, 7); ctx.fill();
    // 对联 / 新衣不用 emoji 底（📜 像卷轴、👕 像短袖），直接手绘整件；
    // 其他 6 种仍以 emoji 做底，上面叠手绘细节
    if (type === 'duilian' || type === 'xinyi') {
      if (covered) {
        ctx.globalAlpha = 0.45;
        if (type === 'duilian') drawDuilian(ctx, cx, cy, r);
        else drawXinyi(ctx, cx, cy, r);
        ctx.globalAlpha = 1;
        return;
      }
    } else {
      var emoji = { jiaozi: '🥟', dangao: '🍰', hongbao: '🧧', denglong: '🏮', lipao: '🎆', shaoji: '🍗' }[type];
      ctx.font = Math.round(size * 0.62) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = covered ? 0.45 : 1;
      ctx.fillText(emoji, cx, cy + size * 0.02);
      ctx.globalAlpha = 1;
      if (covered) return;
    }
    // 每种专属手绘细节
    ctx.lineCap = 'round';
    if (type === 'jiaozi') {
      // 饺子褶皱边：三道白弧线 + 一点透光
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
      [-0.32, 0, 0.32].forEach(function (off) {
        ctx.beginPath(); ctx.arc(cx + off * r, cy - r * 0.18, r * 0.22, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      });
    } else if (type === 'dangao') {
      // 蛋糕奶油 + 樱桃：一圈奶油白弧 + 顶部红樱桃配绿叶梗
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.1, r * 0.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      ctx.fillStyle = '#E53935';
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.3, r * 0.16, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2E7D32'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.42);
      ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.6, cx + r * 0.28, cy - r * 0.5); ctx.stroke();
    } else if (type === 'duilian') {
      // 对联：两张竖直红底对联，左“福”右“春”，上下金色卷轴，底部红流苏
      drawDuilian(ctx, cx, cy, r);
    } else if (type === 'hongbao') {
      // 红包金边 + 中间凸起的大“福”字
      ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, 7); ctx.stroke();
      ctx.fillStyle = '#FFD54F'; ctx.font = 'bold ' + Math.round(size * 0.34) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
      ctx.fillText('福', cx, cy + size * 0.02);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    } else if (type === 'denglong') {
      // 灯笼灯骨 + 金穗流苏：三条金线垂下带红点
      ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 3;
      [-0.28, 0, 0.28].forEach(function (off) {
        ctx.beginPath(); ctx.moveTo(cx + off * r, cy + r * 0.55); ctx.lineTo(cx + off * r, cy + r * 0.92); ctx.stroke();
        ctx.fillStyle = '#FF5252';
        ctx.beginPath(); ctx.arc(cx + off * r, cy + r * 0.96, 4, 0, 7); ctx.fill();
      });
    } else if (type === 'lipao') {
      // 礼炮烟花：三簇金色烟花星芒 + 底部一枚红点
      ctx.fillStyle = '#FFF176';
      [[-0.35, -0.4], [0.3, -0.45], [0, 0.1]].forEach(function (p) {
        for (var s = 0; s < 6; s++) {
          var a = s * Math.PI / 3;
          ctx.beginPath();
          ctx.arc(cx + p[0] * r + Math.cos(a) * r * 0.16, cy + p[1] * r + Math.sin(a) * r * 0.16, 3, 0, 7);
          ctx.fill();
        }
      });
      ctx.fillStyle = '#FF7043';
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.45, r * 0.12, 0, 7); ctx.fill();
    } else if (type === 'shaoji') {
      // 烧鸡：金黄外皮光泽——两道深金弧线 + 白色鸡腿骨
      ctx.strokeStyle = 'rgba(191,54,12,0.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.15, r * 0.5, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.15, r * 0.34, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
      ctx.strokeStyle = '#FFF8E1'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx + r * 0.45, cy - r * 0.5); ctx.lineTo(cx + r * 0.72, cy - r * 0.72); ctx.stroke();
      ctx.fillStyle = '#FFF8E1';
      ctx.beginPath(); ctx.arc(cx + r * 0.75, cy - r * 0.75, r * 0.12, 0, 7); ctx.fill();
    } else if (type === 'xinyi') {
      // 新衣：红色棉衣——厚棉袄，白毛领，金盘扣，白毛袖口
      drawXinyi(ctx, cx, cy, r);
    }
    // 顶部高光：像真东西反光
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(cx - r * 0.28, cy - r * 0.52, r * 0.32, r * 0.16, -0.5, 0, 7); ctx.fill();
  }
  // 飞金币进度（胜利页特效）：0~1 飞行中，≥1 已飞到；没有 coinFly 时返回 2（不画特效）
  function coinFlyProgress(game) {
    if (!game || !game.coinFly) return 2;
    return Math.max(0, (game.now - game.coinFly.start) / game.coinFly.dur);
  }
  // 篮子尺寸公式（750 宽画布，先算再画，格子绝不溢出外框；2026-11-23 新版 3 个锁框）：
  // 购物框做小：高 140（Y=1120~1260），一排共 10 格：baseTrayCap 个正常格 + 后面 (10 - baseTrayCap) 个锁住的框（待解锁）。
  // 注意：格子 78 放不下 10 格（10×78+9×3+2×10 边距=827 > 750），所以一排 10 格时格子改成 68：
  // 10×68+9×3=707，+2×10 边距=727，外框 x=(750-727)/2≈12，
  // 格子起 x=12+10=22，末格尾=22+707=729，外框尾=12+727=739，左右边距约 11，完全对齐。
  // 篮子高还是 140 不变，格子在篮子里上下居中。
  function basketLayout(trayCap, baseTrayCap) {
    var base = (baseTrayCap == null ? trayCap : baseTrayCap);
    var locked = Math.max(0, 10 - base);
    return { slot: 68, gap: 3, pad: 10, outerW: 727, outerX: 12, locked: locked, display: 10 };
  }
  function traySlotSize(trayCap, baseTrayCap) { return basketLayout(trayCap, baseTrayCap).slot; }
  function traySlotX(trayCap, i, baseTrayCap) {
    var L = basketLayout(trayCap, baseTrayCap);
    return L.outerX + L.pad + i * (L.slot + L.gap);
  }
  function traySlotY(trayCap, baseTrayCap) {
    var L = basketLayout(trayCap, baseTrayCap);
    return TRAY_Y + Math.round((TRAY_H - L.slot) / 2) + 6; // 往下坐 6px，年货坐在篮子里
  }
  // 锁框价格表（与 app.js 的 LOCK_SLOTS 一致）：第 1 个分享解锁，第 2 个 3 金币，第 3 个 5 金币
  var LOCK_LABELS = ['分享解锁', '3金币', '5金币'];
  var LOCK_PRICES = [0, 3, 5];
  // 锁住的框（待解锁，三选一）：7 个正常格后面的 3 个都能直接点，任选一个解锁，不按顺序；
  // 第 8 格分享免费解锁，第 9 格 3 金币，第 10 格 5 金币。
  // 解过 1 个后（game.unlockedLock 记下解的是第几个），剩下 2 个锁框变灰（disabled），点一下只提示、不解锁；
  // 没解过时 3 个都亮着，金币不够的那个灰掉（只灰自己，不影响另外两个）。
  // 返回的每个锁框带 lockIdx（0=第 8 格，1=第 9 格，2=第 10 格），app.js 点按时直接调 unlockSlot(lockIdx)。
  function lockedSlots(game, ui) {
    if (!game || game.status !== 'playing') return [];
    var L = basketLayout(game.trayCap, game.baseTrayCap);
    var unlocked = (game.unlockedLock == null ? -1 : game.unlockedLock);
    var out = [];
    for (var idx = 0; idx < 3; idx++) {
      if (idx === unlocked) continue; // 已解锁的那个框变成正常格，不再是锁框
      var i = 7 + idx; // 锁框在一排 10 格里的位置：第 8 格是 i=7，第 9 格 i=8，第 10 格 i=9
      out.push({ x: traySlotX(game.trayCap, i, game.baseTrayCap), y: traySlotY(game.trayCap, game.baseTrayCap),
        w: L.slot, h: L.slot, index: 8 + idx, lockIdx: idx,
        kind: idx === 0 ? 'share' : 'coins', price: LOCK_PRICES[idx], label: LOCK_LABELS[idx],
        grey: !!game.usedUnlock || (idx > 0 && (ui.coins || 0) < LOCK_PRICES[idx]),
        disabled: !!game.usedUnlock });
    }
    return out;
  }
  function basketPath(ctx, x0, w0, y0, h0, inset) {
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x0 + w0, y0);
    ctx.lineTo(x0 + w0 - inset, y0 + h0); ctx.lineTo(x0 + inset, y0 + h0);
    ctx.closePath();
  }
  // 竹编年货篮：梯形篮身（上宽下窄）+ 竹编横纹 + 两边提手 + 金边篮口。
  // 格子全部由 basketLayout() 算出，落在外框内，左右边距相等，绝不溢出。
  function drawBasket(ctx, game) {
    var L = basketLayout(game.trayCap, game.baseTrayCap);
    var x0 = L.outerX, w0 = L.outerW, y0 = TRAY_Y, h0 = TRAY_H, inset = 18;
    // 提手：左右两边半圆形把手，篮口上方拱起（顶到 y0-24，道具条底边 1056，不重叠）
    ctx.lineCap = 'round';
    [[x0 + 30, y0 + 6], [x0 + w0 - 30, y0 + 6]].forEach(function (c) {
      ctx.strokeStyle = '#8D5A26'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(c[0], c[1], 30, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c[0], c[1], 30, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    });
    // 篮身：暖棕竹色竖渐变，梯形
    basketPath(ctx, x0, w0, y0, h0, inset);
    var bg = ctx.createLinearGradient(0, y0, 0, y0 + h0);
    bg.addColorStop(0, '#D9A45B'); bg.addColorStop(0.55, '#B07A3B'); bg.addColorStop(1, '#8D5A26');
    ctx.fillStyle = bg; ctx.fill();
    // 竹编横纹：夹在篮身内画深浅交替的横带 + 竖向编织短线
    ctx.save();
    ctx.clip();
    for (var by = y0 + 26; by < y0 + h0 - 8; by += 26) {
      ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(x0, by, w0, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x0, by + 12, w0, 5);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 3;
    for (var vx = x0 + 24; vx < x0 + w0 - 10; vx += 36) {
      ctx.beginPath(); ctx.moveTo(vx, y0 + 22); ctx.lineTo(vx, y0 + h0 - 6); ctx.stroke();
    }
    // 篮底内阴影：年货坐在篮子里
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x0, y0 + h0 - 26, w0, 26);
    ctx.restore();
    // 篮身描边 + 金边篮口（篮口 20px 金带 + 下面一条红线）
    basketPath(ctx, x0, w0, y0, h0, inset);
    ctx.strokeStyle = '#6D4C41'; ctx.lineWidth = 3; ctx.stroke();
    roundRect(ctx, x0, y0, w0, 20, 10); ctx.fillStyle = '#FFD54F'; ctx.fill();
    ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#C62828'; ctx.fillRect(x0 + 4, y0 + 20, w0 - 8, 3);
    // 格子：篮子里的格挡，淡淡的，不抢眼；有年货的格子，年货往下坐 6px、底下垫阴影
    var slot = L.slot, slotY = traySlotY(game.trayCap, game.baseTrayCap);
    for (var i = 0; i < game.trayCap; i++) {
      var bx = traySlotX(game.trayCap, i, game.baseTrayCap);
      roundRect(ctx, bx, slotY, slot, slot, 12);
      ctx.fillStyle = 'rgba(60,20,0,0.30)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,213,79,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      if (game.tray[i]) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(bx + slot / 2, slotY + slot - 14, slot * 0.32, 8, 0, 0, 7); ctx.fill();
        drawGood(ctx, game.tray[i].type, bx + slot / 2, slotY + slot / 2 + 6, slot * 0.92, false);
      }
    }
    // 锁住的框（待解锁，三选一）：7 个正常格后面排 3 个，灰色带锁，显示 🔒 + 价格；
    // 第 8 格“分享解锁”，第 9 格“3金币”，第 10 格“5金币”；三个都能直接点，任选一个解锁，不按顺序。
    // 本关只能解锁一个框：本关已解锁过 1 个（game.usedUnlock）时，剩下 2 个锁框更灰、只画 🔒 不画价格；
    // 解过的那个框已变成正常格，这里只画剩下的（game.unlockedLock 记下解的是第几个）。
    var unlockedLock = (game.unlockedLock == null ? -1 : game.unlockedLock);
    var remainingLocks = [];
    for (var ri = 0; ri < 3; ri++) if (ri !== unlockedLock) remainingLocks.push(ri);
    remainingLocks = remainingLocks.slice(0, L.locked);
    for (var k = 0; k < remainingLocks.length; k++) {
      var lockIdx = remainingLocks[k];
      var li = 7 + lockIdx; // 锁框在一排 10 格里的位置：第 8 格 li=7，第 9 格 li=8，第 10 格 li=9
      var lx = traySlotX(game.trayCap, li, game.baseTrayCap);
      roundRect(ctx, lx, slotY, slot, slot, 12);
      ctx.fillStyle = game.usedUnlock ? 'rgba(60,20,0,0.65)' : 'rgba(60,20,0,0.50)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,213,79,0.55)'; ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif';
      if (game.usedUnlock) {
        ctx.fillText('🔒', lx + slot / 2, slotY + slot / 2);
        continue;
      }
      ctx.fillText('🔒', lx + slot / 2, slotY + slot / 2 - 14);
      ctx.font = 'bold 15px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#FFD54F';
      ctx.fillText(LOCK_LABELS[lockIdx], lx + slot / 2, slotY + slot / 2 + 20);
    }
  }
  function draw(game, ctx, core, ui) {
    var W = 750, H = 1334;
    // 底：大红 + 金边
    ctx.fillStyle = '#B71C1C'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8E0000'; ctx.fillRect(0, 0, W, 8); ctx.fillRect(0, H - 8, W, 8);
    ctx.fillStyle = '#FFD54F';
    for (var lx = 0; lx < W; lx += 60) { ctx.beginPath(); ctx.arc(lx + 30, 30, 4, 0, 7); ctx.fill(); }
    if (ui.screen === 'rank') { drawRank(ctx, ui); return; }
    if (ui.screen === 'detail') { drawMenu(ctx, ui); drawDetail(ctx, ui, core); return; }
    if (!game || ui.screen === 'menu') { drawMenu(ctx, ui); return; }
    // 顶栏：倒计时 + 金币（只留这两样）
    var urgent = game.timeLeft <= 30 && game.status === 'playing';
    ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = urgent ? '#FF5252' : '#FFF8E1';
    ctx.fillText('⏱ ' + Math.ceil(game.timeLeft) + 's', 32, 72);
    // 金币：金色硬币 + 金黄色数字（原银灰 🪙 已换掉）
    // 飞金币动画进行时（0.8 秒内）右上角显示通关前的旧数，飞完才变新数，不要瞬间变
    var flyP = coinFlyProgress(game);
    var coinStr = String(flyP < 1 ? game.coinFly.from : game.coins);
    var coinW = ctx.measureText(coinStr).width;
    drawGoldCoin(ctx, W - 32 - coinW - 34, 72, 22);
    ctx.textAlign = 'right'; ctx.fillStyle = '#FFD54F';
    ctx.fillText(coinStr, W - 32, 72);
    // 右上角金币旁边显示头像：授权了画真头像 / 金底“你”，游客画灰底“游”
    if (ui.user) drawAvatar(ctx, ui.user.avatarUrl, ui.user.authed, W - 32 - coinW - 34 - 50, 72, 20);
    // 清单：图标 + 已集/需集，不要文字说明；按组数自动收紧并居中，6 组也不溢出 750 宽；
    // 5 组以上不画 🏮 完成标记（数字变金色已能表示完成），图标 36、字 26
    var keys = Object.keys(game.checklist);
    var ckIcon = keys.length <= 4 ? 52 : 36;
    var ckFont = keys.length <= 4 ? 34 : 26;
    var ckLantern = keys.length <= 4;
    ctx.font = 'bold ' + ckFont + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var ckItems = keys.map(function (k) {
      var done = game.checklistDone[k] || 0, need = game.checklist[k];
      var tw = ctx.measureText(done + '/' + need).width + (ckLantern && done >= need ? 46 : 0);
      return { k: k, done: done, need: need, w: ckIcon + 8 + tw };
    });
    var ckTotal = ckItems.reduce(function (a, it) { return a + it.w; }, 0) + (keys.length - 1) * 12;
    var ckx = Math.max(16, (750 - ckTotal) / 2);
    ckItems.forEach(function (it) {
      drawTypeIcon(ctx, it.k, ckx + ckIcon / 2, 170, ckIcon, core);
      ctx.font = 'bold ' + ckFont + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = it.done >= it.need ? '#FFD54F' : '#FFF8E1';
      ctx.fillText(it.done + '/' + it.need, ckx + ckIcon + 8, 170);
      if (ckLantern && it.done >= it.need) {
        ctx.font = '36px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('🏮', ckx + ckIcon + 8 + ctx.measureText(it.done + '/' + it.need).width + 6, 170);
      }
      ckx += it.w + 12;
    });
    // 红包（2秒内可点）
    if (game.redPacket) {
      var rp = game.redPacket;
      var rg = ctx.createRadialGradient(rp.x, rp.y, 4, rp.x, rp.y, 60);
      rg.addColorStop(0, 'rgba(255,213,79,0.9)'); rg.addColorStop(1, 'rgba(255,213,79,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(rp.x, rp.y, 60, 0, 7); ctx.fill();
      ctx.font = '84px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🧧', rp.x, rp.y);
      ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#FFD54F';
      ctx.fillText('+20分', rp.x, rp.y + 58); // 红包只加分数，不给金币（2026-11-23 新规则）
    }
    // 龙卷风🌪️掉落（牌区上方飘着）：上下轻晃，点一下收进道具栏
    if (game.tornadoDrop) {
      var td = game.tornadoDrop;
      var bob = Math.sin(game.now / 300) * 6;
      var tg = ctx.createRadialGradient(td.x, td.y + bob, 4, td.x, td.y + bob, 55);
      tg.addColorStop(0, 'rgba(255,213,79,0.8)'); tg.addColorStop(1, 'rgba(255,213,79,0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(td.x, td.y + bob, 55, 0, 7); ctx.fill();
      ctx.font = '72px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🌪️', td.x, td.y + bob);
    }
    // 牌区：底层暗、上层亮；压住的变暗；锁牌带 🔒
    var sorted = game.tiles.slice().sort(function (a, b) { return b.layer - a.layer; });
    sorted.forEach(function (t) {
      if (t.taken) return;
      // 龙卷风洗牌动画（0.8 秒）：牌跟着转圈飞一下再落回新位置，带旋转和上下起伏；
      // 动画期间不能点牌（app/core 已拦），动画结束牌落回原位（只换种类，不换位置）
      var animP = 0;
      if (game.shuffleAnim) animP = Math.min(1, Math.max(0, (game.now - game.shuffleAnim.start) / game.shuffleAnim.dur));
      ctx.save();
      if (animP > 0 && animP < 1) {
        var ang = animP * Math.PI * 4 + t.id * 0.7;
        var rad = (1 - animP) * 90;
        var tdx = Math.cos(ang) * rad, tdy = Math.sin(ang) * rad - Math.sin(animP * Math.PI) * 36;
        var trot = (t.id % 2 ? 1 : -1) * animP * 0.9;
        var ccx = t.x + t.w / 2, ccy = t.y + t.h / 2;
        ctx.translate(ccx, ccy); ctx.rotate(trot); ctx.translate(-ccx + tdx, -ccy + tdy);
      }
      var covered = core.isCovered(game, t);
      // 卡片阴影（立起来）
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, t.x + 3, t.y + 7, t.w, t.h, 18); ctx.fill();
      // 卡片底：顶层暖渐变、压住的灰暗
      var cg;
      if (covered) { ctx.fillStyle = '#8D6E63'; roundRect(ctx, t.x, t.y, t.w, t.h, 18); ctx.fill(); }
      else {
        cg = ctx.createLinearGradient(t.x, t.y, t.x, t.y + t.h);
        cg.addColorStop(0, '#FFFDE7'); cg.addColorStop(1, '#FFE0B2');
        ctx.fillStyle = cg; roundRect(ctx, t.x, t.y, t.w, t.h, 18); ctx.fill();
      }
      ctx.strokeStyle = covered ? '#6D4C41' : '#FFD54F'; ctx.lineWidth = covered ? 3 : 5;
      roundRect(ctx, t.x, t.y, t.w, t.h, 18); ctx.stroke();
      // 顶部高光条
      if (!covered) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        roundRect(ctx, t.x + 8, t.y + 6, t.w - 16, 14, 7); ctx.fill();
      }
      drawGood(ctx, t.type, t.x + t.w / 2, t.y + t.h / 2, t.w * 0.92, covered);
      // 冰冻牌：半透明冰蓝盖层 + ❄️，要点两次才能拿
      if (t.frozen) {
        ctx.fillStyle = 'rgba(165,214,255,0.5)';
        roundRect(ctx, t.x, t.y, t.w, t.h, 18); ctx.fill();
        ctx.font = '34px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('❄️', t.x + t.w - 26, t.y + 28);
      }
      // 锁：右上角 🔒
      if (t.locked) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.arc(t.x + t.w - 22, t.y + 22, 20, 0, 7); ctx.fill();
        ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🔒', t.x + t.w - 22, t.y + 23);
      }
      ctx.restore();
    });
    // 龙卷风洗牌动画：屏幕中间卷起来的大龙卷风 + 灰尘，0.8 秒
    if (game.shuffleAnim) {
      var ap = Math.min(1, Math.max(0, (game.now - game.shuffleAnim.start) / game.shuffleAnim.dur));
      if (ap > 0 && ap < 1) {
        var tSize = 90 + Math.sin(ap * Math.PI) * 110;
        ctx.save();
        ctx.translate(375, 650); ctx.rotate(ap * Math.PI * 4);
        ctx.font = Math.round(tSize) + 'px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.95;
        ctx.fillText('🌪️', 0, 0);
        ctx.restore();
        // 灰尘：围着中心转的土黄色小点
        ctx.fillStyle = 'rgba(210,180,140,0.7)';
        for (var di = 0; di < 10; di++) {
          var da = ap * Math.PI * 4 + di * 0.63, dr = 60 + di * 16 * (1 - ap * 0.5);
          ctx.beginPath(); ctx.arc(375 + Math.cos(da) * dr, 650 + Math.sin(da) * dr * 0.7, 5, 0, 7); ctx.fill();
        }
      }
    }
    // 道具条（y=1000，篮子旁边）：🧹清空2 | 🌪️龙卷风 | ⏱️+10s 1金币，一行 3 个，230 宽；
    // 金币不够时按钮变灰；免费二选一（📺/↗️）时只画那两个；
    // 🌪️捡到了亮着点一下就免费洗牌，没捡到时 L30 第 1 次显示“🌪️ 免费”，其他时候显示
    // “🌪️ + 3金币”，金币不够变灰（点一下弹看视频/分享）；⏱️ 1 金币加 10 秒，可以反复点
    if (game.status === 'playing') {
      if (ui.freeChoice) {
        freeTornadoButtons().forEach(function (b) {
          roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fillStyle = '#FFD54F'; ctx.fill();
          ctx.fillStyle = '#B71C1C'; ctx.font = '40px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(b.emoji, b.x + b.w / 2, b.y + b.h / 2 + 2);
        });
      } else {
        propButtons(game, ui).forEach(function (b) {
          roundRect(ctx, b.x, b.y, b.w, b.h, 16);
          ctx.fillStyle = b.grey ? 'rgba(255,255,255,0.35)' : '#FFD54F'; ctx.fill();
          ctx.fillStyle = b.grey ? '#8D6E63' : '#B71C1C';
          if (b.id === 'tornado') {
            if (b.held) {
              // 捡到了：亮着的 🌪️，点一下就免费洗牌
              ctx.font = '40px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(b.emoji, b.x + b.w / 2, b.y + b.h / 2 + 2);
            } else if (b.free) {
              // L30 除夕终关第 1 次免费时显示“🌪️ 免费”
              ctx.font = 'bold 30px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(b.emoji + ' 免费', b.x + b.w / 2, b.y + b.h / 2 + 2);
            } else {
              // 没捡到：🌪️ + 3金币，点一下花 3 金币买一次洗牌（金币不够变灰）
              ctx.globalAlpha = b.grey ? 0.55 : 1;
              drawPropGroup(ctx, b, b.emoji, null, b.price);
              ctx.globalAlpha = 1;
            }
          } else if (b.id === 'addTime') {
            // ⏱️ 1 金币加 10 秒：emoji + “+10s” + 金币 + 1，可以反复点，内容居中
            drawPropGroup(ctx, b, b.emoji, b.label, b.price);
          } else {
            // 🧹清空 2 金币：emoji + 数字 + 金币，内容居中
            drawPropGroup(ctx, b, b.emoji, null, b.price);
          }
        });
      }
    }
    // 年货篮：竹编篮（见 drawBasket），格子由 basketLayout() 算出，绝不溢出外框
    drawBasket(ctx, game);
    // 提示气泡
    if (ui.toast) {
      ctx.font = '32px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      var tw = ctx.measureText(ui.toast).width + 40;
      roundRect(ctx, (W - tw) / 2, 240, tw, 56, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fill();
      ctx.fillStyle = '#FFF8E1'; ctx.fillText(ui.toast, W / 2, 268);
    }
    if (game.status === 'win') {
      // 胜利页：大金色“下一关”按钮 + “再玩一次”“回菜单” + 下面的“🏆 好友排名”按钮；
      // 打完第 30 关（除夕终关）没有下一关，显示“通关啦”，只有“再玩一次”和“回菜单” + 排名按钮
      drawWinOverlay(ctx, game, core);
    }
    if (game.status === 'fail') {
      // 失败页：大的金色“📺 复活” + “再玩一次”“回菜单”，点空白处不再复活
      drawFailOverlay(ctx, game);
    }
  }
  // “微信授权登录”按钮（菜单上部，没授权时才显示；授权成功后变成头像 +“你好，昵称”，按钮消失）
  function authButton(ui) {
    if (ui.user && ui.user.authed) return null;
    return { x: 195, y: 140, w: 360, h: 64, id: 'auth', label: '微信授权登录' };
  }
  // “🏆 好友排名”大按钮（菜单中间，关卡格子下面 y=1128，500×60，一眼就能看到）
  function menuRankButton() { return { x: 125, y: 1128, w: 500, h: 60, id: 'rank', label: '🏆 好友排名' }; }
  // 好友榜“返回”按钮（榜单页底部，点一下回菜单）
  function rankBackButton() { return { x: 225, y: 1210, w: 300, h: 72, id: 'back', label: '返回' }; }
  // 好友榜入口点按区（主菜单右上角小奖杯 / 胜利页“🏆 好友排名”按钮），app.js 点按用同一套坐标
  // 音乐开关（v1.0.2）：主菜单左上角 🎵，点一下切换音乐开/关，状态存本地
  function musicButton() { return { x: 34, y: 40, w: 88, h: 88, id: 'music' }; }
  // 音效开关（v1.0.2）：音乐钮右边 🔊，点一下切换特效音开/关，状态存本地
  function sfxButton() { return { x: 138, y: 40, w: 88, h: 88, id: 'sfx' }; }
  // 兼容老调用：单开关时代的 soundButton 就是现在的音乐钮
  function soundButton() { return musicButton(); }
  function trophyZones(screen) {
    if (screen === 'menu') return [{ x: 628, y: 40, w: 88, h: 88 }];
    if (screen === 'win') return [{ x: 125, y: 1014, w: 500, h: 64 }]; // 胜利页“🏆 好友排名”按钮（下一关下面）
    return [];
  }
  function authZone() { return { x: 275, y: 700, w: 200, h: 80 }; }
  // 好友榜页（极简：一行行头像 + 名字 + 通关数，自己那行金底高亮）
  function drawRank(ctx, ui) {
    // 微信真榜：开放数据域画在 sharedCanvas 上，主域直接贴回来
    if (ui.sharedCanvas) {
      ctx.drawImage(ui.sharedCanvas, 0, 0, 750, 1334);
      return;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFD54F'; ctx.font = 'bold 56px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('🏆 好友通关榜', 375, 140);
    if (ui.rankAuth === 'no') {
      ctx.fillStyle = '#FFF8E1'; ctx.font = '40px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('去授权看好友榜', 375, 500);
      var az = authZone();
      roundRect(ctx, az.x, az.y, az.w, az.h, 16); ctx.fillStyle = '#FFD54F'; ctx.fill();
      ctx.fillStyle = '#B71C1C'; ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('授权', 375, az.y + az.h / 2 + 2);
      ctx.fillStyle = '#FFD54F'; ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('只显示通关数', 375, 860);
      ctx.fillStyle = '#FFF8E1';
      ctx.fillText('点空白处返回', 375, 1250);
      return;
    }
    // 本地模拟榜：模拟好友 + 自己的实际通关数，按通关数从高到低排；
    // 上面写自己排第几名，自己那行金底高亮 + 头像（授权来的头像 / 金底“你” / 游客灰底“游”）；
    // 下面有个“返回”按钮，点一下回菜单（点空白处也返回，老习惯保留）
    var list = ui.rankList || [];
    var selfEntry = null;
    list.forEach(function (e) { if (e.isSelf) selfEntry = e; });
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFD54F';
    ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(selfEntry ? '你在好友中排第 ' + selfEntry.rank + ' 名' : '', 375, 200);
    var y = 250;
    list.forEach(function (e) {
      roundRect(ctx, 40, y, 670, 96, 16);
      ctx.fillStyle = e.isSelf ? '#FFD54F' : 'rgba(0,0,0,0.25)'; ctx.fill();
      ctx.textAlign = 'left'; ctx.fillStyle = e.isSelf ? '#B71C1C' : '#FFF8E1';
      ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(String(e.rank), 62, y + 50);
      if (e.avatarUrl || e.isSelf) {
        // 自己那行：有头像画真头像，没头像时授权了画金底“你”，游客画灰底“游”；
        // 好友行有头像时画真头像，没加载好先画表情兜底
        drawAvatar(ctx, e.avatarUrl || null, e.isSelf && e.name !== '游客', 146, y + 48, 30,
          e.isSelf ? null : (e.emoji || '😀'));
      } else {
        ctx.font = '52px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(e.emoji || '😀', 120, y + 50);
      }
      ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(e.name, 190, y + 50);
      ctx.textAlign = 'right';
      ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(String(e.passes) + '关', 690, y + 50);
      y += 108;
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFD54F'; ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('只显示通关数', 375, y + 30);
    var rbb = rankBackButton();
    drawButton(ctx, { x: rbb.x, y: rbb.y, w: rbb.w, h: rbb.h, label: rbb.label, primary: true });
  }
  // 30 关菜单：5 列 × 6 行小按钮（app.js 点按用同一套坐标）；
  // 已打通的亮着，没打到的带 🔒；当前打到第几关由进度行显示
  function menuLevelZones(unlocked) {
    var out = [];
    for (var i = 0; i < 30; i++) {
      out.push({ x: 27 + (i % 5) * 142, y: 600 + Math.floor(i / 5) * 88,
        w: 128, h: 76, no: i + 1, locked: i > (unlocked || 0) });
    }
    return out;
  }
  // 胜利页按钮（app.js 点按用同一套坐标）：
  // 第 1-29 关：大的金色“下一关”（x=125,y=820,500×88，胜利页中间下方，不被篮子遮住），
  // 下面一行两个小按钮“再玩一次”和“回菜单”；
  // 第 30 关没有下一关：只有“再玩一次”和“回菜单”两个大按钮。
  function winButtons(game) {
    if (!game || game.status !== 'win') return [];
    if (game.levelNo >= 30) {
      return [
        { id: 'replay', x: 125, y: 820, w: 240, h: 88, label: '再玩一次' },
        { id: 'menu', x: 385, y: 820, w: 240, h: 88, label: '回菜单' }
      ];
    }
    return [
      { id: 'next', x: 125, y: 820, w: 500, h: 88, label: '▶ 下一关', primary: true },
      { id: 'replay', x: 125, y: 930, w: 240, h: 72, label: '再玩一次' },
      { id: 'menu', x: 385, y: 930, w: 240, h: 72, label: '回菜单' }
    ];
  }
  // 失败页按钮：大的金色“📺 复活”（看视频复活，每关 1 次，用过就变灰），
  // 下面一行两个小按钮“再玩一次”和“回菜单”；点空白处不再复活。
  function failButtons(game) {
    if (!game || game.status !== 'fail') return [];
    return [
      { id: 'revive', x: 125, y: 820, w: 500, h: 88, label: '📺 复活', primary: true,
        grey: !!game.revived, disabled: !!game.revived },
      { id: 'replay', x: 125, y: 930, w: 240, h: 72, label: '再玩一次' },
      { id: 'menu', x: 385, y: 930, w: 240, h: 72, label: '回菜单' }
    ];
  }
  // 关卡明细卡（菜单点关卡小格子弹出）：图标 + 数字，不写长文字。
  // 字段：关卡号、时间、层数、张数、种类数、锁牌数、冰冻牌数、清单要求、通关奖励 +1 金币、难度星级、已通关✓。
  // 种类/清单用开卡时抽好的那一份（draw，app.js 开卡时抽一次存起来），保证卡上任务和进关后玩到的完全一致；
  // 没带 draw 时用固定预览（不洗牌，draw() 每帧都调，随机抽会闪变）。
  function levelDetail(no, unlocked, core, draw) {
    var lv = draw || (core.previewLevel ? core.previewLevel(no) : core.drawLevel(no));
    var tiles = 0;
    Object.keys(lv.counts).forEach(function (k) { tiles += lv.counts[k] * 3; });
    var groups = 0;
    Object.keys(lv.checklist).forEach(function (k) { groups += lv.checklist[k]; });
    return { no: no, time: lv.time, layers: lv.layers, tiles: tiles,
      types: lv.types.length, locked: lv.locked, frozen: lv.frozen || 0,
      checklist: lv.checklist, groups: groups, reward: core.winCoins(no),
      stars: core.levelStars(no),
      cleared: no <= (unlocked || 0), isLocked: (no - 1) > (unlocked || 0) };
  }
  // 明细卡改小（2026-11-23 精简版）：600×520，居中（y=(1334-520)/2=407），只留 6 样：
  // 第 X 关 / 难度 ★☆☆☆☆ / 时间 / 任务（清单带名字） / 通关奖励金币×1 / ▶ 开始；
  // 层数、张数、种类、锁牌、冰冻那三行全部删掉，返回按钮也删掉（点卡外空白处回菜单）。
  function detailCardRect() { return { x: 75, y: 407, w: 600, h: 520 }; }
  // 明细卡按钮：只留一个大的金色“▶ 开始”按钮（x=115,y=839,520×70，卡内底部，离卡底 18px）；
  // 没解锁的关没有“开始”，按钮位显示灰色禁用的“🔒 先通关前一关”，点一下只提示、不进游戏。
  function detailButtons(ui) {
    if (ui.screen !== 'detail' || !ui.detailLevel) return [];
    var cr = detailCardRect();
    var locked = (ui.detailLevel - 1) > (ui.unlocked || 0);
    if (locked) return [{ id: 'locked', x: 115, y: cr.y + 432, w: 520, h: 70,
      label: '🔒 先通关前一关', grey: true, disabled: true }];
    return [{ id: 'start', x: 115, y: cr.y + 432, w: 520, h: 70, label: '▶ 开始', primary: true }];
  }
  function drawMenu(ctx, ui) {
    // 登录用户行（菜单上部）：授权了显示头像 +“你好，昵称”，没授权显示“微信授权登录”按钮 +“游客模式”；
    // 点按钮才弹微信授权框，不自动弹；昵称太长截 8 字 +…
    var u = ui.user || { nickName: '游客', avatarUrl: null, authed: false };
    if (u.authed) {
      var hello = '你好，' + (u.nickName.length > 8 ? u.nickName.slice(0, 8) + '…' : u.nickName);
      ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
      var hw = ctx.measureText(hello).width;
      var hx = 375 - (52 + 12 + hw) / 2;
      drawAvatar(ctx, u.avatarUrl, true, hx + 26, 172, 26);
      ctx.fillStyle = '#FFF8E1'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(hello, hx + 64, 172);
      ctx.textAlign = 'center';
    } else {
      var ab = authButton(ui);
      drawButton(ctx, { x: ab.x, y: ab.y, w: ab.w, h: ab.h, label: ab.label, primary: true });
      ctx.fillStyle = '#FFD54F'; ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('游客模式', 375, 222);
    }
    // 标题：金黄渐变 + 深红描边 + 阴影，喜庆有年味
    var tg = ctx.createLinearGradient(0, 230, 0, 315);
    tg.addColorStop(0, '#FFF9C4'); tg.addColorStop(0.5, '#FFD54F'); tg.addColorStop(1, '#FF8F00');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 88px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.strokeStyle = '#7F0000'; ctx.lineWidth = 6;
    ctx.strokeText('年货大作战', 375, 300);
    ctx.fillStyle = tg;
    ctx.fillText('年货大作战', 375, 300);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.font = '64px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillText('🏮', 375, 420);
    ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#FFD54F';
    var menuCoin = String(ui.coins || 0);
    var menuW = ctx.measureText(menuCoin).width;
    drawGoldCoin(ctx, 375 - menuW / 2 - 30, 520, 20);
    ctx.textAlign = 'center';
    ctx.fillText(menuCoin, 375 + 16, 520);
    // 进度：当前打到第几关（unlocked 是已通关数，打完 30 关显示“30 关已通关”）
    var un = ui.unlocked || 0;
    ctx.font = '32px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#FFF8E1';
    ctx.fillText(un >= 30 ? '🎉 30 关已通关' : '已打到第 ' + Math.min(un + 1, 30) + ' 关 / 共 30 关', 375, 568);
    menuLevelZones(un).forEach(function (z) {
      roundRect(ctx, z.x, z.y, z.w, z.h, 16);
      ctx.fillStyle = z.locked ? 'rgba(255,255,255,0.25)' : '#FFD54F'; ctx.fill();
      ctx.fillStyle = '#B71C1C';
      ctx.font = z.locked ? '36px "PingFang SC", "Microsoft YaHei", sans-serif' : 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(z.locked ? '🔒' : z.no + '关', z.x + z.w / 2, z.y + z.h / 2 + 2);
    });
    // “🏆 好友排名”大按钮（菜单中间，关卡格子下面，一眼就能看到，点一下打开好友榜）
    var mrb = menuRankButton();
    drawButton(ctx, { x: mrb.x, y: mrb.y, w: mrb.w, h: mrb.h, label: mrb.label, primary: true });
    ctx.fillStyle = '#FFD54F'; ctx.font = '32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('点关卡看明细，再点开始', 375, 1210);
    // 🏆 好友榜入口（主菜单右上角）
    ctx.fillStyle = '#FFD54F';
    ctx.beginPath(); ctx.arc(672, 84, 44, 0, 7); ctx.fill();
    ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = '48px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText('🏆', 672, 86);
    // 音乐开关 🎵/🔇（主菜单左上角）+ 音效开关 🔊/🔇（音乐钮右边），各管各的；
    // ui.bgmMuted / ui.sfxMuted 由 app 传，老 ui.muted 顶一下音乐
    (function () {
      var mb = musicButton();
      ctx.fillStyle = '#FFD54F';
      ctx.beginPath(); ctx.arc(mb.x + mb.w / 2, mb.y + mb.h / 2, 44, 0, 7); ctx.fill();
      ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = '44px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var bm = (ui.bgmMuted !== undefined) ? ui.bgmMuted : !!ui.muted;
      ctx.fillText(bm ? '🔇' : '🎵', mb.x + mb.w / 2, mb.y + mb.h / 2 + 2);
      var fb = sfxButton();
      ctx.fillStyle = '#FFD54F';
      ctx.beginPath(); ctx.arc(fb.x + fb.w / 2, fb.y + fb.h / 2, 44, 0, 7); ctx.fill();
      ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 3; ctx.stroke();
      var sm = (ui.sfxMuted !== undefined) ? ui.sfxMuted : !!ui.muted;
      ctx.fillText(sm ? '🔇' : '🔊', fb.x + fb.w / 2, fb.y + fb.h / 2 + 2);
    })();
  }
  // 按钮通用画法：主按钮金底红字，次按钮米白底红字，变灰时半透明
  function drawButton(ctx, b) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 16);
    ctx.fillStyle = b.grey ? 'rgba(255,255,255,0.35)' : (b.primary ? '#FFD54F' : '#FFF8E1');
    ctx.fill();
    if (!b.primary && !b.grey) { ctx.strokeStyle = '#B71C1C'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = b.grey ? '#8D6E63' : '#B71C1C';
    ctx.font = 'bold ' + (b.h >= 76 ? 40 : 34) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 2);
  }
  // 胜利页：标题 + 按钮（下一关/再玩一次/回菜单，第 30 关没有下一关）
  // 中间的“+1 金”已去掉（2026-11-23 海清定）：改成右上角飞金币特效——
  // 通关后一枚金币从屏幕中间飞到右上角金币图标，飞完右上角数字才变（0→1），0.8 秒；
  // 飞的过程中右上角金币亮着显示旧数，落下时带金光和跳动（见 drawCoinFly）
  function drawWinOverlay(ctx, game, core) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 750, 1334);
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFF8E1';
    ctx.font = 'bold 68px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(game.levelNo >= 30 ? '🎉 通关啦！' : '🎉 备齐啦！', 375, 580);
    winButtons(game).forEach(function (b) { drawButton(ctx, b); });
    // “🏆 好友排名”按钮（胜利页，下一关下面，点一下打开好友榜）
    drawButton(ctx, { x: 125, y: 1014, w: 500, h: 64, label: '🏆 好友排名', primary: true });
    drawCoinFly(ctx, game);
  }
  // 飞金币特效：金币沿二次贝塞尔从屏幕中间 (375,650) 飞到右上角金币图标；
  // 飞行 0.8 秒（coinFly.dur），飞完数字才变；落下后 0.3 秒金光 + 跳动。
  // 飞的过程中右上角那枚金币在遮罩上面重画一遍（亮着的），不然会被遮罩压暗看不清。
  function drawCoinFly(ctx, game) {
    if (!game || !game.coinFly) return;
    var p = coinFlyProgress(game);
    if (p >= 1.4) return; // 飞完 + 跳动结束，恢复成顶栏正常显示
    var fly = game.coinFly;
    // 右上角金币图标中心（和顶栏同一套算法：数字右对齐在 W-32，图标在数字左边 34px）
    ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    var shown = p < 1 ? fly.from : game.coins;
    var str = String(shown);
    var w = ctx.measureText(str).width;
    var tx = 750 - 32 - w - 34, ty = 72;
    if (p < 1) {
      // 飞行中：先快后慢，带金色拖尾；落点金光越接近落点越亮
      var te = 1 - (1 - p) * (1 - p); // easeOut
      var bx = (1 - te) * (1 - te) * 375 + 2 * (1 - te) * te * 620 + te * te * tx;
      var by = (1 - te) * (1 - te) * 650 + 2 * (1 - te) * te * 280 + te * te * ty;
      var tg = ctx.createRadialGradient(bx, by, 4, bx, by, 70);
      tg.addColorStop(0, 'rgba(255,213,79,0.85)'); tg.addColorStop(1, 'rgba(255,213,79,0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(bx, by, 70, 0, 7); ctx.fill();
      drawGoldCoin(ctx, bx, by, 26 - 4 * te);
      var lg = ctx.createRadialGradient(tx, ty, 4, tx, ty, 60);
      lg.addColorStop(0, 'rgba(255,213,79,' + (0.25 + 0.55 * p) + ')'); lg.addColorStop(1, 'rgba(255,213,79,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(tx, ty, 60, 0, 7); ctx.fill();
      // 飞行中：右上角金币亮着显示旧数（遮罩上面重画）
      drawGoldCoin(ctx, tx, ty, 22);
      ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#FFD54F';
      ctx.fillText(str, 750 - 32, ty);
      return;
    }
    // 落下后 0.3 秒：扩散金环 + 金币跳一下 + 金色星星点
    var bp = (p - 1) / 0.4; // 0~1
    ctx.strokeStyle = 'rgba(255,213,79,' + (0.9 * (1 - bp)) + ')'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(tx, ty, 26 + bp * 46, 0, 7); ctx.stroke();
    var bounce = 1 + 0.28 * Math.sin(bp * Math.PI);
    ctx.fillStyle = 'rgba(255,241,118,0.95)';
    [[-34, -20], [30, -28], [40, 14]].forEach(function (s) {
      ctx.beginPath(); ctx.arc(tx + s[0], ty + s[1], 4 + 2 * (1 - bp), 0, 7); ctx.fill();
    });
    drawGoldCoin(ctx, tx, ty, 22 * bounce);
    ctx.font = 'bold ' + Math.round(48 * bounce) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#FFD54F';
    ctx.fillText(str, 750 - 32, ty);
  }
  // 失败页：标题 + 失败原因 + 按钮（复活/再玩一次/回菜单）
  function drawFailOverlay(ctx, game) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 750, 1334);
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFF8E1';
    ctx.font = 'bold 68px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillText('😢 没备齐', 375, 580);
    ctx.font = '48px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(game.failReason === 'time-up' ? '时间到啦' : '篮子满啦', 375, 680);
    failButtons(game).forEach(function (b) { drawButton(ctx, b); });
  }
  // 关卡明细卡（2026-11-23 精简版）：米白卡片 + 金边，600×520，只留 6 样，字大一点，一眼看完：
  // ① 标题“第 X 关”（已通关的关后面带个 ✓）；② “难度 ★☆☆☆☆”（五星前面加“难度”二字）；
  // ③ “⏱ 时间 90秒”；④ “任务：”标签在左，后面每个任务是“图标 + 名字 ×组数”，
  // 图标 40、字 32、两个任务之间留 40 空，一行放不下就分行（按实测宽度贪心装箱）；
  // ⑤ 金色金币图标 + “×1”；⑥ 一个大的金色“▶ 开始”按钮（没解锁的关按钮位是灰色“🔒 先通关前一关”）。
  // 层数、张数、种类、锁牌、冰冻那三行和“返回”按钮全部删掉，点卡外空白处回菜单。
  function drawDetail(ctx, ui, core) {
    var d = levelDetail(ui.detailLevel, ui.unlocked, core, ui.detailDraw);
    var cr = detailCardRect();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 750, 1334);
    roundRect(ctx, cr.x, cr.y, cr.w, cr.h, 24);
    ctx.fillStyle = '#FFF8E1'; ctx.fill();
    ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 4; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // ① 标题“第 X 关”，已通关的关后面带个 ✓
    ctx.fillStyle = '#B71C1C';
    ctx.font = 'bold 66px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('第 ' + d.no + ' 关' + (d.cleared ? ' ✓' : ''), 375, cr.y + 62);
    // ② 难度 + 五星：五星前面加“难度”二字，★实心 + ☆空心，一共 5 颗
    var stars = '';
    for (var si = 0; si < 5; si++) stars += si < d.stars ? '★' : '☆';
    ctx.font = '42px "PingFang SC", "Microsoft YaHei", sans-serif';
    var diffW = ctx.measureText('难度 ').width + ctx.measureText(stars).width;
    var diffX = 375 - diffW / 2;
    ctx.fillStyle = '#4E342E'; ctx.textAlign = 'left';
    ctx.fillText('难度 ', diffX, cr.y + 130);
    ctx.fillStyle = '#FFB300';
    ctx.fillText(stars, diffX + ctx.measureText('难度 ').width, cr.y + 130);
    ctx.textAlign = 'center';
    // ③ 时间：⏱ 时间 90秒
    ctx.fillStyle = '#4E342E'; ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('⏱ 时间 ' + d.time + '秒', 375, cr.y + 200);
    // ④ 任务：标签“任务：”在左，后面每个任务都是“图标 + 名字 ×组数”，
    // 图标 40、字 32，两个任务之间留 40 空；一行放不下就分行（贪心装箱，
    // 按实际 measureText 算宽，绝不硬挤一行）。根因修法：每行绘制前都把
    // textAlign 重新设回 left——drawTypeIcon 会把 textAlign 改成 center，
    // 不复位的话任务文字会以居中方式画在图标上，这就是截图里灯笼压住
    // “任务”、礼炮压住“礼”的原因（图标在 x..x+40，文字却以 x+48 为中心
    // 向左铺开）。drawTypeIcon 本身也已包 save/restore，双保险。
    var taskItems = Object.keys(d.checklist).map(function (k) {
      return { type: k, text: core.TYPES[k].name + ' ×' + d.checklist[k] };
    });
    (function drawTaskRows(items) {
      var ICON = 40, FONT = 32, GAP = 40, LABEL = '任务：';
      var avail = cr.w - 48; // 卡内可用宽 552
      ctx.font = 'bold ' + FONT + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textBaseline = 'middle';
      function itemW(it) { return ICON + 8 + ctx.measureText(it.text).width; }
      var labelW = ctx.measureText(LABEL).width + 12;
      // 贪心装箱：第一行带标签，后面行不带；每行总宽都按实测算，超宽就换行
      var rows = [], cur = [], curW = labelW;
      items.forEach(function (it) {
        var w = itemW(it) + (cur.length ? GAP : 0);
        if (cur.length && curW + w > avail) { rows.push(cur); cur = []; curW = 0; }
        cur.push(it); curW += w;
      });
      if (cur.length) rows.push(cur);
      var ys = rows.length === 1 ? [cr.y + 272]
        : rows.length === 2 ? [cr.y + 248, cr.y + 306]
        : [cr.y + 236, cr.y + 284, cr.y + 332];
      rows.forEach(function (row, ri) {
        var total = ri === 0 ? labelW : 0;
        row.forEach(function (it, i) { total += itemW(it) + (i ? GAP : 0); });
        var x = 375 - total / 2;
        var cy = ys[ri];
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#4E342E';
        ctx.font = 'bold ' + FONT + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
        if (ri === 0) { ctx.fillText(LABEL, x, cy); x += labelW; }
        row.forEach(function (it, i) {
          if (i) x += GAP;
          drawTypeIcon(ctx, it.type, x + ICON / 2, cy, ICON, core);
          // 图标画完 textAlign 可能被改掉，画字前必须复位回 left，否则字会压在图标上
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#4E342E';
          ctx.font = 'bold ' + FONT + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(it.text, x + ICON + 8, cy);
          x += itemW(it);
        });
      });
      ctx.textAlign = 'center';
    })(taskItems);
    // ⑤ 通关奖励：金色金币图标 + “×1”（不写 +1）
    // 金币 ×1 和上方数字同样大：任务 ×1 是 32px，时间是 48px，这里用 44px；
    // 金币图标直径 40（r=20），和文字等高。画完金币后必须重新设字体——
    // drawGoldCoin 现在内部已包 save/restore，这里再显式复位一次，双保险。
    var rw = '×' + d.reward;
    ctx.font = 'bold 44px "PingFang SC", "Microsoft YaHei", sans-serif';
    var rwW = ctx.measureText(rw).width;
    drawGoldCoin(ctx, 375 - rwW / 2 - 30, cr.y + 384, 20);
    ctx.font = 'bold 44px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#B8860B'; ctx.textAlign = 'left';
    ctx.fillText(rw, 375 - rwW / 2, cr.y + 384);
    ctx.textAlign = 'center';
    // ⑥ 开始按钮（没解锁的关是灰色“🔒 先通关前一关”，点一下只提示）
    detailButtons(ui).forEach(function (b) { drawButton(ctx, b); });
  }
  function drawOverlay(ctx, t1, t2, t3, withCoin) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 750, 1334);
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFF8E1';
    ctx.font = 'bold 68px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillText(t1, 375, 580);
    ctx.font = '48px "PingFang SC", "Microsoft YaHei", sans-serif';
    var w2 = ctx.measureText(t2).width;
    ctx.fillText(t2, withCoin ? 375 - 24 : 375, 680);
    if (withCoin) drawGoldCoin(ctx, 375 + w2 / 2 - 24 + 30, 680, 22);
    ctx.font = '36px "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#FFD54F'; ctx.fillText(t3, 375, 780);
  }
  return { draw: draw, trayY: TRAY_Y, trayH: TRAY_H, propY: PROP_Y, traySlotSize: traySlotSize, traySlotX: traySlotX, traySlotY: traySlotY, basketLayout: basketLayout, lockedSlots: lockedSlots, drawGoldCoin: drawGoldCoin, drawAvatar: drawAvatar, authButton: authButton, menuRankButton: menuRankButton, rankBackButton: rankBackButton, propButtons: propButtons, freeTornadoButtons: freeTornadoButtons, trophyZones: trophyZones, authZone: authZone, menuLevelZones: menuLevelZones, winButtons: winButtons, failButtons: failButtons, detailButtons: detailButtons, detailCardRect: detailCardRect, levelDetail: levelDetail, soundButton: soundButton, musicButton: musicButton, sfxButton: sfxButton };
});
