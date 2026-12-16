-- ============================================================
--  Частная поликлиника "Поликлиника+" — схема базы данных MySQL
--  Запуск: mysql -u root -p < schema.sql
-- ============================================================
CREATE DATABASE IF NOT EXISTS polyclinic
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE polyclinic;

DROP TABLE IF EXISTS visits_report, visit_services, patient_discounts,
  discounts, visits, services, doctors, specializations, patients;

-- Пациенты
CREATE TABLE patients (
  patient_id   INT AUTO_INCREMENT PRIMARY KEY,
  last_name    VARCHAR(60)  NOT NULL,
  first_name   VARCHAR(60)  NOT NULL,
  middle_name  VARCHAR(60)  NULL,
  birth_date   DATE         NOT NULL,
  phone        VARCHAR(20)  NOT NULL UNIQUE,
  email        VARCHAR(100) NULL,
  address      VARCHAR(200) NULL,
  insurance_policy VARCHAR(30) NULL,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Специализации врачей
CREATE TABLE specializations (
  specialization_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
);

-- Врачи
CREATE TABLE doctors (
  doctor_id         INT AUTO_INCREMENT PRIMARY KEY,
  last_name         VARCHAR(60) NOT NULL,
  first_name        VARCHAR(60) NOT NULL,
  middle_name       VARCHAR(60) NULL,
  specialization_id INT NOT NULL,
  qualification     VARCHAR(50) NULL,          -- категория/учёная степень
  cabinet           VARCHAR(10) NULL,
  phone             VARCHAR(20) NULL,
  email             VARCHAR(100) NULL,
  FOREIGN KEY (specialization_id) REFERENCES specializations(specialization_id)
);

-- Медицинские услуги
CREATE TABLE services (
  service_id   INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(150) NOT NULL,
  category     VARCHAR(80)  NOT NULL,
  price        DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  duration_min INT NOT NULL DEFAULT 30,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE
);

-- Скидки
CREATE TABLE discounts (
  discount_id  INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  percent      DECIMAL(5,2) NOT NULL CHECK (percent BETWEEN 0 AND 100),
  description  VARCHAR(255) NULL
);

-- Скидки пациентов
CREATE TABLE patient_discounts (
  patient_id  INT NOT NULL,
  discount_id INT NOT NULL,
  assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (patient_id, discount_id),
  FOREIGN KEY (patient_id)  REFERENCES patients(patient_id)  ON DELETE CASCADE,
  FOREIGN KEY (discount_id) REFERENCES discounts(discount_id) ON DELETE CASCADE
);

-- Приёмы (визиты)
CREATE TABLE visits (
  visit_id     INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  doctor_id    INT NOT NULL,
  visit_date   DATETIME NOT NULL,
  status       ENUM('scheduled','completed','cancelled') NOT NULL DEFAULT 'scheduled',
  diagnosis    VARCHAR(255) NULL,
  prescription VARCHAR(255) NULL,
  total_amount DECIMAL(10,2) NULL,   -- итог со скидкой
  discount_amount DECIMAL(10,2) NULL,
  notes        VARCHAR(255) NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id)  REFERENCES doctors(doctor_id)
);

-- Услуги, оказанные на приёме
CREATE TABLE visit_services (
  visit_id   INT NOT NULL,
  service_id INT NOT NULL,
  quantity   INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  price      DECIMAL(10,2) NOT NULL,  -- цена на момент оказания
  PRIMARY KEY (visit_id, service_id),
  FOREIGN KEY (visit_id)   REFERENCES visits(visit_id)   ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(service_id)
);

-- ---------- Вьюхи ----------

-- Фамилия и инициалы пациента
CREATE OR REPLACE VIEW v_patient_initials AS
SELECT patient_id,
       CONCAT(last_name, ' ',
              LEFT(first_name, 1), '.',
              IF(middle_name IS NULL, '', CONCAT(LEFT(middle_name, 1), '.'))
       ) AS short_name
FROM patients;

-- Выручка по специализациям врачей
CREATE OR REPLACE VIEW v_specialization_revenue AS
SELECT s.specialization_id,
       s.name AS specialization,
       COUNT(DISTINCT v.visit_id) AS visits_count,
       COALESCE(SUM(v.total_amount), 0) AS revenue
