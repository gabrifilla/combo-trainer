import { createRouter, createWebHistory } from 'vue-router';
import FighterView from '@/views/FighterView.vue';
import RosterView from '@/views/RosterView.vue';
import TrainerView from '@/views/TrainerView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'roster', component: RosterView },
    { path: '/fighters/:fighterId', name: 'fighter', component: FighterView, props: true },
    { path: '/train/:exerciseId', name: 'trainer', component: TrainerView, props: true },
    // Links from the previous version of the app.
    { path: '/interactive/:exerciseId', redirect: (to) => ({ name: 'trainer', params: { exerciseId: String(to.params.exerciseId) } }) },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

export default router;
