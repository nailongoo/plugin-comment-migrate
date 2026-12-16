# plugin-comment-migrate

Halo 评论迁移插件，支持 Artalk、Twikoo、Waline 与 Halo 内置评论之间的**双向迁移**：

- **导入到 Halo**：把 Artalk（.artrans）、Twikoo（JSON）、Waline（JSON）导出文件导入 Halo 内置评论。
- **从 Halo 导出**：把 Halo 内置评论导出为 Artalk（.artrans）、Twikoo（JSON）、Waline（JSON）可导入的文件，另附一份 Halo 原始 JSON 无损备份。适合博客转静态站时把评论迁到独立评论系统。

本项目基于 [chengzhongxue/plugin-comment-migrate](https://github.com/chengzhongxue/plugin-comment-migrate) 改造：在原有导入功能基础上新增反向导出、修复导入运行时问题，并适配 Halo 2.24。

## 兼容性

- Halo **2.24.0 及以上**（在 2.24.2 上开发与验证；评论数据模型在 2.24 → 2.27 之间无破坏性变更，新版本预期可用）。
- 导出格式按 Artalk v2.10.x、Twikoo 2.0.x、Waline @waline/vercel 1.43.x 的导入实现核对。

## 安装

1. 从 [Releases](https://github.com/nailongoo/plugin-comment-migrate/releases) 下载 JAR 文件。
2. 按 Halo 插件安装方式上传并启用：<https://docs.halo.run/user-guide/plugins>
3. 启用后在 Console 左侧菜单 **工具 → 评论迁移** 中使用，页面内有「导入到 Halo」与「从 Halo 导出」两个标签。

## 导入到 Halo

1. 选择来源平台，上传该平台的导出文件：
   - Artalk：后台「迁移」导出或 `artalk export` 生成的 `.artrans` 文件；
   - Twikoo：管理面板「导出评论」生成的 JSON；
   - Waline：后台「数据迁移」导出的 JSON（也接受裸 Comment 数组）。
2. 预览条数后执行导入。评论先创建、回复随后创建，失败条目会逐条报告并对回复自动重试一次。
3. 与 Halo 注册用户邮箱相同的评论会自动关联到该用户；文章/独立页面按页面路径匹配到对应内容。

注意：

- 导入前建议先关闭 Halo 的通知设置，避免通知轰炸。
- **重复导入同一文件会产生重复评论**，请勿重复执行。
- 页面路径（如 `/archives/hello`）需与 Halo 文章 permalink 对应，否则评论无法挂到文章下。

## 从 Halo 导出

1. 点击「加载数据」，插件会分页读取全部评论、回复、文章、独立页面与用户，并显示统计。
2. 选择目标格式（Artalk / Twikoo / Waline / Halo 原始备份 / 全部格式），选项只显示当前格式用得上的：
   - 站点名称/地址（Artalk 使用，留空会用站点域名兜底；站点地址 Twikoo 也用）；
   - 博主邮箱：填了之后博主评论在 Twikoo 标记 `master`、在 Artalk 带「博主」徽章；
   - 是否包含待审核/已隐藏评论，是否脱敏（清空 IP 与 UA）；
   - 评论内容格式：默认 Artalk/Waline 用原文（Markdown）、Twikoo 用渲染后 HTML 并附带 Markdown 原文；
   - 页面路径替换：新站路径规则变化时批量改写，如 `/archives/` → `/posts/`。
3. 预览导出条数与警告后下载文件；选「全部格式」可一次下载四个文件。

导出映射要点：

| Halo | Artalk | Twikoo | Waline |
| --- | --- | --- | --- |
| Comment / Reply | 拍平为同一数组，`rid` 指直接父 | 拍平，`pid` 直接父、`rid` 根评论 | 拍平，`pid` 直接父、`rid` 根评论 |
| 文章/页面 permalink | `page_key` | `url` | `url` |
| 原文 raw / 渲染 content | `content`（Markdown） | `comment`（HTML）+ `markdown` | `comment`（Markdown） |
| 待审核 | `is_pending` | `isSpam` | `status: waiting` |
| 已隐藏 | `is_pending`（Artalk 无隐藏状态） | `isSpam` | `status: spam` |
| 置顶 top | `is_pinned` | `top` | `sticky` |
| 注册用户 owner | 解析为昵称+邮箱 | 解析为昵称+邮箱 | 解析为昵称+邮箱 |

导入目标系统时的注意事项：

- **页面路径必须逐字一致**：导出路径要与新站评论组件实际使用的路径（默认 `location.pathname`）完全相同，尾斜杠、`.html` 后缀、百分号编码对不上，整页评论都不会显示（Twikoo 仅容忍尾斜杠差异）。
- **Artalk**：重复导入会翻倍，只导一次；管理员权限导不进去，需在 Artalk 预先建好与导出记录昵称+邮箱一致的管理员账号。
- **Twikoo**：在管理面板「导入」中选择 Twikoo 格式；导入不做校验与消毒，成功与否看导入日志中的条数；重复导入后果随后端而异，不要指望自动去重。
- **Waline**：后台「数据迁移」导入会**清空目标站全部评论**且无事务，导入前务必先导出备份，并在测试实例验证。
- 点赞数不在 Halo 评论数据中（在 Counter 里），导出时 Artalk/Waline 票数为 0、Twikoo 点赞列表为空。
- 导出文件包含评论者邮箱、IP、UA 明文，请妥善保管；不需要时开启脱敏。

## 开发

环境要求：

- JDK 21
- Node.js 20+ 与 pnpm 10（`ui/pnpm-workspace.yaml` 需要 pnpm 10）
- 前端 `@halo-dev/*` 包固定为 2.24.0，与 Halo 2.24 线对齐；升级 Halo 大版本时同步调整 `ui/package.json` 与 `build.gradle` 中的 platform 版本。

```bash
# 前端
cd ui
pnpm install
pnpm test:unit --run   # 单元测试（含导出与往返测试）
pnpm lint
pnpm build

# 插件打包（仓库根目录）
./gradlew build
```

## 许可证

[GPL-3.0](./LICENSE)

由❤️Muse 制作
