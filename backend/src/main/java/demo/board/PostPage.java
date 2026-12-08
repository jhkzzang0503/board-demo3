package demo.board;

import java.util.List;

/** 목록 한 페이지. page 는 0 부터다. */
public record PostPage(List<Post> items, int page, int totalPages, long totalElements) {
}
