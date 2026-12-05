// 浏览器入口：Canvas + 触摸/鼠标，设计尺寸 750x1334 按 getBoundingClientRect 换算
(function () {
  var core = window.NianhuoCore, renderer = window.NianhuoRenderer;
  var storage = window.NianhuoStorage, ad = window.NianhuoAd, App = window.NianhuoApp;
  var rank = window.NianhuoRank || null;
  var audio = window.NianhuoAudio || null;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var app = App.createApp(core, storage, ad, renderer, rank, audio);
  // 浏览器试玩模拟授权：点“微信授权登录”不弹真框，直接成功——
  // 头像用默认金色圆圈加“你”字（renderer.drawAvatar 画），昵称叫“试玩玩家”，存本地，下次不用再点
  function afterTap() {
    if (app.authRequest) {
      app.authRequest = false;
      app.setUser({ nickName: '试玩玩家', avatarUrl: null, authed: true });
      app.showToast('已登录：试玩玩家');
    }
  }
  function toDesign(e) {
    var r = canvas.getBoundingClientRect();
    var cx = (e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0].clientX));
    var cy = (e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0].clientY));
    return { x: (cx - r.left) * 750 / r.width, y: (cy - r.top) * 1334 / r.height };
  }
  canvas.addEventListener('click', function (e) { var p = toDesign(e); app.tap(p.x, p.y); afterTap(); });
  canvas.addEventListener('touchstart', function (e) {
    e.preventDefault();
    var p = toDesign(e); app.tap(p.x, p.y); afterTap();
  }, { passive: false });
  var last = Date.now();
  function loop() {
    var now = Date.now();
    app.tick(now - last); last = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 750, 1334);
    renderer.draw(app.game, ctx, core, app.getUi());
    requestAnimationFrame(loop);
  }
  loop();
})();
