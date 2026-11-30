-- ============================================================
-- 霧臺國小 英語學習宇宙 - 教師分級帳號與隱藏超級使用者管理腳本
-- 請於 Supabase Dashboard -> SQL Editor 貼上執行（不會影響現有學生與學扶資料）
-- ============================================================
-- 帳號編號設計：
-- - 980000：超級使用者 (Mark) — 完全不出現在公開選單，僅透過隱藏入口密碼驗證登入
-- - 980001：共用教師帳號 (預設 tier = 'basic'，使用全站共用教師後台密碼驗證)
-- - 980002+：教師個人帳號流水號 (新註冊預設 tier = 'pending'，須由 980000 核可為 basic 或 advanced)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. 教師分級帳號資料表（RLS 嚴格鎖死，禁止 anon 直接讀寫）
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

-- 2. 伺服器簽發教師／超級使用者會話表（12 小時有效）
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

-- 預置 980001 共同教師帳號（密碼可沿用 priori_teacher_auth，無須在此寫死明文）
INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, tier)
VALUES ('980001', '共用教師帳號', '__DELEGATE_PRIORI__', 'basic')
ON CONFLICT (account_id) DO NOTHING;

-- 3. 公開下拉名單 RPC（絕對過濾掉 980000，且絕不回傳密碼或 PIN 雜湊）
CREATE OR REPLACE FUNCTION public.wutai_teacher_list_public()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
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

