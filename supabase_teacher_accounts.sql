-- ============================================================
-- 霧臺國小 英語學習宇宙 - 教師分級帳號、隱藏超級使用者與資料庫強制權限腳本
-- 請於 Supabase Dashboard -> SQL Editor 貼上執行（支援重複冪等執行）
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 禁止低權限角色於 public schema 建立可能造成名稱陰影之物件
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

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

-- 2. 伺服器簽發教師／超級使用者會話表（12 小時有效，權限異動／停權／改密立即撤銷）
CREATE TABLE IF NOT EXISTS public.wutai_teacher_sessions (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES public.wutai_teacher_accounts(account_id) ON DELETE CASCADE,
    tier TEXT NOT NULL CHECK (tier IN ('basic', 'advanced', 'superuser')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2b. 裝置寫入秘密雜湊綁定表（防止公開 leaderboard 之 device_id 遭跨機冒用覆寫）
CREATE TABLE IF NOT EXISTS public.wutai_device_bindings (
    device_id TEXT PRIMARY KEY,
    secret_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2c. 3D 課堂限時任務永久領獎帳本與金幣購買帳本（僅 service_role 透過 Worker 寫入）
CREATE TABLE IF NOT EXISTS public.wutai_town_quest_claims (
    quest_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    bonus_points INT NOT NULL DEFAULT 5,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (quest_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.wutai_quest_coin_purchases (
    quest_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    op_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    cost INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (quest_id, student_id)
);

REVOKE ALL ON TABLE public.wutai_teacher_accounts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_teacher_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_device_bindings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_town_quest_claims FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_quest_coin_purchases FROM PUBLIC, anon, authenticated;
ALTER TABLE public.wutai_teacher_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_teacher_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_device_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_town_quest_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_quest_coin_purchases ENABLE ROW LEVEL SECURITY;

-- 預置 980001 共用教師帳號
INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, tier)
VALUES ('980001', '共用教師帳號', '__DELEGATE_PRIORI__', 'basic')
ON CONFLICT (account_id) DO NOTHING;

-- 安全清理舊版曾誤寫入公開表之 980000 資料列（若資料表尚未建立則略過不報 42P01）
DO $$
BEGIN
    IF to_regclass('public.student_profiles') IS NOT NULL THEN
        DELETE FROM public.student_profiles WHERE student_id = '980000';
    END IF;
    IF to_regclass('public.leaderboard') IS NOT NULL THEN
        DELETE FROM public.leaderboard WHERE mode = 'profile-sync' AND book = '980000';
    END IF;
END $$;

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

-- 5. 教師自行註冊個人帳號（流水號自 980002 起原子分配，預設 pending）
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

-- 6. 個人教師換機／跨裝置驗證（FOR UPDATE 序列鎖定，僅限 980001+，不可驗證 980000）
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

    SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = v_id FOR UPDATE;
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

-- 7. 統一教師／超級使用者登入 RPC（FOR UPDATE 並發序列化＋嚴格分流 p_gate，並撤銷舊 priori_teacher_login 直接匿名存取）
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

    IF v_gate = 'superuser' THEN
        SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = '980000' FOR UPDATE;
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

    IF v_id <> '' AND v_id <> '980001' THEN
        IF v_id = '980000' OR v_id !~ '^98\d{4}$' THEN
            RETURN jsonb_build_object('authorized', false, 'error', '無效教師帳號');
        END IF;

        SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = v_id FOR UPDATE;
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

    SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = '980001' FOR UPDATE;
    IF NOT FOUND OR v_rec.tier IN ('disabled', 'pending') THEN
        RETURN jsonb_build_object('authorized', false, 'error', '共用教師帳號目前已停用或暫停權限');
    END IF;
    IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('authorized', false, 'locked', true, 'error', '嘗試次數過多，請 15 分鐘後再試');
    END IF;

    IF to_regprocedure('public.priori_teacher_login(text)') IS NOT NULL THEN
        v_priori := public.priori_teacher_login(v_pw);
    ELSE
        v_priori := jsonb_build_object('authorized', false);
    END IF;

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

-- 撤銷舊 priori_teacher_login 直接公開呼叫權限，統一受 980001 停權與 5 次鎖定管制
DO $$
BEGIN
    IF to_regprocedure('public.priori_teacher_login(text)') IS NOT NULL THEN
        REVOKE ALL ON FUNCTION public.priori_teacher_login(TEXT) FROM PUBLIC, anon, authenticated;
    END IF;
END $$;

-- 8. 輕量會話驗證 RPC（供 Worker DO 換發權杖與每次即時管理操作檢核）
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

-- 9. 超級使用者 (980000) 專屬管理（980001 停權時同步撤銷 PRIORI 會話）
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

    DELETE FROM public.wutai_teacher_sessions WHERE account_id = p_target_id;
    IF p_target_id = '980001' AND p_tier IN ('disabled', 'pending') AND to_regclass('public.priori_teacher_sessions') IS NOT NULL THEN
        DELETE FROM public.priori_teacher_sessions;
    END IF;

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

    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'superuser');

    UPDATE public.wutai_teacher_accounts
    SET pass_hash = extensions.crypt(v_pw, extensions.gen_salt('bf')),
        pin_hash = CASE WHEN v_pin <> '' THEN extensions.crypt(v_pin, extensions.gen_salt('bf')) ELSE pin_hash END,
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = timezone('utc'::text, now())
    WHERE account_id = '980000' AND tier = 'superuser';

    DELETE FROM public.wutai_teacher_sessions
    WHERE account_id = '980000' AND token_hash <> v_th;

    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', '僅超級使用者本人可變更 980000 密碼與換機 PIN');
END;
$$;

-- ============================================================
-- 10. 全面關閉 words / leaderboard / student_profiles 公開寫入政策
-- ============================================================
DROP POLICY IF EXISTS "Allow public insert words" ON public.words;
DROP POLICY IF EXISTS "Allow public update words" ON public.words;
DROP POLICY IF EXISTS "Allow public delete words" ON public.words;
DROP POLICY IF EXISTS "Allow public insert leaderboard" ON public.leaderboard;
DROP POLICY IF EXISTS "Allow public update leaderboard" ON public.leaderboard;
DROP POLICY IF EXISTS "Allow public delete leaderboard" ON public.leaderboard;

DO $$
BEGIN
    IF to_regclass('public.student_profiles') IS NOT NULL THEN
        ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Allow all insert on student_profiles" ON public.student_profiles;
        DROP POLICY IF EXISTS "Allow all update on student_profiles" ON public.student_profiles;
        DROP POLICY IF EXISTS "Allow all delete on student_profiles" ON public.student_profiles;
    END IF;
END $$;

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
    DELETE FROM public.leaderboard
    WHERE id = p_entry_id
      AND mode NOT IN ('profile-sync', 'exam-audit-note', 'exam-student-report', 'priori-record', 'priori-roster');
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
    DELETE FROM public.leaderboard
    WHERE (score > 100000 OR score < 0)
      AND mode NOT IN ('profile-sync', 'exam-audit-note', 'exam-student-report', 'priori-record', 'priori-roster');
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
    DELETE FROM public.leaderboard
    WHERE week = p_week
      AND mode NOT IN ('profile-sync', 'exam-audit-note', 'exam-student-report', 'priori-record', 'priori-roster');
    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 受裝置密鑰綁定與單調較佳成績保護之排行榜寫入 RPC（禁止跨機冒用 device_id 或向下覆寫高分）
DROP FUNCTION IF EXISTS public.wutai_upsert_leaderboard_entry(TEXT, TEXT, TEXT, TEXT, INT, INT, INT);
CREATE OR REPLACE FUNCTION public.wutai_upsert_leaderboard_entry(
    p_device_id TEXT,
    p_device_secret TEXT,
    p_name TEXT,
    p_mode TEXT,
    p_book TEXT,
    p_score INT,
    p_time INT,
    p_week INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_dev TEXT := left(trim(COALESCE(p_device_id, '')), 64);
    v_sec TEXT := trim(COALESCE(p_device_secret, ''));
    v_sec_hash TEXT;
    v_bound_hash TEXT;
    v_name TEXT := left(trim(COALESCE(p_name, '')), 20);
    v_mode TEXT := trim(COALESCE(p_mode, ''));
    v_book TEXT := trim(COALESCE(p_book, 'abc'));
    v_id UUID;
    v_old_score INT;
    v_old_time INT;
    v_is_better BOOLEAN := FALSE;
BEGIN
    IF v_dev = '' OR char_length(v_sec) < 24 OR v_name = '' OR v_mode = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid params');
    END IF;
    IF v_mode IN ('priori-record', 'priori-roster', 'profile-sync', 'exam-audit-note', 'exam-student-report') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Reserved mode');
    END IF;
    IF p_score < 0 OR p_score > 100000 OR p_time < 0 OR p_time > 7200 OR p_week < 0 OR p_week > 53 THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Out of range');
    END IF;

    v_sec_hash := encode(extensions.digest(convert_to(v_sec, 'UTF8'), 'sha256'), 'hex');
    SELECT secret_hash INTO v_bound_hash FROM public.wutai_device_bindings WHERE device_id = v_dev FOR UPDATE;
    IF FOUND THEN
        IF v_bound_hash <> v_sec_hash THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Device ownership mismatch');
        END IF;
    ELSE
        IF EXISTS (SELECT 1 FROM public.leaderboard WHERE device_id = v_dev LIMIT 1) THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Legacy device_id is read-only');
        END IF;
        INSERT INTO public.wutai_device_bindings (device_id, secret_hash) VALUES (v_dev, v_sec_hash);
    END IF;

    SELECT id, score, time INTO v_id, v_old_score, v_old_time
    FROM public.leaderboard
    WHERE device_id = v_dev
      AND name = v_name
      AND week = p_week
      AND mode = v_mode
      AND book = v_book
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        IF v_mode IN ('spotter', 'escape') THEN
            v_is_better := p_time > 0 AND (
                v_old_time <= 1 OR p_time < v_old_time OR (p_time = v_old_time AND p_score > v_old_score)
            );
        ELSIF v_mode = 'mcq-accurate' THEN
            v_is_better := p_time >= COALESCE(v_old_time, 0);
        ELSE
            v_is_better := p_score > COALESCE(v_old_score, 0) OR (
                p_score = COALESCE(v_old_score, 0) AND (COALESCE(v_old_time, 0) = 0 OR p_time < v_old_time)
            );
        END IF;

        IF v_is_better THEN
            UPDATE public.leaderboard
            SET score = p_score, time = p_time, created_at = timezone('utc'::text, now())
            WHERE id = v_id;
        END IF;
    ELSE
        INSERT INTO public.leaderboard (device_id, name, mode, book, score, time, week)
        VALUES (v_dev, v_name, v_mode, v_book, p_score, p_time, p_week);
    END IF;

    RETURN jsonb_build_object('ok', true);
END;
$$;

-- 伺服端可信來源同步備份 RPC：僅讀取 student_profiles 真實列，絕不採信客戶端傳入之金幣或中繼資料
DROP FUNCTION IF EXISTS public.wutai_sync_student_profile_backup(TEXT, TEXT, INT, INT, TEXT, INT);
CREATE OR REPLACE FUNCTION public.wutai_sync_student_profile_backup(
    p_student_id TEXT,
    p_week INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_sp_nick TEXT;
    v_sp_coins INT;
    v_sp_pts INT;
    v_sp_inv JSONB;
    v_sp_dq JSONB;
    v_sp_sem TEXT;
    v_sp_hist JSONB;
    v_meta TEXT;
    v_id UUID;
    v_old_coins INT;
    v_old_pts INT;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' THEN
        RETURN jsonb_build_object('ok', false);
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    SELECT nickname, coins, quest_points, inventory, daily_quest, semester_id, semester_history
    INTO v_sp_nick, v_sp_coins, v_sp_pts, v_sp_inv, v_sp_dq, v_sp_sem, v_sp_hist
    FROM public.student_profiles
    WHERE student_id = v_sid
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false);
    END IF;

    v_sp_coins := GREATEST(0, LEAST(COALESCE(v_sp_coins, 0), 100000));
    v_sp_pts := GREATEST(0, LEAST(COALESCE(v_sp_pts, 0), 7200));
    v_meta := jsonb_build_object(
        'v', 1,
        'inv', COALESCE(v_sp_inv, '[]'::jsonb),
        'dq', COALESCE(v_sp_dq, '{}'::jsonb),
        'sem', COALESCE(v_sp_sem, ''),
        'hist', COALESCE(v_sp_hist, '[]'::jsonb)
    )::TEXT;

    SELECT id, score, time INTO v_id, v_old_coins, v_old_pts
    FROM public.leaderboard
    WHERE mode = 'profile-sync' AND book = v_sid
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        UPDATE public.leaderboard
        SET name = left(COALESCE(NULLIF(trim(v_sp_nick), ''), '好學生'), 20),
            score = GREATEST(COALESCE(v_old_coins, 0), v_sp_coins),
            time = GREATEST(COALESCE(v_old_pts, 0), v_sp_pts),
            device_id = v_meta,
            created_at = timezone('utc'::text, now())
        WHERE id = v_id;
    ELSE
        INSERT INTO public.leaderboard (device_id, name, mode, book, score, time, week)
        VALUES (v_meta, left(COALESCE(NULLIF(trim(v_sp_nick), ''), '好學生'), 20), 'profile-sync', v_sid, v_sp_coins, v_sp_pts, LEAST(53, GREATEST(0, COALESCE(p_week, 1))));
    END IF;

    RETURN jsonb_build_object('ok', true);
END;
$$;

-- 伺服端專用 3D 任務金幣扣款驗證 RPC（僅 Worker service_role 可呼叫）
CREATE OR REPLACE FUNCTION public.wutai_spend_quest_coins(
    p_student_id TEXT,
    p_quest_id TEXT,
    p_op_id TEXT,
    p_item_id TEXT,
    p_cost INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_qid TEXT := trim(COALESCE(p_quest_id, ''));
    v_op TEXT := trim(COALESCE(p_op_id, ''));
    v_item TEXT := trim(COALESCE(p_item_id, ''));
    v_cost INT := GREATEST(1, LEAST(COALESCE(p_cost, 1), 200));
    v_sp RECORD;
    v_existing RECORD;
    v_new_inv JSONB;
    v_new_coins INT;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' OR v_qid = '' OR v_op = '' OR v_item = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid params');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    SELECT * INTO v_sp FROM public.student_profiles WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Profile not found');
    END IF;

    SELECT quest_id, student_id, op_id INTO v_existing
    FROM public.wutai_quest_coin_purchases
    WHERE quest_id = v_qid AND student_id = v_sid
    FOR UPDATE;

    IF FOUND THEN
        IF v_existing.op_id = v_op THEN
            RETURN jsonb_build_object('ok', true, 'alreadyPaid', true, 'coins', v_sp.coins, 'profile', row_to_json(v_sp)::jsonb);
        END IF;
        RETURN jsonb_build_object('ok', false, 'error', 'Already purchased for quest');
    END IF;

    IF COALESCE(v_sp.coins, 0) < v_cost THEN
        RETURN jsonb_build_object('ok', false, 'error', 'insufficient_coins', 'coins', COALESCE(v_sp.coins, 0));
    END IF;

    v_new_coins := v_sp.coins - v_cost;
    v_new_inv := COALESCE(v_sp.inventory, '[]'::jsonb);
    IF jsonb_typeof(v_new_inv) <> 'array' THEN
        v_new_inv := '[]'::jsonb;
    END IF;
    v_new_inv := v_new_inv || jsonb_build_array(
        jsonb_build_object(
            'id', v_item,
            'questId', v_qid,
            'purchasedAt', timezone('utc'::text, now())
        )
    );

    INSERT INTO public.wutai_quest_coin_purchases (quest_id, student_id, op_id, item_id, cost)
    VALUES (v_qid, v_sid, v_op, v_item, v_cost);

    UPDATE public.student_profiles
    SET coins = v_new_coins,
        inventory = v_new_inv,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid
    RETURNING * INTO v_sp;

    RETURN jsonb_build_object('ok', true, 'alreadyPaid', false, 'coins', v_new_coins, 'profile', row_to_json(v_sp)::jsonb);
END;
$$;

-- 伺服端專用 3D 課堂任務原子領獎 RPC（永久 ledger + FOR UPDATE + +積分 + 扣物；禁止 anon/authenticated 直接呼叫）
CREATE OR REPLACE FUNCTION public.wutai_claim_town_quest_reward(
    p_student_id TEXT,
    p_quest_id TEXT,
    p_bonus_points INT DEFAULT 5,
    p_payment_method TEXT DEFAULT 'allowance'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_qid TEXT := trim(COALESCE(p_quest_id, ''));
    v_pts INT := GREATEST(1, LEAST(COALESCE(p_bonus_points, 5), 20));
    v_pay TEXT := CASE WHEN p_payment_method = 'allowance' THEN 'allowance' ELSE 'coins' END;
    v_dq JSONB;
    v_claimed JSONB;
    v_inv JSONB;
    v_new_inv JSONB := '[]'::jsonb;
    v_removed BOOLEAN := FALSE;
    v_elem JSONB;
    v_new_pts INT;
    v_sp RECORD;
    v_claim_inserted BOOLEAN := FALSE;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' OR v_qid = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid params');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    SELECT * INTO v_sp FROM public.student_profiles WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Profile not found');
    END IF;

    INSERT INTO public.wutai_town_quest_claims (quest_id, student_id, payment_method, bonus_points)
    VALUES (v_qid, v_sid, v_pay, v_pts)
    ON CONFLICT (quest_id, student_id) DO NOTHING
    RETURNING TRUE INTO v_claim_inserted;

    IF NOT COALESCE(v_claim_inserted, FALSE) THEN
        RETURN jsonb_build_object('ok', true, 'awarded', false, 'alreadyClaimed', true, 'questPoints', v_sp.quest_points, 'profile', row_to_json(v_sp)::jsonb);
    END IF;

    v_dq := COALESCE(v_sp.daily_quest, '{}'::jsonb);
    v_claimed := COALESCE(v_dq->'_claimed_quests', '[]'::jsonb);
    IF jsonb_typeof(v_claimed) <> 'array' THEN
        v_claimed := '[]'::jsonb;
    END IF;

    IF NOT (v_claimed @> jsonb_build_array(v_qid)) THEN
        SELECT COALESCE(jsonb_agg(sub.val), '[]'::jsonb)
        INTO v_claimed
        FROM (
            SELECT val FROM jsonb_array_elements(v_claimed || jsonb_build_array(v_qid)) WITH ORDINALITY AS t(val, ord)
            ORDER BY ord DESC
            LIMIT 40
        ) sub;
        v_dq := jsonb_set(v_dq, '{_claimed_quests}', v_claimed, true);
    END IF;

    v_inv := COALESCE(v_sp.inventory, '[]'::jsonb);
    IF jsonb_typeof(v_inv) <> 'array' THEN
        v_inv := '[]'::jsonb;
    END IF;

    IF v_pay <> 'allowance' THEN
        FOR v_elem IN SELECT val FROM jsonb_array_elements(v_inv) AS t(val) LOOP
            IF NOT v_removed AND COALESCE(v_elem->>'questId', '') = v_qid THEN
                v_removed := TRUE;
            ELSE
                v_new_inv := v_new_inv || jsonb_build_array(v_elem);
            END IF;
        END LOOP;
    ELSE
        v_new_inv := v_inv;
    END IF;

    v_new_pts := COALESCE(v_sp.quest_points, 0) + v_pts;

    UPDATE public.student_profiles
    SET quest_points = v_new_pts,
        inventory = v_new_inv,
        daily_quest = v_dq,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid
    RETURNING * INTO v_sp;

    RETURN jsonb_build_object('ok', true, 'awarded', true, 'questPoints', v_new_pts, 'profile', row_to_json(v_sp)::jsonb);
END;
$$;

-- 受控學生漫遊檔案儲存 RPC（取代開放式 student_profiles INSERT/UPDATE RLS；保留伺服器 _claimed_quests 與 _transfer_meta）
CREATE OR REPLACE FUNCTION public.wutai_save_student_profile(p_profile JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_profile->>'student_id', ''));
    v_sp RECORD;
    v_sync RECORD;
    v_grade TEXT := left(COALESCE(NULLIF(trim(p_profile->>'grade'), ''), substr(v_sid, 1, 2)), 4);
    v_class TEXT := left(COALESCE(NULLIF(trim(p_profile->>'class'), ''), substr(v_sid, 3, 2)), 4);
    v_seat TEXT := left(COALESCE(NULLIF(trim(p_profile->>'seat'), ''), substr(v_sid, 5, 2)), 4);
    v_nick TEXT := left(COALESCE(NULLIF(trim(p_profile->>'nickname'), ''), '好學生'), 24);
    v_req_coins INT := GREATEST(0, LEAST(COALESCE((p_profile->>'coins')::INT, 0), 100000));
    v_req_pts INT := GREATEST(0, LEAST(COALESCE((p_profile->>'quest_points')::INT, 0), 7200));
    v_inv JSONB := CASE WHEN jsonb_typeof(p_profile->'inventory') = 'array' THEN p_profile->'inventory' ELSE '[]'::jsonb END;
    v_dq JSONB := CASE WHEN jsonb_typeof(p_profile->'daily_quest') = 'object' THEN p_profile->'daily_quest' ELSE '{}'::jsonb END;
    v_sem TEXT := left(COALESCE(NULLIF(trim(p_profile->>'semester_id'), ''), '115-1'), 16);
    v_hist JSONB := CASE WHEN jsonb_typeof(p_profile->'semester_history') = 'array' THEN p_profile->'semester_history' ELSE '[]'::jsonb END;
    v_sync_coins INT := 0;
    v_sync_pts INT := 0;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    SELECT * INTO v_sp FROM public.student_profiles WHERE student_id = v_sid FOR UPDATE;
    IF FOUND THEN
        IF COALESCE((v_sp.daily_quest->'_transfer_meta'->>'archived')::boolean, false) THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Profile archived');
        END IF;

        IF v_sp.daily_quest ? '_claimed_quests' THEN
            v_dq := jsonb_set(v_dq, '{_claimed_quests}', v_sp.daily_quest->'_claimed_quests', true);
        ELSE
            v_dq := v_dq - '_claimed_quests';
        END IF;
        IF v_sp.daily_quest ? '_transfer_meta' THEN
            v_dq := jsonb_set(v_dq, '{_transfer_meta}', v_sp.daily_quest->'_transfer_meta', true);
        END IF;

        UPDATE public.student_profiles
        SET nickname = v_nick,
            coins = GREATEST(0, LEAST(v_req_coins, COALESCE(v_sp.coins, 0) + 50, 100000)),
            quest_points = GREATEST(COALESCE(v_sp.quest_points, 0), LEAST(v_req_pts, COALESCE(v_sp.quest_points, 0) + 10, 7200)),
            semester_id = v_sem,
            semester_history = v_hist,
            inventory = v_inv,
            daily_quest = v_dq,
            updated_at = timezone('utc'::text, now())
        WHERE student_id = v_sid
        RETURNING * INTO v_sp;
    ELSE
        SELECT score, time INTO v_sync
        FROM public.leaderboard
        WHERE mode = 'profile-sync' AND book = v_sid
        ORDER BY created_at DESC
        LIMIT 1;
        IF FOUND THEN
            v_sync_coins := GREATEST(0, LEAST(COALESCE(v_sync.score, 0), 100000));
            v_sync_pts := GREATEST(0, LEAST(COALESCE(v_sync.time, 0), 7200));
        END IF;
        v_dq := v_dq - '_claimed_quests';

        INSERT INTO public.student_profiles (
            student_id, grade, class, seat, nickname, coins, quest_points, semester_id, semester_history, inventory, daily_quest, updated_at
        )
        VALUES (
            v_sid, v_grade, v_class, v_seat, v_nick,
            GREATEST(v_sync_coins, LEAST(v_req_coins, 25)),
            GREATEST(v_sync_pts, LEAST(v_req_pts, 5)),
            v_sem, v_hist, v_inv, v_dq, timezone('utc'::text, now())
        )
        RETURNING * INTO v_sp;
    END IF;

    RETURN jsonb_build_object('ok', true, 'profile', row_to_json(v_sp)::jsonb);
END;
$$;

-- 進階教師專用學生升班／座號移轉 RPC
CREATE OR REPLACE FUNCTION public.wutai_teacher_upsert_student_profile(
    p_token TEXT,
    p_profile JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_sid TEXT := trim(COALESCE(p_profile->>'student_id', ''));
    v_sp RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    INSERT INTO public.student_profiles (
        student_id, grade, class, seat, nickname, coins, quest_points, semester_id, semester_history, inventory, daily_quest, updated_at
    )
    VALUES (
        v_sid,
        left(COALESCE(NULLIF(trim(p_profile->>'grade'), ''), substr(v_sid, 1, 2)), 4),
        left(COALESCE(NULLIF(trim(p_profile->>'class'), ''), substr(v_sid, 3, 2)), 4),
        left(COALESCE(NULLIF(trim(p_profile->>'seat'), ''), substr(v_sid, 5, 2)), 4),
        left(COALESCE(NULLIF(trim(p_profile->>'nickname'), ''), '好學生'), 24),
        GREATEST(0, LEAST(COALESCE((p_profile->>'coins')::INT, 0), 100000)),
        GREATEST(0, LEAST(COALESCE((p_profile->>'quest_points')::INT, 0), 7200)),
        left(COALESCE(NULLIF(trim(p_profile->>'semester_id'), ''), '115-1'), 16),
        CASE WHEN jsonb_typeof(p_profile->'semester_history') = 'array' THEN p_profile->'semester_history' ELSE '[]'::jsonb END,
        CASE WHEN jsonb_typeof(p_profile->'inventory') = 'array' THEN p_profile->'inventory' ELSE '[]'::jsonb END,
        CASE WHEN jsonb_typeof(p_profile->'daily_quest') = 'object' THEN p_profile->'daily_quest' ELSE '{}'::jsonb END,
        timezone('utc'::text, now())
    )
    ON CONFLICT (student_id) DO UPDATE SET
        grade = EXCLUDED.grade,
        class = EXCLUDED.class,
        seat = EXCLUDED.seat,
        nickname = EXCLUDED.nickname,
        coins = EXCLUDED.coins,
        quest_points = EXCLUDED.quest_points,
        semester_id = EXCLUDED.semester_id,
        semester_history = EXCLUDED.semester_history,
        inventory = EXCLUDED.inventory,
        daily_quest = EXCLUDED.daily_quest,
        updated_at = timezone('utc'::text, now())
    RETURNING * INTO v_sp;

    RETURN jsonb_build_object('ok', true, 'profile', row_to_json(v_sp)::jsonb);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 學生 4 碼 PIN 自助換機／跨年段繼承原子 RPC（PostgreSQL 端直接核對 _transfer_pin）
CREATE OR REPLACE FUNCTION public.wutai_self_transfer_student_profile(
    p_source_id TEXT,
    p_pin4 TEXT,
    p_target_profile JSONB,
    p_archived_source JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_src_id TEXT := trim(COALESCE(p_source_id, ''));
    v_tgt_id TEXT := trim(COALESCE(p_target_profile->>'student_id', ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
    v_src RECORD;
    v_tgt RECORD;
    v_tgt_coins INT := 0;
    v_tgt_pts INT := 0;
    v_tgt_inv JSONB := '[]'::jsonb;
BEGIN
    IF v_src_id !~ '^\d{6}$' OR v_tgt_id !~ '^\d{6}$' OR v_src_id = v_tgt_id
       OR v_src_id IN ('980000', '980001') OR v_tgt_id IN ('980000', '980001')
       OR v_pin !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid transfer parameters');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    SELECT * INTO v_src FROM public.student_profiles WHERE student_id = v_src_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Source profile not found');
    END IF;
    IF COALESCE((v_src.daily_quest->'_transfer_meta'->>'archived')::boolean, false) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Source profile already archived');
    END IF;
    IF COALESCE(v_src.daily_quest->>'_transfer_pin', '') <> v_pin THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Transfer PIN mismatch');
    END IF;

    SELECT * INTO v_tgt FROM public.student_profiles WHERE student_id = v_tgt_id FOR UPDATE;
    IF FOUND THEN
        v_tgt_coins := COALESCE(v_tgt.coins, 0);
        v_tgt_pts := COALESCE(v_tgt.quest_points, 0);
        v_tgt_inv := COALESCE(v_tgt.inventory, '[]'::jsonb);
    END IF;

    INSERT INTO public.student_profiles (
        student_id, grade, class, seat, nickname, coins, quest_points, semester_id, semester_history, inventory, daily_quest, updated_at
    )
    VALUES (
        v_tgt_id,
        left(COALESCE(NULLIF(trim(p_target_profile->>'grade'), ''), substr(v_tgt_id, 1, 2)), 4),
        left(COALESCE(NULLIF(trim(p_target_profile->>'class'), ''), substr(v_tgt_id, 3, 2)), 4),
        left(COALESCE(NULLIF(trim(p_target_profile->>'seat'), ''), substr(v_tgt_id, 5, 2)), 4),
        left(COALESCE(NULLIF(trim(p_target_profile->>'nickname'), ''), v_src.nickname), 24),
        GREATEST(0, COALESCE(v_src.coins, 0) + v_tgt_coins),
        GREATEST(0, COALESCE(v_src.quest_points, 0) + v_tgt_pts),
        left(COALESCE(NULLIF(trim(p_target_profile->>'semester_id'), ''), v_src.semester_id, '115-1'), 16),
        CASE WHEN jsonb_typeof(p_target_profile->'semester_history') = 'array' THEN p_target_profile->'semester_history' ELSE '[]'::jsonb END,
        COALESCE(v_src.inventory, '[]'::jsonb) || v_tgt_inv,
        CASE WHEN jsonb_typeof(p_target_profile->'daily_quest') = 'object' THEN p_target_profile->'daily_quest' ELSE '{}'::jsonb END,
        timezone('utc'::text, now())
    )
    ON CONFLICT (student_id) DO UPDATE SET
        nickname = EXCLUDED.nickname,
        coins = EXCLUDED.coins,
        quest_points = EXCLUDED.quest_points,
        semester_id = EXCLUDED.semester_id,
        semester_history = EXCLUDED.semester_history,
        inventory = EXCLUDED.inventory,
        daily_quest = EXCLUDED.daily_quest,
        updated_at = timezone('utc'::text, now())
    RETURNING * INTO v_tgt;

    UPDATE public.student_profiles
    SET coins = 0,
        quest_points = 0,
        inventory = '[]'::jsonb,
        daily_quest = CASE WHEN jsonb_typeof(p_archived_source->'daily_quest') = 'object' THEN p_archived_source->'daily_quest' ELSE jsonb_build_object('_transfer_meta', jsonb_build_object('archived', true, 'transferredTo', v_tgt_id)) END,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_src_id;

    RETURN jsonb_build_object('ok', true, 'targetProfile', row_to_json(v_tgt)::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_report_student_question(
    p_question_id TEXT,
    p_book TEXT,
    p_score INT,
    p_time INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_qid TEXT := left(trim(COALESCE(p_question_id, '')), 20);
    v_id UUID;
BEGIN
    IF v_qid = '' THEN
        RETURN jsonb_build_object('ok', false);
    END IF;
    SELECT id INTO v_id FROM public.leaderboard WHERE mode = 'exam-student-report' AND name = v_qid LIMIT 1 FOR UPDATE;
    IF FOUND THEN
        UPDATE public.leaderboard
        SET book = COALESCE(p_book, '{}'), score = GREATEST(0, COALESCE(p_score, 1)), time = GREATEST(0, COALESCE(p_time, 0)), created_at = timezone('utc'::text, now())
        WHERE id = v_id;
    ELSE
        INSERT INTO public.leaderboard (device_id, name, mode, book, score, time, week)
        VALUES ('student-report', v_qid, 'exam-student-report', COALESCE(p_book, '{}'), GREATEST(1, COALESCE(p_score, 1)), GREATEST(0, COALESCE(p_time, 0)), 0);
    END IF;
    RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_save_audit_note(
    p_token TEXT,
    p_question_id TEXT,
    p_book TEXT,
    p_score INT,
    p_time INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_qid TEXT := left(trim(COALESCE(p_question_id, '')), 20);
    v_id UUID;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    IF v_qid = '' THEN RETURN jsonb_build_object('ok', false); END IF;
    SELECT id INTO v_id FROM public.leaderboard WHERE mode = 'exam-audit-note' AND name = v_qid LIMIT 1 FOR UPDATE;
    IF FOUND THEN
        UPDATE public.leaderboard
        SET book = COALESCE(p_book, '{}'), score = COALESCE(p_score, 0), time = GREATEST(0, COALESCE(p_time, 0)), created_at = timezone('utc'::text, now())
        WHERE id = v_id;
    ELSE
        INSERT INTO public.leaderboard (device_id, name, mode, book, score, time, week)
        VALUES ('teacher-audit', v_qid, 'exam-audit-note', COALESCE(p_book, '{}'), COALESCE(p_score, 0), GREATEST(0, COALESCE(p_time, 0)), 0);
    END IF;
    RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_resolve_report(
    p_token TEXT,
    p_question_id TEXT,
    p_book TEXT,
    p_time INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_qid TEXT := left(trim(COALESCE(p_question_id, '')), 20);
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    UPDATE public.leaderboard
    SET book = COALESCE(p_book, '{}'), score = 0, time = GREATEST(0, COALESCE(p_time, 0)), created_at = timezone('utc'::text, now())
    WHERE mode = 'exam-student-report' AND name = v_qid;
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
REVOKE ALL ON FUNCTION public.wutai_upsert_leaderboard_entry(TEXT, TEXT, TEXT, TEXT, TEXT, INT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_upsert_leaderboard_entry(TEXT, TEXT, TEXT, TEXT, TEXT, INT, INT, INT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_sync_student_profile_backup(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_sync_student_profile_backup(TEXT, INT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_spend_quest_coins(TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_spend_quest_coins(TEXT, TEXT, TEXT, TEXT, INT) TO service_role;
REVOKE ALL ON FUNCTION public.wutai_claim_town_quest_reward(TEXT, TEXT, INT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_claim_town_quest_reward(TEXT, TEXT, INT, TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.wutai_save_student_profile(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_save_student_profile(JSONB) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_upsert_student_profile(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_upsert_student_profile(TEXT, JSONB) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_self_transfer_student_profile(TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_self_transfer_student_profile(TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_report_student_question(TEXT, TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_report_student_question(TEXT, TEXT, INT, INT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_save_audit_note(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_save_audit_note(TEXT, TEXT, TEXT, INT, INT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_resolve_report(TEXT, TEXT, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_resolve_report(TEXT, TEXT, TEXT, INT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
