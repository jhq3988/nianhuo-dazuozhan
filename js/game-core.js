// 《年货大作战》核心逻辑：Node / 浏览器 / 微信共用，不依赖 wx / document
// 难度（2026-11-23 发布版 1.0.0，难度 +20%）：时间 ×0.8、牌数 ×1.2；
// L1 4层30张/72秒，L2 5层36张/68秒，L3 5层42张/64秒，L4 5层51张/62秒，
// L5-L6 6层57张，L7-L10 7层66张，L11 起 7-8层72张封顶；时间全表严格递减，L30 36秒。
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // 8 种年货（2026-11-23 新版）：灯笼、红包、饺子、蛋糕、烧鸡、对联、礼炮、新衣
  var TYPES = {
    denglong: { name: '灯笼', emoji: '🏮' },
    hongbao: { name: '红包', emoji: '🧧' },
    jiaozi: { name: '饺子', emoji: '🥟' },
    dangao: { name: '蛋糕', emoji: '🍰' },
    shaoji: { name: '烧鸡', emoji: '🍗' },
    duilian: { name: '对联', emoji: '📜' },
    lipao: { name: '礼炮', emoji: '🎆' },
    xinyi: { name: '新衣', emoji: '👕' }
  };

  // 难度按关卡递增（2026-11-23，30 关，发布版 1.0.0 难度 +20%）：层数/张数/时间/锁牌递增；
  // L5 起有冰冻牌（要点两次才能拿）。清单也递增：L1 2组、L2 3组、L3 3组、L4 4组、L5 4组，
  // L6-L10 4-5组、L11-L16 5组、L17 起 6组（各 1 组）。
  // 种类不再写死在表里：每关从 8 种年货里随机抽（L1 抽 3 种、L2 抽 4 种、L3 抽 5 种、L4 起抽 6 种），
  // 清单也从本关抽到的种类里随机选，见 drawLevel()；每次进关都重新抽。
  // 层数最多 8 层、张数最多 72 张；L30 是“除夕终关”，36 秒，多给 1 次免费龙卷风（freeTornado: 1）。
  // 时间（发布版 1.0.0）：原来每关 ×0.8 四舍五入，再从尾部倒推微调保证全表严格递减，
  // L1 72秒、L30 36秒两头不动；牌数原来每关 ×1.2 到最近 3 的倍数，72 封顶；
  // pattern 是每种年货的组数（1 组 = 3 张），张数 = pattern 之和 ×3。
  var LEVELS = [
    { no: 1, time: 72, layers: 4, locked: 0, frozen: 0, pattern: [4, 3, 3], checklistGroups: 2 },
    { no: 2, time: 68, layers: 5, locked: 1, frozen: 0, pattern: [3, 3, 3, 3], checklistGroups: 3 },
    { no: 3, time: 64, layers: 5, locked: 2, frozen: 0, pattern: [3, 3, 3, 3, 2], checklistGroups: 3 },
    { no: 4, time: 62, layers: 5, locked: 3, frozen: 0, pattern: [3, 3, 3, 3, 3, 2], checklistGroups: 4 },
    { no: 5, time: 61, layers: 6, locked: 3, frozen: 1, pattern: [4, 3, 3, 3, 3, 3], checklistGroups: 4 },
    { no: 6, time: 60, layers: 6, locked: 3, frozen: 1, pattern: [4, 3, 3, 3, 3, 3], checklistGroups: 4 },
    { no: 7, time: 59, layers: 7, locked: 3, frozen: 2, pattern: [4, 4, 4, 4, 3, 3], checklistGroups: 5 },
    { no: 8, time: 58, layers: 7, locked: 4, frozen: 1, pattern: [4, 4, 4, 4, 3, 3], checklistGroups: 5 },
    { no: 9, time: 57, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 3, 3], checklistGroups: 5 },
    { no: 10, time: 56, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 3, 3], checklistGroups: 5 },
    { no: 11, time: 55, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 5 },
    { no: 12, time: 54, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 5 },
    { no: 13, time: 53, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 5 },
    { no: 14, time: 52, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 5 },
    { no: 15, time: 51, layers: 7, locked: 4, frozen: 2, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 5 },
    { no: 16, time: 50, layers: 7, locked: 4, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 5 },
    { no: 17, time: 49, layers: 7, locked: 5, frozen: 2, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 18, time: 48, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 19, time: 47, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 20, time: 46, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 21, time: 45, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 22, time: 44, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 23, time: 43, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 24, time: 42, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 25, time: 41, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 26, time: 40, layers: 7, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 27, time: 39, layers: 8, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 28, time: 38, layers: 8, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 29, time: 37, layers: 8, locked: 5, frozen: 3, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 },
    { no: 30, time: 36, layers: 8, locked: 5, frozen: 3, freeTornado: 1, pattern: [4, 4, 4, 4, 4, 4], checklistGroups: 6 }
  ];

  // 8 种年货全集（随机抽的池子）
  var ALL_TYPES = ['denglong', 'hongbao', 'jiaozi', 'dangao', 'shaoji', 'duilian', 'lipao', 'xinyi'];
  // 随机抽一关的种类 + 清单：从 8 种里洗牌抽 pattern.length 种，按 pattern 分组数；
  // 清单从抽到的种类里再洗牌选 checklistGroups 种，各 1 组，保证清单种类一定在本关种类里。
  // 每次进关都重新抽（createGame 不带 draw 时现抽；明细卡预览先抽一次存起来，进关用同一份）。
  function drawLevel(no) {
    var spec = LEVELS[no - 1];
    var pool = shuffle(ALL_TYPES.slice());
    var types = pool.slice(0, spec.pattern.length);
    var counts = {};
    types.forEach(function (t, i) { counts[t] = spec.pattern[i]; });
    var cl = shuffle(types.slice()).slice(0, spec.checklistGroups);
    var checklist = {};
    cl.forEach(function (t) { checklist[t] = 1; });
    return { no: spec.no, time: spec.time, layers: spec.layers, locked: spec.locked,
      frozen: spec.frozen || 0, freeTornado: spec.freeTornado || 0,
      types: types, counts: counts, checklist: checklist };
  }
  // 明细卡预览用：不洗牌，固定取前 N 种，画明细卡时不闪变（draw() 每帧都调，随机抽会闪）
  function previewLevel(no) {
    var spec = LEVELS[no - 1];
    var types = ALL_TYPES.slice(0, spec.pattern.length);
    var counts = {};
    types.forEach(function (t, i) { counts[t] = spec.pattern[i]; });
    var checklist = {};
    types.slice(0, spec.checklistGroups).forEach(function (t) { checklist[t] = 1; });
    return { no: spec.no, time: spec.time, layers: spec.layers, locked: spec.locked,
      frozen: spec.frozen || 0, freeTornado: spec.freeTornado || 0,
      types: types, counts: counts, checklist: checklist };
  }

  // 通关奖励金币（2026-11-23 新价）：每一关通关都固定 +1，不按关卡递增；
  // 开局 0 金币，分享解锁第 1 个框；过 3 关得 3 个金币正好解锁第 2 个框，再过 5 关攒到 5 个金币解锁第 3 个框
  function winCoins(levelNo) {
    return 1;
  }

  // 难度星级（关卡明细卡用）：第 1-5 关 1 星、第 6-10 关 2 星、第 11-20 关 3 星、第 21-29 关 4 星、第 30 关 5 星
  function levelStars(no) {
    if (no >= 30) return 5;
    if (no >= 21) return 4;
    if (no >= 11) return 3;
    if (no >= 6) return 2;
    return 1;
  }

  // 每层位置：牌区上收，y0 从 440 起（原 500，中间留白太大），顶层到底层错位压住；
  // 总高约 440~820，红包在 380 不重叠，道具条在 1000，篮子在 1090
  // layer 值越大越底层（先被压住），layer 0 为最顶层（最先能点）
  function layoutPositions(total, layers) {
    var pos = [];
    var c, r;
    function grid(cols, rows, x0, y0, layer, dx, dy) {
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++)
        pos.push({ layer: layer, x: x0 + c * dx, y: y0 + r * dy });
    }
    if (total === 24 && layers === 4) {
      grid(3, 3, 150, 440, 3, 148, 124); // 底层9
      grid(3, 2, 224, 506, 2, 148, 124); // 6
      grid(3, 2, 224, 572, 1, 148, 124); // 5（取前5张）
      grid(4, 1, 162, 638, 0, 148, 124); // 顶层4
    } else if (total === 30 && layers === 4) {
      grid(4, 3, 88, 440, 3, 148, 124);  // 底层12
      grid(4, 2, 162, 506, 2, 148, 124); // 8
      grid(3, 2, 162, 572, 1, 148, 124); // 6
      grid(4, 1, 162, 638, 0, 148, 124); // 顶层4
    } else if (total === 36 && layers === 5) {
      grid(4, 3, 88, 440, 4, 148, 124);  // 底层12
      grid(4, 2, 162, 500, 3, 148, 124); // 8
      grid(3, 2, 162, 560, 2, 148, 124); // 6
      grid(3, 2, 162, 620, 1, 148, 124); // 6
      grid(4, 1, 162, 680, 0, 148, 124); // 顶层4
    } else if (total === 42 && layers === 5) {
      grid(4, 3, 88, 440, 4, 148, 124);  // 底层12
      grid(5, 2, 60, 500, 3, 132, 124);  // 10
      grid(4, 2, 162, 560, 2, 148, 124); // 8
      grid(3, 2, 224, 620, 1, 148, 124); // 6
      grid(6, 1, 21, 700, 0, 118, 124);  // 顶层6
    } else if (total === 48 && layers === 6) {
      grid(4, 3, 88, 440, 5, 148, 124);  // 底层12
      grid(5, 2, 60, 500, 4, 132, 124);  // 10
      grid(4, 2, 162, 560, 3, 148, 124); // 8
      grid(4, 2, 162, 620, 2, 148, 124); // 8
      grid(3, 2, 224, 680, 1, 148, 124); // 6
      grid(4, 1, 162, 740, 0, 148, 124); // 顶层4
    } else if (total === 51 || total === 57 || total === 54 || total === 60 || total === 66 || total === 72) {
      // 通用布局（L4 起，51-72 张、5-8 层）：按层分摊张数（底层→顶层），顶层 4-6 张一排；
      // 层间距 52、行距 110，8 层时顶层 y=804、底边 922，不进道具条（y=1000）
      var perLayerMap = {
        '51/5': [12, 12, 11, 10, 6], '57/6': [12, 11, 10, 10, 8, 6],
        '54/6': [12, 10, 10, 8, 8, 6], '60/6': [12, 12, 10, 10, 10, 6],
        '60/7': [12, 10, 10, 10, 8, 6, 4], '66/7': [12, 12, 10, 10, 8, 8, 6],
        '66/8': [12, 10, 10, 10, 8, 8, 4, 4], '72/7': [12, 12, 12, 10, 10, 10, 6],
        '72/8': [12, 12, 10, 10, 10, 8, 6, 4]
      };
      var perLayer = perLayerMap[total + '/' + layers];
      if (!perLayer) {
        // 兜底：均分（顶层留 4 张）
        perLayer = [];
        var rest = total - 4;
        for (var pi = 0; pi < layers - 1; pi++) perLayer.push(Math.floor(rest / (layers - 1)));
        perLayer[0] += rest - Math.floor(rest / (layers - 1)) * (layers - 1);
        perLayer.push(4);
      }
      for (var k = 0; k < layers; k++) {
        var cnt = perLayer[k], lay = layers - 1 - k, yBase = 440 + k * 52;
        var rows = cnt <= 6 ? 1 : (cnt === 12 ? 3 : 2);
        var cols = Math.ceil(cnt / rows);
        var dx2 = cols >= 5 ? 132 : (cols === 6 ? 118 : 148);
        if (cols === 6) dx2 = 118;
        var w2 = (cols - 1) * dx2 + 118, x02 = Math.round((750 - w2) / 2);
        grid(cols, rows, x02, yBase, lay, dx2, 110);
      }
    } else {
      // 兜底：按总数走旧的三层布局（上收60px）
      if (total <= 18) {
        grid(3, 3, 150, 460, 2, 148, 132);
        grid(3, 2, 224, 526, 1, 148, 132);
        grid(3, 1, 224, 592, 0, 148, 132);
      } else if (total <= 24) {
        grid(4, 3, 88, 460, 2, 148, 132);
        grid(4, 2, 162, 526, 1, 148, 132);
        grid(4, 1, 162, 592, 0, 148, 132);
      } else {
        grid(4, 4, 88, 440, 2, 148, 124);
        grid(5, 2, 60, 502, 1, 132, 124);
        grid(4, 1, 162, 564, 0, 148, 124);
      }
    }
    // L1 的 layer1 只要 5 张（3x2=6 会多 1 张），按总数截断时要优先保留顶层：
    // 上面的 grid 是按底层→顶层顺序 push 的，截断会砍掉顶层，所以这里特殊处理：L1 截断第 11 张（layer1 的最后一张）
    if (total === 24 && layers === 4 && pos.length > 24) {
      // pos 顺序：底层9 + L2 6 + L1 6 + 顶层4 = 25，删掉 L1 的最后一张（下标 20）
      pos.splice(20, 1);
    }
    return pos.slice(0, total);
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function buildTypeList(level) {
    var list = [];
    Object.keys(level.counts).forEach(function (k) {
      for (var g = 0; g < level.counts[k]; g++)
        for (var i = 0; i < 3; i++) list.push(k);
    });
    return list;
  }

  // 可解性校验：顶层至少有一组可消的三张（只算还没拿掉的牌，洗牌时也用）
  function topHasTriple(tiles) {
    var count = {};
    tiles.forEach(function (t) {
      if (t.layer === 0 && !t.taken) count[t.type] = (count[t.type] || 0) + 1;
    });
    return Object.keys(count).some(function (k) { return count[k] >= 3; });
  }

  function createGame(levelNo, opts) {
    opts = opts || {};
    var level = (opts.draw && opts.draw.no === levelNo) ? opts.draw : drawLevel(levelNo);
    var total = buildTypeList(level).length;
    var positions = layoutPositions(total, level.layers);
    var tiles = null;
    for (var attempt = 0; attempt < 200; attempt++) {
      var types = shuffle(buildTypeList(level).slice());
      var cand = positions.map(function (p, i) {
        return { id: i, type: types[i], layer: p.layer, x: p.x, y: p.y, w: 118, h: 118, taken: false, locked: false, frozen: false };
      });
      if (topHasTriple(cand)) { tiles = cand; break; }
    }
    if (!tiles) {
      // 兜底：强制顶层前3张同种
      var types2 = shuffle(buildTypeList(level).slice());
      tiles = positions.map(function (p, i) {
        return { id: i, type: types2[i], layer: p.layer, x: p.x, y: p.y, w: 118, h: 118, taken: false, locked: false, frozen: false };
      });
      var topTiles = tiles.filter(function (t) { return t.layer === 0; });
      for (var fi = 0; fi < 3 && fi < topTiles.length; fi++) topTiles[fi].type = level.types[0];
    }
    // 锁牌：第2关起，底层挑 1~2 张上锁；解锁条件是上面压着的牌被拿掉
    if (level.locked > 0) {
      var maxLayer = Math.max.apply(null, tiles.map(function (t) { return t.layer; }));
      var bottom = shuffle(tiles.filter(function (t) { return t.layer === maxLayer; }).slice());
      for (var li = 0; li < level.locked && li < bottom.length; li++) bottom[li].locked = true;
    }
    // 冰冻牌：L5 起，中间层挑 1 张冻住，要点两次才能拿（第一次解冻，第二次拿走）
    if ((level.frozen || 0) > 0) {
      var midLayer = Math.floor(level.layers / 2);
      var mid = shuffle(tiles.filter(function (t) { return t.layer === midLayer && !t.locked; }).slice());
      for (var fi2 = 0; fi2 < level.frozen && fi2 < mid.length; fi2++) mid[fi2].frozen = true;
    }
    // 本关解锁标记 usedUnlock：分享 / 3 金币 / 5 金币三种解锁方式共用每关 1 次上限，
    // 解锁过 1 个框就置 true，本关再点锁框一律拒绝；进新关 createGame 会新建对局清零。
    // 三选一（2026-11-23）：unlockedLock 记下本关解的是第几个锁框（0=第 8 格分享，1=第 9 格 3 金币，
    // 2=第 10 格 5 金币），没解过是 null；剩下 2 个锁框变灰，只显示 🔒。
    var checklist = {};
    Object.keys(level.checklist).forEach(function (k) { checklist[k] = level.checklist[k]; });
    return {
      levelNo: levelNo, level: level, tiles: tiles,
      tray: [], trayCap: opts.baseTrayCap || 7, baseTrayCap: opts.baseTrayCap || 7,
      checklist: checklist, checklistDone: {},
      coins: opts.coins || 0, score: 0,
      timeLeft: level.time, status: 'playing',
      groupsCleared: 0, redPacket: null,
      usedClear: false, usedUnlock: false, unlockedLock: null, revived: false,
      // 龙卷风🌪️（2026-11-23 合并版：唯一的洗牌道具，重置已并进来）：
      // 每关最多掉 1 个（tornadoDropped），飘在牌区上方点一下收进道具栏（tornadoHeld），
      // 没用掉之前不再掉新的；用掉后重洗剩余牌；洗牌动画 0.8 秒（shuffleAnim）。
      // 没捡到也能花 3 金币买一次洗牌（buyTornado）；L30 除夕终关第一次免费（freeTornadoLeft 1）；
      // 金币不够时看视频 / 分享免费得一次洗牌，每关限 1 次（usedVideoTornado）。
      tornadoHeld: false, tornadoDrop: null, tornadoDropped: false, shuffleAnim: null,
      freeTornadoLeft: level.freeTornado || 0, usedVideoTornado: false,
      // 飞金币特效（2026-11-23）：通关时记下通关前金币数和起飞时间（coinFly），
      // 胜利页画一枚金币从屏幕中间飞到右上角，飞完右上角数字才变；没通关时是 null
      coinFly: null,
      failReason: null, now: 0
    };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w - 8 && a.x + a.w - 8 > b.x &&
      a.y < b.y + b.h - 8 && a.y + a.h - 8 > b.y;
  }

  function isCovered(game, tile) {
    if (tile.taken) return true;
    return game.tiles.some(function (t) {
      return !t.taken && t.layer < tile.layer && rectsOverlap(t, tile);
    });
  }

  // 锁牌解锁：上面压着的牌拿掉后，锁自动解开
  function maybeUnlock(game) {
    game.tiles.forEach(function (t) {
      if (t.locked && !t.taken && !isCovered(game, t)) t.locked = false;
    });
  }

  function tileAt(game, x, y) {
    // 从顶层往下找，先点到上面的
    var sorted = game.tiles.slice().sort(function (a, b) { return a.layer - b.layer; });
    for (var i = 0; i < sorted.length; i++) {
      var t = sorted[i];
      if (!t.taken && x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return t;
    }
    return null;
  }

  function tapTile(game, x, y) {
    if (game.status !== 'playing') return { ok: false, reason: 'not-playing' };
    if (isShuffling(game)) return { ok: false, reason: 'shuffling' };
    var tile = tileAt(game, x, y);
    if (!tile) return { ok: false, reason: 'empty' };
    if (game.tray.length >= game.trayCap) return { ok: false, reason: 'tray-full' };
    if (tile.locked) return { ok: false, reason: 'locked' };
    if (tile.frozen) { tile.frozen = false; return { ok: true, thawed: true, cleared: false }; }
    if (isCovered(game, tile)) return { ok: false, reason: 'covered' };
    tile.taken = true;
    maybeUnlock(game);
    game.tray.push(tile);
    // 3张相同自动消除
    var same = game.tray.filter(function (t) { return t.type === tile.type; });
    if (same.length === 3) {
      game.tray = game.tray.filter(function (t) { return t.type !== tile.type; });
      game.groupsCleared++;
      game.score += 10;
      var isCheck = !!game.checklist[tile.type] && (game.checklistDone[tile.type] || 0) < game.checklist[tile.type];
      if (isCheck) {
        game.checklistDone[tile.type] = (game.checklistDone[tile.type] || 0) + 1;
        game.score += 10;
      }
      // 金币新规则（2026-11-23）：消除一组只加分数，不给金币；金币只在通关时给（+1）
      // 每消3组掉1个红包
      if (game.groupsCleared % 3 === 0 && !game.redPacket) {
        game.redPacket = { x: 300 + Math.floor(Math.random() * 150), y: 380, expiresAt: game.now + 2000 };
      }
      // 龙卷风🌪️掉落：每消一组 8% 概率掉 1 个，每关最多掉 1 个；没用掉之前不再掉新的
      if (!game.tornadoHeld && !game.tornadoDrop && !game.tornadoDropped && Math.random() < 0.08) {
        game.tornadoDropped = true;
        game.tornadoDrop = { x: 150, y: 390 };
      }
      if (checkWin(game)) {
        game.status = 'win';
        // 飞金币特效（2026-11-23）：先记下通关前金币数和起飞时间，再加金币；
        // 胜利页中间不再显示“+1 金”，改成一枚金币飞到右上角，飞完数字才变
        game.coinFly = { start: game.now, dur: 800, from: game.coins };
        game.coins += winCoins(game.levelNo); game.score += 100;
        return { ok: true, cleared: true, type: tile.type, win: true };
      }
      return { ok: true, cleared: true, type: tile.type };
    }
    if (game.tray.length >= game.trayCap) {
      game.status = 'fail'; game.failReason = 'tray-full';
      return { ok: true, cleared: false, fail: true, reason: 'tray-full' };
    }
    return { ok: true, cleared: false };
  }

  function checkWin(game) {
    return Object.keys(game.checklist).every(function (k) {
      return (game.checklistDone[k] || 0) >= game.checklist[k];
    });
  }

  function tapRedPacket(game, x, y) {
    if (!game.redPacket || game.status !== 'playing') return false;
    var p = game.redPacket;
    if (x >= p.x - 40 && x <= p.x + 40 && y >= p.y - 40 && y <= p.y + 40) {
      game.score += 20; game.redPacket = null; // 红包只加分数，不给金币（2026-11-23 新规则）
      return true;
    }
    return false;
  }

  function tick(game, dtMs) {
    if (game.status !== 'playing') return;
    game.now += dtMs;
    game.timeLeft -= dtMs / 1000;
    if (game.redPacket && game.now > game.redPacket.expiresAt) game.redPacket = null;
    // 洗牌动画到时自动结束，结束后才能继续点牌
    if (game.shuffleAnim && game.now >= game.shuffleAnim.start + game.shuffleAnim.dur) game.shuffleAnim = null;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0; game.status = 'fail'; game.failReason = 'time-up';
    }
  }

  // 时间道具（2026-11-23 新版）：1 金币加 10 秒，花金币买时间；
  // 可以反复点，有多少金币就能加多少次，不限每关 1 次；时间多时也能点，不用等剩 ≤30 秒；
  // 扣钱在 app.js 里做（金币不够不扣、不加时间）。
  // 原来 +40 秒免费、每关限 1 次、剩 ≤30 秒才能用的规则已取消。
  function useAddTime(game) {
    if (game.status !== 'playing') return false;
    game.timeLeft += 10;
    return true;
  }

  // 本关临时扩格已取消（2026-11-23 新版）：第 10 格是第 3 个锁框（5 金币解锁）；
  // 2026-11-23 新版：永久解锁已取消，锁框改成每关临时解锁——每关开局 7 格，解锁只本关有效，下一关重新锁住。
  // ➕ 按钮的临时 +3 格 20 金币一并取消，不再留。

  // 清空篮子：把篮子里已有的年货全部清掉，篮子变空；牌区不动；
  // 每关限 1 次（金币 / 看视频 / 分享三种方式共用这个上限）
  function clearTray(game) {
    if (game.status !== 'playing' || game.usedClear) return false;
    game.tray = [];
    game.usedClear = true;
    return true;
  }

  // 洗牌动画进行中：动画 0.8 秒，期间不能点牌
  function isShuffling(game) {
    return !!game.shuffleAnim && game.now < game.shuffleAnim.start + game.shuffleAnim.dur;
  }

  // 点飘着的龙卷风🌪️：收进道具栏（最多存 1 个）
  function tapTornadoDrop(game, x, y) {
    if (!game.tornadoDrop || game.status !== 'playing' || isShuffling(game)) return false;
    var d = game.tornadoDrop;
    if (x >= d.x - 55 && x <= d.x + 55 && y >= d.y - 55 && y <= d.y + 55) {
      game.tornadoDrop = null; game.tornadoHeld = true;
      return true;
    }
    return false;
  }

  // 内部重洗：只打乱还没拿掉的牌的种类，位置、层数、锁牌、冰冻不动，篮子不动；
  // 保证重洗后顶层仍有可消三张（200 次重排）；顶层剩不到 3 张时本来就凑不出三张，
  // 不再强制改种类——旧兜底会改坏每种 3 张的配比（某种剩 1~2 张就永远消不掉）
  function reshuffleRemaining(game) {
    var rest = game.tiles.filter(function (t) { return !t.taken; });
    var types = rest.map(function (t) { return t.type; });
    var topCount = rest.filter(function (t) { return t.layer === 0; }).length;
    for (var attempt = 0; attempt < 200; attempt++) {
      shuffle(types);
      rest.forEach(function (t, i) { t.type = types[i]; });
      if (topCount < 3 || topHasTriple(game.tiles)) return true;
    }
    // 200 次都没凑出顶层三张：只留最后一次洗牌结果，种类集合绝不改坏
    return true;
  }

  // 龙卷风🌪️：免费重洗桌面剩余牌，不花金币；洗牌过程 0.8 秒动画（shuffleAnim），动画期间不能点牌
  function useTornado(game) {
    if (game.status !== 'playing' || !game.tornadoHeld || isShuffling(game)) return false;
    game.tornadoHeld = false;
    reshuffleRemaining(game);
    game.shuffleAnim = { start: game.now, dur: 800 };
    return true;
  }

  // 龙卷风🌪️买一次洗牌（2026-11-23 合并版）：道具栏没有龙卷风时点 🌪️ 按钮调这里；
  // L30 除夕终关第一次免费（freeTornadoLeft > 0 时不花钱），其他时候由 app 先扣 3 金币再调这里；
  // 只打乱还没拿掉的牌，位置、层数、锁牌、冰冻不动，篮子不动；洗牌 0.8 秒动画。
  // 返回 'free'（用了 L30 免费次数）或 'paid'（要扣钱的那次），失败返回 false
  function buyTornado(game) {
    if (game.status !== 'playing' || game.tornadoHeld || isShuffling(game)) return false;
    var free = (game.freeTornadoLeft || 0) > 0;
    if (free) game.freeTornadoLeft--;
    reshuffleRemaining(game);
    game.shuffleAnim = { start: game.now, dur: 800 };
    return free ? 'free' : 'paid';
  }

  // 看视频 / 分享免费得一次洗牌：每关限 1 次（usedVideoTornado），和 L30 免费次数分开算；
  // 只有金币不够点 🌪️ 时才弹这个口子，成功后直接洗牌，不扣钱
  function useTornadoFree(game) {
    if (game.status !== 'playing' || game.usedVideoTornado || isShuffling(game)) return false;
    game.usedVideoTornado = true;
    reshuffleRemaining(game);
    game.shuffleAnim = { start: game.now, dur: 800 };
    return true;
  }

  function revive(game) {
    if (game.status !== 'fail' || game.revived) return false;
    game.revived = true;
    // 清空3格（从篮子末尾拿掉）
    game.tray.splice(Math.max(0, game.tray.length - 3), 3);
    if (game.failReason === 'time-up') game.timeLeft = 30;
    game.status = 'playing'; game.failReason = null;
    return true;
  }

  return {
    TYPES: TYPES, LEVELS: LEVELS, ALL_TYPES: ALL_TYPES, drawLevel: drawLevel, previewLevel: previewLevel,
    winCoins: winCoins, levelStars: levelStars,
    createGame: createGame, isCovered: isCovered, tileAt: tileAt,
    tapTile: tapTile, tapRedPacket: tapRedPacket, tick: tick,
    useAddTime: useAddTime, clearTray: clearTray,
    revive: revive, checkWin: checkWin, topHasTriple: topHasTriple, maybeUnlock: maybeUnlock,
    useTornado: useTornado, buyTornado: buyTornado, useTornadoFree: useTornadoFree,
    tapTornadoDrop: tapTornadoDrop, isShuffling: isShuffling
  };
});
