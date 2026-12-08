package demo.board;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class NoticeControllerTest {

    @LocalServerPort
    int port;

    @Autowired
    NoticeRepository notices;

    @Autowired
    UserRepository users;

    @Autowired
    PasswordEncoder encoder;

    ApiClient admin;
    ApiClient user;

    @BeforeEach
    void 로그인() throws Exception {
        notices.deleteAll();
        admin = login(UserRole.ADMIN);
        user = login(UserRole.USER);
    }

    private ApiClient login(UserRole role) throws Exception {
        var client = new ApiClient(port);
        assertThat(client.login(ApiClient.createUser(users, encoder, role)).status()).isEqualTo(200);
        return client;
    }

    private long create(String title, String content, boolean pinned) throws Exception {
        var reply = admin.write("POST", "/api/notices",
                Map.of("title", title, "content", content, "pinned", pinned));
        assertThat(reply.status()).isEqualTo(201);
        return reply.body().get("id").asLong();
    }

    private static List<String> titles(ApiClient client, String path) throws Exception {
        var reply = client.get(path);
        assertThat(reply.status()).isEqualTo(200);
        return reply.body().findValuesAsText("title");
    }

    @Test
    void 관리자가_고정한_공지만_사용자에게_보인다() throws Exception {
        create("고정", "내용", true);
        long id = create("나중에 고정", "내용", false);
        assertThat(titles(user, "/api/notices")).containsExactly("고정");
        assertThat(titles(admin, "/api/notices")).containsExactly("나중에 고정", "고정");

        assertThat(admin.write("PUT", "/api/notices/" + id + "/pin", Map.of("pinned", true)).status())
                .isEqualTo(200);
        assertThat(titles(user, "/api/notices")).containsExactly("나중에 고정", "고정");
    }

    @Test
    void 일반_사용자의_작성과_고정은_403() throws Exception {
        long id = create("공지", "내용", false);

        var create = user.write("POST", "/api/notices", Map.of("title", "제목", "content", "내용", "pinned", true));
        assertThat(create.status()).isEqualTo(403);
        assertThat(create.code()).isEqualTo("FORBIDDEN");
        var pin = user.write("PUT", "/api/notices/" + id + "/pin", Map.of("pinned", true));
        assertThat(pin.status()).isEqualTo(403);

        assertThat(notices.count()).isEqualTo(1);
        assertThat(notices.findById(id).orElseThrow().isPinned()).isFalse();
    }

    @Test
    void 검색어와_일치하는_공지만_준다() throws Exception {
        create("Server 점검", "내용", true);
        create("휴무 안내", "server 이전", true);
        create("행사", "내용", true);

        assertThat(titles(user, "/api/notices?q=SERVER")).containsExactly("휴무 안내", "Server 점검");
        assertThat(titles(user, "/api/notices?q=none")).isEmpty();
        assertThat(titles(user, "/api/notices?q=")).hasSize(3);
        assertThat(user.get("/api/notices?q=" + "a".repeat(101)).status()).isEqualTo(400);
    }
}
