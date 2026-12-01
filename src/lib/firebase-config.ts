/**
 * Cấu hình web của project Firebase MiraiGo. Đây là cấu hình CÔNG KHAI của trình duyệt
 * (apiKey của Firebase không phải mật khẩu; quyền nằm ở Firestore rules và Authorized domains).
 * Để trống `apiKey` thì app chạy như chưa có đăng nhập ("Đăng nhập sẽ mở sớm").
 * authDomain lấy theo tên miền đang chạy (Worker chuyển tiếp /__/auth về Firebase, giống ViBJT).
 */
export const FIREBASE_WEB_CONFIG = {
  apiKey: "AIzaSyDT24EleszDU9zPBevYVge3QSHhrjLdCO0",
  projectId: "miraigo-vimai",
  appId: "1:819043254514:web:bfe1bcbbb09efb3a98106b",
  messagingSenderId: "819043254514",
  storageBucket: "miraigo-vimai.firebasestorage.app",
};

export const FIREBASE_ENABLED = FIREBASE_WEB_CONFIG.apiKey.length > 0;

/** API VIP web chung của ViMai (vimai-ecosystem docs/WEB_VIP.md). */
export const WEBVIP_API = "https://vimai.jp";
export const WEBVIP_APP = "miraigo";

/**
 * Bán VIP web. Việt 27/11 tạm tắt ("data còn quá mỏng"); Việt 01/12/2026 bật lại kiếm tiền.
 * true = tắt nút mua VIP trên web. Đổi lại: đổi PRELAUNCH = false rồi deploy lại, và cập nhật trang MiraiGo trên vimai.jp
 * (vimai-ecosystem: src/lib/seed.ts, src/content/i18n/*.json, D1) cho khớp.
 */
export const PRELAUNCH = false;

/**
 * Cho máy tìm kiếm lập chỉ mục (Việt bật 30/11/2026, tách khỏi PRELAUNCH): app dùng được, chỉ chưa
 * mở bán. robots.txt, sitemap.xml và thẻ robots trong layout đọc cờ này.
 */
export const SEARCH_INDEXING = true;
