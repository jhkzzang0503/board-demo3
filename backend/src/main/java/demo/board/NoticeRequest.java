package demo.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 공지 작성 요청. 길이는 저장 칸 크기다. */
public record NoticeRequest(
        @NotBlank @Size(max = 255) String title,
        @NotBlank @Size(max = 4000) String content,
        boolean pinned) {
}
