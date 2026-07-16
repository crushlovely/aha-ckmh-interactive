import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
import ConnectionsView from '../views/ConnectionsView.vue'
import SyndromeView from '../views/SyndromeView.vue'
import CkmView from '../views/CkmView.vue'

const router = createRouter({
  history: process.env.NODE_ENV === 'production' ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: ConnectionsView,
    },
    {
      path: '/syndrome',
      name: 'syndrome',
      component: SyndromeView,
    },
    {
      path: '/ckm',
      name: 'ckm',
      component: CkmView,
    },
  ],
})

export default router
