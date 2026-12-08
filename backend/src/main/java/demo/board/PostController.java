package demo.board;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/posts")
public class PostController {

    private static final int PAGE_SIZE = 20;

    private final PostRepository posts;

    public PostController(PostRepository posts) {
        this.posts = posts;
    }

    /** 목록 · 검색. 최신순으로 20건씩이며 page 는 0 부터다. 검색어가 없으면 전체. */
    @GetMapping
    public PostPage list(@RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page) {
        String keyword = q.strip();
        Page<Post> found = posts
                .findByTitleContainingIgnoreCaseOrContentContainingIgnoreCaseOrAuthorContainingIgnoreCaseOrderByIdDesc(
                        keyword, keyword, keyword, PageRequest.of(page, PAGE_SIZE));
        return new PostPage(found.getContent(), page, found.getTotalPages(), found.getTotalElements());
    }

    /** 전체 글 수. */
    @GetMapping("/count")
    public Map<String, Long> count() {
        return Map.of("count", posts.count());
    }

    @GetMapping("/{id}")
    public Post get(@PathVariable Long id) {
        return posts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "글이 없습니다"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Post create(@Valid @RequestBody PostRequest req, @AuthenticationPrincipal BoardUser user) {
        // 제목 앞뒤 공백은 지운다 (#45). 공백만 있으면 @NotBlank 가 400 으로 막는다
        return posts.save(new Post(req.title().strip(), req.content(), user.getDisplayName(), user.getId()));
    }

    @PutMapping("/{id}")
    public Post update(@PathVariable Long id, @Valid @RequestBody PostRequest req,
            @AuthenticationPrincipal BoardUser user) {
        Post post = get(id);
        // 수정은 작성자만. 관리자도 남의 글은 고칠 수 없다
        if (!user.getId().equals(post.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "작성자만 수정할 수 있습니다");
        }
        post.edit(req.title().strip(), req.content());
        return posts.save(post);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal BoardUser user) {
        Post post = get(id);
        // 삭제는 작성자만. 관리자도 남의 글은 지울 수 없다
        if (!user.getId().equals(post.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "작성자만 삭제할 수 있습니다");
        }
        posts.delete(post);
    }
}
