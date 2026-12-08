package demo.board;

import jakarta.validation.constraints.NotNull;

public record PinRequest(@NotNull Boolean pinned) {
}
