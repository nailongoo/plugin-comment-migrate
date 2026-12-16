package com.kunkunyu.migarte.comment;

import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.apache.commons.lang3.BooleanUtils;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;
import run.halo.app.core.extension.User;
import run.halo.app.core.extension.content.Comment;
import run.halo.app.core.extension.content.Post;
import run.halo.app.core.extension.content.SinglePage;
import run.halo.app.extension.DefaultExtensionMatcher;
import run.halo.app.extension.ExtensionClient;
import run.halo.app.extension.ListOptions;
import run.halo.app.extension.Ref;
import run.halo.app.extension.controller.Controller;
import run.halo.app.extension.controller.ControllerBuilder;
import run.halo.app.extension.controller.Reconciler;
import run.halo.app.extension.router.selector.FieldSelector;

import static run.halo.app.extension.ExtensionUtil.isDeleted;
import static run.halo.app.extension.index.query.Queries.equal;

/**
 * Fixes up comments created by the import flow in the Console UI:
 * <ul>
 *   <li>an {@code Email} owner that matches a registered user becomes a
 *       {@code User} owner;</li>
 *   <li>a subjectRef whose name is still a page path (e.g.
 *       {@code /archives/hello}) is rewritten to the Post/SinglePage
 *       metadata.name.</li>
 * </ul>
 * Native Halo comments already have both in final form, in which case
 * this reconciler is a no-op and does not touch the extension.
 */
@Component
@RequiredArgsConstructor
public class MigarteCommentReconciler implements Reconciler<Reconciler.Request> {
    private static final Logger log = LoggerFactory.getLogger(MigarteCommentReconciler.class);
    private final ExtensionClient client;

    @Override
    public Result reconcile(Request request) {
        client.fetch(Comment.class, request.name())
            .ifPresent(comment -> {
                if (isDeleted(comment) || comment.getSpec() == null) {
                    return;
                }
                boolean changed = resolveEmailOwner(comment);
                changed |= resolveSubjectRef(comment.getSpec().getSubjectRef());
                if (changed) {
                    client.update(comment);
                }
            });
        return new Result(false, null);
    }

    private boolean resolveEmailOwner(Comment comment) {
        var owner = comment.getSpec().getOwner();
        if (owner == null || !Comment.CommentOwner.KIND_EMAIL.equals(owner.getKind())) {
            return false;
        }
        var listOptions = new ListOptions();
        listOptions.setFieldSelector(FieldSelector.of(equal("spec.email", owner.getName())));
        List<User> users = client.listAll(User.class, listOptions, defaultSort());
        if (users.isEmpty() || users.get(0).getSpec() == null) {
            return false;
        }
        User user = users.get(0);
        var commentOwner = new Comment.CommentOwner();
        commentOwner.setName(user.getMetadata().getName());
        commentOwner.setDisplayName(user.getSpec().getDisplayName());
        commentOwner.setKind("User");
        commentOwner.setAnnotations(owner.getAnnotations());
        comment.getSpec().setOwner(commentOwner);
        return true;
    }

    private boolean resolveSubjectRef(Ref subjectRef) {
        if (subjectRef == null || subjectRef.getKind() == null
            || subjectRef.getName() == null || !subjectRef.getName().startsWith("/")) {
            // Already a metadata.name (native comment or previously fixed).
            return false;
        }
        String pagePath = subjectRef.getName();
        if ("Post".equals(subjectRef.getKind())) {
            for (Post post : client.listAll(Post.class, new ListOptions(), defaultSort())) {
                String permalink = post.getStatus() == null ? null
                    : post.getStatus().getPermalink();
                String slug = post.getSpec() == null ? null : post.getSpec().getSlug();
                if (matchesPage(pagePath, permalink, slug)) {
                    subjectRef.setName(post.getMetadata().getName());
                    return true;
                }
            }
        } else if ("SinglePage".equals(subjectRef.getKind())) {
            for (SinglePage page : client.listAll(SinglePage.class, new ListOptions(),
                defaultSort())) {
                String permalink = page.getStatus() == null ? null
                    : page.getStatus().getPermalink();
                String slug = page.getSpec() == null ? null : page.getSpec().getSlug();
                if (matchesPage(pagePath, permalink, slug)) {
                    subjectRef.setName(page.getMetadata().getName());
                    return true;
                }
            }
        }
        log.debug("No {} found for imported comment subject path {}", subjectRef.getKind(),
            pagePath);
        return false;
    }

    /**
     * The imported page path may equal the permalink, be its path portion
     * (permalink can be an absolute URL), or end with the subject slug.
     */
    static boolean matchesPage(String pagePath, String permalink, String slug) {
        if (Objects.equals(pagePath, permalink)) {
            return true;
        }
        if (permalink != null && permalink.endsWith(pagePath)) {
            return true;
        }
        return slug != null && pagePath.endsWith("/" + slug);
    }

    @Override
    public Controller setupWith(ControllerBuilder builder) {
        var extension = new Comment();
        return builder
            .extension(extension)
            .onAddMatcher(DefaultExtensionMatcher.builder(client, extension.groupVersionKind())
                .fieldSelector(FieldSelector.of(
                    equal(Comment.REQUIRE_SYNC_ON_STARTUP_INDEX_NAME, BooleanUtils.TRUE))
                )
                .build()
            )
            .build();
    }

    static Sort defaultSort() {
        return Sort.by("metadata.creationTimestamp");
    }
}
