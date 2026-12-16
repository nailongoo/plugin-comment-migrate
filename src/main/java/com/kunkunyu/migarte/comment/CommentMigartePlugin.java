package com.kunkunyu.migarte.comment;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import run.halo.app.plugin.BasePlugin;
import run.halo.app.plugin.PluginContext;

@Component
public class CommentMigartePlugin extends BasePlugin {
    private static final Logger log = LoggerFactory.getLogger(CommentMigartePlugin.class);

    public CommentMigartePlugin(PluginContext pluginContext) {
        super(pluginContext);
    }

    @Override
    public void start() {
        log.info("评论迁移插件已启动（支持 Artalk / Twikoo / Waline 导入与导出）");
    }

    @Override
    public void stop() {
        log.info("评论迁移插件已停止");
    }
}
