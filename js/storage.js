// 本地存档：wx 优先，localStorage 为浏览器 fallback（带 typeof 守卫）
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoStorage = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function get(k, def) {
    try {
      if (typeof wx !== 'undefined' && wx.getStorageSync) {
        var v = wx.getStorageSync(k); return (v === '' || v === undefined || v === null) ? def : v;
      }
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined') {
        var s = localStorage.getItem(k); return s === null ? def : JSON.parse(s);
      }
    } catch (e) {}
    return def;
  }
  function set(k, v) {
    try {
      if (typeof wx !== 'undefined' && wx.setStorageSync) { wx.setStorageSync(k, v); return; }
    } catch (e) {}
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  return { get: get, set: set };
});
