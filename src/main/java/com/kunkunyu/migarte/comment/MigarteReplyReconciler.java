package com.kunkunyu.migarte.comment;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.BooleanUtils;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;
import run.halo.app.core.extension.User;
import run.halo.app.core.extension.content.Comment;
import run.halo.app.core.extension.content.Reply;
import run.halo.app.extension.DefaultExtensionMatcher;
import run.halo.app.extension.ExtensionClient;
import run.halo.app.extension.ListOptions;
import run.halo.app.extension.controller.Controller;
import run.halo.app.extension.controller.ControllerBuilder;
import run.halo.app.extension.controller.Reconciler;
import run.halo.app.extension.router.selector.FieldSelector;

import static run.halo.app.extension.ExtensionUtil.isDeleted;
import static run.halo.app.extension.index.query.Queries.equal;

/**
 * Same owner fix-up as {@link MigarteCommentReconciler}, for replies:
 * an {@code Email} owner matching a registered user becomes a
 * {@code User} owner. No-op for native Halo replies.
 */
@Component
@RequiredArgsConstructor
public class MigarteReplyReconciler implements Reconciler<Reconciler.Request> {
    private final ExtensionClient client;

    @Override
    public Result reconcile(Request request) {
        client.fetch(Reply.class, request.name())
            .ifPresent(reply -> {
                if (isDeleted(reply) || reply.getSpec() == null) {
                    return;
                }
                var owner = reply.getSpec().getOwner();
                if (owner == null
                    || !Comment.CommentOwner.KIND_EMAIL.equals(owner.getKind())) {
                    return;
                }
                var listOptions = new ListOptions();
                listOptions.setFieldSelector(
                    FieldSelector.of(equal("spec.email", owner.getName())));
                List<User> users = client.listAll(User.class, listOptions, defaultSort());
                if (users.isEmpty() || users.get(0).getSpec() == null) {
                    return;
                }
                User user = users.get(0);
                var commentOwner = new Comment.CommentOwner();
                commentOwner.setName(user.getMetadata().getName());
                commentOwner.setDisplayName(user.getSpec().getDisplayName());
                commentOwner.setKind("User");
                commentOwner.setAnnotations(owner.getAnnotations());
                reply.getSpec().setOwner(commentOwner);
                client.update(reply);
            });
        return new Result(false, null);
    }

    @Override
    public Controller setupWith(ControllerBuilder builder) {
        var extension = new Reply();
        return builder
            .extension(extension)
            .onAddMatcher(DefaultExtensionMatcher.builder(client, extension.groupVersionKind())
                .fieldSelector(FieldSelector.of(
                    equal(Reply.REQUIRE_SYNC_ON_STARTUP_INDEX_NAME, BooleanUtils.TRUE))
                )
                .build()
            )
            .build();
    }

    static Sort defaultSort() {
        return Sort.by("metadata.creationTimestamp");
    }
}
