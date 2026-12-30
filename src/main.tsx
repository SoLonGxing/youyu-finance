import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA：生产构建（含部署后的 HTTPS 站点与 localhost 预览）才注册 Service Worker；
// 开发服务器不注册，避免缓存热更新模块。注册失败不影响网页正常使用。
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' }).catch((error) => {
      console.warn('[有余] Service Worker 注册失败，离线缓存不可用', error);
    });
  });
}
