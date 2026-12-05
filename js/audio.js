// 音频：背景音乐《新春筝八尺》+ 合成特效音（2026-11-27 v1.0.1，海清定；v1.0.2 音乐/音效开关分开）
// BGM：微信 wx.createInnerAudioContext，浏览器 HTML5 Audio；文件 audio/bgm.mp3
//   （原曲 real-bgm-koto-shakuhachi.mp3，2分29秒，320k/6MB，转 128k/2.4MB 再进包，循环播）
// 特效音：WebAudio 振荡器现场合成，不用额外音频文件；微信 wx.createWebAudioContext，浏览器 AudioContext
// 自动播放限制：BGM 只在用户第一次点按后才开始（app.tap 里调 unlock），
//   音乐和音效开关分开，各存本地（nianhuo_bgm_muted / nianhuo_sfx_muted），
//   菜单左上角两个金钮：左边 🎵 管音乐，右边 🔊 管音效；下次进游戏还记得。
//   老键 nianhuo_muted（v1.0.1 单开关）还在时，两边都按它的值初始化一次，再以新键为准。
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoAudio = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var BGM_SRC = 'audio/bgm.mp3';
  var BGM_MUTE_KEY = 'nianhuo_bgm_muted';   // 音乐开关
  var SFX_MUTE_KEY = 'nianhuo_sfx_muted';   // 音效开关
  var OLD_MUTE_KEY = 'nianhuo_muted';        // v1.0.1 单开关老键，只做一次迁移
  var storageRef = null;
  var bgmMuted = false;   // 音乐静音
  var sfxMuted = false;   // 音效静音
  var bgm = null;        // InnerAudioContext 或 HTML5 Audio
  var bgmStarted = false;
  var actx = null;       // WebAudio 上下文，第一次手势时才建
  var unlocked = false;

  function init(storage) {
    storageRef = storage || null;
    // 新键优先；新键没有时拿老键 nianhuo_muted 顶一次（v1.0.1 升上来不断档）
    try {
      var b = storageRef ? storageRef.get(BGM_MUTE_KEY, null) : null;
      if (b === null || b === undefined) b = storageRef ? storageRef.get(OLD_MUTE_KEY, false) : false;
      bgmMuted = !!b;
      var s = storageRef ? storageRef.get(SFX_MUTE_KEY, null) : null;
      if (s === null || s === undefined) s = storageRef ? storageRef.get(OLD_MUTE_KEY, false) : false;
      sfxMuted = !!s;
    } catch (e) { bgmMuted = false; sfxMuted = false; }
    // BGM 实例先建好，不自动播；等第一次点按再播（微信/浏览器都要求手势触发才允许播音频）
    try {
      if (typeof wx !== 'undefined' && wx.createInnerAudioContext) {
        bgm = wx.createInnerAudioContext();
        bgm.src = BGM_SRC; bgm.loop = true; bgm.volume = 0.5;
      } else if (typeof Audio !== 'undefined') {
        bgm = new Audio(BGM_SRC); bgm.loop = true; bgm.volume = 0.5; bgm.preload = 'auto';
      }
    } catch (e) { bgm = null; }
    applyMute();
  }
  // 只管音乐：音乐静音就停，打开且已开始过就继续播；音效不管这里
  function applyMute() {
    if (!bgm) return;
    try {
      if (bgmMuted) bgm.pause();
      else if (bgmStarted) { var p = bgm.play(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  }
  function ensureActx() {
    if (actx) return actx;
    try {
      if (typeof wx !== 'undefined' && wx.createWebAudioContext) actx = wx.createWebAudioContext();
      else if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
        actx = new (window.AudioContext || window.webkitAudioContext)();
      }
    } catch (e) { actx = null; }
    return actx;
  }
  // 第一次点按调这里：恢复被挂起的 WebAudio + 开始播 BGM
  function unlock() {
    var ctx = ensureActx();
    if (ctx && ctx.resume) { try { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    unlocked = true;
    if (bgm && !bgmStarted && !bgmMuted) {
      bgmStarted = true;
      try { var p = bgm.play(); if (p && p.catch) p.catch(function () { bgmStarted = false; }); } catch (e) { bgmStarted = false; }
    }
  }
  // 一段音：freq 起点，freq2 终点（滑音），dur 秒，type 波形，vol 音量，delay 延迟秒
  function tone(freq, freq2, dur, type, vol, delay) {
    var ctx = ensureActx();
    if (!ctx || sfxMuted) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (freq2 && freq2 !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(freq2, 1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) {}
  }
  var SFX = {
    click: function () { tone(660, 660, 0.06, 'square', 0.06); },
    tap: function () { tone(520, 520, 0.07, 'sine', 0.12); },
    match: function () { tone(880, 880, 0.12, 'sine', 0.16); tone(1318, 1318, 0.18, 'sine', 0.16, 0.07); },
    win: function () {
      tone(523, 523, 0.14, 'sine', 0.16); tone(659, 659, 0.14, 'sine', 0.16, 0.12);
      tone(784, 784, 0.14, 'sine', 0.16, 0.24); tone(1047, 1047, 0.3, 'sine', 0.18, 0.36);
    },
    fail: function () { tone(392, 196, 0.4, 'triangle', 0.14); },
    coin: function () { tone(1318, 1318, 0.1, 'sine', 0.16); tone(1760, 1760, 0.22, 'sine', 0.14, 0.08); },
    whoosh: function () { tone(900, 160, 0.35, 'sine', 0.12); },
    start: function () { tone(523, 523, 0.1, 'sine', 0.14); tone(784, 784, 0.16, 'sine', 0.14, 0.09); },
    error: function () { tone(220, 180, 0.12, 'square', 0.05); }
  };
  function play(name) {
    // 没点过屏幕不发声：避免自动播放被拦，也避免菜单一打开就响
    if (sfxMuted || !unlocked) return;
    var fn = SFX[name];
    if (fn) { try { fn(); } catch (e) {} }
  }
  // 音乐开关：只管 BGM，存 nianhuo_bgm_muted
  function setBgmMuted(m) {
    bgmMuted = !!m;
    try { if (storageRef) storageRef.set(BGM_MUTE_KEY, bgmMuted); } catch (e) {}
    applyMute();
  }
  function isBgmMuted() { return bgmMuted; }
  // 音效开关：只管特效音，存 nianhuo_sfx_muted
  function setSfxMuted(m) {
    sfxMuted = !!m;
    try { if (storageRef) storageRef.set(SFX_MUTE_KEY, sfxMuted); } catch (e) {}
  }
  function isSfxMuted() { return sfxMuted; }
  // 兼容老调用：两个一起关/开（v1.0.1 的单开关语义）
  function setMuted(m) { setBgmMuted(m); setSfxMuted(m); }
  function isMuted() { return bgmMuted && sfxMuted; }
  return { init: init, unlock: unlock, play: play,
    setBgmMuted: setBgmMuted, isBgmMuted: isBgmMuted,
    setSfxMuted: setSfxMuted, isSfxMuted: isSfxMuted,
    setMuted: setMuted, isMuted: isMuted };
});
