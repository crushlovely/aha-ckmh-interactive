import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import V2View from '../views/V2View.vue'
import V3View from '../views/V3View.vue'
import V4View from '../views/V4View.vue'
import V5View from '../views/V5View.vue'
import V7View from '../views/V7View.vue'
import V8View from '../views/V8View.vue'
import V9View from '../views/V9View.vue'
import V10View from '../views/V10View.vue'
import SyndromeView from '../views/SyndromeView.vue'
import Syndrome2View from '../views/Syndrome2View.vue'
import Syndrome3View from '../views/Syndrome3View.vue'
import Syndrome4View from '../views/Syndrome4View.vue'
import Syndrome5View from '../views/Syndrome5View.vue'
import Syndrome6View from '../views/Syndrome6View.vue'

const router = createRouter({
  history: process.env.NODE_ENV === 'production' ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/v2',
      name: 'v2',
      component: V2View,
    },
    {
      path: '/v3',
      name: 'v3',
      component: V3View,
    },
    {
      path: '/v4',
      name: 'v4',
      component: V4View,
    },
    {
      path: '/v5',
      name: 'v5',
      component: V5View,
    },
    {
      path: '/v7',
      name: 'v7',
      component: V7View,
    },
    {
      path: '/v8',
      name: 'v8',
      component: V8View,
    },
    {
      path: '/v9',
      name: 'v9',
      component: V9View,
    },
    {
      path: '/v10',
      name: 'v10',
      component: V10View,
    },
    {
      path: '/syndrome',
      name: 'syndrome',
      component: SyndromeView,
    },
    {
      path: '/syndrome-2',
      name: 'syndrome-2',
      component: Syndrome2View,
    },
    {
      path: '/syndrome-3',
      name: 'syndrome-3',
      component: Syndrome3View,
    },
    {
      path: '/syndrome-4',
      name: 'syndrome-4',
      component: Syndrome4View,
    },
    {
      path: '/syndrome-5',
      name: 'syndrome-5',
      component: Syndrome5View,
    },
    {
      path: '/syndrome-6',
      name: 'syndrome-6',
      component: Syndrome6View,
    },
  ],
})

export default router
