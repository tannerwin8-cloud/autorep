#!/bin/bash

# Exit on error
set -e

echo "=================================================="
echo "   BẮT ĐẦU CÀI ĐẶT HỆ THỐNG CHO VPS VINCONS       "
echo "=================================================="

# 1. Cập nhật hệ thống
echo "--> 1. Đang cập nhật danh sách gói hệ thống..."
apt-get update && apt-get upgrade -y

# 2. Cài đặt các công cụ cơ bản
echo "--> 2. Cài đặt curl, git, ufw..."
apt-get install -y curl git unzip build-essential ufw

# 3. Cài đặt Node.js v20 và npm
echo "--> 3. Cài đặt Node.js v20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "Phiên bản Node.js hiện tại: $(node -v)"
echo "Phiên bản npm hiện tại: $(npm -v)"

# 4. Cài đặt PM2 để chạy ngầm ứng dụng
echo "--> 4. Cài đặt PM2..."
npm install -g pm2
pm2 startup || true

# 5. Cài đặt Python 3, pip và venv
echo "--> 5. Cài đặt Python 3 và pip..."
apt-get install -y python3 python3-pip python3-venv

# 6. Cài đặt Nginx
echo "--> 6. Cài đặt Nginx..."
apt-get install -y nginx

# 7. Cấu hình Nginx cho tên miền qlmmtb.io.vn
echo "--> 7. Cấu hình Nginx cho qlmmtb.io.vn..."
NGINX_CONF="/etc/nginx/sites-available/qlmmtb.io.vn"

cat << 'EOF' > $NGINX_CONF
server {
    listen 80;
    server_name qlmmtb.io.vn www.qlmmtb.io.vn;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # Hỗ trợ upload file lớn nếu cần
        client_max_body_size 50M;
    }
}
EOF

# Kích hoạt cấu hình mới và xóa cấu hình mặc định (nếu có)
ln -sf $NGINX_CONF /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default || true

# Kiểm tra cấu hình Nginx và khởi động lại
nginx -t
systemctl restart nginx

# 8. Cài đặt Certbot để làm SSL (HTTPS) miễn phí
echo "--> 8. Cài đặt Certbot..."
apt-get install -y certbot python3-certbot-nginx

# 9. Cấu hình tường lửa UFW
echo "--> 9. Cấu hình tường lửa UFW..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
# ufw --force enable

echo "=================================================="
echo "   CÀI ĐẶT HOÀN TẤT THÀNH CÔNG!                   "
echo "=================================================="
echo "Bước tiếp theo:"
echo "1. Trỏ tên miền qlmmtb.io.vn về IP này."
echo "2. Chạy lệnh sau trên VPS để cài đặt SSL (HTTPS):"
echo "   sudo certbot --nginx -d qlmmtb.io.vn -d www.qlmmtb.io.vn"
echo "=================================================="
