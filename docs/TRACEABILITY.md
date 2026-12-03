# مصفوفة تتبع المتطلبات الوظيفية (Requirements Traceability Matrix)
## منصة حاضنة ومسرعة أعمال ومساحات العمل المشترك (AlAmal Hub)

توثق هذه المصفوفة مطابقة كافة المتطلبات الوظيفية الـ 71 (FR-001 إلى FR-071) المعتمدة في وثيقة المواصفات `docs/SRS_v2.md` و`docs/BACKEND_PROMPT.md` مع مسارات الواجهة البرمجية (API Routes) واختبارات القبول الوظيفية المقابلة (Feature Tests).

| المعرّف | الوصف الوظيفي المختصر | المسار والعملية (HTTP & Route) | اختبار القبول (Feature Test & Method) | الحالة |
| :--- | :--- | :--- | :--- | :---: |
| **FR-001** | إنشاء سجل مركزي للعميل (فرد/شركة) مع رمز CUS فريد | `POST /api/v1/customers` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-002** | البحث عن العملاء واستعراض ملف العميل وسجلاته | `GET /api/v1/customers`<br>`GET /api/v1/customers/{id}` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-003** | تحديث بيانات العميل مع الحفاظ على سجلاته التاريخية | `PUT /api/v1/customers/{id}` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-004** | ملف العميل الشامل (اشتراكات، عقود، حجوزات، تسجيلات، فواتير) | `GET /api/v1/customers/{id}/profile` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-005** | تسجيل ومتابعة طلبات العملاء وحالاتها | `GET /api/v1/customer-requests`<br>`POST /api/v1/customer-requests` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-006** | فحص التكرار برقم الهاتف والهوية والبريد الإلكتروني | `GET /api/v1/customers/check-duplicates` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-007** | تعريف الخدمات والباقات وتعديلها وتعطيلها | `GET /api/v1/services`<br>`POST /api/v1/services`<br>`GET /api/v1/packages`<br>`POST /api/v1/packages` | `CustomersAndCatalogTest::test_ac_005_catalog_registration` | مكتمل |
| **FR-008** | دعم وحدات مدد الباقات (ساعة، يوم، أسبوع، شهر) | `POST /api/v1/packages` | `CustomersAndCatalogTest::test_ac_005_catalog_registration`<br>`SubscriptionsTest::test_ac_003_subscription_period_end_dates_and_price_snapshot` | مكتمل |
| **FR-009** | إنشاء اشتراك بحساب نهاية الفترة وحفظ لقطة السعر | `POST /api/v1/subscriptions` | `SubscriptionsTest::test_ac_003_subscription_period_end_dates_and_price_snapshot` | مكتمل |
| **FR-010** | متابعة بداية ونهاية وحالة الاشتراك (PENDING/ACTIVE/...) | `GET /api/v1/subscriptions/{id}` | `SubscriptionsTest::test_ac_003_subscription_period_end_dates_and_price_snapshot` | مكتمل |
| **FR-011** | توثيق عقود العملاء وحفظ بياناتها | `GET /api/v1/contracts`<br>`POST /api/v1/contracts` | `CustomersAndCatalogTest::test_ac_002_contract_creation_and_pdf_upload` | مكتمل |
| **FR-012** | رفع وتنزيل ملف العقد PDF (حتى 10MB تخزين محمي) | `POST /api/v1/contracts/{id}/file`<br>`GET /api/v1/contracts/{id}/file` | `CustomersAndCatalogTest::test_ac_002_contract_creation_and_pdf_upload` | مكتمل |
| **FR-013** | تجديد الاشتراك بالسعر الحالي والاحتفاظ بالسجل السابق | `POST /api/v1/subscriptions/{id}/renew` | `SubscriptionsTest::test_ac_004_subscription_renewal_and_package_price_change_isolation` | مكتمل |
| **FR-014** | إيقاف الاشتراك مؤقتاً وإعادة تفعيله وإلغاؤه | `POST /api/v1/subscriptions/{id}/suspend`<br>`POST /api/v1/subscriptions/{id}/reactivate`<br>`POST /api/v1/subscriptions/{id}/cancel` | `SubscriptionsTest::test_ac_020_subscription_space_booking_concurrency_and_suspension` | مكتمل |
| **FR-015** | تسجيل المساحات والمرافق وسعتها وحالتها | `GET /api/v1/spaces`<br>`POST /api/v1/spaces` | `SpacesAndBookingsTest::test_ac_005_space_registration_and_dynamic_space_type` | مكتمل |
| **FR-016** | تصنيف المساحات (خاص، مشترك، قاعات) وإضافة أنواع جديدة | `GET /api/v1/space-types`<br>`POST /api/v1/space-types` | `SpacesAndBookingsTest::test_ac_005_space_registration_and_dynamic_space_type` | مكتمل |
| **FR-017** | إنشاء حجز (ساعي، يومي، أسبوعي، شهري) بحساب الوحدات | `POST /api/v1/bookings` | `SpacesAndBookingsTest::test_ac_006_availability_check_and_exclusive_conflict_and_update_conflict` | مكتمل |
| **FR-018** | التحقق من توفر المساحات ومنع التعارض الزمني | `GET /api/v1/bookings/check-availability`<br>`POST /api/v1/bookings/{id}/confirm` | `SpacesAndBookingsTest::test_ac_006_availability_check_and_exclusive_conflict_and_update_conflict` | مكتمل |
| **FR-019** | فحص سعة المساحة المشتركة الدقيق لحظياً (D3) | `POST /api/v1/bookings/{id}/confirm` | `SpacesAndBookingsTest::test_ac_019_exact_per_seat_capacity_scenario` | مكتمل |
| **FR-020** | استعراض الحجوزات مع خيارات التصفية المتقدمة | `GET /api/v1/bookings` | `SpacesAndBookingsTest::test_ac_007_browse_bookings_with_filters` | مكتمل |
| **FR-021** | ربط الحجز بالاشتراك أو الفاتورة أو الجلسة | `GET /api/v1/bookings/{id}` | `SubscriptionsTest::test_ac_020_subscription_space_booking_concurrency_and_suspension` | مكتمل |
| **FR-022** | إصدار فاتورة برقم تسلسلي فريد وبنود وضريبة | `POST /api/v1/invoices` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue` | مكتمل |
| **FR-023** | تسجيل دفعة برقم إيصال تسلسلي وتحديث رصيد الفاتورة | `POST /api/v1/payments` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue` | مكتمل |
| **FR-024** | احتساب وعرض المستحق والمتبقي والمتأخر للعميل | `GET /api/v1/customers/{id}/statement`<br>`GET /api/v1/invoices/{id}` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue` | مكتمل |
| **FR-025** | اشتقاق الإيراد من الدفعات ناقص الاستردادات | `GET /api/v1/reports/revenue` | `BillingTest::test_ac_010_revenue_report_net_revenue_formula` | مكتمل |
| **FR-026** | طباعة سند قبض وإيصال استرداد PDF | `GET /api/v1/payments/{id}/pdf` | `BillingTest::test_ac_023_pdf_generation_for_invoice_and_receipt` | مكتمل |
| **FR-027** | دعم الدفع الجزئي وتعدد الدفعات للفاتورة الواحدة | `POST /api/v1/payments` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue` | مكتمل |
| **FR-028** | تسجيل المصروفات التشغيلية بتصنيفاتها | `GET /api/v1/expenses`<br>`POST /api/v1/expenses` | `BillingTest::test_ac_024_expenses_crud_voiding_and_filtering` | مكتمل |
| **FR-029** | إنشاء وإدارة البرامج والفعاليات | `GET /api/v1/programs`<br>`POST /api/v1/programs`<br>`PUT /api/v1/programs/{id}` | `ProgramsTest::test_ac_011_program_creation_and_registration` | مكتمل |
| **FR-030** | تحديد نوع البرنامج وتاريخه وسعته ورسمه | `POST /api/v1/programs` | `ProgramsTest::test_ac_011_program_creation_and_registration` | مكتمل |
| **FR-031** | تسجيل العملاء بالبرامج وإدارة المشاركين | `POST /api/v1/programs/{id}/registrations`<br>`GET /api/v1/programs/{id}/registrations` | `ProgramsTest::test_ac_011_program_creation_and_registration` | مكتمل |
| **FR-032** | قائمة الانتظار للبرامج عند اكتمال السعة وترقيتها | `POST /api/v1/program-registrations/{id}/confirm`<br>`POST /api/v1/program-registrations/{id}/promote` | `ProgramsTest::test_ac_025_capacity_waitlist_session_booking_and_cancellation` | مكتمل |
| **FR-033** | استعراض ومتابعة المسجلين وحالاتهم في البرنامج | `GET /api/v1/programs/{id}/registrations` | `ProgramsTest::test_ac_011_program_creation_and_registration` | مكتمل |
| **FR-034** | جدولة جلسات البرنامج وتحديد أوقاتها وقاعاتها | `POST /api/v1/programs/{id}/sessions`<br>`GET /api/v1/programs/{id}/sessions` | `ProgramsTest::test_ac_025_capacity_waitlist_session_booking_and_cancellation` | مكتمل |
| **FR-035** | تسجيل وتحديث حضور المشاركين لكل جلسة | `POST /api/v1/program-sessions/{id}/attendance` | `ProgramsTest::test_ac_012_registration_is_not_attendance_and_record_attendance` | مكتمل |
| **FR-036** | إدارة حسابات الموظفين ومستخدمي النظام | `GET /api/v1/users`<br>`POST /api/v1/users`<br>`PUT /api/v1/users/{id}` | `AdminCoreTest::test_ac_013_user_crud_and_deactivation` | مكتمل |
| **FR-037** | تعطيل حساب المستخدم وتنشيطه وإعادة ضبط كلمة المرور | `POST /api/v1/users/{id}/deactivate`<br>`POST /api/v1/users/{id}/activate`<br>`POST /api/v1/users/{id}/reset-password` | `AdminCoreTest::test_ac_013_user_crud_and_deactivation` | مكتمل |
| **FR-038** | التحكم في الأدوار والصلاحيات وتخصيصها | `GET /api/v1/roles`<br>`PUT /api/v1/roles/{id}/permissions` | `AdminCoreTest::test_ac_014_role_management_and_permission_enforcement` | مكتمل |
| **FR-039** | تطبيق مصفوفة الصلاحيات المعتمدة ومنع التجاوز | `app/Http/Middleware/CheckPermission.php` | `AdminCoreTest::test_ac_014_role_management_and_permission_enforcement` | مكتمل |
| **FR-040** | حظر الحذف الفعلي واستخدام التعطيل والإلغاء (R4) | كافة نماذج ومسارات النظام | `SchemaMatchesErdTest`<br>`NoUnexpectedTablesTest` | مكتمل |
| **FR-041** | سجل تدقيق غير قابل للحذف أو التعديل للعمليات الحساسة | `GET /api/v1/audit-logs` | `AdminCoreTest::test_ac_026_auth_lockout_and_idle_timeout` | مكتمل |
| **FR-042** | تقرير الحجوزات خلال فترة بالتصفية المتعددة | `GET /api/v1/reports/bookings` | `ReportsAndDashboardTest::test_ac_015_issue_all_major_reports` | مكتمل |
| **FR-043** | تقرير ومؤشر إشغال المساحات وفق الساعات وأيام العمل | `GET /api/v1/reports/occupancy` | `ReportsAndDashboardTest::test_ac_015_issue_all_major_reports` | مكتمل |
| **FR-044** | تقرير الإيرادات حسب الخدمة وطريقة الدفع (D19) | `GET /api/v1/reports/revenue` | `ReportsAndDashboardTest::test_ac_010_revenue_report_net_revenue_formula` | مكتمل |
| **FR-045** | تقرير الاشتراكات (النشطة، الجديدة، المجددة، المنتهية) | `GET /api/v1/reports/subscriptions` | `ReportsAndDashboardTest::test_ac_015_issue_all_major_reports` | مكتمل |
| **FR-046** | لوحة تحكم بالمؤشرات التشغيلية والإدارية | `GET /api/v1/dashboard/kpis` | `ReportsAndDashboardTest::test_ac_016_consistency_between_dashboard_and_reports` | مكتمل |
| **FR-047** | تصفية التقارير بالفترة والنوع والحالة | كافة مسارات `/api/v1/reports/*` | `ReportsAndDashboardTest::test_ac_015_issue_all_major_reports` | مكتمل |
| **FR-048** | توحيد معادلات المؤشرات بين اللوحة والتقارير | `DashboardService.php`<br>`ReportService.php` | `ReportsAndDashboardTest::test_ac_016_consistency_between_dashboard_and_reports` | مكتمل |
| **FR-049** | تعطيل العميل وإعادة تفعيله مع السماح بالدفع | `POST /api/v1/customers/{id}/deactivate`<br>`POST /api/v1/customers/{id}/activate` | `CustomersAndCatalogTest::test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning` | مكتمل |
| **FR-050** | ربط الاشتراك بمساحة وتحديد المقاعد المحجوزة | `POST /api/v1/subscriptions` | `SubscriptionsTest::test_ac_020_subscription_space_booking_concurrency_and_suspension` | مكتمل |
| **FR-051** | توليد حجز مؤكد وفاتورة تلقائية عند تفعيل الاشتراك | `POST /api/v1/subscriptions/{id}/activate` | `SubscriptionsTest::test_ac_020_subscription_space_booking_concurrency_and_suspension` | مكتمل |
| **FR-052** | إيقاف الاشتراك يحرر المساحة وإلغاؤه يمنع الإلغاء التلقائي للفاتورة | `POST /api/v1/subscriptions/{id}/suspend`<br>`POST /api/v1/subscriptions/{id}/cancel` | `SubscriptionsTest::test_ac_020_subscription_space_booking_concurrency_and_suspension` | مكتمل |
| **FR-053** | استعلام المساحات المتاحة لفترة معينة وعدد مقاعد | `GET /api/v1/spaces/availability` | `SpacesAndBookingsTest::test_ac_006_availability_check_and_exclusive_conflict_and_update_conflict` | مكتمل |
| **FR-054** | دورة حياة الحجز (PENDING → CONFIRMED / REJECTED / CANCELLED) | `POST /api/v1/bookings/{id}/confirm`<br>`POST /api/v1/bookings/{id}/reject`<br>`POST /api/v1/bookings/{id}/cancel` | `SpacesAndBookingsTest::test_ac_006_availability_check_and_exclusive_conflict_and_update_conflict` | مكتمل |
| **FR-055** | تسعير الحجز تلقائياً من باقة خدمة المساحة | `POST /api/v1/bookings` | `BillingTest::test_ac_008_automatic_invoice_on_priced_booking_confirmation` | مكتمل |
| **FR-056** | توليد حجز مؤكد لجلسة برنامج مرتبطة بمساحة | `POST /api/v1/programs/{id}/sessions` | `ProgramsTest::test_ac_025_capacity_waitlist_session_booking_and_cancellation` | مكتمل |
| **FR-057** | الفاتورة التلقائية عند تفعيل اشتراك أو حجز أو تسجيل | `app/Services/InvoiceService.php` | `BillingTest::test_ac_008_automatic_invoice_on_priced_booking_confirmation` | مكتمل |
| **FR-058** | إلغاء الفاتورة غير المدفوعة بسبب وإصدار الاسترداد | `POST /api/v1/invoices/{id}/void`<br>`POST /api/v1/payments` | `BillingTest::test_ac_022_invoice_void_rules_and_refund_lifecycle` | مكتمل |
| **FR-059** | طباعة الفاتورة الضريبية الرسمية بصيغة PDF | `GET /api/v1/invoices/{id}/pdf` | `BillingTest::test_ac_023_pdf_generation_for_invoice_and_receipt` | مكتمل |
| **FR-060** | إصدار الفواتير اليدوية لخدمات متعددة | `POST /api/v1/invoices` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue` | مكتمل |
| **FR-061** | اشتقاق حالة الفاتورة من صافي المدفوعات | `app/Services/PaymentService.php` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue`<br>`BillingTest::test_ac_022_invoice_void_rules_and_refund_lifecycle` | مكتمل |
| **FR-062** | كشف حساب العميل الشامل بالأرصدة والمتأخرات | `GET /api/v1/customers/{id}/statement` | `BillingTest::test_ac_009_partial_and_full_payments_and_overdue` | مكتمل |
| **FR-063** | إدارة جلسات البرنامج وإلغاء الجلسة دون حذفها (D1) | `POST /api/v1/program-sessions/{id}/cancel` | `ProgramsTest::test_ac_025_capacity_waitlist_session_booking_and_cancellation` | مكتمل |
| **FR-064** | إدارة المصادقة والجلسات وقفل الحساب بعد 5 محاولات | `POST /api/v1/auth/login`<br>`POST /api/v1/auth/change-password` | `AdminCoreTest::test_ac_026_auth_lockout_and_idle_timeout` | مكتمل |
| **FR-065** | تهيئة الأدوار الأربعة الافتراضية وصلاحياتها | `database/seeders/DatabaseSeeder.php` | `AdminCoreTest::test_ac_014_role_management_and_permission_enforcement` | مكتمل |
| **FR-066** | إدارة إعدادات النظام التشغيلية والمالية الشاملة | `GET /api/v1/settings`<br>`PUT /api/v1/settings`<br>`POST /api/v1/settings/logo` | `AdminCoreTest::test_system_settings_endpoints` | مكتمل |
| **FR-067** | تقرير المصروفات والملخص المالي الشهري | `GET /api/v1/reports/expenses` | `ReportsAndDashboardTest::test_ac_024_expenses_report_and_receivables_aging_buckets` | مكتمل |
| **FR-068** | تقرير المستحقات وأعمار الديون (0-30، 31-60، 60+) | `GET /api/v1/reports/receivables` | `ReportsAndDashboardTest::test_ac_024_expenses_report_and_receivables_aging_buckets` | مكتمل |
| **FR-069** | تقرير المشاركين والحضور ونسب الإنجاز بالبرامج | `GET /api/v1/reports/program-participants` | `ReportsAndDashboardTest::test_ac_015_issue_all_major_reports` | مكتمل |
| **FR-070** | تنبيهات اللوحة اللحظية للاشتراكات والفواتير والسعة | `GET /api/v1/dashboard/alerts` | `ReportsAndDashboardTest::test_ac_027_dashboard_alerts_and_utf8_bom_csv_export` | مكتمل |
| **FR-071** | تصدير التقارير إلى ملفات CSV بترميز UTF-8 مع BOM | كافة مسارات `/reports/*?format=csv` | `ReportsAndDashboardTest::test_ac_027_dashboard_alerts_and_utf8_bom_csv_export` | مكتمل |

