-- ЛР №3. Схема Main Database (PostgreSQL 16) — соответствует ER-диаграмме docs/erd.mmd
-- Таблицы payments и registry_sync_tasks в срезе ВИ-01 не используются кодом,
-- но входят в модель данных системы (FR-03..FR-06, FR-10).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS registry_sync_tasks, registrations, payments, purchase_items, purchases,
  course_completions, course_prerequisites, courses, listeners, users CASCADE;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         varchar(255) NOT NULL UNIQUE,
  password_hash varchar(255),                              -- NULL при входе через университетскую УЗ (A-03)
  role          varchar(20)  NOT NULL CHECK (role IN ('STUDENT', 'ADMIN', 'ACCOUNTANT')),
  created_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE listeners (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid         NOT NULL REFERENCES users(id),
  full_name     varchar(200) NOT NULL,
  email         varchar(255),
  birth_date    date,
  created_at    timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_listeners_owner ON listeners(owner_user_id);

CREATE TABLE courses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code          varchar(20)  NOT NULL UNIQUE,
  title         varchar(200) NOT NULL,
  description   text,
  price_kopecks integer      NOT NULL CHECK (price_kopecks >= 0),
  capacity      integer      NOT NULL CHECK (capacity > 0),
  seats_taken   integer      NOT NULL DEFAULT 0,
  status        varchar(10)  NOT NULL CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED')),
  starts_on     date,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_courses_seats CHECK (seats_taken BETWEEN 0 AND capacity)
);

-- *..* : курс ↔ курсы-предпосылки
CREATE TABLE course_prerequisites (
  course_id              uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  prerequisite_course_id uuid NOT NULL REFERENCES courses(id),
  PRIMARY KEY (course_id, prerequisite_course_id),
  CHECK (course_id <> prerequisite_course_id)
);

-- *..* : слушатель ↔ пройденные курсы
CREATE TABLE course_completions (
  listener_id  uuid NOT NULL REFERENCES listeners(id) ON DELETE CASCADE,
  course_id    uuid NOT NULL REFERENCES courses(id),
  completed_on date NOT NULL,
  PRIMARY KEY (listener_id, course_id)
);

CREATE TABLE purchases (
  id             uuid PRIMARY KEY,
  buyer_user_id  uuid        NOT NULL REFERENCES users(id),
  status         varchar(20) NOT NULL CHECK (status IN ('PENDING_PAYMENT', 'PAID', 'CANCELLED')),
  total_kopecks  integer     NOT NULL CHECK (total_kopecks >= 0),
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_purchases_buyer ON purchases(buyer_user_id);

CREATE TABLE purchase_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id   uuid    NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  listener_id   uuid    NOT NULL REFERENCES listeners(id),
  course_id     uuid    NOT NULL REFERENCES courses(id),
  price_kopecks integer NOT NULL CHECK (price_kopecks >= 0),
  CONSTRAINT uq_purchase_item UNIQUE (purchase_id, listener_id, course_id)
);
CREATE INDEX ix_purchase_items_pair ON purchase_items(listener_id, course_id);

-- 0..1 платёж на покупку (UNIQUE purchase_id)
CREATE TABLE payments (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id            uuid        NOT NULL UNIQUE REFERENCES purchases(id),
  method                 varchar(10) NOT NULL CHECK (method IN ('CARD', 'CASH')),
  amount_kopecks         integer     NOT NULL CHECK (amount_kopecks >= 0),
  status                 varchar(20) NOT NULL CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED')),
  gateway_transaction_id varchar(100) UNIQUE,              -- только для CARD
  recorded_by_user_id    uuid REFERENCES users(id),        -- сотрудник бухгалтерии, только для CASH
  paid_at                timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now()
);

-- 0..1 регистрация на позицию покупки (UNIQUE purchase_item_id)
CREATE TABLE registrations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_item_id uuid        NOT NULL UNIQUE REFERENCES purchase_items(id),
  listener_id      uuid        NOT NULL REFERENCES listeners(id),
  course_id        uuid        NOT NULL REFERENCES courses(id),
  status           varchar(20) NOT NULL CHECK (status IN ('CONFIRMED', 'CANCELLED')),
  confirmed_at     timestamptz NOT NULL,
  cancelled_at     timestamptz
);
CREATE UNIQUE INDEX uq_registrations_active ON registrations(listener_id, course_id) WHERE status = 'CONFIRMED';

CREATE TABLE registry_sync_tasks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid        NOT NULL REFERENCES registrations(id),
  operation       varchar(10) NOT NULL CHECK (operation IN ('CREATE', 'UPDATE', 'DELETE')),
  status          varchar(10) NOT NULL CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
  attempts        integer     NOT NULL DEFAULT 0,
  last_error      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_sync_tasks_status ON registry_sync_tasks(status);
