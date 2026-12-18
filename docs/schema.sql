-- 東海大學勵學基金平台｜資料表草案（PostgreSQL 15+）
-- 對應前端示範站 assets/data.js 的資料結構；欄位命名採 snake_case。
-- 原則：個資最小化（身分證字號、完整帳號留在東海學生資訊網，需要時才即時查詢；不存勵學身分的認定原因）、狀態變更全部寫入 item_events（只增不改）、
--       簽名綁定內容雜湊、撥款帳號加密存放並只顯示末四碼。

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============ 人員與身分 ============
CREATE TABLE students (                       -- 由校務系統學籍資料每日同步，不在本平台修改
  student_no    varchar(12) PRIMARY KEY,      -- 學號，例：S00030418
  name          text        NOT NULL,
  dept          text        NOT NULL,
  year          smallint    NOT NULL,
  enroll_status text        NOT NULL,         -- 在學／休學／延畢…（休學、延畢不得參加）
  email         text        NOT NULL,         -- 學校信箱
  synced_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eligibility (                    -- 勵學身分名冊（由生輔組名冊同步）；只存「是否具資格」與生效區間，不存認定原因
  student_no     varchar(12) REFERENCES students,
  term           varchar(6)  NOT NULL,        -- 例：115-1
  eligible       boolean     NOT NULL,
  effective_from date        NOT NULL,
  effective_to   date,
  source         text        NOT NULL,        -- 生輔組名冊／師長推薦
  synced_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_no, term, effective_from)
);

CREATE TABLE staff (                          -- 後台使用者：勵學基金辦公室承辦、唯讀稽核
  staff_id   varchar(20) PRIMARY KEY,         -- 人事代號（由學校 SSO 帶回）
  name       text NOT NULL,
  role       text NOT NULL CHECK (role IN ('office', 'auditor')),
  active     boolean NOT NULL DEFAULT true
);

-- ============ 計畫與應繳項目 ============
CREATE TYPE item_state AS ENUM ('todo', 'draft', 'submitted', 'approved', 'returned');

CREATE TABLE item_defs (                      -- 每學期的應繳項目設定（對應 data.js ITEM_DEFS）
  term          varchar(6) NOT NULL,
  plan_type     text       NOT NULL,          -- practice／cross／peer／liberal／ucan／common
  key           text       NOT NULL,          -- app／log／eval／proof／pre／post…
  stage         text       NOT NULL,          -- 申請／執行／期末
  title         text       NOT NULL,
  kind          text       NOT NULL CHECK (kind IN ('form', 'log', 'upload', 'link')),
  form_code     text,                         -- practiceApp、ucanRound…（表單欄位定義放在 form_defs）
  opens_at      timestamptz,
  due_at        timestamptz NOT NULL,
  needs_signature       boolean NOT NULL DEFAULT false,
  sign_comment_required boolean NOT NULL DEFAULT false,
  amount        integer,                      -- 樂學培育每一輪的固定金額
  after_key     text,                         -- 期末輪要與哪一輪比對（ucan.post → pre）
  PRIMARY KEY (term, plan_type, key)
);

CREATE TABLE due_overrides (                  -- 承辦延長收件（LX.extendDue）
  term       varchar(6) NOT NULL,
  plan_type  text       NOT NULL,
  key        text       NOT NULL,
  due_at     timestamptz NOT NULL,
  created_by varchar(20) REFERENCES staff,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (term, plan_type, key),
  FOREIGN KEY (term, plan_type, key) REFERENCES item_defs
);

CREATE TABLE plans (
  plan_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_no   varchar(12) NOT NULL REFERENCES students,
  term         varchar(6)  NOT NULL,
  plan_type    text        NOT NULL,
  role         text,                          -- 組伴：受輔者／輔導者；共通職能：幹部類別
  category     text,                          -- 跨域類別
  topic        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_no, term, plan_type, topic) -- 跨域每學期限 1 個主題由應用層再檢查
);

