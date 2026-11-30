-- ============================================================
-- 霧臺國小 英語學習宇宙 - 教師分級帳號、隱藏超級使用者與資料庫強制權限腳本
-- 請於 Supabase Dashboard -> SQL Editor 貼上執行（支援重複冪等執行）
-- ============================================================
-- 帳號編號設計：
-- - 980000：超級使用者 (Mark) — 完全不出現在公開選單，僅透過 Ctrl+Shift+A / 首頁底部開發文字登入
--           ※ 基於最高資安原則，980000 僅得於 Supabase SQL Editor 首次建立，前台無法從低階會話建立 980000。
-- - 980001：共用教師帳號 (預設 tier = 'basic'，唯讀檢視＋3D 課堂控制，不可修改題庫與排行榜)
-- - 980002+：教師個人帳號流水號 (新註冊預設 tier = 'pending'，須由 980000 核可為 basic 或 advanced)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. 教師分級帳號資料表（RLS 嚴格鎖死，禁止 anon/authenticated 直接讀寫）
CREATE TABLE IF NOT EXISTS public.wutai_teacher_accounts (
    account_id TEXT PRIMARY KEY CHECK (account_id ~ '^98\d{4}$'),
    display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 32),
    pass_hash TEXT NOT NULL,
    pin_hash TEXT,
    tier TEXT NOT NULL DEFAULT 'pending' CHECK (tier IN ('pending', 'basic', 'advanced', 'superuser', 'disabled')),
    failed_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. 伺服器簽發教師／超級使用者會話表（12 小時有效，並於權限變更／改密時立即撤銷）
CREATE TABLE IF NOT EXISTS public.wutai_teacher_sessions (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES public.wutai_teacher_accounts(account_id) ON DELETE CASCADE,
    tier TEXT NOT NULL CHECK (tier IN ('basic', 'advanced', 'superuser')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

REVOKE ALL ON TABLE public.wutai_teacher_accounts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_teacher_sessions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.wutai_teacher_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_teacher_sessions ENABLE ROW LEVEL SECURITY;

-- 預置 980001 共同教師帳號（密碼委派既有 priori_teacher_auth，無須寫死明文）
INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, tier)
VALUES ('980001', '共用教師帳號', '__DELEGATE_PRIORI__', 'basic')
ON CONFLICT (account_id) DO NOTHING;

-- ※ 若為全新資料庫首次部署尚未建立 980000，請於本 SQL Editor 手動取消下行註解並換上自訂強密碼執行一次：
-- INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, tier)
-- VALUES ('980000', '超級使用者', extensions.crypt('請改成您的980000強密碼', extensions.gen_salt('bf')), 'superuser')
-- ON CONFLICT (account_id) DO NOTHING;

-- 3. 內部強制權限檢驗輔助函式（每次寫入即時對照 LIVE 帳號級別與停權狀態，禁止匿名呼叫）
CREATE OR REPLACE FUNCTION public.wutai_internal_assert_teacher_tier(
    p_token TEXT,
    p_min_tier TEXT DEFAULT 'basic'
)
RETURNS TABLE(account_id TEXT, tier TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_th TEXT := encode(extensions.digest(convert_to(COALESCE(p_token, ''), 'UTF8'), 'sha256'), 'hex');
    v_acc_id TEXT;
    v_live_tier TEXT;
    v_rank INT;
    v_min_rank INT;
BEGIN
    IF p_token IS NULL OR char_length(trim(p_token)) < 16 THEN
        RAISE EXCEPTION 'Unauthorized teacher token';
    END IF;

    SELECT s.account_id, a.tier
    INTO v_acc_id, v_live_tier
    FROM public.wutai_teacher_sessions s
    JOIN public.wutai_teacher_accounts a ON a.account_id = s.account_id
    WHERE s.token_hash = v_th
      AND s.expires_at > timezone('utc'::text, now())
    LIMIT 1;

    IF NOT FOUND OR v_live_tier IN ('pending', 'disabled') THEN
        RAISE EXCEPTION 'Teacher session expired or disabled';
    END IF;

    v_rank := CASE v_live_tier
        WHEN 'superuser' THEN 3
        WHEN 'advanced' THEN 2
        WHEN 'basic' THEN 1
        ELSE 0
    END;
    v_min_rank := CASE COALESCE(p_min_tier, 'basic')
        WHEN 'superuser' THEN 3
        WHEN 'advanced' THEN 2
        WHEN 'basic' THEN 1
        ELSE 1
    END;

    IF v_rank < v_min_rank THEN
        RAISE EXCEPTION 'Insufficient teacher tier (requires %)', p_min_tier;
    END IF;

    account_id := v_acc_id;
    tier := v_live_tier;
    RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.wutai_internal_assert_teacher_tier(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- 4. 公開下拉名單 RPC（絕對過濾 980000 與敏感欄位）
CREATE OR REPLACE FUNCTION public.wutai_teacher_list_public()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'accountId', account_id,
                'displayName', display_name,
                'tier', tier
            )
            ORDER BY account_id ASC
        ),
        '[]'::jsonb
    )
    FROM public.wutai_teacher_accounts
    WHERE account_id >= '980001'
      AND account_id <> '980000'
      AND tier <> 'disabled';
