<script setup lang="ts">
/**
 * 品牌标识：炉火与稿纸。用于启动页、书架与设置页的统一品牌露出
 * 服务需求：REQ-046；对应功能：FEAT-037（暖色写作主题与品牌视觉）
 */
withDefaults(defineProps<{ size?: number | string }>(), { size: 46 });
</script>

<template>
  <svg
    class="brand-glyph"
    :width="size"
    :height="size"
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="wenhuo-bg" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#3b2416" />
        <stop offset="0.55" stop-color="#23160d" />
        <stop offset="1" stop-color="#150d08" />
      </linearGradient>
      <radialGradient id="wenhuo-halo" cx="50%" cy="38%" r="58%">
        <stop offset="0" stop-color="#ffb85c" stop-opacity="0.42" />
        <stop offset="0.55" stop-color="#e07d2f" stop-opacity="0.13" />
        <stop offset="1" stop-color="#e07d2f" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="wenhuo-flame" x1="32" y1="9" x2="32" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffe6b3" />
        <stop offset="0.42" stop-color="#f6ac58" />
        <stop offset="1" stop-color="#cf6328" />
      </linearGradient>
      <linearGradient id="wenhuo-core" x1="32" y1="25" x2="32" y2="47" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#fff8e6" stop-opacity="0.95" />
        <stop offset="1" stop-color="#ffd28a" stop-opacity="0.55" />
      </linearGradient>
      <linearGradient id="wenhuo-ring" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffd7a0" stop-opacity="0.55" />
        <stop offset="0.5" stop-color="#c07a42" stop-opacity="0.18" />
        <stop offset="1" stop-color="#6b3c1c" stop-opacity="0.35" />
      </linearGradient>
    </defs>
    <rect x="3" y="3" width="58" height="58" rx="16" fill="url(#wenhuo-bg)" />
    <rect x="3" y="3" width="58" height="58" rx="16" fill="url(#wenhuo-halo)" />
    <rect x="3.75" y="3.75" width="56.5" height="56.5" rx="15.25" stroke="url(#wenhuo-ring)" stroke-width="1.5" />
    <path
      d="M32 10.5 C35.8 17.6 43.2 22.4 43.2 33.4 C43.2 42.6 38.4 48.4 32 48.4 C25.6 48.4 20.8 42.6 20.8 33.4 C20.8 28.7 22.5 25.1 25.1 21.4 C26.1 25.2 28 27.2 30.1 28.3 C29.2 22.3 30.2 15.8 32 10.5 Z"
      fill="url(#wenhuo-flame)"
    />
    <path
      d="M32 25.8 C34.4 29.8 37.8 32.2 37.8 37.2 C37.8 42.2 35.4 45.6 32 45.6 C28.6 45.6 26.2 42.2 26.2 37.2 C26.2 34.3 28 31.8 29.9 29.9 C30.4 32 31.5 33.2 33.1 34.1 C32.5 31.4 32.1 28.8 32 25.8 Z"
      fill="url(#wenhuo-core)"
    />
    <path d="M18.5 51.8 C24.2 55.2 39.8 55.2 45.5 51.8" stroke="#f2c487" stroke-width="2" stroke-linecap="round" opacity="0.82" />
    <circle cx="45.2" cy="15.8" r="1.25" fill="#ffd89a" opacity="0.9" />
    <circle cx="19.4" cy="17.6" r="0.9" fill="#ffb86b" opacity="0.75" />
  </svg>
</template>

<style scoped>
.brand-glyph {
  display: block;
  flex: none;
  filter: drop-shadow(0 6px 14px rgba(20, 10, 4, 0.28));
}
</style>