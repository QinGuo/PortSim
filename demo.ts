// Dual-track Free Web Prologue Demo & Full-Edition Wishlist/Download CTA helpers.
// Active when built with PORTSIM_DEMO=1 (__PORTSIM_DEMO__ = true) or previewed with ?demo=1.
declare const __PORTSIM_DEMO__: boolean | undefined;
declare const __PORTSIM_RELEASE_URL__: string | undefined;
declare const __PORTSIM_FULL_URL__: string | undefined;

export function demoReleaseUrl(): string {
  return typeof __PORTSIM_RELEASE_URL__ === "string" && __PORTSIM_RELEASE_URL__
    ? __PORTSIM_RELEASE_URL__
    : "./";
}

export function demoWebFullUrl(): string {
  return typeof __PORTSIM_FULL_URL__ === "string" && __PORTSIM_FULL_URL__
    ? __PORTSIM_FULL_URL__
    : "./";
}

export function isDemoBuild(): boolean {
  return typeof __PORTSIM_DEMO__ !== "undefined" && __PORTSIM_DEMO__ === true;
}

export function isDemoEdition(
  search: string = typeof location !== "undefined" ? location.search : "",
): boolean {
  if (isDemoBuild()) return true;
  if (!search) return false;
  try {
    return new URLSearchParams(search).get("demo") === "1";
  } catch {
    return false;
  }
}

export function isTapHost(): boolean {
  return typeof window !== "undefined" && "tap" in window;
}

export function renderDemoHomeBanner(): string {
  const canLink = !isTapHost();
  return (
    `<section class="demo-banner" data-demo-banner="1" aria-label="免费试玩序章说明">` +
    `<div class="demo-banner-head">` +
    `<span class="demo-pill">免费试玩序章 · DEMO</span>` +
    `<small>完整体验 6 周临湾旧港 · 实机短片 · 海湾漫游</small>` +
    `</div>` +
    `<p>完整版解锁 <b>20 周四港区主线</b>、<b>第四幕「潮汐之后」</b>、<b>24 条晨报副刊事件</b>、<b>四城战役专属法令</b>与离线便携桌面端。</p>` +
    (canLink
      ? `<div class="demo-banner-links">` +
        `<a class="demo-cta-link primary" href="${demoReleaseUrl()}" target="_blank" rel="noopener noreferrer">★ 关注发布与桌面完整版 ›</a>` +
        `<a class="demo-cta-link" href="${demoWebFullUrl()}" target="_blank" rel="noopener noreferrer">🌐 在线完整版</a>` +
        `</div>`
      : `<small class="demo-tap-note">可在商店页预约/关注《潮汐：临湾港》完整版。</small>`) +
    `</section>`
  );
}

export function renderDemoLockedModesCard(): string {
  const canLink = !isTapHost();
  return (
    `<section class="demo-cta-card" data-demo-wishlist="1">` +
    `<div class="demo-cta-eyebrow">完整版解锁 · FULL EDITION</div>` +
    `<h3>在完整版中继续掌舵整座临湾市</h3>` +
    `<ul class="demo-cta-list">` +
    `<li><b>四港区 48 格海湾</b> · 二十周主线、三户命运与《摇篮协议》公投</li>` +
    `<li><b>第四幕「潮汐之后」</b> · 公投后六周余波、独立电网与成年小满终章</li>` +
    `<li><b>24 条晨报副刊 + 四城战役</b> · 临湾、北辰、星河洲、晴沙港四章专属法令</li>` +
    `<li><b>母带多轨原声 + 离线桌面版</b> · macOS / Linux / Windows 免安装单包</li>` +
    `</ul>` +
    (canLink
      ? `<div class="demo-cta-actions">` +
        `<a class="demo-cta-link primary" href="${demoReleaseUrl()}" target="_blank" rel="noopener noreferrer">★ 加入愿望单 / 获取完整版 Release ›</a>` +
        `<a class="demo-cta-link" href="${demoWebFullUrl()}" target="_blank" rel="noopener noreferrer">▶ 直接游玩网页完整版</a>` +
        `</div>`
      : `<p class="demo-tap-note">当前为平台试玩版，请在详情页点击「预约 / 获取完整版」。</p>`) +
    `</section>`
  );
}

export function renderDemoResultWishlistCard(
  totalCargo: number,
  stores: number,
  won: boolean,
): string {
  const canLink = !isTapHost();
  const verdict = won
    ? `你在六周序章中交出了 ${totalCargo} 箱货运与 ${stores} 家亮灯老店的答卷！`
    : `本次序章录得 ${totalCargo} 箱货运与 ${stores} 家亮灯老店——完整版还有 20 周更广阔的破局空间。`;
  return (
    `<section class="demo-cta-card demo-result-cta" data-demo-result-cta="1">` +
    `<div class="demo-cta-eyebrow">序章试玩完成 · 完整版愿望单</div>` +
    `<h3>这只是临湾港六周的序幕</h3>` +
    `<p>${verdict} 第 7 周起，外城公共云、《摇篮》AI 契约、24 条街坊副刊与全城公投将陆续登场。</p>` +
    `<ul class="demo-cta-list">` +
    `<li>二十周四港区标准局 + 第 21–26 周第四幕「潮汐之后」</li>` +
    `<li>四城 40 周连续远航战役 + 四大章专属紧急法令</li>` +
    `<li>沉浸推演模式 + 4 轨母带交互原声 + 多语言配音支持</li>` +
    `</ul>` +
    (canLink
      ? `<div class="demo-cta-actions">` +
        `<a class="demo-cta-link primary" href="${demoReleaseUrl()}" target="_blank" rel="noopener noreferrer">★ 收藏完整版 / 下载桌面端 ›</a>` +
        `<a class="demo-cta-link" href="${demoWebFullUrl()}" target="_blank" rel="noopener noreferrer">▶ 立即开启网页完整版</a>` +
        `</div>`
      : `<p class="demo-tap-note">感谢试玩序章！可在商店页预约/下载完整版继续二十周主线。</p>`) +
    `</section>`
  );
}
