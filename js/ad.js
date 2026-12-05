// 激励视频占位：adUnitId 为空时直接给奖励，不卡试玩
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NianhuoAd = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var AD_UNIT_ID = ''; // 上线前在流量主后台建激励视频广告单元后填这里
  var fallbackMsg = '广告未加载，先免费送你一次';
  function showRewarded(reason, cb) {
    try {
      if (typeof wx !== 'undefined' && wx.createRewardedVideoAd && AD_UNIT_ID) {
        var ad = wx.createRewardedVideoAd({ adUnitId: AD_UNIT_ID });
        ad.onClose(function (res) {
          if (res && res.isEnded) cb(true, '');
          else cb(false, '视频没看完');
        });
        ad.show().catch(function () { ad.load().then(function () { return ad.show(); }).catch(function () { cb(true, fallbackMsg); }); });
        return;
      }
    } catch (e) {}
    cb(true, fallbackMsg);
  }
  // 分享占位：无 wx 时模拟分享成功
  function share(cb) {
    try {
      if (typeof wx !== 'undefined' && wx.shareAppMessage) {
        wx.shareAppMessage({ title: '年货大作战，帮我集年货！' });
        cb(true, '');
        return;
      }
    } catch (e) {}
    cb(true, '已模拟分享');
  }
  return { showRewarded: showRewarded, share: share, AD_UNIT_ID: AD_UNIT_ID };
  // 插屏 / Banner 接口（未接，仅留注释）：
  // wx.createInterstitialAd / wx.createBannerAd 在回菜单时调用，关卡内不弹。
});
