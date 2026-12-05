// 好友通关榜共享逻辑：主域（浏览器模拟榜 / 排序）用；
// 开放数据域不能 require 主域代码，所以 open-data/index.js 里有同一份
// 模拟好友 + 排序逻辑的拷贝（两边改动要同步）。
// 榜单只排“通关数”（累计过关次数），不含金币、电话等隐私。
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoRank = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // 本地试玩兜底：没有微信好友数据时用这 5 个模拟好友
  var MOCK_FRIENDS = [
    { name: '阿珍', passes: 8, emoji: '👩' },
    { name: '小明', passes: 5, emoji: '👦' },
    { name: '老王', passes: 3, emoji: '👴' },
    { name: '小芳', passes: 2, emoji: '👧' },
    { name: '阿强', passes: 1, emoji: '👨' }
  ];
  // 按通关数从高到低排；同分时自己排前面；返回带名次的列表。
  // self：自己那行用的信息 { name, avatarUrl }——授权来的昵称/头像，
  // 没授权传 { name: '游客' }，浏览器模拟传 { name: '试玩玩家' }；
  // 不传时兜底显示“我”（老调用兼容）。
  function buildRankList(selfPasses, friends, self) {
    var list = (friends || MOCK_FRIENDS).map(function (f) {
      return { name: f.name, passes: f.passes, emoji: f.emoji || '😀', avatarUrl: f.avatarUrl || null, isSelf: false };
    });
    var s = self || {};
    list.push({ name: s.name || '我', passes: selfPasses || 0,
      emoji: s.avatarUrl ? '😀' : (s.name === '游客' ? '🙂' : '😀'),
      avatarUrl: s.avatarUrl || null, isSelf: true });
    list.sort(function (a, b) {
      if (b.passes !== a.passes) return b.passes - a.passes;
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      return 0;
    });
    list.forEach(function (e, i) { e.rank = i + 1; });
    return list;
  }
  return { MOCK_FRIENDS: MOCK_FRIENDS, buildRankList: buildRankList };
});
