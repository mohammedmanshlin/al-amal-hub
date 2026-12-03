# منصة حاضنة ومسرعة أعمال ومساحات العمل المشترك (AlAmal Hub)

> نظام متكامل لإدارة حاضنات ومسرعات الأعمال ومساحات العمل المشترك مبني وفق معايير صارمة للمتانة البرمجية والمحاسبية، ومطابق تماماً لوثائق المواصفات المعتمدة (`SRS_v2.md` و`ERD.mermaid` و`BACKEND_PROMPT.md`).

---

## 1. نظرة عامة على النظام (System Overview)

منصة **AlAmal Hub** هي نظام برمجي متطور لإدارة العمليات التشغيلية والمالية لحاضنات ومسرعات الأعمال ومساحات العمل المشترك. يدعم النظام:
- إدارة متكاملة للمستفيدين (أفراد وشركات) مع منع التكرار وكشف الحسابات اللحظية.
- إدارة العقود والاشتراكات بباقات متنوعة (يومية، أسبوعية، شهرية) وتجديدها وعزل الأسعار التاريخية.
- إدارة المساحات والمرافق (مكاتب خاصة، مساحات مشتركة، قاعات اجتماعات وتدريب) مع خوارزمية فحص سعة دقيقة لحظياً تمنع التعارضات.
- الفوترة الآلية واليدوية، والدفعات الجزئية، وسندات القبض والاسترداد، وإلغاء الفواتير غير المدفوعة فقط، مع طباعة الفواتير والإيصالات الرسمية بصيغة PDF باللغة العربية.
- إدارة برامج الاحتضان والتدريب والفعاليات وجدولة جلساتها، مع إدارة قوائم الانتظار عند اكتمال السعة وتسجيل الحضور والغياب.
- تقارير تشغيلية ومالية شاملة مع دعم التصدير بصيغة CSV المتوافقة مع Excel (ترميز UTF-8 مع BOM).
- لوحة تحكم ذكية بمؤشرات أداء لحظية (KPIs) وتنبيهات استباقية.

---

## 2. المعمارية وقواعد التصميم الأساسية (Architecture & Guarantees)

تم بناء النظام باتباع أعلى معايير هندسة البرمجيات:
- **معمارية الطبقات المنفصلة (Clean Layered Architecture):**
  `Thin Controllers` ← `FormRequest Validation` ← `Service Classes (Business Logic inside DB Transactions)` ← `API Resources (Formatted Output)`.
- **قاعدة منع الحذف الصارمة (R4):**
  لا يوجد أي حذف فعلي (`DELETE`) أو حذف رخو (`deleted_at`) في جداول النظام التشغيلية والمالية الـ 25. يتم الاعتماد كلياً على حالات السجلات (`status`) والتعطيل (`is_active`).
- **حماية المسارات والصلاحيات (R6):**
  جميع مسارات الواجهة البرمجية محمية عبر `auth:sanctum` ووسيط فحص الصلاحيات `permission:<code>`، باستثناء مسار تسجيل الدخول `POST /api/v1/auth/login`.
- **سجل تدقيق غير قابل للتعديل (R5):**
  جدول `audit_logs` يسجل كافة العمليات الحساسة بقيمها قبل وبعد والسبب وعنوان الـ IP والمستخدم، ولا يقبل أي تعديل أو حذف.
- **خوارزمية السعة الدقيقة (D3):**
  فحص لحظي دقيق لأقصى تزامن للمقاعد في المساحات المشتركة (`PER_SEAT`) وحظر تام للتداخل في المساحات المخصصة بالكامل (`EXCLUSIVE`) مع قفل الصفوف (`lockForUpdate`).
- **الدقة المالية والمحاسبية:**
  كافة المبالغ المالية معرّفة كـ `DECIMAL(12,2)` وتتم العمليات الحسابية بدقة متناهية عبر مكتبة `BCMath`. لا يمكن تعديل الفواتير بعد إصدارها، ويتم تصحيح الأخطاء عبر الاسترداد أو الإلغاء لغير المدفوعة.

---

## 3. المتطلبات التقنية والبيئة (Tech Stack)

- **PHP:** 8.4+ (مع الامتدادات: `mbstring`, `openssl`, `pdo_mysql`, `fileinfo`, `gd`, `zip`, `ctype`, `tokenizer`, `xml`, `bcmath`)
- **Composer:** 2.x
- **Framework:** Laravel 13
- **Database:** MariaDB / MySQL 10.4+
- **Authentication:** Laravel Sanctum (Personal Access Tokens)
- **PDF Generation:** mPDF 8.3 (دعم كامل للعربية RTL وخطوط DejaVu Sans)
- **API Documentation:** Dedoc Scramble 0.13 (OpenAPI 3.1)

---

## 4. التثبيت والتشغيل (Installation & Setup)

### 1. استنساخ المشروع وتثبيت الحزم
```bash
git clone <repository_url>
cd Alamalhup
composer install
```

### 2. إعداد ملف البيئة (`.env`)
تأكد من إعداد بيانات الاتصال بقاعدة البيانات في ملف `.env`:
```env
APP_NAME="AlAmal Hub"
APP_ENV=local
APP_KEY=base64:...
APP_DEBUG=true
APP_TIMEZONE=Asia/Riyadh
APP_URL=http://localhost:8000
APP_LOCALE=ar

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=alamal_hub
DB_USERNAME=root
DB_PASSWORD=

ADMIN_INITIAL_PASSWORD=Admin@12345
```

