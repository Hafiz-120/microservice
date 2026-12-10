# Dockerfile
# Resep image untuk ecommerce-ui: React + Vite di-build jadi file statis, lalu disajikan
# vite preview. Build-nya statis, jadi perubahan code UI butuh `--build`, bukan restart.

FROM node:22-alpine
WORKDIR /app

ARG VITE_PRODUCT_URL=http://localhost:8080
ENV VITE_PRODUCT_URL=$VITE_PRODUCT_URL

# package*.json dulu supaya layer npm ci bisa di-cache dan tidak diulang setiap kode berubah.
COPY package*.json ./
RUN npm ci

# Hanya file yang dibutuhkan build yang disalin. VITE_* diberikan lewat build arguments.
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src

RUN npm run build

EXPOSE 5173
# vite preview sudah menangani fallback SPA, jadi refresh di /cart tidak 404.
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]