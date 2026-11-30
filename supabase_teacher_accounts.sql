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

-- 2c. 3D 課堂專屬官方資產帳本（與 2D 免密存檔完全隔離；僅 service_role／進階教師可異動）
CREATE TABLE IF NOT EXISTS public.wutai_town_wallets (
    student_id TEXT PRIMARY KEY CHECK (student_id ~ '^\d{6}$' AND student_id NOT IN ('980000', '980001')),
    town_coins INT NOT NULL DEFAULT 0 CHECK (town_coins >= 0 AND town_coins <= 100000),
    town_quest_points INT NOT NULL DEFAULT 0 CHECK (town_quest_points >= 0 AND town_quest_points <= 100000),
    town_inventory JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2d. 學生私密雜湊 PIN 與 3D 伺服器入房短票表（RLS 全面鎖死，禁止公開讀取）
CREATE TABLE IF NOT EXISTS public.wutai_student_credentials (
    student_id TEXT PRIMARY KEY CHECK (student_id ~ '^\d{6}$' AND student_id NOT IN ('980000', '980001')),
    pin_hash TEXT NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.wutai_town_entry_tickets (
    token_hash TEXT PRIMARY KEY,
    student_id TEXT NOT NULL CHECK (student_id ~ '^\d{6}$' AND student_id NOT IN ('980000', '980001')),
    room_id TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2e. 3D 課堂限時任務永久領獎帳本與金幣購買帳本（僅 service_role 透過 Worker 寫入）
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
    status TEXT NOT NULL DEFAULT 'paid',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (quest_id, student_id)
);

ALTER TABLE public.wutai_quest_coin_purchases ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'paid';

REVOKE ALL ON TABLE public.wutai_teacher_accounts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_teacher_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_device_bindings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_town_wallets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.wutai_town_wallets TO anon, authenticated;
REVOKE ALL ON TABLE public.wutai_student_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_town_entry_tickets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_town_quest_claims FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.wutai_quest_coin_purchases FROM PUBLIC, anon, authenticated;
ALTER TABLE public.wutai_teacher_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_teacher_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_device_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_town_wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read town wallets" ON public.wutai_town_wallets;
CREATE POLICY "Allow public read town wallets" ON public.wutai_town_wallets FOR SELECT USING (true);
ALTER TABLE public.wutai_student_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_town_entry_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_town_quest_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wutai_quest_coin_purchases ENABLE ROW LEVEL SECURITY;

-- 預置 980001 共用教師帳號
INSERT INTO public.wutai_teacher_accounts (account_id, display_name, pass_hash, tier)
VALUES ('980001', '共用教師帳號', '__DELEGATE_PRIORI__', 'basic')
ON CONFLICT (account_id) DO NOTHING;

-- 安全清理舊版曾誤寫入公開表之 980000 資料列，並將舊 _claimed_quests / _transfer_pin / 3D 初始錢包一次性無損遷移
DO $$
DECLARE
    v_sp RECORD;
    v_pin TEXT;
    v_meta JSONB;
BEGIN
    IF to_regclass('public.student_profiles') IS NOT NULL THEN
        DELETE FROM public.student_profiles WHERE student_id = '980000';

        -- 遷移既有學生至獨立 3D 錢包（僅首次建立，絕不覆蓋已存在之 3D 錢包交易結果）
        INSERT INTO public.wutai_town_wallets (student_id, town_coins, town_quest_points, town_inventory)
        SELECT
            student_id,
            GREATEST(0, LEAST(COALESCE(coins, 0), 100000)),
            GREATEST(0, LEAST(COALESCE(quest_points, 0), 100000)),
            CASE WHEN jsonb_typeof(inventory) = 'array' THEN inventory ELSE '[]'::jsonb END
        FROM public.student_profiles
        WHERE student_id ~ '^\d{6}$'
          AND student_id NOT IN ('980000', '980001')
          AND NOT COALESCE((daily_quest->'_transfer_meta'->>'archived')::boolean, false)
        ON CONFLICT (student_id) DO NOTHING;

        -- 遷移舊 _claimed_quests 紀錄至永久帳本 wutai_town_quest_claims
        INSERT INTO public.wutai_town_quest_claims (quest_id, student_id, payment_method, bonus_points)
        SELECT trim(q.val), sp.student_id, 'migrated', 5
        FROM public.student_profiles sp,
             LATERAL jsonb_array_elements_text(
                 CASE WHEN jsonb_typeof(sp.daily_quest->'_claimed_quests') = 'array' THEN sp.daily_quest->'_claimed_quests' ELSE '[]'::jsonb END
             ) AS q(val)
        WHERE sp.student_id ~ '^\d{6}$'
          AND sp.student_id NOT IN ('980000', '980001')
          AND trim(q.val) <> ''
        ON CONFLICT (quest_id, student_id) DO NOTHING;

        -- 遷移舊明文 _transfer_pin 至私密雜湊表並自公開表清除明文 PIN
        FOR v_sp IN
            SELECT student_id, daily_quest
            FROM public.student_profiles
            WHERE student_id ~ '^\d{6}$'
              AND student_id NOT IN ('980000', '980001')
              AND jsonb_typeof(daily_quest) = 'object'
              AND daily_quest ? '_transfer_pin'
        LOOP
            v_pin := trim(COALESCE(v_sp.daily_quest->>'_transfer_pin', ''));
            IF v_pin ~ '^\d{4}$' THEN
                INSERT INTO public.wutai_student_credentials (student_id, pin_hash)
                VALUES (v_sp.student_id, extensions.crypt(v_pin, extensions.gen_salt('bf')))
                ON CONFLICT (student_id) DO NOTHING;
            END IF;
            UPDATE public.student_profiles
            SET daily_quest = daily_quest - '_transfer_pin'
            WHERE student_id = v_sp.student_id;
        END LOOP;
    END IF;

    IF to_regclass('public.leaderboard') IS NOT NULL THEN
        DELETE FROM public.leaderboard WHERE mode = 'profile-sync' AND book = '980000';
        UPDATE public.leaderboard
        SET device_id = jsonb_set(
                device_id::jsonb,
                '{dq}',
                COALESCE((device_id::jsonb->'dq'), '{}'::jsonb) - '_transfer_pin',
                true
            )::text
        WHERE mode = 'profile-sync'
          AND device_id LIKE '{%'
          AND (device_id::jsonb->'dq') ? '_transfer_pin';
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
        'dq', COALESCE(v_sp_dq, '{}'::jsonb) - '_transfer_pin',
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

-- 伺服端專用 3D 任務金幣扣款驗證 RPC（僅異動獨立 3D 官方帳本 wutai_town_wallets；僅 service_role 可呼叫）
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
    v_wallet RECORD;
    v_existing RECORD;
    v_new_inv JSONB;
    v_new_coins INT;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' OR v_qid = '' OR v_op = '' OR v_item = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid params');
    END IF;

    INSERT INTO public.wutai_town_wallets (student_id, town_coins, town_quest_points, town_inventory)
    VALUES (v_sid, 0, 0, '[]'::jsonb)
    ON CONFLICT (student_id) DO NOTHING;

    SELECT * INTO v_wallet FROM public.wutai_town_wallets WHERE student_id = v_sid FOR UPDATE;

    SELECT quest_id, student_id, op_id, status INTO v_existing
    FROM public.wutai_quest_coin_purchases
    WHERE quest_id = v_qid AND student_id = v_sid
    FOR UPDATE;

    IF FOUND THEN
        IF v_existing.op_id = v_op AND v_existing.status = 'paid' THEN
            RETURN jsonb_build_object('ok', true, 'alreadyPaid', true, 'coins', v_wallet.town_coins, 'wallet', row_to_json(v_wallet)::jsonb);
        END IF;
        RETURN jsonb_build_object('ok', false, 'error', 'Already processed for quest');
    END IF;

    IF COALESCE(v_wallet.town_coins, 0) < v_cost THEN
        RETURN jsonb_build_object('ok', false, 'error', 'insufficient_coins', 'coins', COALESCE(v_wallet.town_coins, 0));
    END IF;

    v_new_coins := v_wallet.town_coins - v_cost;
    v_new_inv := COALESCE(v_wallet.town_inventory, '[]'::jsonb);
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

    INSERT INTO public.wutai_quest_coin_purchases (quest_id, student_id, op_id, item_id, cost, status)
    VALUES (v_qid, v_sid, v_op, v_item, v_cost, 'paid');

    UPDATE public.wutai_town_wallets
    SET town_coins = v_new_coins,
        town_inventory = v_new_inv,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid
    RETURNING * INTO v_wallet;

    RETURN jsonb_build_object('ok', true, 'alreadyPaid', false, 'coins', v_new_coins, 'wallet', row_to_json(v_wallet)::jsonb);
END;
$$;

-- 伺服端專用 3D 任務逾時退款 RPC（當扣款途中任務結束／過期時自動冪等退回金幣與道具；僅 service_role 可呼叫）
CREATE OR REPLACE FUNCTION public.wutai_refund_quest_coins(
    p_student_id TEXT,
    p_quest_id TEXT,
    p_op_id TEXT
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
    v_pur RECORD;
    v_wallet RECORD;
    v_new_inv JSONB := '[]'::jsonb;
    v_removed BOOLEAN := FALSE;
    v_elem JSONB;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_qid = '' OR v_op = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid params');
    END IF;

    SELECT * INTO v_wallet FROM public.wutai_town_wallets WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Wallet not found');
    END IF;

    SELECT * INTO v_pur
    FROM public.wutai_quest_coin_purchases
    WHERE quest_id = v_qid AND student_id = v_sid AND op_id = v_op
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Purchase not found');
    END IF;
    IF v_pur.status = 'refunded' THEN
        RETURN jsonb_build_object('ok', true, 'alreadyRefunded', true, 'coins', v_wallet.town_coins, 'wallet', row_to_json(v_wallet)::jsonb);
    END IF;

    FOR v_elem IN SELECT val FROM jsonb_array_elements(COALESCE(v_wallet.town_inventory, '[]'::jsonb)) AS t(val) LOOP
        IF NOT v_removed AND COALESCE(v_elem->>'questId', '') = v_qid THEN
            v_removed := TRUE;
        ELSE
            v_new_inv := v_new_inv || jsonb_build_array(v_elem);
        END IF;
    END LOOP;

    UPDATE public.wutai_quest_coin_purchases
    SET status = 'refunded'
    WHERE quest_id = v_qid AND student_id = v_sid;

    UPDATE public.wutai_town_wallets
    SET town_coins = LEAST(100000, COALESCE(v_wallet.town_coins, 0) + COALESCE(v_pur.cost, 0)),
        town_inventory = v_new_inv,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid
    RETURNING * INTO v_wallet;

    RETURN jsonb_build_object('ok', true, 'refunded', true, 'coins', v_wallet.town_coins, 'wallet', row_to_json(v_wallet)::jsonb);
END;
$$;

-- 伺服端專用 3D 課堂任務原子領獎 RPC（永久 ledger + FOR UPDATE + 獨立 3D 帳本；禁止 anon/authenticated 直接呼叫）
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
    v_inv JSONB;
    v_new_inv JSONB := '[]'::jsonb;
    v_removed BOOLEAN := FALSE;
    v_elem JSONB;
    v_new_pts INT;
    v_wallet RECORD;
    v_claim_inserted BOOLEAN := FALSE;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid = '980000' OR v_sid = '980001' OR v_qid = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid params');
    END IF;

    INSERT INTO public.wutai_town_wallets (student_id, town_coins, town_quest_points, town_inventory)
    VALUES (v_sid, 0, 0, '[]'::jsonb)
    ON CONFLICT (student_id) DO NOTHING;

    SELECT * INTO v_wallet FROM public.wutai_town_wallets WHERE student_id = v_sid FOR UPDATE;

    INSERT INTO public.wutai_town_quest_claims (quest_id, student_id, payment_method, bonus_points)
    VALUES (v_qid, v_sid, v_pay, v_pts)
    ON CONFLICT (quest_id, student_id) DO NOTHING
    RETURNING TRUE INTO v_claim_inserted;

    IF NOT COALESCE(v_claim_inserted, FALSE) THEN
        RETURN jsonb_build_object('ok', true, 'awarded', false, 'alreadyClaimed', true, 'questPoints', v_wallet.town_quest_points, 'wallet', row_to_json(v_wallet)::jsonb);
    END IF;

    v_inv := COALESCE(v_wallet.town_inventory, '[]'::jsonb);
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

    v_new_pts := COALESCE(v_wallet.town_quest_points, 0) + v_pts;

    UPDATE public.wutai_town_wallets
    SET town_quest_points = v_new_pts,
        town_inventory = v_new_inv,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid
    RETURNING * INTO v_wallet;

    RETURN jsonb_build_object('ok', true, 'awarded', true, 'questPoints', v_new_pts, 'wallet', row_to_json(v_wallet)::jsonb);
END;
$$;

-- 教師（basic+）發放或重設學生私密 4 碼 PIN，並提供安全變更／憑證狀態查詢
CREATE OR REPLACE FUNCTION public.wutai_student_has_pin(p_student_id TEXT)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT jsonb_build_object(
        'hasPin',
        EXISTS (SELECT 1 FROM public.wutai_student_credentials WHERE student_id = trim(COALESCE(p_student_id, '')))
    );
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_list_pin_status(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_ids JSONB;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'basic');
    SELECT COALESCE(jsonb_agg(student_id), '[]'::jsonb) INTO v_ids FROM public.wutai_student_credentials;
    RETURN jsonb_build_object('ok', true, 'pinSetIds', v_ids);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_set_student_pin(
    p_token TEXT,
    p_student_id TEXT,
    p_pin4 TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'basic');
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') OR v_pin !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id or 4-digit PIN');
    END IF;

    INSERT INTO public.wutai_student_credentials (student_id, pin_hash, failed_attempts, locked_until, updated_at)
    VALUES (v_sid, extensions.crypt(v_pin, extensions.gen_salt('bf')), 0, NULL, timezone('utc'::text, now()))
    ON CONFLICT (student_id) DO UPDATE SET
        pin_hash = EXCLUDED.pin_hash,
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = timezone('utc'::text, now());

    RETURN jsonb_build_object('ok', true, 'studentId', v_sid);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_student_change_pin(
    p_student_id TEXT,
    p_old_pin TEXT,
    p_new_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_old TEXT := trim(COALESCE(p_old_pin, ''));
    v_new TEXT := trim(COALESCE(p_new_pin, ''));
    v_cred RECORD;
    v_fails INT;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') OR v_new !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', '換機密碼必須為 4 位數字');
    END IF;

    SELECT * INTO v_cred FROM public.wutai_student_credentials WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', '尚未啟用個人 4 碼密碼，請先請老師於後台設定初始密碼');
    END IF;
    IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('ok', false, 'error', '密碼嘗試次數過多，請 15 分鐘後再試');
    END IF;
    IF v_old !~ '^\d{4}$' OR extensions.crypt(v_old, v_cred.pin_hash) <> v_cred.pin_hash THEN
        v_fails := COALESCE(v_cred.failed_attempts, 0) + 1;
        UPDATE public.wutai_student_credentials
        SET failed_attempts = CASE WHEN v_fails >= 5 THEN 0 ELSE v_fails END,
            locked_until = CASE WHEN v_fails >= 5 THEN timezone('utc'::text, now()) + INTERVAL '15 minutes' ELSE NULL END
        WHERE student_id = v_sid;
        RETURN jsonb_build_object('ok', false, 'error', '原 4 碼密碼不正確');
    END IF;

    UPDATE public.wutai_student_credentials
    SET pin_hash = extensions.crypt(v_new, extensions.gen_salt('bf')),
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid;

    RETURN jsonb_build_object('ok', true);
END;
$$;

-- 核發綁定學生、房間與有效期限之 3D 入房憑證（學生憑 4 碼 PIN 或教師現場核發）
CREATE OR REPLACE FUNCTION public.wutai_issue_town_entry_ticket(
    p_student_id TEXT,
    p_pin4 TEXT,
    p_room_id TEXT DEFAULT 'wutai-main-town'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
    v_room TEXT := COALESCE(NULLIF(trim(p_room_id), ''), 'wutai-main-town');
    v_cred RECORD;
    v_fails INT;
    v_ticket TEXT;
    v_exp TIMESTAMPTZ := timezone('utc'::text, now()) + INTERVAL '4 hours';
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') OR v_pin !~ '^\d{4}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id or PIN');
    END IF;

    SELECT * INTO v_cred FROM public.wutai_student_credentials WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', '此座號尚未由老師啟用 4 碼認證密碼');
    END IF;
    IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('ok', false, 'error', '密碼錯誤次數過多，請 15 分鐘後再試');
    END IF;
    IF extensions.crypt(v_pin, v_cred.pin_hash) <> v_cred.pin_hash THEN
        v_fails := COALESCE(v_cred.failed_attempts, 0) + 1;
        UPDATE public.wutai_student_credentials
        SET failed_attempts = CASE WHEN v_fails >= 5 THEN 0 ELSE v_fails END,
            locked_until = CASE WHEN v_fails >= 5 THEN timezone('utc'::text, now()) + INTERVAL '15 minutes' ELSE NULL END
        WHERE student_id = v_sid;
        RETURN jsonb_build_object('ok', false, 'error', '4 碼認證密碼不正確');
    END IF;

    UPDATE public.wutai_student_credentials SET failed_attempts = 0, locked_until = NULL WHERE student_id = v_sid;

    DELETE FROM public.wutai_town_entry_tickets WHERE expires_at <= timezone('utc'::text, now());
    v_ticket := encode(extensions.gen_random_bytes(24), 'hex');
    INSERT INTO public.wutai_town_entry_tickets (token_hash, student_id, room_id, expires_at)
    VALUES (encode(extensions.digest(convert_to(v_ticket, 'UTF8'), 'sha256'), 'hex'), v_sid, v_room, v_exp);

    RETURN jsonb_build_object('ok', true, 'ticket', v_ticket, 'studentId', v_sid, 'roomId', v_room, 'expiresAt', v_exp);
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_issue_town_ticket(
    p_token TEXT,
    p_student_id TEXT,
    p_room_id TEXT DEFAULT 'wutai-main-town'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_room TEXT := COALESCE(NULLIF(trim(p_room_id), ''), 'wutai-main-town');
    v_ticket TEXT;
    v_exp TIMESTAMPTZ := timezone('utc'::text, now()) + INTERVAL '4 hours';
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'basic');
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;

    DELETE FROM public.wutai_town_entry_tickets WHERE expires_at <= timezone('utc'::text, now());
    v_ticket := encode(extensions.gen_random_bytes(24), 'hex');
    INSERT INTO public.wutai_town_entry_tickets (token_hash, student_id, room_id, expires_at)
    VALUES (encode(extensions.digest(convert_to(v_ticket, 'UTF8'), 'sha256'), 'hex'), v_sid, v_room, v_exp);

    RETURN jsonb_build_object('ok', true, 'ticket', v_ticket, 'studentId', v_sid, 'roomId', v_room, 'expiresAt', v_exp);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 伺服端專用 3D 入房憑證驗票 RPC（僅 Worker service_role 可呼叫）
CREATE OR REPLACE FUNCTION public.wutai_verify_town_entry_ticket(
    p_ticket TEXT,
    p_room_id TEXT DEFAULT 'wutai-main-town'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_raw TEXT := trim(COALESCE(p_ticket, ''));
    v_room TEXT := COALESCE(NULLIF(trim(p_room_id), ''), 'wutai-main-town');
    v_th TEXT;
    v_rec RECORD;
    v_wallet RECORD;
    v_committed_code TEXT := '';
BEGIN
    IF char_length(v_raw) < 24 THEN
        RETURN jsonb_build_object('valid', false);
    END IF;
    v_th := encode(extensions.digest(convert_to(v_raw, 'UTF8'), 'sha256'), 'hex');
    SELECT student_id, room_id, expires_at INTO v_rec
    FROM public.wutai_town_entry_tickets
    WHERE token_hash = v_th
      AND room_id = v_room
      AND expires_at > timezone('utc'::text, now())
    LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    INSERT INTO public.wutai_town_wallets (student_id, town_coins, town_quest_points, town_inventory)
    VALUES (v_rec.student_id, 0, 0, '[]'::jsonb)
    ON CONFLICT (student_id) DO NOTHING;

    SELECT * INTO v_wallet FROM public.wutai_town_wallets WHERE student_id = v_rec.student_id;

    IF to_regclass('public.student_profiles') IS NOT NULL THEN
        SELECT COALESCE(daily_quest->'_avatar_wardrobe'->>'committedCode', '')
        INTO v_committed_code
        FROM public.student_profiles
        WHERE student_id = v_rec.student_id;
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'studentId', v_rec.student_id,
        'roomId', v_rec.room_id,
        'expiresAt', v_rec.expires_at,
        'wallet', row_to_json(v_wallet)::jsonb,
        'committedOutfitCode', COALESCE(v_committed_code, '')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_teacher_grant_town_coins(
    p_token TEXT,
    p_student_id TEXT,
    p_delta_coins INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_caller RECORD;
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_delta INT := GREATEST(-1000, LEAST(COALESCE(p_delta_coins, 0), 1000));
    v_wallet RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.wutai_internal_assert_teacher_tier(p_token, 'advanced');
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;
    INSERT INTO public.wutai_town_wallets (student_id, town_coins, town_quest_points, town_inventory)
    VALUES (v_sid, 0, 0, '[]'::jsonb)
    ON CONFLICT (student_id) DO NOTHING;
    UPDATE public.wutai_town_wallets
    SET town_coins = GREATEST(0, LEAST(100000, town_coins + v_delta)),
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid
    RETURNING * INTO v_wallet;
    RETURN jsonb_build_object('ok', true, 'wallet', row_to_json(v_wallet)::jsonb);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- 受控 2D 免密學生漫遊存檔 RPC（與 3D 官方帳本完全隔離；絕對剝離 _transfer_pin / _transfer_meta / _archived_status / _claimed_quests）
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

    -- 2D 一般存檔永遠不允許寫入 PIN、轉移狀態、更衣室解鎖／每日鎖定或 3D 任務領獎紀錄
    v_dq := v_dq - '_transfer_pin' - '_transfer_meta' - '_archived_status' - '_claimed_quests' - '_avatar_wardrobe';

    SELECT * INTO v_sp FROM public.student_profiles WHERE student_id = v_sid FOR UPDATE;
    IF FOUND THEN
        IF COALESCE((v_sp.daily_quest->'_transfer_meta'->>'archived')::boolean, false) THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Profile archived');
        END IF;

        IF v_sp.daily_quest ? '_transfer_meta' THEN
            v_dq := jsonb_set(v_dq, '{_transfer_meta}', v_sp.daily_quest->'_transfer_meta', true);
        END IF;
        IF v_sp.daily_quest ? '_archived_status' THEN
            v_dq := jsonb_set(v_dq, '{_archived_status}', v_sp.daily_quest->'_archived_status', true);
        END IF;
        IF v_sp.daily_quest ? '_avatar_wardrobe' THEN
            v_dq := jsonb_set(v_dq, '{_avatar_wardrobe}', v_sp.daily_quest->'_avatar_wardrobe', true);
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
        (CASE WHEN jsonb_typeof(p_profile->'daily_quest') = 'object' THEN p_profile->'daily_quest' ELSE '{}'::jsonb END) - '_transfer_pin',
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

-- 學生 4 碼 PIN 自助換機／跨年段繼承原子 RPC（從私密雜湊表 wutai_student_credentials 核對，含 5 次鎖定，並同步移轉 3D 錢包與 PIN）
CREATE OR REPLACE FUNCTION public.wutai_self_transfer_student_profile(
    p_source_id TEXT,
    p_pin4 TEXT,
    p_target_profile JSONB,
    p_archived_source JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_src_id TEXT := trim(COALESCE(p_source_id, ''));
    v_tgt_id TEXT := trim(COALESCE(p_target_profile->>'student_id', ''));
    v_pin TEXT := trim(COALESCE(p_pin4, ''));
    v_src RECORD;
    v_cred RECORD;
    v_fails INT;
    v_tgt RECORD;
    v_tgt_coins INT := 0;
    v_tgt_pts INT := 0;
    v_tgt_inv JSONB := '[]'::jsonb;
    v_src_wallet RECORD;
    v_tgt_wallet RECORD;
    v_src_tw_coins INT := 0;
    v_src_tw_pts INT := 0;
    v_src_tw_inv JSONB := '[]'::jsonb;
    v_tgt_tw_coins INT := 0;
    v_tgt_tw_pts INT := 0;
    v_tgt_tw_inv JSONB := '[]'::jsonb;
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

    SELECT * INTO v_cred FROM public.wutai_student_credentials WHERE student_id = v_src_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', '舊座號尚未設定私密 4 碼認證密碼');
    END IF;
    IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('ok', false, 'error', '密碼嘗試次數過多，請 15 分鐘後再試');
    END IF;
    IF extensions.crypt(v_pin, v_cred.pin_hash) <> v_cred.pin_hash THEN
        v_fails := COALESCE(v_cred.failed_attempts, 0) + 1;
        UPDATE public.wutai_student_credentials
        SET failed_attempts = CASE WHEN v_fails >= 5 THEN 0 ELSE v_fails END,
            locked_until = CASE WHEN v_fails >= 5 THEN timezone('utc'::text, now()) + INTERVAL '15 minutes' ELSE NULL END
        WHERE student_id = v_src_id;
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
        (CASE WHEN jsonb_typeof(p_target_profile->'daily_quest') = 'object' THEN p_target_profile->'daily_quest' ELSE '{}'::jsonb END) - '_transfer_pin',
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

    -- 同步移轉獨立 3D 錢包（若來源曾有 3D 紀錄）與憑證
    SELECT * INTO v_src_wallet FROM public.wutai_town_wallets WHERE student_id = v_src_id FOR UPDATE;
    IF FOUND THEN
        v_src_tw_coins := COALESCE(v_src_wallet.town_coins, 0);
        v_src_tw_pts := COALESCE(v_src_wallet.town_quest_points, 0);
        v_src_tw_inv := COALESCE(v_src_wallet.town_inventory, '[]'::jsonb);
        UPDATE public.wutai_town_wallets
        SET town_coins = 0, town_quest_points = 0, town_inventory = '[]'::jsonb, updated_at = timezone('utc'::text, now())
        WHERE student_id = v_src_id;
    END IF;
    SELECT * INTO v_tgt_wallet FROM public.wutai_town_wallets WHERE student_id = v_tgt_id FOR UPDATE;
    IF FOUND THEN
        v_tgt_tw_coins := COALESCE(v_tgt_wallet.town_coins, 0);
        v_tgt_tw_pts := COALESCE(v_tgt_wallet.town_quest_points, 0);
        v_tgt_tw_inv := COALESCE(v_tgt_wallet.town_inventory, '[]'::jsonb);
    END IF;
    INSERT INTO public.wutai_town_wallets (student_id, town_coins, town_quest_points, town_inventory, updated_at)
    VALUES (v_tgt_id, LEAST(100000, v_src_tw_coins + v_tgt_tw_coins), LEAST(100000, v_src_tw_pts + v_tgt_tw_pts), v_src_tw_inv || v_tgt_tw_inv, timezone('utc'::text, now()))
    ON CONFLICT (student_id) DO UPDATE SET
        town_coins = EXCLUDED.town_coins,
        town_quest_points = EXCLUDED.town_quest_points,
        town_inventory = EXCLUDED.town_inventory,
        updated_at = timezone('utc'::text, now());

    INSERT INTO public.wutai_student_credentials (student_id, pin_hash)
    VALUES (v_tgt_id, v_cred.pin_hash)
    ON CONFLICT (student_id) DO NOTHING;
    DELETE FROM public.wutai_student_credentials WHERE student_id = v_src_id;

    UPDATE public.student_profiles
    SET coins = 0,
        quest_points = 0,
        inventory = '[]'::jsonb,
        daily_quest = (CASE WHEN jsonb_typeof(p_archived_source->'daily_quest') = 'object' THEN p_archived_source->'daily_quest' ELSE jsonb_build_object('_transfer_meta', jsonb_build_object('archived', true, 'transferredTo', v_tgt_id)) END) - '_transfer_pin',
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
REVOKE ALL ON FUNCTION public.wutai_refund_quest_coins(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_refund_quest_coins(TEXT, TEXT, TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.wutai_claim_town_quest_reward(TEXT, TEXT, INT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_claim_town_quest_reward(TEXT, TEXT, INT, TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.wutai_student_has_pin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_student_has_pin(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_list_pin_status(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_list_pin_status(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_set_student_pin(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_set_student_pin(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_student_change_pin(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_student_change_pin(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_issue_town_entry_ticket(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_issue_town_entry_ticket(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_teacher_issue_town_ticket(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_issue_town_ticket(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_verify_town_entry_ticket(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_verify_town_entry_ticket(TEXT, TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.wutai_teacher_grant_town_coins(TEXT, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_teacher_grant_town_coins(TEXT, TEXT, INT) TO anon, authenticated;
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

-- ── Batch 3C：家中更衣室原子消耗背包道具解鎖造型 RPC ──
CREATE OR REPLACE FUNCTION public.wutai_unlock_avatar_part(
    p_student_id TEXT,
    p_unlock_type TEXT,
    p_target_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_type TEXT := trim(COALESCE(p_unlock_type, ''));
    v_target TEXT := trim(COALESCE(p_target_id, ''));
    v_sp RECORD;
    v_dq JSONB;
    v_wardrobe JSONB;
    v_unlocked JSONB;
    v_unlocked_arr TEXT[] := ARRAY[]::TEXT[];
    v_grant_ids TEXT[];
    v_recipe JSONB;
    v_all_unlocked BOOLEAN := TRUE;
    v_gid TEXT;
    v_ing JSONB;
    v_need_map JSONB := '{}'::jsonb;
    v_have_map JSONB := '{}'::jsonb;
    v_elem JSONB;
    v_elem_id TEXT;
    v_elem_count INT;
    v_need INT;
    v_have INT;
    v_new_inv JSONB := '[]'::jsonb;
    v_new_wardrobe JSONB;
    v_inv_arr JSONB;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    -- 權威配方表（與 src/games/world3d/avatarCatalog.js 100% 同步）
    IF v_type = 'hair' AND v_target = 'hair_punk' THEN
        v_grant_ids := ARRAY['hair_punk'];
        v_recipe := '[{"itemId":"apple_item","count":10}]'::jsonb;
    ELSIF v_type = 'hair' AND v_target = 'hair_buns' THEN
        v_grant_ids := ARRAY['hair_buns'];
        v_recipe := '[{"itemId":"banana_item","count":8},{"itemId":"milk_item","count":2}]'::jsonb;
    ELSIF v_type = 'hair' AND v_target = 'hair_scholar_curl' THEN
        v_grant_ids := ARRAY['hair_scholar_curl'];
        v_recipe := '[{"itemId":"pencil_item","count":5},{"itemId":"workbook_item","count":3}]'::jsonb;
    ELSIF v_type = 'top' AND v_target = 'top_brunch_tee' THEN
        v_grant_ids := ARRAY['top_brunch_tee'];
        v_recipe := '[{"itemId":"sandwich_item","count":4},{"itemId":"milk_item","count":4}]'::jsonb;
    ELSIF v_type = 'top' AND v_target = 'top_graffiti_hoodie' THEN
        v_grant_ids := ARRAY['top_graffiti_hoodie'];
        v_recipe := '[{"itemId":"marker_item","count":6},{"itemId":"eraser_item","count":6}]'::jsonb;
    ELSIF v_type = 'top' AND v_target = 'top_jersey_24' THEN
        v_grant_ids := ARRAY['top_jersey_24'];
        v_recipe := '[{"itemId":"basketball_item","count":3},{"itemId":"water_bottle_item","count":3}]'::jsonb;
    ELSIF v_type = 'bottom' AND v_target = 'bot_polkadot_pants' THEN
        v_grant_ids := ARRAY['bot_polkadot_pants'];
        v_recipe := '[{"itemId":"bus_ticket","count":4},{"itemId":"train_ticket","count":2}]'::jsonb;
    ELSIF v_type = 'bottom' AND v_target = 'bot_plaid_skirt' THEN
        v_grant_ids := ARRAY['bot_plaid_skirt'];
        v_recipe := '[{"itemId":"storybook_item","count":3},{"itemId":"ruler_item","count":4}]'::jsonb;
    ELSIF v_type = 'bottom' AND v_target = 'bot_cargo_pants' THEN
        v_grant_ids := ARRAY['bot_cargo_pants'];
        v_recipe := '[{"itemId":"science_kit","count":2},{"itemId":"salad_item","count":4}]'::jsonb;
    ELSIF v_type = 'set' AND v_target = 'set_cinema_star' THEN
        v_grant_ids := ARRAY['hair_cinema_star', 'top_cinema_star', 'bot_cinema_star'];
        v_recipe := '[{"itemId":"movie_ticket","count":2},{"itemId":"popcorn_item","count":3},{"itemId":"cinema_3d_glasses","count":2},{"itemId":"bus_ticket","count":4},{"itemId":"banana_item","count":5}]'::jsonb;
    ELSIF v_type = 'set' AND v_target = 'set_clinic_doctor' THEN
        v_grant_ids := ARRAY['hair_clinic_doctor', 'top_clinic_doctor', 'bot_clinic_doctor'];
        v_recipe := '[{"itemId":"thermometer_item","count":2},{"itemId":"bandaid_item","count":4},{"itemId":"herbal_tea_item","count":3},{"itemId":"math_book","count":2},{"itemId":"salad_item","count":4}]'::jsonb;
    ELSIF v_type = 'set' AND v_target = 'set_wutai_explorer' THEN
        v_grant_ids := ARRAY['hair_wutai_explorer', 'top_wutai_explorer', 'bot_wutai_explorer'];
        v_recipe := '[{"itemId":"backpack_item","count":2},{"itemId":"baseball_cap","count":2},{"itemId":"umbrella_item","count":2},{"itemId":"train_ticket","count":2},{"itemId":"bread_item","count":3}]'::jsonb;
    ELSIF v_type = 'set' AND v_target = 'set_rukai_festival' THEN
        v_grant_ids := ARRAY['hair_rukai_festival', 'top_rukai_festival', 'bot_rukai_festival'];
        v_recipe := '[{"itemId":"totem_tshirt","count":1},{"itemId":"woven_skirt","count":1},{"itemId":"glass_bead","count":1},{"itemId":"eagle_feather","count":1},{"itemId":"season_pin","count":3},{"itemId":"train_ticket","count":2}]'::jsonb;
    ELSE
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid unlock target');
    END IF;

    SELECT * INTO v_sp FROM public.student_profiles WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Profile not found');
    END IF;
    IF COALESCE((v_sp.daily_quest->'_transfer_meta'->>'archived')::boolean, false) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Profile archived');
    END IF;

    v_dq := CASE WHEN jsonb_typeof(v_sp.daily_quest) = 'object' THEN v_sp.daily_quest ELSE '{}'::jsonb END;
    v_wardrobe := CASE WHEN jsonb_typeof(v_dq->'_avatar_wardrobe') = 'object' THEN v_dq->'_avatar_wardrobe' ELSE '{}'::jsonb END;
    v_unlocked := CASE WHEN jsonb_typeof(v_wardrobe->'unlocked') = 'array' THEN v_wardrobe->'unlocked' ELSE '[]'::jsonb END;

    SELECT COALESCE(array_agg(val), ARRAY[]::TEXT[]) INTO v_unlocked_arr
    FROM jsonb_array_elements_text(v_unlocked) AS t(val);

    FOREACH v_gid IN ARRAY v_grant_ids LOOP
        IF NOT (v_gid = ANY(v_unlocked_arr)) THEN
            v_all_unlocked := FALSE;
        END IF;
    END LOOP;

    IF v_all_unlocked THEN
        RETURN jsonb_build_object(
            'ok', true,
            'alreadyUnlocked', true,
            'inventory', COALESCE(v_sp.inventory, '[]'::jsonb),
            'wardrobe', v_wardrobe
        );
    END IF;

    v_inv_arr := CASE WHEN jsonb_typeof(v_sp.inventory) = 'array' THEN v_sp.inventory ELSE '[]'::jsonb END;

    FOR v_ing IN SELECT val FROM jsonb_array_elements(v_recipe) AS r(val) LOOP
        v_elem_id := COALESCE(v_ing->>'itemId', '');
        v_need := GREATEST(1, COALESCE((v_ing->>'count')::INT, 1));
        v_need_map := jsonb_set(v_need_map, ARRAY[v_elem_id], to_jsonb(COALESCE((v_need_map->>v_elem_id)::INT, 0) + v_need), true);
    END LOOP;

    FOR v_elem IN SELECT val FROM jsonb_array_elements(v_inv_arr) AS inv(val) LOOP
        IF jsonb_typeof(v_elem) = 'string' THEN
            v_elem_id := trim(both '"' from v_elem::text);
            v_elem_count := 1;
        ELSE
            v_elem_id := COALESCE(v_elem->>'id', v_elem->>'nameZh', '');
            v_elem_count := GREATEST(1, COALESCE((v_elem->>'count')::INT, 1));
        END IF;
        IF v_elem_id <> '' THEN
            v_have_map := jsonb_set(v_have_map, ARRAY[v_elem_id], to_jsonb(COALESCE((v_have_map->>v_elem_id)::INT, 0) + v_elem_count), true);
        END IF;
    END LOOP;

    FOR v_ing IN SELECT val FROM jsonb_array_elements(v_recipe) AS r(val) LOOP
        v_elem_id := COALESCE(v_ing->>'itemId', '');
        v_need := COALESCE((v_need_map->>v_elem_id)::INT, 0);
        v_have := COALESCE((v_have_map->>v_elem_id)::INT, 0);
        IF v_have < v_need THEN
            RETURN jsonb_build_object('ok', false, 'error', 'insufficient_items', 'itemId', v_elem_id, 'need', v_need, 'have', v_have);
        END IF;
    END LOOP;

    FOR v_elem IN SELECT val FROM jsonb_array_elements(v_inv_arr) AS inv(val) LOOP
        IF jsonb_typeof(v_elem) = 'string' THEN
            v_elem_id := trim(both '"' from v_elem::text);
            v_elem_count := 1;
        ELSE
            v_elem_id := COALESCE(v_elem->>'id', v_elem->>'nameZh', '');
            v_elem_count := GREATEST(1, COALESCE((v_elem->>'count')::INT, 1));
        END IF;

        v_need := COALESCE((v_need_map->>v_elem_id)::INT, 0);
        IF v_need <= 0 THEN
            v_new_inv := v_new_inv || jsonb_build_array(v_elem);
        ELSIF v_elem_count <= v_need THEN
            v_need_map := jsonb_set(v_need_map, ARRAY[v_elem_id], to_jsonb(v_need - v_elem_count), true);
        ELSE
            v_need_map := jsonb_set(v_need_map, ARRAY[v_elem_id], '0'::jsonb, true);
            IF jsonb_typeof(v_elem) = 'object' THEN
                v_new_inv := v_new_inv || jsonb_build_array(jsonb_set(v_elem, '{count}', to_jsonb(v_elem_count - v_need), true));
            END IF;
        END IF;
    END LOOP;

    FOREACH v_gid IN ARRAY v_grant_ids LOOP
        IF NOT (v_gid = ANY(v_unlocked_arr)) THEN
            v_unlocked_arr := array_append(v_unlocked_arr, v_gid);
        END IF;
    END LOOP;

    v_new_wardrobe := v_wardrobe || jsonb_build_object('unlocked', to_jsonb(v_unlocked_arr));
    v_dq := jsonb_set(v_dq, '{_avatar_wardrobe}', v_new_wardrobe, true);

    UPDATE public.student_profiles
    SET inventory = v_new_inv,
        daily_quest = v_dq,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid;

    RETURN jsonb_build_object(
        'ok', true,
        'alreadyUnlocked', false,
        'inventory', v_new_inv,
        'wardrobe', v_new_wardrobe
    );
END;
$$;

-- ── Batch 3C：每日 1 次「確定今日穿搭」（台灣時間 00:00 重置 + 跨日沿用 + 已解鎖驗證）──
CREATE OR REPLACE FUNCTION public.wutai_commit_daily_outfit(
    p_student_id TEXT,
    p_outfit_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_code TEXT := lower(trim(COALESCE(p_outfit_code, '')));
    v_bodies TEXT[] := ARRAY['body_standard', 'body_tall', 'body_chibi', 'body_athletic'];
    v_skins TEXT[] := ARRAY['skin_fair', 'skin_warm', 'skin_tan', 'skin_deep'];
    v_hcolors TEXT[] := ARRAY['hc_black', 'hc_brown', 'hc_amber', 'hc_slate'];
    v_hairs TEXT[] := ARRAY['hair_short', 'hair_parted', 'hair_pigtails', 'hair_long', 'hair_punk', 'hair_buns', 'hair_scholar_curl', 'hair_cinema_star', 'hair_clinic_doctor', 'hair_wutai_explorer', 'hair_rukai_festival'];
    v_tops TEXT[] := ARRAY['top_forest', 'top_ocean', 'top_sunny', 'top_coral', 'top_brunch_tee', 'top_graffiti_hoodie', 'top_jersey_24', 'top_cinema_star', 'top_clinic_doctor', 'top_wutai_explorer', 'top_rukai_festival'];
    v_bots TEXT[] := ARRAY['bot_denim', 'bot_khaki', 'bot_skirt_navy', 'bot_jogger', 'bot_polkadot_pants', 'bot_plaid_skirt', 'bot_cargo_pants', 'bot_cinema_star', 'bot_clinic_doctor', 'bot_wutai_explorer', 'bot_rukai_festival'];
    v_i0 INT;
    v_i1 INT;
    v_i2 INT;
    v_i3 INT;
    v_i4 INT;
    v_i5 INT;
    v_body TEXT;
    v_skin TEXT;
    v_hair TEXT;
    v_hcolor TEXT;
    v_top TEXT;
    v_bot TEXT;
    v_sp RECORD;
    v_dq JSONB;
    v_wardrobe JSONB;
    v_unlocked_arr TEXT[] := ARRAY[]::TEXT[];
    v_taipei_today TEXT;
    v_outfit_obj JSONB;
    v_new_wardrobe JSONB;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;
    IF v_code !~ '^[0-3][0-3][0-9a][0-3][0-9a][0-9a]$' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid outfit code');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    v_i0 := substr(v_code, 1, 1)::INT;
    v_i1 := substr(v_code, 2, 1)::INT;
    v_i2 := CASE WHEN substr(v_code, 3, 1) = 'a' THEN 10 ELSE substr(v_code, 3, 1)::INT END;
    v_i3 := substr(v_code, 4, 1)::INT;
    v_i4 := CASE WHEN substr(v_code, 5, 1) = 'a' THEN 10 ELSE substr(v_code, 5, 1)::INT END;
    v_i5 := CASE WHEN substr(v_code, 6, 1) = 'a' THEN 10 ELSE substr(v_code, 6, 1)::INT END;

    v_body := v_bodies[v_i0 + 1];
    v_skin := v_skins[v_i1 + 1];
    v_hair := v_hairs[v_i2 + 1];
    v_hcolor := v_hcolors[v_i3 + 1];
    v_top := v_tops[v_i4 + 1];
    v_bot := v_bots[v_i5 + 1];

    SELECT * INTO v_sp FROM public.student_profiles WHERE student_id = v_sid FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Profile not found');
    END IF;
    IF COALESCE((v_sp.daily_quest->'_transfer_meta'->>'archived')::boolean, false) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Profile archived');
    END IF;

    v_dq := CASE WHEN jsonb_typeof(v_sp.daily_quest) = 'object' THEN v_sp.daily_quest ELSE '{}'::jsonb END;
    v_wardrobe := CASE WHEN jsonb_typeof(v_dq->'_avatar_wardrobe') = 'object' THEN v_dq->'_avatar_wardrobe' ELSE '{}'::jsonb END;

    v_taipei_today := (timezone('Asia/Taipei', now()))::date::text;
    IF COALESCE(v_wardrobe->>'lastCommitDate', '') = v_taipei_today THEN
        RETURN jsonb_build_object(
            'ok', false,
            'error', 'already_committed_today',
            'lastCommitDate', v_taipei_today,
            'wardrobe', v_wardrobe
        );
    END IF;

    IF jsonb_typeof(v_wardrobe->'unlocked') = 'array' THEN
        SELECT COALESCE(array_agg(val), ARRAY[]::TEXT[]) INTO v_unlocked_arr
        FROM jsonb_array_elements_text(v_wardrobe->'unlocked') AS t(val);
    END IF;

    IF (v_i2 > 3 AND NOT (v_hair = ANY(v_unlocked_arr)))
       OR (v_i4 > 3 AND NOT (v_top = ANY(v_unlocked_arr)))
       OR (v_i5 > 3 AND NOT (v_bot = ANY(v_unlocked_arr))) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'part_locked');
    END IF;

    v_outfit_obj := jsonb_build_object(
        'body', v_body,
        'skin', v_skin,
        'hair', v_hair,
        'hairColor', v_hcolor,
        'top', v_top,
        'bottom', v_bot
    );
    v_new_wardrobe := v_wardrobe || jsonb_build_object(
        'unlocked', to_jsonb(v_unlocked_arr),
        'committedCode', v_code,
        'committedOutfit', v_outfit_obj,
        'lastCommitDate', v_taipei_today
    );
    v_dq := jsonb_set(v_dq, '{_avatar_wardrobe}', v_new_wardrobe, true);

    UPDATE public.student_profiles
    SET daily_quest = v_dq,
        updated_at = timezone('utc'::text, now())
    WHERE student_id = v_sid;

    RETURN jsonb_build_object(
        'ok', true,
        'committedCode', v_code,
        'committedOutfit', v_outfit_obj,
        'lastCommitDate', v_taipei_today,
        'wardrobe', v_new_wardrobe
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.wutai_get_student_committed_outfit(
    p_student_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sid TEXT := trim(COALESCE(p_student_id, ''));
    v_wardrobe JSONB := '{}'::jsonb;
    v_taipei_today TEXT := (timezone('Asia/Taipei', now()))::date::text;
BEGIN
    IF v_sid !~ '^\d{6}$' OR v_sid IN ('980000', '980001') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Invalid student_id');
    END IF;
    IF to_regclass('public.student_profiles') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'student_profiles unavailable');
    END IF;

    SELECT COALESCE(daily_quest->'_avatar_wardrobe', '{}'::jsonb)
    INTO v_wardrobe
    FROM public.student_profiles
    WHERE student_id = v_sid;

    RETURN jsonb_build_object(
        'ok', true,
        'committedCode', COALESCE(v_wardrobe->>'committedCode', ''),
        'lastCommitDate', COALESCE(v_wardrobe->>'lastCommitDate', ''),
        'taipeiToday', v_taipei_today
    );
END;
$$;

REVOKE ALL ON FUNCTION public.wutai_unlock_avatar_part(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_unlock_avatar_part(TEXT, TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_commit_daily_outfit(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wutai_commit_daily_outfit(TEXT, TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.wutai_get_student_committed_outfit(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wutai_get_student_committed_outfit(TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
