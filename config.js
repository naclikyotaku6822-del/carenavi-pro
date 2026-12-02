// =========================================================================
// ケアナビ Pro 共通クラウド設定ファイル (config.js)
// =========================================================================
(function () {
  const GAS_URL_VALUE = "https://script.google.com/macros/s/AKfycbw6E2nuGsNkNoCXZ4zxiGgVpcjsYtoD-6_YzZnlLYDdVFYLIwOB1h-LdeNOMqtJ9Bga9g/exec";

  const DEFAULT_MEDICAL_ITEMS = [
    "インスリン注射", "在宅酸素療法", "たん吸引", "胃ろう・経管栄養",
    "尿道カテーテル", "ストーマ（人工肛門）", "褥瘡（床ずれ）処置",
    "中心静脈栄養（IVH）", "気管切開管理", "人工呼吸器管理",
    "透析通院・送迎対応", "看取り・ターミナルケア", "認知症（BPSD）対応"
  ];

  const DEFAULT_AREA_ITEMS = [
    "中央エリア", "大浦・南山手エリア", "小ヶ倉・土井首エリア",
    "深堀・香焼・伊王島・高島エリア", "野母崎・三和エリア", "茂木・日見エリア",
    "東長崎エリア", "浦上・滑石エリア", "西浦上・三川エリア",
    "式見・三重・外海エリア", "琴海エリア", "長与・時津エリア"
  ];

  const configObj = {
    GAS_API_URL: GAS_URL_VALUE,
    GAS_WEB_APP_URL: GAS_URL_VALUE,
    STORAGE_KEY: "carenavi_facilities_v1",
    MASTER_STORAGE_KEY: "carenavi_master_v1",
    FONT_SIZE_KEY: "carenavi_font_size_v1",
    DEFAULT_MEDICAL_ITEMS,
    DEFAULT_AREA_ITEMS,
    isGasConfigured: function () {
      return Boolean(this.GAS_API_URL && this.GAS_API_URL.startsWith("https://script.google.com/"));
    },
    getDefaultSampleFacilities: function () {
      return [];
    }
  };

  // 全ページ（zaitaku / shisetsu / sonota）のどちらの命名でも動くように両方公開
  window.CARENAVI_CONFIG = configObj;
  window.CARE_NAVI_CONFIG = configObj;
  window.GAS_URL = GAS_URL_VALUE;
})();
window.CARE_NAVI_CONFIG = Object.assign({
  STORAGE_KEY: 'carenavi_facilities_v1',
  MASTER_STORAGE_KEY: 'carenavi_master_v1',
  FONT_SIZE_KEY: 'carenavi_font_size',
  DEFAULT_MEDICAL_ITEMS: ['インスリン注射', '在宅酸素療法', 'たん吸引', '胃ろう・経管栄養', '尿道カテーテル', 'ストーマ（人工肛門）', '褥瘡（床ずれ）処置', '看取り・ターミナルケア'],
  DEFAULT_AREA_ITEMS: ['中央エリア', '浦上・滑石エリア', '西浦上・三川エリア', '大浦・南山手エリア', '小ヶ倉・土井首エリア', '東長崎エリア', '茂木・日見エリア', '外海・三重・琴海エリア'],
  isGasConfigured: function () {
    return Boolean(this.GAS_API_URL && this.GAS_API_URL.startsWith('https://script.google.com/'));
  }
}, window.CARENAVI_CONFIG || {}, window.CARE_NAVI_CONFIG || {});