CREATE TABLE items (
  item_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id      uuid NOT NULL REFERENCES plans ON DELETE CASCADE,
  key          text NOT NULL,
  state        item_state NOT NULL DEFAULT 'todo',
  data         jsonb NOT NULL DEFAULT '{}',   -- 表單內容（欄位依 form_code）
  submitted_at timestamptz,
  reviewed_at  timestamptz,
  late         boolean NOT NULL DEFAULT false,
  version      integer NOT NULL DEFAULT 1,    -- 樂觀鎖：PATCH 需帶 If-Match，避免兩個分頁互蓋
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, key)
);

CREATE TABLE log_entries (                    -- 學習紀錄（時數規則在應用層的 logStats 計算，與前端共用同一份規則）
  entry_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id    uuid NOT NULL REFERENCES items ON DELETE CASCADE,
  day        date NOT NULL,
  start_time time,                            -- 組伴學習記起訖時間
  end_time   time,
  hours      numeric(4,1),                    -- 其他計畫直接記時數
  text       text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time) OR hours > 0)
);

CREATE TABLE files (                          -- 上傳檔放物件儲存（S3 相容或校內 NAS），這裡只存中繼資料
  file_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id     uuid NOT NULL REFERENCES items ON DELETE CASCADE,
  slot        text,                           -- 例：職業興趣探索、本學期課表
  name        text NOT NULL,
  mime        text NOT NULL,
  size_bytes  integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
  object_key  text NOT NULL,
  sha256      bytea NOT NULL,
  scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'clean', 'infected')),
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE item_events (                    -- 歷程與稽核：只增不改（對應前端 x.thread）
  event_id   bigserial PRIMARY KEY,
  item_id    uuid NOT NULL REFERENCES items,
  actor_type text NOT NULL CHECK (actor_type IN ('student', 'office', 'mentor', 'system')),
  actor_id   text,
  action     text NOT NULL,                   -- submit／resubmit／withdraw／sign／approve／return／comment
  text       text,
  at         timestamptz NOT NULL DEFAULT now(),
  ip         inet,
  user_agent text
);
CREATE RULE item_events_no_update AS ON UPDATE TO item_events DO INSTEAD NOTHING;
CREATE RULE item_events_no_delete AS ON DELETE TO item_events DO INSTEAD NOTHING;

-- ============ 指導老師簽名（老師不需要帳號） ============
CREATE TABLE signatures (
  signature_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id        uuid NOT NULL REFERENCES items ON DELETE CASCADE,
  mentor_name    text NOT NULL,
  mentor_title   text,
  comment        text,
  image_key      text NOT NULL,               -- 手寫簽名 PNG（物件儲存）
  content_sha256 bytea NOT NULL,              -- 簽名當下內容的 SHA-256（RFC 8785 JSON 正規化後計算）
  method         text NOT NULL CHECK (method IN ('當面簽名', '簽名連結')),
  device         text,
  ip             inet,
  signed_at      timestamptz NOT NULL DEFAULT now(),
  revoked_at     timestamptz                  -- 學生清除或內容變更後重簽時填入；舊簽名保留供稽核
);
CREATE UNIQUE INDEX one_active_signature ON signatures (item_id) WHERE revoked_at IS NULL;

CREATE TABLE sign_links (                     -- 一次性簽名連結；只存 token 的雜湊
  token_sha256 bytea PRIMARY KEY,
  item_id      uuid NOT NULL REFERENCES items ON DELETE CASCADE,
  mentor_email text,                          -- 選填：由系統寄送連結到老師學校信箱
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ============ 公告 ============
CREATE TABLE notices (
  notice_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term         varchar(6) NOT NULL,
  cat          text NOT NULL CHECK (cat IN ('重要', '提醒', '活動', '說明')),
  title        text NOT NULL,
  body         text NOT NULL,                 -- 純文字，前端跳脫後再轉換行與 https 連結
  pinned       boolean NOT NULL DEFAULT false,
  target_types text[],                        -- NULL＝全部學生
  target_students varchar(12)[],              -- 提醒未繳者時指定學生
  ref_plan_type text, ref_key text,           -- 連到某個應繳項目
  created_by   varchar(20) REFERENCES staff,
  created_at   timestamptz NOT NULL DEFAULT now(),
  edited_at    timestamptz,
  deleted_at   timestamptz
);
CREATE TABLE notice_reads (
  notice_id  uuid REFERENCES notices ON DELETE CASCADE,
  student_no varchar(12) REFERENCES students,
  read_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notice_id, student_no)
);

