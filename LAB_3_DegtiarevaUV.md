# Лабораторная работа №3. Принципы проектирования на уровне методов и классов

## Титульный блок

| Поле | Значение |
|---|---|
| **Учащийся** | Дегтярева Ульяна Владимировна |
| **Группа** | РИС23-1 |
| **Вариант** | Вариант №6 — Система регистрации и оплаты некредитных курсов университета |
| **Ссылка на работу №1** | [README ЛР №1](https://github.com/UlianaDegtiareva/Software-system-architecture-design/blob/lab1/Lab%20Work%20%E2%84%961/docs/LAB1_DegtiarevaUV.md) |
| **Ссылка на работу №2** | [README ЛР №2](https://github.com/UlianaDegtiareva/Software-system-architecture-design/blob/lab2_C4/Lab%20Work%20%E2%84%962/docs/Degtiareva_UV_V6.md) |
| **Хранилище** | [GitHub](https://github.com/UlianaDegtiareva/Software-system-architecture-design) |
| **Выбранный вариант использования** | ВИ-01 [ФТ-01, ФТ-02] Оформить покупку: добавить слушателей и курсы в одну покупку с проверкой предварительных требований |
| **Инструмент диаграмм** | Mermaid, drawio|

**Тема:** Использование принципов проектирования на уровне методов и классов.

**Цель:** Получить опыт проектирования и реализации модулей с использованием принципов KISS, YAGNI, DRY, SOLID и других.

---

## Краткое описание выбранного варианта использования

Студент формирует одну покупку, в которой несколько слушателей записываются на несколько курсов (ФТ-01). Перед созданием покупки система проверяет предварительные требования каждого курса для каждого слушателя (ФТ-02), наличие свободных мест и отсутствие повторной записи; при успехе покупка сохраняется со статусом `PENDING_PAYMENT`, места резервируются атомарно, а клиент получает состав и сумму для перехода к оплате (ВИ-03/ВИ-04). Сценарий выбран потому, что в нём сосредоточена основная деловая логика системы: три независимых правила записи, фиксация цены, защита от гонки за последнее место. Участвуют компоненты Backend API: REST Controllers, Auth & Access Service, Registration Service, Course Service и Repositories, а также контейнер Main Database (PostgreSQL 16).

---

## Оглавление

1. [Диаграмма контейнеров](#1-диаграмма-контейнеров)
2. [Диаграмма компонентов](#2-диаграмма-компонентов)
3. [Диаграмма последовательности](#3-диаграмма-последовательности)
4. [Модель базы данных](#4-модель-базы-данных)
5. [Применение основных принципов разработки](#5-применение-основных-принципов-разработки)
6. [Дополнительные принципы разработки](#6-дополнительные-принципы-разработки)
7. [Сборка и запуск](#7-сборка-и-запуск)

---

## 1. Диаграмма контейнеров

Диаграмма контейнеров из ЛР №2, перерисованная в Mermaid в нотации C4. Оранжевым выделены контейнеры, через которые проходит ВИ-01, и связи между ними.

![Диаграмма контейнеров](./docs/c4/02-containers.png)

**Детализируемый контейнер — `Backend API`** (тёмно-оранжевый). Web Application и Database (светло-оранжевые) участвуют в сценарии как клиент и хранилище. Registry Sync Service, Notification Service и Message Broker в ВИ-01 не задействованы: покупка до оплаты не передаётся в реестр.

---

## 2. Диаграмма компонентов

Компоненты контейнера Backend API из ЛР №2. Компоненты [1]–[5], для которых приведён код, выделены оранжевым, остальные (голубые) в срезе не реализованы.

![Диаграмма компонентов](./docs/c4/03-components.png)

Структура кода повторяет слои: `api` → `auth` → `application` (службы) → `domain` (предметная область) → `persistence` (хранилище) → `db/schema.sql` (БД).

---

## 3. Диаграмма последовательности

Вариант использования ВИ-01 «Оформить покупку». Показан полный жизненный цикл запроса: клиент → REST Controllers → Auth & Access Service → Registration Service → Course Service → предметная область → Repositories → Database → ответ.

![Диаграмма последовательности](./docs/sequence.png)

**Пояснения к сценарию:**

Web Application отправляет запрос POST /api/purchases с JWT-токеном и данными заявки. Компонент Auth & Access Service проверяет подлинность токена с помощью JwtAuthGuard и наличие роли STUDENT с помощью RolesGuard. ValidationPipe проверяет корректность полученного DTO.

После успешной проверки REST Controllers передаёт данные в Registration Service через PurchaseService.createPurchase(userId, dto). Сервис проверяет принадлежность выбранных слушателей текущему пользователю и получает необходимые данные из других компонентов системы. Через Course Service загружаются открытые курсы с предварительными требованиями и сведения о пройденных курсах. Через Repositories дополнительно получаются данные об активных регистрациях слушателей на выбранные курсы.

На основе полученных данных Registration Service формирует EnrollmentContext и выполняет проверки бизнес-правил: соблюдение предварительных требований к курсам, наличие свободных мест и отсутствие повторных регистраций. Все три правила вызываются внутри Registration Service и работают с уже сформированным контекстом, не обращаясь самостоятельно к базе данных.

Первая точка ветвления alt: если обнаружены нарушения бизнес-правил, Registration Service передаёт список нарушений в REST Controllers. DomainExceptionFilter преобразует доменную ошибку в HTTP-ответ 422 ENROLLMENT_REJECTED, после чего Web Application отображает пользователю причины отказа. Если все проверки пройдены, внутри Registration Service создаётся доменный объект покупки с помощью Purchase.create(userId, requests, courses). На его основе формируются данные покупки, включая её состав и итоговую сумму.

Далее Registration Service передаёт объект покупки в Repositories через PurchaseWriter.save(purchase). Репозиторий начинает транзакцию и выполняет условное обновление записей о курсах для резервирования свободных мест. Вторая точка ветвления alt: если к моменту резервирования свободные места уже заняты другим покупателем (affected = 0), транзакция отменяется с помощью ROLLBACK. Ошибка SeatsExhaustedError передаётся обратно через Registration Service в REST Controllers, где DomainExceptionFilter преобразует её в HTTP-ответ 409 SEATS_EXHAUSTED. Web Application сообщает пользователю об отсутствии свободных мест.

Если резервирование прошло успешно, репозиторий сохраняет основную запись покупки и её позиции в таблицах purchases и purchase_items, после чего фиксирует транзакцию с помощью COMMIT. Затем Registration Service передаёт в REST Controllers данные созданной покупки. Web Application получает ответ 201 Created и отображает пользователю подтверждение оформления, состав покупки и итоговую сумму.

---

## 4. Модель базы данных

DDL: [`db/schema.sql`](./db/schema.sql). Обозначения: `PK` — первичный ключ, `FK` — внешний, `UK` — уникальный; в комментарии `NN` — NOT NULL (обязательное поле), `NULL` — необязательное.

```mermaid
erDiagram
    USERS {
        uuid id PK "NN"
        varchar email UK "NN, 255"
        varchar password_hash "NULL, при SSO не заполняется"
        varchar role "NN: STUDENT | ADMIN | ACCOUNTANT"
        timestamptz created_at "NN"
    }

    LISTENERS {
        uuid id PK "NN"
        uuid owner_user_id FK "NN"
        varchar full_name "NN, 200"
        varchar email "NULL"
        date birth_date "NULL"
        timestamptz created_at "NN"
    }

    COURSES {
        uuid id PK "NN"
        varchar code UK "NN, 20"
        varchar title "NN, 200"
        text description "NULL"
        integer price_kopecks "NN, >= 0"
        integer capacity "NN, > 0"
        integer seats_taken "NN, 0..capacity"
        varchar status "NN: DRAFT | OPEN | CLOSED"
        date starts_on "NULL"
        timestamptz created_at "NN"
    }

    COURSE_PREREQUISITES {
        uuid course_id PK, FK "NN"
        uuid prerequisite_course_id PK, FK "NN"
    }

    COURSE_COMPLETIONS {
        uuid listener_id PK, FK "NN"
        uuid course_id PK, FK "NN"
        date completed_on "NN"
    }

    PURCHASES {
        uuid id PK "NN"
        uuid buyer_user_id FK "NN"
        varchar status "NN: PENDING_PAYMENT | PAID | CANCELLED"
        integer total_kopecks "NN, >= 0"
        timestamptz created_at "NN"
    }

    PURCHASE_ITEMS {
        uuid id PK "NN"
        uuid purchase_id FK "NN"
        uuid listener_id FK "NN"
        uuid course_id FK "NN"
        integer price_kopecks "NN, цена на момент покупки"
    }

    PAYMENTS {
        uuid id PK "NN"
        uuid purchase_id FK, UK "NN"
        varchar method "NN: CARD | CASH"
        integer amount_kopecks "NN"
        varchar status "NN: PENDING | SUCCEEDED | FAILED | REFUNDED"
        varchar gateway_transaction_id UK "NULL, только CARD"
        uuid recorded_by_user_id FK "NULL, только CASH"
        timestamptz created_at "NN"
        timestamptz paid_at "NULL"
    }

    REGISTRATIONS {
        uuid id PK "NN"
        uuid purchase_item_id FK, UK "NN"
        uuid listener_id FK "NN"
        uuid course_id FK "NN"
        varchar status "NN: CONFIRMED | CANCELLED"
        timestamptz confirmed_at "NN"
        timestamptz cancelled_at "NULL"
    }

    REGISTRY_SYNC_TASKS {
        uuid id PK "NN"
        uuid registration_id FK "NN"
        varchar operation "NN: CREATE | UPDATE | DELETE"
        varchar status "NN: PENDING | SENT | FAILED"
        integer attempts "NN, default 0"
        text last_error "NULL"
        timestamptz created_at "NN"
        timestamptz updated_at "NN"
    }

    USERS ||--o{ LISTENERS : "владеет (0..*)"
    USERS ||--o{ PURCHASES : "оформляет (0..*)"
    USERS |o--o{ PAYMENTS : "фиксирует наличные (0..1 — 0..*)"

    COURSES ||--o{ COURSE_PREREQUISITES : "требует"
    COURSES ||--o{ COURSE_PREREQUISITES : "является предпосылкой"

    LISTENERS ||--o{ COURSE_COMPLETIONS : "прошёл"
    COURSES ||--o{ COURSE_COMPLETIONS : "пройден"

    PURCHASES ||--|{ PURCHASE_ITEMS : "содержит (1..*)"
    LISTENERS ||--o{ PURCHASE_ITEMS : "слушатель"
    COURSES ||--o{ PURCHASE_ITEMS : "курс"

    PURCHASES ||--o| PAYMENTS : "оплачивается (0..1)"
    PURCHASE_ITEMS ||--o| REGISTRATIONS : "подтверждается (0..1)"

    LISTENERS ||--o{ REGISTRATIONS : "записан"
    COURSES ||--o{ REGISTRATIONS : "на курс"

    REGISTRATIONS ||--o{ REGISTRY_SYNC_TASKS : "синхронизируется"
```

Связи «многие-ко-многим» в концептуальном виде (на физической модели они реализованы таблицами-связками `COURSE_PREREQUISITES` и `COURSE_COMPLETIONS`):

```mermaid
erDiagram
    COURSES {
        uuid id PK
        varchar code UK
    }

    LISTENERS {
        uuid id PK
        varchar full_name
    }

    COURSES }o--o{ COURSES : "имеет предварительные требования"
    LISTENERS }o--o{ COURSES : "завершил"
```

**Пояснения:**

Пользователь (USERS) оформляет покупки на своих слушателей (LISTENERS). Слушатель отделён от учётной записи пользователя, поскольку по ФТ-01 одна покупка может включать нескольких людей, не имеющих собственного входа в систему. Связь между пользователем и слушателями также позволяет проверять принадлежность выбранных слушателей покупателю.

Кратности связей определяются бизнес-правилами. Покупка должна содержать хотя бы одну позицию (PURCHASES ||--|{ PURCHASE_ITEMS, 1..*). Каждая позиция покупки относится к одному слушателю и одному курсу и сохраняет цену на момент оформления. Составное ограничение UNIQUE (purchase_id, listener_id, course_id) предотвращает повторное добавление одной и той же пары «слушатель — курс» в рамках одной покупки.

У одной покупки может быть не более одного платежа (0..1); это ограничение обеспечивается уникальностью PAYMENTS.purchase_id. Платёж может быть зарегистрирован сотрудником бухгалтерии при наличной оплате, поэтому recorded_by_user_id является необязательным. Для карточной оплаты предусмотрен идентификатор транзакции платёжного шлюза.

Каждая позиция покупки может иметь не более одной связанной регистрации (0..1), что обеспечивается уникальностью REGISTRATIONS.purchase_item_id. Согласно ФТ-05, регистрация создаётся после успешной оплаты покупки. Таблица REGISTRY_SYNC_TASKS хранит задачи передачи сведений о регистрациях в центральный реестр, включая статус синхронизации, количество попыток и информацию об ошибках.

Связь «курс — курс-предпосылка» и связь «слушатель — пройденный курс» имеют кратность «многие-ко-многим» (..). Они необходимы для реализации ФТ-02: один курс может иметь несколько предварительных требований, а один слушатель может завершить несколько курсов. На физическом уровне эти отношения реализованы таблицами COURSE_PREREQUISITES и COURSE_COMPLETIONS.

Поле courses.seats_taken хранит количество занятых мест вместо вычисления COUNT(*) при каждой покупке. Это позволяет резервировать места условным атомарным UPDATE с проверкой доступной вместимости. Ограничение CHECK (seats_taken BETWEEN 0 AND capacity) обеспечивает соблюдение инварианта на уровне базы данных.

Денежные значения хранятся в целых копейках (integer), что позволяет избежать ошибок округления при вычислении стоимости покупок и платежей. Поля created_at и updated_at обеспечивают фиксацию времени создания и изменения соответствующих записей.

---

## 5. Применение основных принципов разработки

### Сводная таблица

| Принцип | Где применён | Файл | Что даёт |
|---|---|---|---|
| **KISS** | Резервирование мест | [`typeorm-purchase.repository.ts`](./src/persistence/typeorm/typeorm-purchase.repository.ts) — условный `UPDATE … WHERE seats_taken + :seats <= capacity` | Защита от гонки за последнее место одной SQL-командой, без `SELECT FOR UPDATE`, распределённых блокировок и очередей |
| **YAGNI** | Состав среза | [`src/persistence/entities/index.ts`](./src/persistence/entities/index.ts) — ORM-сущности только для 5 нужных таблиц; нет скидок, корзины, движка правил | Меньше кода для поддержки при малом бюджете (NFR-05); схема полная в SQL, код — только нужный |
| **DRY** | Перевод ошибок в HTTP | [`domain-exception.filter.ts`](./src/api/domain-exception.filter.ts) — таблица `HTTP_STATUS` | Соответствие «ошибка → код ответа» записано один раз, а не в каждом контроллере |
| **SRP** | Разделение сценария | [`purchase.service.ts`](./src/application/purchase.service.ts) оркестрирует, правила в [`domain/rules/`](./src/domain/rules/) проверяют, [`purchase.ts`](./src/domain/purchase.ts) считает сумму | У каждого класса одна причина для изменения: правила записи меняются независимо от хранения и HTTP |
| **OCP** | Правила записи | [`enrollment-rule.ts`](./src/domain/rules/enrollment-rule.ts) — интерфейс `EnrollmentRule`, массив `ENROLLMENT_RULES` | Новое правило (например, возрастное ограничение) — новый класс и строка регистрации, `PurchaseService` не меняется |
| **LSP** | Реализации хранилища | [`purchase-writer.contract.ts`](./test/contracts/purchase-writer.contract.ts) — один тест для `InMemoryStore` и `TypeOrmPurchaseRepository` | Любая реализация `PurchaseWriter` взаимозаменяема: одинаково бросает `SeatsExhaustedError` и ничего не сохраняет при отказе |
| **ISP** | Порты хранилища | [`ports.ts`](./src/persistence/ports.ts) — 5 интерфейсов по 1 методу | `CourseService` видит только чтение курсов; записи покупок и методы администрирования каталога ему недоступны |
| **DIP** | Связывание слоёв | [`persistence.module.ts`](./src/persistence/persistence.module.ts) — токены `COURSE_READER`, `PURCHASE_WRITER` и др. | Службы зависят от абстракций; TypeORM подключается в одном месте, в тестах подменяется in-memory без изменения служб |

### 5.1 KISS — «делай проще»

```typescript
for (const [courseId, seats] of countBy(purchase.items, (i) => i.courseId)) {
  const { affected } = await em
    .createQueryBuilder()
    .update(CourseEntity)
    .set({ seatsTaken: () => 'seats_taken + :seats' })
    .where('id = :courseId AND seats_taken + :seats <= capacity', { courseId, seats })
    .execute();
  if (affected !== 1) throw new SeatsExhaustedError(courseId); // откатывает транзакцию
}
```

**Что даёт:** проверка доступности мест и увеличение счётчика выполняются одной атомарной SQL-командой. Это упрощает логику резервирования и позволяет избежать отдельной последовательности чтения, проверки и обновления количества мест. При выполнении операции в транзакции ошибка резервирования приводит к откату изменений.

### 5.2 YAGNI — «не понадобится — не делай»

```typescript
export const ENTITIES = [ListenerEntity, CourseEntity, CourseCompletionEntity, PurchaseEntity, PurchaseItemEntity];
```

**Что даёт:** в ORM подключены только сущности, необходимые для реализации сценария ВИ-01. Это сокращает объём поддерживаемого кода и исключает преждевременную реализацию функциональности, которая не требуется рассматриваемому сценарию. При этом структура базы данных задаётся отдельно в db/schema.sql.

### 5.3 DRY — «не повторяйся»

```typescript
/** Единственное место, где доменная ошибка превращается в HTTP-ответ (DRY). */
const HTTP_STATUS = new Map<Function, number>([
  [ListenerNotFoundError, 404],
  [CourseUnavailableError, 404],
  [SeatsExhaustedError, 409],
  [EnrollmentRejectedError, 422],
  [EmptyPurchaseError, 422],
]);

@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(error: DomainError, host: ArgumentsHost): void {
    const status = HTTP_STATUS.get(error.constructor) ?? 400;
    host.switchToHttp().getResponse<Response>().status(status).json({
      code: error.code, message: error.message, details: error.details,
    });
  }
}
```

**Что даёт:** ни один контроллер не содержит `try/catch` с выбором кода ответа; формат ошибки `{code, message, details}` единый для всего API. Домен не знает про HTTP.

### 5.4 SRP — принцип единственной ответственности

```typescript
// PurchaseService
const [courses, completedCourseIds, activeEnrollments] = await Promise.all([
  this.courseService.getOpenCourses(courseIds),
  this.courseService.getCompletedCourses(listenerIds),
  this.enrollments.findActivePairs(listenerIds, courseIds),
]);

const context = { requests, courses, completedCourseIds, activeEnrollments };
const violations = this.rules.flatMap((rule) => rule.check(context));
if (violations.length > 0) throw new EnrollmentRejectedError(violations);

const purchase = Purchase.create(buyerUserId, requests, courses);
await this.purchases.save(purchase);
```

```typescript
// PrerequisiteRule — только ФТ-02
export class PrerequisiteRule implements EnrollmentRule {
  check(ctx: EnrollmentContext): RuleViolation[] {
    return ctx.requests.flatMap(({ listenerId, courseId }) => {
      const course = ctx.courses.get(courseId)!;
      const completed = ctx.completedCourseIds.get(listenerId) ?? NOTHING_COMPLETED;
      const missing = course.prerequisiteIds.filter((id) => !completed.has(id));
      return missing.length === 0 ? [] : [{ rule: 'PREREQUISITE_NOT_MET', listenerId, courseId,
        message: `Не пройдены курсы-предпосылки: ${missing.join(', ')}` }];
    });
  }
}
```

**Что даёт:** бизнес-правила вынесены в отдельные классы и могут изменяться независимо от сценария регистрации и способа хранения данных. Например, изменение проверки курсов-предпосылок не требует изменения логики оркестрации в PurchaseService. Правила можно тестировать отдельно, без запуска NestJS и подключения к базе данных..

### 5.5 OCP — принцип открытости/закрытости

**Где:** [`src/domain/rules/enrollment-rule.ts`](./src/domain/rules/enrollment-rule.ts), [`src/purchases.module.ts`](./src/purchases.module.ts).

```typescript
/** Точка расширения (OCP): новое правило = новый класс, PurchaseService не меняется. */
export interface EnrollmentRule {
  check(ctx: EnrollmentContext): RuleViolation[];
}
```

```typescript
{
  // Новое правило записи добавляется только здесь (OCP)
  provide: ENROLLMENT_RULES,
  useValue: [new PrerequisiteRule(), new SeatAvailabilityRule(), new DuplicateEnrollmentRule()],
},
```

**Что даёт:** набор правил расширяется за счёт добавления новых классов, реализующих интерфейс EnrollmentRule. Для подключения нового правила необходимо добавить его реализацию в массив ENROLLMENT_RULES, при этом код PurchaseService и существующих правил изменять не требуется.

### 5.6 LSP — принцип подстановки Барбары Лисков

```typescript
export interface PurchaseWriter {
  /**
   * Атомарно резервирует места и сохраняет покупку.
   * Контракт: при нехватке мест бросает SeatsExhaustedError и ничего не сохраняет.
   */
  save(purchase: Purchase): Promise<void>;
}
```

```typescript
// Один и тот же контрактный тест для обеих реализаций
purchaseWriterContract('InMemoryStore', async () => seededStore());
purchaseWriterContract('TypeOrmPurchaseRepository (PostgreSQL 16)', async () => { /* … */ });

it('при нехватке мест бросает SeatsExhaustedError и ничего не сохраняет', async () => {
  const purchase = await purchaseOf([MARIA, PY101], [MARIA, EN_B2], [PETR, EN_B2]);
  await expect(repo.save(purchase)).rejects.toBeInstanceOf(SeatsExhaustedError);
  const [py101] = await repo.findByIds([PY101]);
  expect(py101.seatsTaken).toBe(5); // резерв по PY-101 откатился
});
```

**Что даёт:** обе реализации соблюдают общий контракт PurchaseWriter: при нехватке мест возвращают одну и ту же доменную ошибку и не сохраняют частичные изменения. Это позволяет использовать разные реализации хранилища без изменения кода, который зависит от данного интерфейса. Соблюдение контракта проверяется одним набором тестов для обеих реализаций.

### 5.7 ISP — принцип разделения интерфейсов

```typescript
export interface CourseReader     { findByIds(ids: readonly string[]): Promise<Course[]>; }
export interface ListenerReader   { findOwnedBy(ownerUserId: string, ids: readonly string[]): Promise<Listener[]>; }
export interface CompletionReader { findCompletedCourseIds(listenerIds: readonly string[]): Promise<Map<string, Set<string>>>; }
export interface EnrollmentReader { findActivePairs(listenerIds: readonly string[], courseIds: readonly string[]): Promise<Set<string>>; }
export interface PurchaseWriter   { save(purchase: Purchase): Promise<void>; }
```

```typescript
/** Один класс реализует два узких порта — потребители видят только нужный им (ISP). */
export class TypeOrmListenerRepository implements ListenerReader, CompletionReader { /* … */ }
```

**Что даёт:** потребители получают только те операции, которые необходимы для их работы. Например, служба чтения курсов использует CourseReader и не зависит от операций изменения каталога. Это уменьшает связанность компонентов и упрощает тестирование.

### 5.8 DIP — принцип инверсии зависимостей

```typescript
// Служба верхнего уровня зависит от абстракций (портов), а не от TypeORM
constructor(
  private readonly courseService: CourseService,
  @Inject(LISTENER_READER) private readonly listeners: ListenerReader,
  @Inject(ENROLLMENT_READER) private readonly enrollments: EnrollmentReader,
  @Inject(PURCHASE_WRITER) private readonly purchases: PurchaseWriter,
  @Inject(ENROLLMENT_RULES) private readonly rules: EnrollmentRule[],
) {}
```

```typescript
/** Связывание портов с реализациями (DIP): единственное место, знающее о TypeORM. */
static typeOrm(databaseUrl: string): DynamicModule {
  return { /* … */ providers: [
    { provide: COURSE_READER, useExisting: TypeOrmCourseRepository },
    { provide: PURCHASE_WRITER, useExisting: TypeOrmPurchaseRepository },
    /* … */ ] };
}

static inMemory(store: InMemoryStore): DynamicModule {
  return { module: PersistenceModule, providers: PORTS.map((token) => ({ provide: token, useValue: store })), exports: PORTS };
}
```

**Что даёт:** PurchaseService зависит от контрактов ListenerReader, EnrollmentReader и PurchaseWriter, а не от конкретных реализаций репозиториев. С помощью NestJS DI необходимые реализации подключаются через токены в PersistenceModule. Благодаря этому можно использовать разные реализации хранилища, например TypeORM и in-memory, без изменения логики службы. Интерфейсы и токены сейчас размещены в persistence/ports.ts.

---

## 6. Дополнительные принципы разработки

### 6.1 BDUF — масштабное проектирование прежде всего

**ЧСуть принципа:** BDUF предполагает, что система полностью проектируется до начала её реализации. Сначала разрабатывается подробная архитектура и проектные решения, а затем начинается разработка всей системы.

**Применимость в проекте:** данный подход не соответствует выбранному процессу разработки. Проектирование и реализация выполняются поэтапно: сначала определяется общая архитектура, затем детализируется отдельный вариант использования и реализуется соответствующий сквозной срез. После этого проектирование продолжается для следующих частей системы.

**Заключение:** **отклоняем** В проекте используется поэтапный подход, а не полное проектирование всей системы до начала разработки.

### 6.2 SoC — разделение ответственности

**Суть принципа:** SoC предполагает разделение системы на отдельные части, каждая из которых отвечает за определённую задачу.

**Применимость в проекте:** принцип применяется как на уровне архитектуры, так и в программном коде. В сквозном сценарии выделены слои API, аутентификации, прикладной логики, предметной области и хранения данных. Например, PurchasesController обрабатывает HTTP-запрос, PurchaseService управляет сценарием оформления покупки, доменные правила проверяют условия записи, а репозитории выполняют операции с хранилищем.

**Заключение:** **применяем.** Разделение ответственности делает структуру системы понятнее и позволяет изменять отдельные части без необходимости изменять весь сценарий.

### 6.3 MVP — минимально жизнеспособный продукт

**Суть принципа:** MVP — минимальная версия продукта, которая уже предоставляет основную ценность пользователю и позволяет проверить востребованность решения.

**Применимость в проекте:** реализованный в рамках лабораторной работы ВИ-01 представляет собой один сквозной сценарий системы. Он демонстрирует работу основных слоёв и бизнес-логики, но сам по себе не является самостоятельным минимально жизнеспособным продуктом.

**Заключение:** **отклоняем применительно к текущему результату** Реализованный сквозной срез является частью разрабатываемой системы, а не отдельной версией продукта, готовой предоставить пользователю полный необходимый функционал.

### 6.4 PoC — доказательство концепции

**Суть принципа:** PoC представляет собой эксперимент или прототип, предназначенный для проверки технической осуществимости идеи или гипотезы до начала полноценной реализации.

**Применимость в проекте:** цель текущей разработки — реализация программной системы регистрации и оплаты некредитных курсов, а не проведение отдельного исследования технической осуществимости. Поэтому работа над системой ведётся непосредственно в рамках реализации выбранных сценариев.

**Заключение:** **отклоняем** — Отдельный PoC не является целью проекта, поскольку основной результат — реализованная программная система, а не экспериментальный прототип.

---

## 7. Сборка и запуск

**Стек:** Node.js 20+, NestJS 11, TypeORM 0.3, PostgreSQL 16, Jest + Supertest.

```bash
npm install
docker compose up -d                                   # PostgreSQL 16 со схемой и демо-данными
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/courses
npm run build && npm start                             # http://localhost:3000/api

TOKEN=$(npm run -s token)                              # dev-JWT для студента из seed.sql
curl -X POST http://localhost:3000/api/purchases \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"items":[{"listenerId":"aaaaaaaa-0000-4000-8000-000000000001",
                 "courseIds":["cccccccc-0000-4000-8000-000000000001","cccccccc-0000-4000-8000-000000000002"]}]}'

npm test                         # без DATABASE_URL — только in-memory
DATABASE_URL=... npm test        # + те же сценарии и контракт на PostgreSQL
```

Демо-данные ([`db/seed.sql`](./db/seed.sql)): Мария прошла PY-101, Пётр — нет; PY-201 требует PY-101; на EN-B2 одно свободное место; PH-100 закрыт.