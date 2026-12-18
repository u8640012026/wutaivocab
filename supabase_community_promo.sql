-- ============================================================
-- 霧臺國小 英語學習平台：校園留言板 ＋ 熱門活動排行 ＋ 隱藏 Promo
-- 請在 Supabase 後台左側「SQL Editor」中貼上並點擊「Run」執行
-- ============================================================

-- 1. 全站社群與 Promo 設定表 (單列設定，避免佔用額外空間)
CREATE TABLE IF NOT EXISTS public.community_settings (
    id TEXT PRIMARY KEY DEFAULT 'global',
    allow_guest_post BOOLEAN NOT NULL DEFAULT TRUE,
    promo_slot_4 TEXT NULL,
    promo_slot_5 TEXT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.community_settings (id, allow_guest_post, promo_slot_4, promo_slot_5)
VALUES ('global', TRUE, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.community_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read community settings" ON public.community_settings;
CREATE POLICY "Allow public read community settings" ON public.community_settings
    FOR SELECT USING (true);

-- 2. 校園留言板資料表 (公開互動區 + 給管理者的話，共表分流)
CREATE TABLE IF NOT EXISTS public.community_board (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id UUID NULL REFERENCES public.community_board(id) ON DELETE CASCADE,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
    author_id TEXT NOT NULL,
    author_name TEXT NOT NULL CHECK (char_length(author_name) >= 1 AND char_length(author_name) <= 30),
    author_role TEXT NOT NULL DEFAULT 'student' CHECK (author_role IN ('student', 'guest', 'teacher')),
    device_id TEXT NOT NULL,
    content TEXT NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 100),
    status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_community_board_public
    ON public.community_board (visibility, status, created_at DESC)
    WHERE parent_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_community_board_parent
    ON public.community_board (parent_id, created_at ASC)
    WHERE parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_community_board_rate_limit
    ON public.community_board (device_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_community_board_author_rate
    ON public.community_board (author_id, created_at DESC);

ALTER TABLE public.community_board ENABLE ROW LEVEL SECURITY;

-- 公開區僅能讀取 visible 狀態；private 留言在 RLS 層完全禁止直接 SELECT，必須走驗證 RPC
DROP POLICY IF EXISTS "Allow public read public board" ON public.community_board;
CREATE POLICY "Allow public read public board" ON public.community_board
    FOR SELECT USING (visibility = 'public' AND status = 'visible');

-- 3. 熱門活動輕量 +1 計數表 (每週每項活動僅 1 列，空間趨近於 0)
CREATE TABLE IF NOT EXISTS public.feature_play_stats (
    week INT NOT NULL CHECK (week >= 1 AND week <= 53),
    feature_id TEXT NOT NULL CHECK (char_length(feature_id) >= 1 AND char_length(feature_id) <= 48),
    raw_plays INT NOT NULL DEFAULT 0 CHECK (raw_plays >= 0),
    weighted_score INT NOT NULL DEFAULT 0 CHECK (weighted_score >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (week, feature_id)
);

ALTER TABLE public.feature_play_stats ENABLE ROW LEVEL SECURITY;
-- 禁止直接讀取 feature_play_stats 原始次數，學生端一律透過 wutai_fetch_popular_activities 取得去數字化排行

-- ============================================================
-- 4. 留言板安全 RPCs (純文字 100 字、禁連結/圖片、頻率/訪客限制)
-- ============================================================

CREATE OR REPLACE FUNCTION public.wutai_post_community_message(
    p_parent_id UUID DEFAULT NULL,
    p_visibility TEXT DEFAULT 'public',
    p_author_id TEXT DEFAULT '',
    p_author_name TEXT DEFAULT '',
    p_author_role TEXT DEFAULT 'guest',
    p_device_id TEXT DEFAULT '',
    p_content TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_clean_content TEXT := trim(regexp_replace(COALESCE(p_content, ''), '\s+', ' ', 'g'));
    v_clean_name TEXT := left(trim(COALESCE(p_author_name, '')), 30);
    v_clean_author_id TEXT := left(trim(COALESCE(p_author_id, '')), 48);
    v_clean_device TEXT := left(trim(COALESCE(p_device_id, '')), 64);
    v_role TEXT := CASE WHEN p_author_role IN ('student', 'guest') THEN p_author_role ELSE 'guest' END;
    v_vis TEXT := CASE WHEN p_visibility IN ('public', 'private') THEN p_visibility ELSE 'public' END;
    v_allow_guest BOOLEAN := TRUE;
    v_hourly_count INT := 0;
    v_daily_count INT := 0;
    v_parent_rec RECORD;
    v_new_id UUID;
BEGIN
    IF v_clean_device = '' OR char_length(v_clean_device) < 4 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'INVALID_DEVICE', 'error', '裝置識別無效');
    END IF;

    IF v_clean_author_id = '' THEN
        v_clean_author_id := v_clean_device;
    END IF;

    IF v_clean_name = '' THEN
        v_clean_name := CASE WHEN v_role = 'guest' THEN '訪客同學' ELSE '霧臺同學' END;
    END IF;

    -- 檢查訪客開關
    SELECT allow_guest_post INTO v_allow_guest FROM public.community_settings WHERE id = 'global';
    IF v_role = 'guest' AND COALESCE(v_allow_guest, TRUE) = FALSE THEN
        RETURN jsonb_build_object('ok', false, 'code', 'GUEST_DISABLED', 'error', '目前僅限校內登入學生留言');
    END IF;

    -- 字數與純文字檢查 (1..100 字，禁止 URL 與 HTML 圖片標籤)
    IF char_length(v_clean_content) < 1 OR char_length(v_clean_content) > 100 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'INVALID_LENGTH', 'error', '留言需為 1 至 100 字純文字');
    END IF;

    IF v_clean_content ~* '(https?://|data:image|<img|<script)' THEN
        RETURN jsonb_build_object('ok', false, 'code', 'NO_LINKS_OR_IMAGES', 'error', '禁止貼上網址或圖片');
    END IF;

    -- 若為回覆，驗證父留言必須存在且為頂層留言（單層回覆）
    IF p_parent_id IS NOT NULL THEN
        SELECT id, parent_id, visibility, status, author_id, device_id
        INTO v_parent_rec
        FROM public.community_board
        WHERE id = p_parent_id;

        IF NOT FOUND OR v_parent_rec.parent_id IS NOT NULL OR v_parent_rec.status <> 'visible' THEN
            RETURN jsonb_build_object('ok', false, 'code', 'INVALID_PARENT', 'error', '找不到可回覆的留言');
        END IF;

        IF v_parent_rec.visibility = 'private' AND v_parent_rec.author_id <> v_clean_author_id AND v_parent_rec.device_id <> v_clean_device THEN
            RETURN jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', '無權限回覆此私密留言');
        END IF;

        v_vis := v_parent_rec.visibility;
    END IF;

    -- 頻率限制（登入學生：每小時最多 2 則、每日最多 5 則；訪客：每日最多 1 則）
    SELECT
        COUNT(*) FILTER (WHERE created_at >= now() - interval '1 hour'),
        COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')
    INTO v_hourly_count, v_daily_count
    FROM public.community_board
    WHERE author_role <> 'teacher'
      AND (device_id = v_clean_device OR (v_role = 'student' AND author_id = v_clean_author_id));

    IF v_role = 'guest' THEN
        IF v_daily_count >= 1 THEN
            RETURN jsonb_build_object('ok', false, 'code', 'RATE_LIMIT_GUEST', 'error', '訪客每日限留言 1 則，登入學生帳號可享更多額度');
        END IF;
    ELSE
        IF v_hourly_count >= 2 THEN
            RETURN jsonb_build_object('ok', false, 'code', 'RATE_LIMIT_HOUR', 'error', '每小時最多留言或回覆 2 則，請稍後再試');
        END IF;
        IF v_daily_count >= 5 THEN
            RETURN jsonb_build_object('ok', false, 'code', 'RATE_LIMIT_DAY', 'error', '今日留言已達上限（每日 5 則），明天再來喔');
        END IF;
    END IF;

    INSERT INTO public.community_board (
        parent_id, visibility, author_id, author_name, author_role, device_id, content, status
    ) VALUES (
        p_parent_id, v_vis, v_clean_author_id, v_clean_name, v_role, v_clean_device, v_clean_content, 'visible'
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('ok', true, 'id', v_new_id);
END;
$$;

-- 學生本人讀取自己「給管理者的話」與老師回覆
CREATE OR REPLACE FUNCTION public.wutai_fetch_private_board_messages(
    p_author_id TEXT DEFAULT '',
    p_device_id TEXT DEFAULT ''
)
RETURNS TABLE (
    id UUID,
    parent_id UUID,
    visibility TEXT,
    author_id TEXT,
    author_name TEXT,
    author_role TEXT,
    content TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_author TEXT := left(trim(COALESCE(p_author_id, '')), 48);
    v_device TEXT := left(trim(COALESCE(p_device_id, '')), 64);
BEGIN
    IF v_device = '' AND v_author = '' THEN
        RETURN;
    END IF;

    RETURN QUERY
    WITH my_roots AS (
        SELECT cb.id
        FROM public.community_board cb
        WHERE cb.visibility = 'private'
          AND cb.status = 'visible'
          AND cb.parent_id IS NULL
          AND (
              (v_author <> '' AND cb.author_id = v_author)
              OR (v_device <> '' AND cb.device_id = v_device)
          )
        ORDER BY cb.created_at DESC
        LIMIT 20
    )
    SELECT cb.id, cb.parent_id, cb.visibility, cb.author_id, cb.author_name, cb.author_role, cb.content, cb.created_at
    FROM public.community_board cb
    WHERE cb.status = 'visible'
      AND (cb.id IN (SELECT mr.id FROM my_roots) OR cb.parent_id IN (SELECT mr.id FROM my_roots))
    ORDER BY cb.created_at ASC;
END;
$$;

-- 教師台讀取全部留言（含給管理者的話與已隱藏）
CREATE OR REPLACE FUNCTION public.wutai_teacher_fetch_community_board(
    p_token TEXT,
    p_visibility TEXT DEFAULT 'all',
    p_limit INT DEFAULT 60
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_rows JSONB;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'standard');

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
    FROM (
        SELECT id, parent_id, visibility, author_id, author_name, author_role, content, status, created_at
        FROM public.community_board
        WHERE (p_visibility = 'all' OR visibility = p_visibility)
        ORDER BY created_at DESC
        LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 60), 150))
    ) t;

    RETURN jsonb_build_object('ok', true, 'items', v_rows);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 教師回覆留言（公開或私密皆可）
CREATE OR REPLACE FUNCTION public.wutai_teacher_reply_community_message(
    p_token TEXT,
    p_parent_id UUID,
    p_content TEXT,
    p_teacher_name TEXT DEFAULT '老師'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_parent RECORD;
    v_clean_content TEXT := trim(regexp_replace(COALESCE(p_content, ''), '\s+', ' ', 'g'));
    v_name TEXT := left(COALESCE(NULLIF(trim(p_teacher_name), ''), '老師'), 30);
    v_new_id UUID;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'standard');

    IF char_length(v_clean_content) < 1 OR char_length(v_clean_content) > 100 THEN
        RETURN jsonb_build_object('ok', false, 'error', '回覆需為 1 至 100 字');
    END IF;

    SELECT id, parent_id, visibility INTO v_parent
    FROM public.community_board
    WHERE id = p_parent_id;

    IF NOT FOUND OR v_parent.parent_id IS NOT NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', '找不到原始留言');
    END IF;

    INSERT INTO public.community_board (
        parent_id, visibility, author_id, author_name, author_role, device_id, content, status
    ) VALUES (
        p_parent_id, v_parent.visibility, 'teacher', v_name, 'teacher', 'teacher_hub', v_clean_content, 'visible'
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('ok', true, 'id', v_new_id);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 教師隱藏 / 顯示 / 刪除留言
CREATE OR REPLACE FUNCTION public.wutai_teacher_moderate_community_message(
    p_token TEXT,
    p_message_id UUID,
    p_action TEXT DEFAULT 'hide'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'standard');

    IF p_action = 'delete' THEN
        DELETE FROM public.community_board WHERE id = p_message_id;
    ELSIF p_action = 'hide' THEN
        UPDATE public.community_board SET status = 'hidden' WHERE id = p_message_id;
    ELSIF p_action = 'unhide' THEN
        UPDATE public.community_board SET status = 'visible' WHERE id = p_message_id;
    ELSE
        RETURN jsonb_build_object('ok', false, 'error', '不支援的操作類型');
    END IF;

    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- ============================================================
-- 5. 熱門活動 +1 計數 & 隱藏 Promo RPCs
-- ============================================================

-- 活動完成計次（僅允許權重 1 / 3 / 5）
CREATE OR REPLACE FUNCTION public.wutai_increment_activity_stat(
    p_feature_id TEXT,
    p_week INT,
    p_weight INT DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_fid TEXT := left(trim(COALESCE(p_feature_id, '')), 48);
    v_w INT := CASE WHEN p_weight IN (1, 3, 5) THEN p_weight ELSE 1 END;
    v_week INT := GREATEST(1, LEAST(COALESCE(p_week, 1), 53));
BEGIN
    IF v_fid = '' THEN
        RETURN jsonb_build_object('ok', false);
    END IF;

    INSERT INTO public.feature_play_stats (week, feature_id, raw_plays, weighted_score, updated_at)
    VALUES (v_week, v_fid, 1, v_w, now())
    ON CONFLICT (week, feature_id)
    DO UPDATE SET
        raw_plays = public.feature_play_stats.raw_plays + 1,
        weighted_score = public.feature_play_stats.weighted_score + v_w,
        updated_at = now();

    RETURN jsonb_build_object('ok', true);
END;
$$;

-- 學生端取得熱門活動排序（故意不回傳真實次數與分數，僅回傳排序順位、熱度等級 1~3 與 Promo 設定）
CREATE OR REPLACE FUNCTION public.wutai_fetch_popular_activities(p_week INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_week INT := GREATEST(1, LEAST(COALESCE(p_week, 1), 53));
    v_max_score INT := 1;
    v_rankings JSONB;
    v_settings RECORD;
BEGIN
    SELECT COALESCE(MAX(weighted_score), 1) INTO v_max_score
    FROM public.feature_play_stats
    WHERE week = v_week;

    SELECT COALESCE(jsonb_agg(row_to_json(r)), '[]'::jsonb) INTO v_rankings
    FROM (
        SELECT
            feature_id,
            CASE
                WHEN weighted_score >= GREATEST(10, v_max_score * 0.7) THEN 3
                WHEN weighted_score >= GREATEST(4, v_max_score * 0.35) THEN 2
                ELSE 1
            END AS heat_level
        FROM public.feature_play_stats
        WHERE week = v_week AND weighted_score > 0
        ORDER BY weighted_score DESC, updated_at DESC
        LIMIT 30
    ) r;

    SELECT allow_guest_post, promo_slot_4, promo_slot_5
    INTO v_settings
    FROM public.community_settings
    WHERE id = 'global';

    RETURN jsonb_build_object(
        'ok', true,
        'rankings', v_rankings,
        'promo_slot_4', v_settings.promo_slot_4,
        'promo_slot_5', v_settings.promo_slot_5
    );
END;
$$;

-- 教師台讀取真實活動統計數據（僅教師可見真實次數與加權分）
CREATE OR REPLACE FUNCTION public.wutai_teacher_fetch_activity_stats(
    p_token TEXT,
    p_week INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_week INT := GREATEST(1, LEAST(COALESCE(p_week, 1), 53));
    v_stats JSONB;
    v_settings RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'standard');

    SELECT COALESCE(jsonb_agg(row_to_json(s)), '[]'::jsonb) INTO v_stats
    FROM (
        SELECT feature_id, raw_plays, weighted_score, updated_at
        FROM public.feature_play_stats
        WHERE week = v_week
        ORDER BY weighted_score DESC, raw_plays DESC
    ) s;

    SELECT allow_guest_post, promo_slot_4, promo_slot_5
    INTO v_settings
    FROM public.community_settings
    WHERE id = 'global';

    RETURN jsonb_build_object(
        'ok', true,
        'stats', v_stats,
        'allow_guest_post', COALESCE(v_settings.allow_guest_post, TRUE),
        'promo_slot_4', v_settings.promo_slot_4,
        'promo_slot_5', v_settings.promo_slot_5
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 教師台儲存 Promo 卡位與訪客留言設定
CREATE OR REPLACE FUNCTION public.wutai_teacher_save_promo_config(
    p_token TEXT,
    p_slot_4 TEXT DEFAULT NULL,
    p_slot_5 TEXT DEFAULT NULL,
    p_allow_guest_post BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_s4 TEXT := NULLIF(left(trim(COALESCE(p_slot_4, '')), 48), '');
    v_s5 TEXT := NULLIF(left(trim(COALESCE(p_slot_5, '')), 48), '');
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'standard');

    IF v_s4 IS NOT NULL AND v_s4 = v_s5 THEN
        v_s5 := NULL;
    END IF;

    INSERT INTO public.community_settings (id, allow_guest_post, promo_slot_4, promo_slot_5, updated_at)
    VALUES ('global', COALESCE(p_allow_guest_post, TRUE), v_s4, v_s5, now())
    ON CONFLICT (id)
    DO UPDATE SET
        allow_guest_post = COALESCE(p_allow_guest_post, TRUE),
        promo_slot_4 = v_s4,
        promo_slot_5 = v_s5,
        updated_at = now();

    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 授權 anon / authenticated 呼叫公開安全 RPC
GRANT EXECUTE ON FUNCTION public.wutai_post_community_message(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_fetch_private_board_messages(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_increment_activity_stat(TEXT, INT, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_fetch_popular_activities(INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_fetch_community_board(TEXT, TEXT, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_reply_community_message(TEXT, UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_moderate_community_message(TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_fetch_activity_stats(TEXT, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_save_promo_config(TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;