### 3. تشغيل التهجيرات والبذور (Migrations & Seeders)
يقوم الأمر بتهيئة جداول العمليات الـ 25، وإعداد الصلاحيات الـ 46، والأدوار الـ 4، والإعدادات الـ 13، وتصنيفات المساحات والمصروفات، ومستخدم مدير النظام:
```bash
php artisan migrate:fresh --seed
```

### 4. تشغيل خادم التطوير
```bash
php artisan serve
```

---

## 5. بيانات الدخول الافتراضية (Default Credentials)

- **اسم المستخدم:** `admin`
- **كلمة المرور:** `Admin@12345`

---

## 6. توثيق الواجهة البرمجية (API Documentation)

يوفر النظام توثيقاً تفاعلياً شاملاً للواجهة البرمجية متوافقاً مع معيار OpenAPI 3.1 عبر Scramble:
- **واجهة التوثيق التفاعلية (UI):** [http://localhost:8000/docs/api](http://localhost:8000/docs/api)
- **مواصفة OpenAPI بصيغة JSON:** [http://localhost:8000/docs/api.json](http://localhost:8000/docs/api.json)

---

## 7. تشغيل الاختبارات الآلية (Testing)

تم إعداد وتغطية النظام باختبارات قبول وظيفية شاملة لجميع معايير القبول (AC-001 إلى AC-027):
```bash
php artisan test
```

جميع الاختبارات تعمل على قاعدة بيانات الاختبار المنفصلة `alamal_hub_testing` مع استخدام سمة `RefreshDatabase`.

---

## 8. خريطة المسارات المعتمدة (Endpoint Map Summary)

| الوحدة | المسارات والعمليات الأساسية |
| :--- | :--- |
| **المصادقة (Auth)** | `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `POST /api/v1/auth/change-password` |
| **المستخدمون (Users)** | `GET/POST /api/v1/users`, `GET/PUT /api/v1/users/{id}`, `POST /api/v1/users/{id}/activate\|deactivate\|reset-password` |
| **الأدوار والصلاحيات (Roles)** | `GET/POST /api/v1/roles`, `GET/PUT /api/v1/roles/{id}`, `PUT /api/v1/roles/{id}/permissions`, `GET /api/v1/permissions` |
| **إعدادات النظام (Settings)** | `GET/PUT /api/v1/settings`, `POST /api/v1/settings/logo` |
| **سجل التدقيق (Audit Logs)** | `GET /api/v1/audit-logs` |
| **العملاء (Customers)** | `GET/POST /api/v1/customers`, `GET/PUT /api/v1/customers/{id}`, `GET /api/v1/customers/check-duplicates`, `GET /api/v1/customers/{id}/profile`, `GET /api/v1/customers/{id}/statement` |
| **طلبات العملاء (Requests)** | `GET/POST /api/v1/customer-requests`, `GET/PUT /api/v1/customer-requests/{id}`, `POST /api/v1/customer-requests/{id}/status` |
| **دليل الخدمات والباقات (Catalog)** | `GET/POST /api/v1/services`, `GET/PUT /api/v1/services/{id}`, `GET/POST /api/v1/packages`, `GET/PUT /api/v1/packages/{id}` |
| **العقود (Contracts)** | `GET/POST /api/v1/contracts`, `GET/PUT /api/v1/contracts/{id}`, `POST /api/v1/contracts/{id}/file`, `GET /api/v1/contracts/{id}/file`, `POST /api/v1/contracts/{id}/status` |
| **المساحات (Spaces)** | `GET/POST /api/v1/space-types`, `GET/POST /api/v1/spaces`, `GET /api/v1/spaces/availability` |
| **الحجوزات (Bookings)** | `GET/POST /api/v1/bookings`, `GET /api/v1/bookings/check-availability`, `POST /api/v1/bookings/{id}/confirm\|reject\|cancel` |
| **الاشتراكات (Subscriptions)** | `GET/POST /api/v1/subscriptions`, `POST /api/v1/subscriptions/{id}/activate\|suspend\|reactivate\|cancel\|renew` |
| **الفواتير والدفعات (Billing)** | `GET/POST /api/v1/invoices`, `POST /api/v1/invoices/{id}/void`, `GET /api/v1/invoices/{id}/pdf`, `GET/POST /api/v1/payments`, `GET /api/v1/payments/{id}/pdf` |
| **المصروفات (Expenses)** | `GET/POST /api/v1/expense-categories`, `GET/POST /api/v1/expenses`, `POST /api/v1/expenses/{id}/void` |
| **البرامج والفعاليات (Programs)** | `GET/POST /api/v1/programs`, `GET/POST /api/v1/programs/{id}/sessions`, `POST /api/v1/program-sessions/{id}/attendance`, `GET/POST /api/v1/programs/{id}/registrations`, `POST /api/v1/program-registrations/{id}/confirm\|promote\|cancel` |
| **التقارير (Reports)** | `GET /api/v1/reports/bookings\|occupancy\|revenue\|subscriptions\|expenses\|receivables\|program-participants` (تدعم `?format=csv`) |
| **لوحة التحكم (Dashboard)** | `GET /api/v1/dashboard/kpis`, `GET /api/v1/dashboard/alerts` |