FROM specializations s
LEFT JOIN doctors d ON d.specialization_id = s.specialization_id
LEFT JOIN visits v  ON v.doctor_id = d.doctor_id AND v.status = 'completed'
GROUP BY s.specialization_id, s.name;

-- Отчёт по приёмам (детальная строка приём-услуга)
CREATE OR REPLACE VIEW visits_report AS
SELECT v.visit_id,
       vp.short_name AS patient,
       CONCAT(d.last_name, ' ', LEFT(d.first_name,1), '.', IFNULL(LEFT(d.middle_name,1),''), '.') AS doctor,
       sp.name AS specialization,
       v.visit_date,
       v.status,
       sv.name AS service,
       vs.quantity,
       vs.price,
       vs.quantity * vs.price AS line_total,
       v.discount_amount,
       v.total_amount
FROM visits v
JOIN v_patient_initials vp ON vp.patient_id = v.patient_id
JOIN doctors d           ON d.doctor_id  = v.doctor_id
JOIN specializations sp  ON sp.specialization_id = d.specialization_id
LEFT JOIN visit_services vs ON vs.visit_id = v.visit_id
LEFT JOIN services sv       ON sv.service_id = vs.service_id;

-- ---------- Демо-данные ----------
INSERT INTO specializations (name, description) VALUES
 ('Терапия','Врач общей практики'),
 ('Кардиология','Диагностика и лечение болезней сердца'),
 ('Педиатрия','Медицинское обслуживание детей'),
 ('Неврология','Заболевания нервной системы'),
 ('Офтальмология','Заболевания глаз'),
 ('Стоматология','Лечение зубов');

INSERT INTO doctors (last_name, first_name, middle_name, specialization_id, qualification, cabinet, phone, email) VALUES
 ('Иванова','Мария','Сергеевна',1,'Высшая категория','201','+7-912-000-11-22','ivanova@clinic.ru'),
 ('Петров','Алексей','Николаевич',2,'К.м.н., высшая категория','305','+7-912-000-22-33','petrov@clinic.ru'),
 ('Сидорова','Елена','Викторовна',3,'Первая категория','102','+7-912-000-33-44','sidorova@clinic.ru'),
 ('Кузнецов','Дмитрий','Андреевич',4,'Высшая категория','210','+7-912-000-44-55','kuznetsov@clinic.ru'),
 ('Смирнова','Ольга','Павловна',5,'Первая категория','118','+7-912-000-55-66','smirnova@clinic.ru'),
 ('Волков','Игорь','Степанович',6,'Высшая категория','121','+7-912-000-66-77','volkov@clinic.ru');

INSERT INTO services (name, category, price, duration_min) VALUES
 ('Приём (осмотр) терапевта','Консультации',1200,30),
 ('Приём (осмотр) кардиолога','Консультации',1800,40),
 ('Приём (осмотр) педиатра','Консультации',1300,30),
 ('Приём (осмотр) невролога','Консультации',1700,40),
 ('ЭКГ','Функциональная диагностика',900,20),
 ('УЗИ органов брюшной полости','УЗИ',2200,45),
 ('Общий анализ крови','Лаборатория',650,15),
 ('Биохимический анализ крови','Лаборатория',1450,15),
 ('Анализ мочи общий','Лаборатория',550,10),
 ('Лечение кариеса','Стоматология',3500,60),
 ('Профессиональная гигиена полости рта','Стоматология',2800,45),
 ('Приём (осмотр) офтальмолога','Консультации',1500,30),
 ('Проверка зрения (рефрактометрия)','Диагностика',800,20),
 ('Вакуумный массаж','Процедуры',1100,30),
 ('Справка для бассейна','Документы',700,15);

INSERT INTO discounts (name, percent, description) VALUES
 ('Постоянный пациент',5,'Скидка при сумме всех визитов более 30 000 руб.'),
 ('Юбилей',10,'Скидка в месяц рождения'),
 ('Социальная',15,'Пенсионеры и инвалиды'),
 ('Семейная',7,'Более двух членов семьи в базе клиники'),
 ('Корпоративная',12,'Договор с работодателем');

