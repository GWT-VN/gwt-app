// Địa chỉ app GWT dùng trong mọi link bot gửi (Discord, Sheet).
// TẠM (26/11/2026): cs-admin.gwt.vn đang trỏ sang máy chủ Odoo (Not Found mọi đường dẫn app)
// → dùng thẳng địa chỉ Vercel. Khi DNS cs-admin trả về Vercel: đổi lại 'https://cs-admin.gwt.vn' ở dòng dưới.
export const APP_URL = 'https://customer-support-three-puce.vercel.app'
export const APP_HOST = APP_URL.replace(/^https:\/\//, '')
