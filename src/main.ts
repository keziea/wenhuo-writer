/**
 * 渲染进程入口
 * 服务需求：REQ-001、REQ-058；对应功能：FEAT-001、FEAT-045
 */
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import './style.css';

createApp(App).use(createPinia()).mount('#app');