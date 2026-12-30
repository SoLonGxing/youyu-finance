import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** 由 public/ 复制到 dist 根目录的静态文件，需要一并写入 Service Worker 预缓存清单 */
const PUBLIC_PRECACHE = [
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

/**
 * 构建时把 Service Worker 模板生成到 dist/sw.js：
 * - __VERSION__ 写入构建时间戳，保证每次构建都会生成新缓存并清理旧缓存；
 * - __PRECACHE__ 写入本次构建的全部产物（JS / CSS / 字体等带 hash 的文件）+ public 静态文件。
 * 所有路径都是相对路径（配合 base: './'），部署在域名根目录或子目录都可用。
 */
const SW_TEMPLATE = `/* 有余 · Service Worker —— 由 vite.config.ts 在构建时生成，请勿手动修改 dist/sw.js */
const VERSION = '__VERSION__';
const PRECACHE_URLS = __PRECACHE__;
const CACHE_PREFIX = 'youyu-';
const PRECACHE = CACHE_PREFIX + 'precache-' + VERSION;
const RUNTIME = CACHE_PREFIX + 'runtime-' + VERSION;
const INDEX_URL = './index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PRECACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== PRECACHE && key !== RUNTIME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // 只处理本站同源请求，其余（数据、备份、日历文件等）不拦截
  if (url.origin !== self.location.origin) return;

  // 页面导航：优先联网拿最新版本，断网时回退到已缓存的首页
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(PRECACHE)
              .then((cache) => cache.put(INDEX_URL, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .match(INDEX_URL, { ignoreVary: true })
            .then((cached) => cached || caches.match('./', { ignoreVary: true })),
        ),
    );
    return;
  }

  // 静态资源：缓存优先；未命中再联网，并顺手放进运行时缓存。
  // ignoreVary：部分静态服务器会返回 Vary: Origin，而模块脚本 / 样式请求带 Origin 头，
  // 不忽略 Vary 会导致预缓存明明存在却匹配不到（离线时模块脚本加载失败）。
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches
            .open(RUNTIME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return response;
      });
    }),
  );
});
`;

function youyuServiceWorker(): Plugin {
  return {
    name: 'youyu-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const hashedAssets = Object.keys(bundle)
        .filter((fileName) => fileName !== 'index.html' && !fileName.endsWith('.map'))
        .sort()
        .map((fileName) => `./${fileName}`);
      const precache = Array.from(new Set([...PUBLIC_PRECACHE, ...hashedAssets]));
      const version = Date.now().toString(36);
      const source = SW_TEMPLATE.replace('__VERSION__', version).replace(
        '__PRECACHE__',
        JSON.stringify(precache, null, 2),
      );
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // 相对路径产物：部署在域名根目录（如 NAS 静态站点）或子目录（如 GitHub Pages 项目页）都能用
  base: './',
  plugins: [react(), youyuServiceWorker()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