$$;

-- 5. 教師自行註冊個人帳號（流水號自 980002 起原子分配，預設 pending 無後台權限）
CREATE OR REPLACE FUNCTION public.wutai_teacher_register(
    p_display_name TEXT,
    p_password TEXT,
    p_pin4 TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_name TEXT := trim(COALESCE(p_display_name, ''));
    v_pw TEXT := trim(COALESCE(p_password, ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
    v_max_num INT;
    v_next_id TEXT;
BEGIN
    IF char_length(v_name) < 1 OR char_length(v_name) > 24 THEN
        RETURN jsonb_build_object('ok', false, 'error', '請輸入 1~24 字的教師稱呼');
    END IF;
    IF char_length(v_pw) < 4 THEN
        RETURN jsonb_build_object('ok', false, 'error', '個人密碼至少需 4 碼');
    END IF;
    IF v_pin <> '' AND v_pin !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', '換機密碼須為 4 位數字（可留空）');
    END IF;

    PERFORM pg_advisory_xact_lock(980002);

    SELECT COALESCE(MAX(account_id::INT), 980001)
    INTO v_max_num
    FROM public.wutai_teacher_accounts
    WHERE account_id ~ '^98\d{4}$' AND account_id >= '980002';

    IF v_max_num < 980001 THEN
        v_max_num := 980001;
    END IF;
    v_next_id := (v_max_num + 1)::TEXT;

    INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, pin_hash, tier)
    VALUES (
        v_next_id,
        v_name,
        extensions.crypt(v_pw, extensions.gen_salt('bf')),
        CASE WHEN v_pin <> '' THEN extensions.crypt(v_pin, extensions.gen_salt('bf')) ELSE NULL END,
        'pending'
    );

    RETURN jsonb_build_object(
        'ok', true,
        'accountId', v_next_id,
        'displayName', v_name,
        'tier', 'pending'
    );
END;
$$;

-- 6. 個人教師換機／跨裝置驗證密碼與選填 4 碼 PIN（僅限 980001+，不可驗證 980000）
CREATE OR REPLACE FUNCTION public.wutai_teacher_verify_account(
    p_account_id TEXT,
    p_password TEXT,
    p_pin4 TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_id TEXT := trim(COALESCE(p_account_id, ''));
    v_pw TEXT := trim(COALESCE(p_password, ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
    v_rec public.wutai_teacher_accounts%ROWTYPE;
BEGIN
    IF v_id = '980000' OR v_id !~ '^98\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', '無效教師帳號');
    END IF;

    SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = v_id;
    IF NOT FOUND OR v_rec.tier = 'disabled' THEN
        RETURN jsonb_build_object('ok', false, 'error', '查無此教師帳號');
    END IF;
    IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('ok', false, 'locked', true, 'error', '錯誤次數過多，請 15 分鐘後再試');
    END IF;
    IF v_rec.pass_hash = '__DELEGATE_PRIORI__' THEN
        RETURN jsonb_build_object('ok', true, 'accountId', v_rec.account_id, 'displayName', v_rec.display_name, 'tier', v_rec.tier);
    END IF;

    IF v_pw <> '' AND extensions.crypt(v_pw, v_rec.pass_hash) = v_rec.pass_hash THEN
        UPDATE public.wutai_teacher_accounts SET failed_attempts = 0, locked_until = NULL WHERE account_id = v_id;
        RETURN jsonb_build_object('ok', true, 'accountId', v_rec.account_id, 'displayName', v_rec.display_name, 'tier', v_rec.tier);
    END IF;

    IF v_pin <> '' AND v_rec.pin_hash IS NOT NULL AND extensions.crypt(v_pin, v_rec.pin_hash) = v_rec.pin_hash THEN
        UPDATE public.wutai_teacher_accounts SET failed_attempts = 0, locked_until = NULL WHERE account_id = v_id;
        RETURN jsonb_build_object('ok', true, 'accountId', v_rec.account_id, 'displayName', v_rec.display_name, 'tier', v_rec.tier);
    END IF;

    UPDATE public.wutai_teacher_accounts
    SET failed_attempts = CASE WHEN failed_attempts + 1 >= 5 THEN 0 ELSE failed_attempts + 1 END,
        locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN timezone('utc'::text, now()) + interval '15 minutes' ELSE NULL END
    WHERE account_id = v_id;

    RETURN jsonb_build_object('ok', false, 'error', '密碼或換機碼錯誤');
END;
$$;

-- 7. 統一教師／超級使用者登入 RPC（嚴格分流 p_gate，含原子 5 次失敗鎖定，指定個人帳號絕不回退 980001）
DROP FUNCTION IF EXISTS public.wutai_teacher_auth_login(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.wutai_teacher_auth_login(
    p_password TEXT,
    p_account_id TEXT DEFAULT NULL,
    p_gate TEXT DEFAULT 'teacher'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_pw TEXT := trim(COALESCE(p_password, ''));
    v_id TEXT := trim(COALESCE(p_account_id, ''));
    v_gate TEXT := CASE WHEN p_gate = 'superuser' THEN 'superuser' ELSE 'teacher' END;
    v_rec public.wutai_teacher_accounts%ROWTYPE;
    v_priori JSONB;
    v_token TEXT;
    v_token_hash TEXT;
    v_expires TIMESTAMPTZ := timezone('utc'::text, now()) + interval '12 hours';
BEGIN
    DELETE FROM public.wutai_teacher_sessions WHERE expires_at <= timezone('utc'::text, now());

    IF v_pw = '' THEN
        RETURN jsonb_build_object('authorized', false, 'error', '請輸入通行密碼');
    END IF;

    -- 分流 A：980000 專屬通道（僅檢驗 980000，含原子 5 次錯碼鎖定 15 分鐘，絕不委派 980001）
    IF v_gate = 'superuser' THEN
        SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = '980000';
        IF NOT FOUND OR v_rec.tier <> 'superuser' OR v_rec.pass_hash NOT LIKE '$2%' THEN
            RETURN jsonb_build_object('authorized', false, 'error', '980000 超級使用者尚未於 SQL Editor 完成初始化');
        END IF;
        IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > timezone('utc'::text, now()) THEN
            RETURN jsonb_build_object('authorized', false, 'locked', true, 'error', '嘗試次數過多，請 15 分鐘後再試');
        END IF;
        IF extensions.crypt(v_pw, v_rec.pass_hash) = v_rec.pass_hash THEN
            UPDATE public.wutai_teacher_accounts SET failed_attempts = 0, locked_until = NULL WHERE account_id = '980000';
            v_token := encode(extensions.gen_random_bytes(32), 'hex');
            v_token_hash := encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');
            INSERT INTO public.wutai_teacher_sessions (token_hash, account_id, tier, expires_at)
            VALUES (v_token_hash, '980000', 'superuser', v_expires);
            RETURN jsonb_build_object(
                'authorized', true,
                'accountId', '980000',
                'displayName', v_rec.display_name,
                'tier', 'superuser',
                'hasPin', (v_rec.pin_hash IS NOT NULL),
                'token', v_token,
                'expiresAt', v_expires
            );
        END IF;

        UPDATE public.wutai_teacher_accounts
        SET failed_attempts = CASE WHEN failed_attempts + 1 >= 5 THEN 0 ELSE failed_attempts + 1 END,
            locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN timezone('utc'::text, now()) + interval '15 minutes' ELSE NULL END
        WHERE account_id = '980000';
        RETURN jsonb_build_object('authorized', false, 'error', '980000 超級使用者密碼錯誤');
    END IF;

    -- 分流 B：指定個人教師帳號 (980002+) — 絕不回退 980001 PRIORI，含原子失敗鎖定
    IF v_id <> '' AND v_id <> '980001' THEN
        IF v_id = '980000' OR v_id !~ '^98\d{4}$' THEN
            RETURN jsonb_build_object('authorized', false, 'error', '無效教師帳號');
        END IF;

        SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = v_id;
        IF NOT FOUND OR v_rec.tier = 'disabled' THEN
            RETURN jsonb_build_object('authorized', false, 'error', '查無此教師帳號或已停權');
        END IF;
        IF v_rec.tier = 'pending' THEN
            RETURN jsonb_build_object('authorized', false, 'error', '此個人教師帳號尚待超級使用者核可開通');
        END IF;
        IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > timezone('utc'::text, now()) THEN
            RETURN jsonb_build_object('authorized', false, 'locked', true, 'error', '嘗試次數過多，請 15 分鐘後再試');
        END IF;
        IF v_rec.pass_hash LIKE '$2%' AND extensions.crypt(v_pw, v_rec.pass_hash) = v_rec.pass_hash THEN
            UPDATE public.wutai_teacher_accounts SET failed_attempts = 0, locked_until = NULL WHERE account_id = v_id;
            v_token := encode(extensions.gen_random_bytes(32), 'hex');
            v_token_hash := encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');
            INSERT INTO public.wutai_teacher_sessions (token_hash, account_id, tier, expires_at)
            VALUES (v_token_hash, v_rec.account_id, v_rec.tier, v_expires);
            RETURN jsonb_build_object(
                'authorized', true,
                'accountId', v_rec.account_id,
                'displayName', v_rec.display_name,
                'tier', v_rec.tier,
                'token', v_token,
                'expiresAt', v_expires
            );
        END IF;

        UPDATE public.wutai_teacher_accounts
        SET failed_attempts = CASE WHEN failed_attempts + 1 >= 5 THEN 0 ELSE failed_attempts + 1 END,
            locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN timezone('utc'::text, now()) + interval '15 minutes' ELSE NULL END
        WHERE account_id = v_id;
        RETURN jsonb_build_object('authorized', false, 'error', '個人教師密碼錯誤');
    END IF;

    -- 分流 C：980001 共用教師（檢驗帳號未停權與未鎖定後，委派現有 PRIORI 教師密碼驗證）
    SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = '980001';
    IF NOT FOUND OR v_rec.tier IN ('disabled', 'pending') THEN
        RETURN jsonb_build_object('authorized', false, 'error', '共用教師帳號目前已停用或暫停權限');
    END IF;
    IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('authorized', false, 'locked', true, 'error', '嘗試次數過多，請 15 分鐘後再試');
    END IF;

    v_priori := public.priori_teacher_login(v_pw);
    IF COALESCE((v_priori->>'authorized')::BOOLEAN, FALSE) THEN
        UPDATE public.wutai_teacher_accounts SET failed_attempts = 0, locked_until = NULL WHERE account_id = '980001';
        v_token := encode(extensions.gen_random_bytes(32), 'hex');
        v_token_hash := encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');
        INSERT INTO public.wutai_teacher_sessions (token_hash, account_id, tier, expires_at)
        VALUES (v_token_hash, '980001', v_rec.tier, v_expires);

        RETURN jsonb_build_object(
            'authorized', true,
            'accountId', '980001',
            'displayName', COALESCE(v_priori->>'display_name', v_rec.display_name, '共用教師'),
            'tier', v_rec.tier,
            'prioriSession', v_priori,
            'token', v_token,
            'expiresAt', v_expires
        );
    END IF;

    UPDATE public.wutai_teacher_accounts
    SET failed_attempts = CASE WHEN failed_attempts + 1 >= 5 THEN 0 ELSE failed_attempts + 1 END,
        locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN timezone('utc'::text, now()) + interval '15 minutes' ELSE NULL END
    WHERE account_id = '980001';

    RETURN jsonb_build_object('authorized', false, 'error', '密碼錯誤，請重新輸入');
END;
$$;

-- 8. 輕量會話驗證 RPC（供 Worker DO 為 980002+ 個人教師換發 3D 教室 WebSocket 權杖）
CREATE OR REPLACE FUNCTION public.wutai_teacher_check_session(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'basic');
    RETURN jsonb_build_object('valid', true, 'accountId', v_caller.account_id, 'tier', v_caller.tier);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('valid', false);
END;
$$;

-- 9. 超級使用者 (980000) 專屬：查詢清單、審核升降停權（即時撤銷該帳號所有舊會話）與變更自身密鑰
CREATE OR REPLACE FUNCTION public.wutai_teacher_admin_list(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'superuser');

    RETURN jsonb_build_object(
        'ok', true,
        'accounts', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'accountId', account_id,
                'displayName', display_name,
                'tier', tier,
                'hasPin', (pin_hash IS NOT NULL),
                'createdAt', created_at
            ) ORDER BY account_id ASC), '[]'::jsonb)
            FROM public.wutai_teacher_accounts
            WHERE account_id >= '980001'
        )
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_admin_set_tier(
    p_token TEXT,
    p_target_id TEXT,
    p_tier TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'superuser');

    IF p_target_id = '980000' OR p_tier NOT IN ('pending', 'basic', 'advanced', 'disabled') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid target or tier');
    END IF;

    UPDATE public.wutai_teacher_accounts
    SET tier = p_tier, updated_at = timezone('utc'::text, now())
    WHERE account_id = p_target_id;

    -- 權限變更或停權時，立即撤銷該帳號所有已發放會話
    DELETE FROM public.wutai_teacher_sessions WHERE account_id = p_target_id;

    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_setup_superuser(
    p_token TEXT,
    p_new_password TEXT,
    p_pin4 TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_th TEXT := encode(extensions.digest(convert_to(COALESCE(p_token, ''), 'UTF8'), 'sha256'), 'hex');
    v_caller RECORD;
    v_pw TEXT := trim(COALESCE(p_new_password, ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
BEGIN
    IF char_length(v_pw) < 6 THEN
        RETURN jsonb_build_object('ok', false, 'error', '超級使用者密碼至少需 6 碼');
    END IF;
    IF v_pin <> '' AND v_pin !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', '換機密碼須為 4 位數字（可留空）');
    END IF;

    -- 嚴格要求現有有效 980000 超級使用者本人會話，絕不允許一般教師或未授權者建立或覆寫 980000
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'superuser');

    UPDATE public.wutai_teacher_accounts
    SET pass_hash = extensions.crypt(v_pw, extensions.gen_salt('bf')),
        pin_hash = CASE WHEN v_pin <> '' THEN extensions.crypt(v_pin, extensions.gen_salt('bf')) ELSE pin_hash END,
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = timezone('utc'::text, now())
    WHERE account_id = '980000' AND tier = 'superuser';

    -- 變更最高管理密碼後，立即撤銷所有其他裝置之舊 980000 會話
    DELETE FROM public.wutai_teacher_sessions
    WHERE account_id = '980000' AND token_hash <> v_th;

    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', '僅超級使用者本人可變更 980000 密碼與換機 PIN');
END;
$$;

-- ============================================================
-- 10. 資料庫端強制題庫與排行榜管理寫入權限（落實 basic 唯讀，僅 advanced / superuser 可異動）
-- ============================================================
DROP POLICY IF EXISTS "Allow public insert words" ON public.words;
DROP POLICY IF EXISTS "Allow public update words" ON public.words;
DROP POLICY IF EXISTS "Allow public delete words" ON public.words;
DROP POLICY IF EXISTS "Allow public delete leaderboard" ON public.leaderboard;

CREATE OR REPLACE FUNCTION public.wutai_teacher_insert_words(
    p_token TEXT,
    p_words JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_inserted INT := 0;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    IF p_words IS NULL OR jsonb_typeof(p_words) <> 'array' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid words payload');
    END IF;

    INSERT INTO public.words (author, book, lesson, en, zh, cloze)
    SELECT
        COALESCE(NULLIF(trim(item->>'author'), ''), 'Official'),
        COALESCE(NULLIF(trim(item->>'book'), ''), '1'),
        COALESCE(NULLIF(trim(item->>'lesson'), ''), '1'),
        lower(trim(item->>'en')),
        trim(item->>'zh'),
        COALESCE(item->>'cloze', '')
    FROM jsonb_array_elements(p_words) AS item
    WHERE trim(COALESCE(item->>'en', '')) <> ''
      AND trim(COALESCE(item->>'zh', '')) <> '';

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    RETURN jsonb_build_object('ok', true, 'inserted', v_inserted);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_delete_word(
    p_token TEXT,
    p_word_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    DELETE FROM public.words WHERE id = p_word_id;
    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_delete_leaderboard_entry(
    p_token TEXT,
    p_entry_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    DELETE FROM public.leaderboard WHERE id = p_entry_id;
    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_clear_abnormal_scores(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    DELETE FROM public.leaderboard WHERE score > 100000 OR score < 0;
    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_reset_week_scores(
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
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    DELETE FROM public.leaderboard WHERE week = p_week;
    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.wutai_teacher_list_public() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_list_public() TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_register(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_register(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_verify_account(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_verify_account(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_auth_login(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_auth_login(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_check_session(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_check_session(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_admin_list(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_admin_list(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_admin_set_tier(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_admin_set_tier(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_setup_superuser(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_setup_superuser(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_insert_words(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_insert_words(TEXT, JSONB) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_delete_word(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_delete_word(TEXT, UUID) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_delete_leaderboard_entry(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_delete_leaderboard_entry(TEXT, UUID) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_clear_abnormal_scores(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_clear_abnormal_scores(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_reset_week_scores(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_reset_week_scores(TEXT, INT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
