package demo.board;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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

/** 공지. 작성 · 고정의 관리자 확인은 {@link SecurityConfig} 에서 한다. */
@RestController
@RequestMapping("/api/notices")
public class NoticeController {

    private final NoticeRepository notices;

    public NoticeController(NoticeRepository notices) {
        this.notices = notices;
    }

    /**
     * 최신순. 일반 사용자는 고정된 공지만, 관리자는 다시 고정할 수 있게 해제한 공지도 받는다.
     * q 가 있으면 제목이나 내용에 들어 있는 공지만(대소문자 무시).
     */
    @GetMapping
    public List<Notice> list(@RequestParam(defaultValue = "") @Size(max = 100) String q,
            @AuthenticationPrincipal BoardUser user) {
        String keyword = q.strip().toLowerCase(Locale.ROOT);
        boolean admin = user.getRole() == UserRole.ADMIN;
        // 공지는 수가 적어 읽은 뒤 거른다
        return notices.findAllByOrderByIdDesc().stream()
                .filter(n -> admin || n.isPinned())
                .filter(n -> contains(n.getTitle(), keyword) || contains(n.getContent(), keyword))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Notice create(@Valid @RequestBody NoticeRequest req) {
        return notices.save(new Notice(req.title().strip(), req.content(), req.pinned()));
    }

    @PutMapping("/{id}/pin")
    public Notice pin(@PathVariable Long id, @Valid @RequestBody PinRequest req) {
        Notice notice = notices.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "공지가 없습니다"));
        notice.pin(req.pinned());
        return notices.save(notice);
    }

    private static boolean contains(String text, String keyword) {
        return text.toLowerCase(Locale.ROOT).contains(keyword);
    }
}