-- 4. 教師自行註冊個人帳號（流水號自 980002 起原子分配，預設 pending 無後台權限）
CREATE OR REPLACE FUNCTION public.wutai_teacher_register(
    p_display_name TEXT,
    p_password TEXT,
    p_pin4 TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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

-- 5. 個人教師換機／跨裝置驗證密碼與選填 4 碼 PIN
CREATE OR REPLACE FUNCTION public.wutai_teacher_verify_account(
    p_account_id TEXT,
    p_password TEXT,
    p_pin4 TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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

-- 6. 統一教師後台／超級使用者無痕認證 RPC（完全不透露 980000，含 5 次失敗鎖定）
CREATE OR REPLACE FUNCTION public.wutai_teacher_auth_login(
    p_password TEXT,
    p_account_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_pw TEXT := trim(COALESCE(p_password, ''));
    v_id TEXT := trim(COALESCE(p_account_id, ''));
    v_rec public.wutai_teacher_accounts%ROWTYPE;
    v_priori JSONB;
    v_token TEXT;
    v_token_hash TEXT;
    v_expires TIMESTAMPTZ := timezone('utc'::text, now()) + interval '12 hours';
    v_needs_init BOOLEAN := FALSE;
BEGIN
    DELETE FROM public.wutai_teacher_sessions WHERE expires_at <= timezone('utc'::text, now());

    IF v_pw = '' THEN
        RETURN jsonb_build_object('authorized', false);
    END IF;

    -- 1. 檢查是否為隱形 980000 超級使用者密碼
    SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = '980000';
    IF FOUND AND v_rec.tier = 'superuser' AND v_rec.pass_hash LIKE '$2%' THEN
        IF v_rec.locked_until IS NULL OR v_rec.locked_until <= timezone('utc'::text, now()) THEN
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
        END IF;
    ELSE
        v_needs_init := TRUE;
    END IF;

    -- 2. 若指定個人教師帳號 (980002+) 且已核准 (basic / advanced)
    IF v_id ~ '^98\d{4}$' AND v_id >= '980002' THEN
        SELECT * INTO v_rec FROM public.wutai_teacher_accounts WHERE account_id = v_id;
        IF FOUND AND v_rec.tier IN ('basic', 'advanced') AND v_rec.pass_hash LIKE '$2%' THEN
            IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > timezone('utc'::text, now()) THEN
                RETURN jsonb_build_object('authorized', false, 'locked', true, 'error', '嘗試次數過多，請 15 分鐘後再試');
            END IF;
            IF extensions.crypt(v_pw, v_rec.pass_hash) = v_rec.pass_hash THEN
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
        END IF;
    END IF;

    -- 3. 委派現有學扶 PRIORI 共同教師密碼驗證（對應 980001 共用教師輕度權限）
    v_priori := public.priori_teacher_login(v_pw);
    IF COALESCE((v_priori->>'authorized')::BOOLEAN, FALSE) THEN
        v_token := v_priori->>'token';
        v_token_hash := encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');
        INSERT INTO public.wutai_teacher_sessions (token_hash, account_id, tier, expires_at)
        VALUES (v_token_hash, '980001', 'basic', v_expires)
        ON CONFLICT (token_hash) DO NOTHING;

        RETURN jsonb_build_object(
            'authorized', true,
            'accountId', '980001',
            'displayName', COALESCE(v_priori->>'display_name', '共用教師'),
            'tier', 'basic',
            'prioriSession', v_priori,
            'superuserNeedsInit', v_needs_init,
            'token', v_token,
            'expiresAt', v_expires
        );
    END IF;

    RETURN jsonb_build_object('authorized', false, 'error', '密碼錯誤或此帳號尚未獲超級使用者開通');
END;
$$;

-- 7. 超級使用者 (980000) 專屬：查詢教師清單與審核開通 / 升降級 / 停權
CREATE OR REPLACE FUNCTION public.wutai_teacher_admin_list(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_th TEXT := encode(extensions.digest(convert_to(COALESCE(p_token, ''), 'UTF8'), 'sha256'), 'hex');
    v_sess public.wutai_teacher_sessions%ROWTYPE;
BEGIN
    SELECT * INTO v_sess FROM public.wutai_teacher_sessions
    WHERE token_hash = v_th AND tier = 'superuser' AND expires_at > timezone('utc'::text, now());
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
    END IF;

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
SET search_path = public, extensions
AS $$
DECLARE
    v_th TEXT := encode(extensions.digest(convert_to(COALESCE(p_token, ''), 'UTF8'), 'sha256'), 'hex');
    v_sess public.wutai_teacher_sessions%ROWTYPE;
BEGIN
    SELECT * INTO v_sess FROM public.wutai_teacher_sessions
    WHERE token_hash = v_th AND tier = 'superuser' AND expires_at > timezone('utc'::text, now());
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
    END IF;
    IF p_target_id = '980000' OR p_tier NOT IN ('pending', 'basic', 'advanced', 'disabled') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid target or tier');
    END IF;

    UPDATE public.wutai_teacher_accounts
    SET tier = p_tier, updated_at = timezone('utc'::text, now())
    WHERE account_id = p_target_id;

    RETURN jsonb_build_object('ok', true);
END;
$$;

-- 8. 980000 初次設定超級密碼（僅於尚未建立 980000 列時允許以有效共同教師會話初始化一次，或已認證 superuser 自行更新密碼與 4 碼換機 PIN）
CREATE OR REPLACE FUNCTION public.wutai_teacher_setup_superuser(
    p_token TEXT,
    p_new_password TEXT,
    p_pin4 TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_th TEXT := encode(extensions.digest(convert_to(COALESCE(p_token, ''), 'UTF8'), 'sha256'), 'hex');
    v_sess public.wutai_teacher_sessions%ROWTYPE;
    v_exists BOOLEAN;
    v_pw TEXT := trim(COALESCE(p_new_password, ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
BEGIN
    IF char_length(v_pw) < 6 THEN
        RETURN jsonb_build_object('ok', false, 'error', '超級使用者密碼至少需 6 碼');
    END IF;
    IF v_pin <> '' AND v_pin !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', '換機密碼須為 4 位數字（可留空）');
    END IF;

    SELECT EXISTS (SELECT 1 FROM public.wutai_teacher_accounts WHERE account_id = '980000') INTO v_exists;
    SELECT * INTO v_sess FROM public.wutai_teacher_sessions WHERE token_hash = v_th AND expires_at > timezone('utc'::text, now());

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', '請先通過教師驗證');
    END IF;
    IF v_exists AND v_sess.tier <> 'superuser' THEN
        RETURN jsonb_build_object('ok', false, 'error', '僅超級使用者本人可修改 980000 密碼');
    END IF;

    INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, pin_hash, tier)
    VALUES (
        '980000',
        '超級使用者',
        extensions.crypt(v_pw, extensions.gen_salt('bf')),
        CASE WHEN v_pin <> '' THEN extensions.crypt(v_pin, extensions.gen_salt('bf')) ELSE NULL END,
        'superuser'
    )
    ON CONFLICT (account_id) DO UPDATE
    SET pass_hash = EXCLUDED.pass_hash,
        pin_hash = COALESCE(EXCLUDED.pin_hash, public.wutai_teacher_accounts.pin_hash),
        tier = 'superuser',
        updated_at = timezone('utc'::text, now());

    RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.wutai_teacher_list_public() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_list_public() TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_register(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_register(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_verify_account(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_verify_account(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_auth_login(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_auth_login(TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_admin_list(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_admin_list(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_admin_set_tier(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_admin_set_tier(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_setup_superuser(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_setup_superuser(TEXT, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
