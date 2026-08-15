import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vincons.app',
  appName: 'VinconsApp',
  webDir: 'public', // Trỏ tạm vào public để không báo lỗi thiếu thư mục
  server: {
    // QUAN TRỌNG: Điền link website của bạn vào đây
    url: 'https://vincons.vercel.app',
    cleartext: true // Cho phép chạy http nếu cần (dùng cho test)
  }
};

export default config