-- 글 수정 시각. 수정한 적 없는 글은 NULL (#3)
ALTER TABLE post ADD COLUMN updated_at TIMESTAMP(6) NULL;
