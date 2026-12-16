package com.kunkunyu.migarte.comment;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class MigarteCommentReconcilerTest {

    @Test
    void matchesExactPermalink() {
        assertTrue(MigarteCommentReconciler.matchesPage(
            "/archives/hello", "/archives/hello", "hello"));
    }

    @Test
    void matchesAbsolutePermalinkByPath() {
        assertTrue(MigarteCommentReconciler.matchesPage(
            "/archives/hello", "https://example.com/archives/hello", "hello"));
    }

    @Test
    void matchesBySlugWhenPermalinkMissing() {
        assertTrue(MigarteCommentReconciler.matchesPage("/archives/hello", null, "hello"));
        assertTrue(MigarteCommentReconciler.matchesPage("/about", null, "about"));
    }

    @Test
    void doesNotMatchDifferentPage() {
        assertFalse(MigarteCommentReconciler.matchesPage(
            "/archives/hello", "/archives/world", "world"));
        assertFalse(MigarteCommentReconciler.matchesPage("/archives/hello", null, null));
    }
}
