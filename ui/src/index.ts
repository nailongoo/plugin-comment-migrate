import { definePlugin } from '@halo-dev/ui-shared'
import { markRaw } from 'vue'
import 'uno.css'
import SolarTransferHorizontalBoldDuotone from '~icons/solar/transfer-horizontal-bold-duotone'

export default definePlugin({
  components: {},
  routes: [
    {
      parentName: 'ToolsRoot',
      route: {
        path: '/tools/comment-migrate',
        name: 'CommentMigrate',
        component: () => import('./views/MigrateView.vue'),
        meta: {
          title: '评论迁移',
          description: 'Artalk / Twikoo / Waline 与 Halo 之间的评论双向迁移',
          searchable: true,
          permissions: ['plugin:comment:migrate:manage'],
          menu: {
            name: '评论迁移',
            icon: markRaw(SolarTransferHorizontalBoldDuotone),
            priority: 0,
          },
        },
      },
    },
  ],
  extensionPoints: {},
})