INSERT INTO patients (last_name, first_name, middle_name, birth_date, phone, email, address, insurance_policy) VALUES
 ('Козлов','Артём','Игоревич','1985-03-14','+7-900-111-22-33','kozlov@mail.ru','г. Воронеж, ул. Ленина, 10, кв.5','OMS-0011223'),
 ('Новикова','Дарья','Сергеевна','1992-07-08','+7-900-222-33-44','novikova@mail.ru','г. Воронеж, пр. Революции, 25','OMS-0022334'),
 ('Морозов','Владимир','Петрович','1958-01-20','+7-900-333-44-55','morozov@mail.ru','г. Воронеж, ул. 20-летия Октября, 104, кв.12','OMS-0033445'),
 ('Фёдорова','Анна','Михайловна','2015-09-02','+7-900-444-55-66','fedorova.anna@gmail.com','г. Воронеж, ул. Кольцовская, 7, кв.3','OMS-0044556'),
 ('Богданов','Кирилл','Дмитриевич','1978-11-30','+7-900-555-66-77','bogdanov@yandex.ru','г. Воронеж, Московский пр., 87, кв.45','OMS-0055667'),
 ('Титова','Софья','Александровна','1969-05-17','+7-900-666-77-88','titova@gmail.com','г. Воронеж, ул. Плехановская, 54, кв.9','OMS-0066778'),
 ('Раков','Никита','Олегович','2001-02-25','+7-900-777-88-99','rakov.n@mail.ru','г. Воронеж, ул. Лизюкова, 6, кв.71','OMS-0077889'),
 ('Зайцева','Мария','Владимировна','1990-12-09','+7-900-888-99-00','zayceva@inbox.ru','г. Воронеж, бул. Победы, 23, кв.2','OMS-0088990');

INSERT INTO patient_discounts (patient_id, discount_id) VALUES
 (1,1),(3,3),(4,4),(5,5),(6,3),(8,1);

INSERT INTO visits (patient_id, doctor_id, visit_date, status, diagnosis, prescription, total_amount, discount_amount) VALUES
 (1,1,'2026-10-05 09:00:00','completed','ОРВИ, неосложнённое','Парацетамол, обильное тёплое питье',1200.00,0.00),
 (2,2,'2026-10-07 11:30:00','completed','Гипертоническая болезнь I ст.','Эналаприл 10 мг 2 р/д',2700.00,0.00),
 (3,2,'2026-10-12 14:00:00','completed','ИБС. Стенокардия напряжения FC II','Бисопролол, аспирин',4655.00,815.00),
 (4,3,'2026-10-15 08:30:00','completed','ОРВИ','Симптоматическая терапия',1300.00,0.00),
 (5,4,'2026-10-20 16:00:00','completed','Остеохондроз поясничного отдела','НПВС, физиотерапия',2800.00,0.00),
 (6,1,'2026-10-22 10:00:00','completed','Диспансеризация',NULL,1850.00,325.00),
 (7,5,'2026-11-03 13:00:00','completed','Миопия слабой степени','Очки для дали',2300.00,0.00),
 (8,6,'2026-11-10 15:30:00','completed','Кариес 26 зуба','Пломбирование',3500.00,350.00),
 (1,6,'2026-11-17 09:30:00','completed','Профилактическая гигиена',NULL,2800.00,140.00),
 (2,1,'2026-11-24 12:00:00','completed','Справка для бассейна',NULL,700.00,0.00),
 (3,4,'2026-12-01 10:00:00','completed','Головная боль напряжения','Магнезия, режим',2565.00,445.00),
 (5,2,'2026-12-10 11:00:00','scheduled',NULL,NULL,NULL,NULL),
 (6,3,'2026-12-18 09:00:00','scheduled',NULL,NULL,NULL,NULL),
 (7,1,'2026-12-22 14:30:00','scheduled',NULL,NULL,NULL,NULL),
 (8,5,'2026-12-25 10:30:00','cancelled',NULL,NULL,NULL,NULL);

INSERT INTO visit_services (visit_id, service_id, quantity, price) VALUES
 (1,1,1,1200),(2,2,1,1800),(2,5,1,900),
 (3,2,1,1800),(3,5,1,900),(3,8,1,1450),(3,6,1,2200),
 (4,3,1,1300),(5,4,1,1700),(5,14,1,1100),
 (6,1,1,1200),(6,7,1,650),
 (7,12,1,1500),(7,13,1,800),
 (8,10,1,3500),(9,11,1,2800),(10,15,1,700),
 (11,4,1,1700),(11,7,1,650),(11,9,1,550);
