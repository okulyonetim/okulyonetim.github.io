const fs=require('fs');
const assert=require('assert');
const css=require('./helpers/design-css.js')();
const dash=fs.readFileSync('js/modules/dashboard.js','utf8');
const sw=fs.readFileSync('service-worker.js','utf8');
assert(/\.ka-home \.kh-news-track\{display:flex;align-items:center;width:max-content;animation:khTicker var\(--kh-ticker-time,[^)]*\)\) linear infinite/.test(css), 'news ticker must animate immediately without waiting for is-ready');
assert(!css.includes('.kh-news.is-ready .kh-news-track{animation:khTicker'), 'ticker must not depend on delayed is-ready class');
assert(/#khWeather:not\(\.ka-wx\) \.kh-weather-emoji\{[^}]*animation:none;transform:none\}/.test(css), 'weather emoji animation must be disabled');
assert(css.includes('.ka-home #khWeather:not(.ka-wx)::after{content:none!important;display:none!important}'), 'weather shimmer must be disabled');
assert(dash.includes('function stabilizeNewsTicker(root=document)'), 'dashboard compatibility helper should remain harmless');
const cache=sw.match(/const CACHE_ADI='oy-cache-v(\d+)'/);assert(cache&&Number(cache[1])>=945, 'cache must be v945 or newer');
// Regression: dashboard reload should not wait for a JS readiness class before ticker motion begins.
console.log('dashboard motion regression ok');
