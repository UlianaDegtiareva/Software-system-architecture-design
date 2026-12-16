-- Демонстрационные данные для ВИ-01
INSERT INTO users (id, email, role) VALUES
  ('11111111-1111-4111-8111-111111111111', 'ivanova@student.example.ru', 'STUDENT'),
  ('22222222-2222-4222-8222-222222222222', 'admin@univ.example.ru',      'ADMIN');

INSERT INTO listeners (id, owner_user_id, full_name) VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Иванова Мария Сергеевна'),
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Иванов Пётр Сергеевич');

INSERT INTO courses (id, code, title, price_kopecks, capacity, seats_taken, status) VALUES
  ('cccccccc-0000-4000-8000-000000000001', 'PY-101', 'Python. Базовый курс',        1500000, 20, 5,  'OPEN'),
  ('cccccccc-0000-4000-8000-000000000002', 'PY-201', 'Python. Анализ данных',       2500000, 15, 3,  'OPEN'),
  ('cccccccc-0000-4000-8000-000000000003', 'EN-B2',  'Английский язык B2',          1800000, 10, 9,  'OPEN'),
  ('cccccccc-0000-4000-8000-000000000004', 'PH-100', 'Фотография для начинающих',    900000, 12, 0,  'CLOSED');

-- PY-201 требует пройденного PY-101
INSERT INTO course_prerequisites (course_id, prerequisite_course_id) VALUES
  ('cccccccc-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001');

-- Мария уже прошла PY-101, Пётр — нет
INSERT INTO course_completions (listener_id, course_id, completed_on) VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '2026-06-30');