-- ============ 活動資訊（各單位自辦；本平台只負責傳遞與推薦） ============
CREATE TABLE activities (
  activity_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ext_ref      text UNIQUE,                   -- 來源單位的活動編號（推送冪等鍵）
  title        text NOT NULL,
  unit         text NOT NULL,
  facet        text NOT NULL,                 -- 博雅認證／職涯輔導／共通職能／學務處活動／勵學基金
  level        text,                          -- 博雅等級 L0–L2
  starts_at    timestamptz NOT NULL,
  ends_at      timestamptz,
  place        text,
  quota        integer,
  reg_deadline timestamptz,
  reg_url      text NOT NULL,                 -- 報名連結（活動報名系統或單位表單）
  reward       text,                          -- 可認列的內容說明
  for_types    text[],                        -- 推薦給哪些計畫的學生；NULL＝全部勵學生
  description  text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE activity_saves (
  activity_id uuid REFERENCES activities ON DELETE CASCADE,
  student_no  varchar(12) REFERENCES students,
  saved_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (activity_id, student_no)
);

-- ============ 勵學金（取代多元培育資料庫） ============
CREATE TABLE payout_accounts (                -- 撥款帳戶顯示用快取：完整帳號與身分證字號留在東海學生資訊網，產生出納清冊時由後端即時查詢、不落地
  student_no  varchar(12) PRIMARY KEY REFERENCES students,
  bank_code   char(3) NOT NULL,               -- 金融機構代號（依財金資訊公司現行清單，不寫死在前端）
  last4       char(4) NOT NULL,
  holder      text    NOT NULL,
  source      text    NOT NULL DEFAULT '東海學生資訊網（學雜費退費帳戶）',
  verified_at date
);

CREATE TABLE batches (                        -- 每月撥款批次：draft → sent（送出納組）→ paid（入帳）
  batch_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month      char(7) NOT NULL,                -- 2026-12
  title      text NOT NULL,
  status     text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid')),
  created_by varchar(20) REFERENCES staff,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at    timestamptz,
  paid_at    date
);

CREATE TABLE awards (                         -- 已核定的勵學金（本平台審核通過或外部單位匯入）
  award_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_no  varchar(12) NOT NULL REFERENCES students,
  plan_id     uuid REFERENCES plans,          -- 外部單位匯入者為 NULL
  ref         text NOT NULL UNIQUE,           -- 冪等鍵：本平台為 item/plan id；外部為 'ext:單位:對方編號'
  facet       text NOT NULL,                  -- 輔導面向
  title       text NOT NULL,
  amount      integer CHECK (amount BETWEEN 0 AND 100000),   -- NULL＝待承辦核定（博雅、共通職能）
  hours       numeric(5,1),
  approved_at timestamptz NOT NULL,
  source      text NOT NULL,                  -- 本平台審核／實習與學生成就中心／學務處處本部…
  batch_id    uuid REFERENCES batches
);
CREATE INDEX awards_unbatched ON awards (approved_at) WHERE batch_id IS NULL;

CREATE TABLE credit_sources (                 -- 可呼叫匯入 API 的外部單位；金鑰放金鑰管理服務，這裡只存參照
  unit        text PRIMARY KEY,
  hmac_key_ref text NOT NULL,
  allowed_facets text[] NOT NULL,
  active      boolean NOT NULL DEFAULT true
);

-- ============ 稽核 ============
CREATE TABLE audit_log (                      -- 後台敏感動作（查看帳戶、匯出批次、延長收件、核定金額）
  id        bigserial PRIMARY KEY,
  staff_id  varchar(20),
  action    text NOT NULL,
  target    text,
  detail    jsonb,
  at        timestamptz NOT NULL DEFAULT now(),
  ip        inet
);
