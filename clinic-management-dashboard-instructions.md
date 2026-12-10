سأرتب لك التصميم كوثيقة مراجعة عملية لـ **OrthoConnect – Database & Development Blueprint**، مع الحفاظ على القرارات التي اتفقنا عليها.

سأفصل بين أمرين:

- **التصميم الأساسي:** إدارة العيادة والمريض والملف العلاجي والمواعيد والباقات والمدفوعات.
- **التوسعة المستقبلية:** مكتبة الأنشطة والألعاب، ثم حسابات المرضى وأولياء الأمور.

لن أعيد تصميم `User` و`Cabinet` و`Roles` و`Permissions` أو الـ Multi-tenancy؛ سأعتبرها موجودة ومصححة عندك.

## **1. قائمة الموديلات والغرض من كل واحد**

### **A. إدارة المريض وولي الأمر**

| # | Model                   | الغرض                                   |
| - | ----------------------- | --------------------------------------- |
| 1 | `Guardian`              | معلومات ولي الأمر والمسؤول عن المريض.   |
| 2 | `Patient`               | المعلومات الشخصية الأساسية للمريض.      |
| 3 | `PatientMedicalProfile` | المعلومات الطبية والتاريخ الصحي للمريض. |
| 4 | `PatientDocument`       | ملفات المريض وتقاريره والوثائق المرفقة. |

**العلاقة المتفق عليها:** كل مريض له ولي أمر واحد فقط، وولي الأمر يمكن أن يكون مسؤولاً عن عدة مرضى، مثل الإخوة.

### **B. التقييم والفحص السريري – Assessment**

| #  | Model                     | الغرض                                                              |
| -- | ------------------------- | ------------------------------------------------------------------ |
| 5  | `Assessment`              | ملف تقييم المريض، وقد يمتد على عدة زيارات.                         |
| 6  | `AssessmentSession`       | ربط جلسات العيادة بعملية التقييم وترتيبها.                         |
| 7  | `AssessmentSection`       | أقسام التقييم ومحتواها، مثل الملاحظات والنتائج والتحليل.           |
| 8  | `AssessmentTest`          | الاختبارات التي أجراها الأخصائي ونتائجها.                          |
| 9  | `AssessmentFinding`       | الصعوبات والملاحظات ونقاط القوة التي اكتشفها الأخصائي.             |
| 10 | `AssessmentDiagnosis`     | الاستنتاج أو التشخيص المهني، مع إمكانية أن يكون مبدئياً أو مؤكداً. |
| 11 | `ClinicalDocument`        | التقارير والوثائق السريرية، مثل Compte rendu de bilan.             |
| 12 | `ClinicalDocumentVersion` | حفظ نسخ التقرير وتعديلاته السابقة.                                 |

### **C. التصنيف السريري المرجعي**

| #  | Model                | الغرض                                    |
| -- | -------------------- | ---------------------------------------- |
| 13 | `ClinicalDomain`     | المجالات الكبرى في تقويم النطق.          |
| 14 | `ClinicalDifficulty` | الصعوبات المرتبطة بكل مجال.              |
| 15 | `ClinicalSkill`      | المهارات التي يعمل الأخصائي على تطويرها. |

هذه الموديلات تساعد على توحيد تصنيف الصعوبات والأهداف لاحقاً وربطها بمكتبة الأنشطة. لا تعني أن التطبيق يشخّص المريض تلقائياً.

### **D. الخطط والأهداف العلاجية**

| #  | Model                 | الغرض                             |
| -- | --------------------- | --------------------------------- |
| 16 | `TherapyPlan`         | الخطة العلاجية الخاصة بالمريض.    |
| 17 | `TherapyGoal`         | الأهداف العلاجية داخل الخطة.      |
| 18 | `TherapyPlanRevision` | حفظ تاريخ تغييرات الخطة العلاجية. |

### **E. المواعيد والحصص**

| #  | Model         | الغرض                                      |
| -- | ------------- | ------------------------------------------ |
| 19 | `Appointment` | حجز وتنظيم مواعيد المرضى.                  |
| 20 | `Session`     | تسجيل الحصة الفعلية التي تمت داخل العيادة. |
| 21 | `SessionNote` | ملاحظات الأخصائي بعد الحصة.                |

### **F. الباقات والمدفوعات**

| #  | Model                | الغرض                                        |
| -- | -------------------- | -------------------------------------------- |
| 22 | `TherapyPackage`     | تعريف الباقات التي تقترحها العيادة.          |
| 23 | `PatientPackage`     | الباقة المتفق عليها والمخصصة لمريض معين.     |
| 24 | `PackageTransaction` | تسجيل استهلاك الحصص أو إضافة حصص أو إرجاعها. |
| 25 | `PatientPayment`     | تسجيل الدفعات المالية للمريض.                |

25 موديل أساسي

هذا العدد لا يشمل موديلات المستخدمين والعيادة والصلاحيات التي أنجزتها، ولا مكتبة الأنشطة المستقبلية.

## **2. الموديلات والـ Fields**

هذه قائمة الحقول المقترحة للمراجعة. الحقول التي تحمل `?` اختيارية، والحقول التي تحمل `@unique` يجب أن تكون قيمتها فريدة.

### **A. Patient & Guardian**

| Model                   | Fields                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Guardian`              | `id`, `cabinetId`, `firstName`, `lastName`, `relationship`, `phonePrimary`, `phoneSecondary?`, `CIN`, `email?`, `address?`, `notes?`, `createdAt`, `updatedAt`                                                                   |
| `Patient`               | `id`, `cabinetId`, `guardianId`, `patientCode`, `firstName`, `lastName`, `gender?`, `birthDate?`, `birthDateApprox`, `status`, `notes?`, `createdAt`, `updatedAt`                                                         |
| `PatientMedicalProfile` | `id`, `patientId`, `medicalHistory?`, `surgicalHistory?`, `familyHistory?`, `developmentHistory?`, `currentMedications?`, `allergies?`, `referralSource?`, `referringDoctor?`, `freeTextNotes?`, `createdAt`, `updatedAt` |
| `PatientDocument`       | `id`, `cabinetId`, `patientId`, `uploadedById`, `kind`, `fileName`, `mimeType`, `storageKey`, `sizeBytes`, `visibleToGuardian`, `notes?`, `createdAt`                                                                     |

**ملاحظات:**

- لا نضع `phone` أو `email` أو `contact` داخل `Patient` حسب قرارك؛ التواصل يكون عبر `Guardian`.
- لا نضيف لغات المريض في MVP.
- `Anamnèse` ليست خطوة إجبارية؛ يمكن الاحتفاظ بالمعلومات الطبية الاختيارية في `PatientMedicalProfile`.
- `birthDateApprox` يوضح أن تاريخ الميلاد تقريبي وليس مؤكداً.

### **B. Assessment**

| Model                     | Fields                                                                                                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Assessment`              | `id`, `cabinetId`, `patientId`, `title?`, `motif?`, `status`, `startedAt`, `finalizedAt?`, `cancelledAt?`, `cancelReason?`, `createdById`, `updatedById?`, `createdAt`, `updatedAt` |
| `AssessmentSession`       | `id`, `assessmentId`, `sessionId`, `role`, `order`, `createdAt`                                                                                                                     |
| `AssessmentSection`       | `id`, `assessmentId`, `title`, `content`, `order`, `type`, `createdAt`, `updatedAt`                                                                                                 |
| `AssessmentTest`          | `id`, `assessmentId`, `name`, `administeredAt?`, `score?`, `scoreUnit?`, `rawResult?`, `interpretation?`, `notes?`, `createdAt`, `updatedAt`                                        |
| `AssessmentFinding`       | `id`, `assessmentId`, `sectionId?`, `findingType`, `domainId?`, `difficultyId?`, `skillId?`, `freeText`, `clinicalStatus`, `severity?`, `recordedById`, `recordedAt`                |
| `AssessmentDiagnosis`     | `id`, `assessmentId`, `diagnosisCode?`, `diagnosisLabel`, `clinicalStatus`, `rationale?`, `requiresReferral`, `referralTo?`, `recordedById`, `recordedAt`                           |
| `ClinicalDocument`        | `id`, `cabinetId`, `patientId`, `assessmentId?`, `kind`, `title`, `status`, `currentVersionId?`, `visibleToGuardian`, `finalizedById?`, `finalizedAt?`, `createdAt`, `updatedAt`    |
| `ClinicalDocumentVersion` | `id`, `documentId`, `versionNumber`, `contentJson`, `renderedPdfKey?`, `createdById`, `createdAt`                                                                                   |

**قيم مهمة للـ Enums:**

| Enum                            | القيم المقترحة                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `Assessment.status`             | `DRAFT`, `IN_PROGRESS`, `AWAITING_INFORMATION`, `ANALYSIS`, `FINALIZED`, `CANCELLED` |
| `AssessmentSession.role`        | `INITIAL_INTERVIEW`, `TESTING`, `OBSERVATION`, `FOLLOW_UP`, `OTHER`                  |
| `AssessmentFinding.findingType` | `DIFFICULTY`, `STRENGTH`, `OBSERVATION`                                              |
| `clinicalStatus`                | `HYPOTHESIS`, `CONFIRMED`, `RULED_OUT`, `UNDETERMINED`                               |
| `severity`                      | `MILD`, `MODERATE`, `SEVERE`, `UNSPECIFIED`                                          |
| `ClinicalDocument.status`       | `DRAFT`, `FINALIZED`, `AMENDED`, `SUPERSEDED`                                        |

### **C. Clinical Reference Data**

| Model                | Fields                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `ClinicalDomain`     | `id`, `cabinetId`, `code`, `label`, `order`, `isActive`, `isSystem`, `createdAt`, `updatedAt`     |
| `ClinicalDifficulty` | `id`, `cabinetId`, `domainId?`, `code`, `label`, `isActive`, `isSystem`, `createdAt`, `updatedAt` |
| `ClinicalSkill`      | `id`, `cabinetId`, `domainId?`, `code`, `label`, `isActive`, `isSystem`, `createdAt`, `updatedAt` |

### **D. Therapy**

| Model                 | Fields                                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `TherapyPlan`         | `id`, `cabinetId`, `patientId`, `assessmentId?`, `status`, `startDate?`, `endDate?`, `summary?`, `createdById`, `createdAt`, `updatedAt`     |
| `TherapyGoal`         | `id`, `planId`, `title`, `description?`, `targetDate?`, `status`, `order`, `linkedSkillId?`, `linkedDifficultyId?`, `createdAt`, `updatedAt` |
| `TherapyPlanRevision` | `id`, `planId`, `changeSummary`, `snapshotJson`, `createdById`, `createdAt`                                                                  |

### **E. Appointments & Sessions**

| Model         | Fields                                                                                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Appointment` | `id`, `cabinetId`, `patientId`, `startAt`, `endAt`, `durationMinutes`, `status`, `type`, `source`, `notes?`, `cancellationReason?`, `cancelledById?`, `reminderSentAt?`, `createdById`, `createdAt`, `updatedAt` |
| `Session`     | `id`, `cabinetId`, `patientId`, `appointmentId?`, `startedAt`, `endedAt?`, `durationMinutes?`, `kind`, `status`, `billable`, `createdAt`, `updatedAt`                                                            |
| `SessionNote` | `id`, `sessionId`, `authorId`, `content`, `visibleToGuardian`, `createdAt`, `updatedAt`                                                                                                                          |

**قيم مهمة:**

| Enum                 | القيم                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `Appointment.status` | `SCHEDULED`, `CONFIRMED`, `CHECKED_IN`, `COMPLETED`, `NO_SHOW`, `CANCELLED`, `RESCHEDULED` |
| `Appointment.type`   | `INITIAL_CONSULTATION`, `ASSESSMENT_SESSION`, `THERAPY_SESSION`, `FOLLOW_UP`, `OTHER`      |
| `Appointment.source` | `PHONE`, `WALK_IN`, `PORTAL`, `REFERRAL`, `OTHER`                                          |
| `Session.kind`       | `ASSESSMENT`, `THERAPY`, `CONSULTATION`, `OTHER`                                           |
| `Session.status`     | `IN_PROGRESS`, `COMPLETED`, `INTERRUPTED`                                                  |

### **F. Packages & Payments**

| Model                | Fields                                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TherapyPackage`     | `id`, `cabinetId`, `name`, `description?`, `sessionCount`, `price`, `validityDays?`, `isActive`, `createdAt`, `updatedAt`                                                                     |
| `PatientPackage`     | `id`, `cabinetId`, `patientId`, `packageId?`, `purchasedAt`, `agreedPrice`, `discountAmount`, `sessionsIncluded`, `expiresAt?`, `status`, `notes?`, `purchasedById`, `createdAt`, `updatedAt` |
| `PackageTransaction` | `id`, `patientPackageId`, `type`, `deltaSessions`, `sessionId?`, `notes?`, `recordedById`, `recordedAt`                                                                                       |
| `PatientPayment`     | `id`, `cabinetId`, `patientId`, `patientPackageId?`, `sessionId?`, `amount`, `method`, `status`, `paidAt?`, `receiptNumber?`, `notes?`, `recordedById`, `createdAt`, `updatedAt`              |

**ملاحظة مهمة على الباقات:** عدّلت هنا أسماء بعض الحقول مقارنة بالتصميم الأول حتى لا نخلط بين ثمن الباقة المتفق عليه وبين المبالغ التي دُفعت فعلاً.

- `agreedPrice`: الثمن النهائي الذي اتفقت عليه العيادة مع المريض.
- `discountAmount`: التخفيض الممنوح.
- `sessionsIncluded`: عدد الحصص المتفق عليها.
- `PatientPayment`: كل عملية دفع على حدة، سواء دفعة كاملة أو دفعات جزئية.
- `PackageTransaction`: كل تغيير في رصيد الحصص، مثل الاستهلاك أو إضافة حصة مجانية أو تصحيح الرصيد.

بهذا يمكن للعيادة أن:

- تبيع باقة 10 حصص بـ 1500 درهم.
- تقبل 1500 درهم دفعة واحدة أو على دفعات.
- تمنح تخفيضاً.
- تضيف حصة مجانية.
- تسجل حصة منفردة خارج باقة.

لا تجعل `sessionsConsumed` مصدراً مستقلاً للحقيقة إذا كنت تسجل كل الاستهلاك في `PackageTransaction`؛ يمكن حساب الرصيد من سجل العمليات، وإضافة رصيد مخزن لاحقاً لتحسين الأداء عند الحاجة.

## **3. العلاقات بين الموديلات**

هذا الجدول مهم جداً؛ فهو يوضح كيف ترتبط الجداول ببعضها.

| الجدول الأول       | العلاقة  | الجدول الثاني             | التوضيح                                                                  |
| ------------------ | -------- | ------------------------- | ------------------------------------------------------------------------ |
| `Cabinet`          | 1 → N    | `Patient`                 | العيادة لديها عدة مرضى.                                                  |
| `Cabinet`          | 1 → N    | `Guardian`                | العيادة لديها عدة أولياء أمور.                                           |
| `Guardian`         | 1 → N    | `Patient`                 | ولي الأمر يمكن أن يكون مسؤولاً عن عدة مرضى، لكن كل مريض له ولي أمر واحد. |
| `Patient`          | 1 → 1    | `PatientMedicalProfile`   | لكل مريض ملف طبي واحد.                                                   |
| `Patient`          | 1 → N    | `PatientDocument`         | المريض يمكن أن تكون لديه عدة وثائق.                                      |
| `Patient`          | 1 → N    | `Assessment`              | المريض يمكن أن يخضع لعدة تقييمات عبر الزمن.                              |
| `Assessment`       | 1 → N    | `AssessmentSession`       | التقييم يمكن أن يشمل عدة زيارات.                                         |
| `Session`          | 1 → 0..1 | `AssessmentSession`       | الحصة يمكن أن تكون مرتبطة بتقييم واحد كحد أقصى.                          |
| `Assessment`       | 1 → N    | `AssessmentSection`       | التقييم يحتوي على عدة أقسام.                                             |
| `Assessment`       | 1 → N    | `AssessmentTest`          | التقييم يمكن أن يتضمن عدة اختبارات.                                      |
| `Assessment`       | 1 → N    | `AssessmentFinding`       | التقييم يمكن أن يحتوي على عدة نتائج وملاحظات.                            |
| `Assessment`       | 1 → N    | `AssessmentDiagnosis`     | يمكن تسجيل استنتاجات أو تشخيصات متعددة.                                  |
| `ClinicalDomain`   | 1 → N    | `ClinicalDifficulty`      | المجال يمكن أن يحتوي على عدة صعوبات.                                     |
| `ClinicalDomain`   | 1 → N    | `ClinicalSkill`           | المجال يمكن أن يحتوي على عدة مهارات.                                     |
| `Assessment`       | 1 → N    | `ClinicalDocument`        | يمكن إنشاء عدة تقارير مرتبطة بالتقييم.                                   |
| `ClinicalDocument` | 1 → N    | `ClinicalDocumentVersion` | التقرير يمكن أن تكون له عدة نسخ.                                         |
| `Patient`          | 1 → N    | `TherapyPlan`             | المريض يمكن أن تكون لديه عدة خطط علاجية عبر الزمن.                       |
| `Assessment`       | 1 → N    | `TherapyPlan`             | الخطة يمكن ربطها بالتقييم الذي استندت إليه.                              |
| `TherapyPlan`      | 1 → N    | `TherapyGoal`             | الخطة تتضمن عدة أهداف علاجية.                                            |
| `TherapyPlan`      | 1 → N    | `TherapyPlanRevision`     | كل تعديل مهم على الخطة يمكن حفظه كنسخة تاريخية.                          |
| `Patient`          | 1 → N    | `Appointment`             | المريض يمكن أن يحجز عدة مواعيد.                                          |
| `Patient`          | 1 → N    | `Session`                 | المريض يمكن أن تكون لديه عدة حصص فعلية.                                  |
| `Appointment`      | 1 → 0..1 | `Session`                 | الموعد قد ينتج عنه حصة، لكن ليس كل موعد ينتج عنه حصة.                    |
| `Session`          | 1 → N    | `SessionNote`             | الحصة يمكن أن تحتوي على عدة ملاحظات.                                     |
| `Cabinet`          | 1 → N    | `TherapyPackage`          | العيادة تعرف عدة باقات.                                                  |
| `Patient`          | 1 → N    | `PatientPackage`          | المريض يمكن أن يشتري عدة باقات عبر الزمن.                                |
| `TherapyPackage`   | 1 → N    | `PatientPackage`          | الباقة المعرفة يمكن بيعها لعدة مرضى.                                     |
| `PatientPackage`   | 1 → N    | `PackageTransaction`      | الباقة المشتراة لها سجل استهلاك وتعديلات.                                |
| `Session`          | 1 → N    | `PackageTransaction`      | يمكن ربط الحصة بعملية استهلاك رصيدها.                                    |
| `PatientPackage`   | 1 → N    | `PatientPayment`          | يمكن دفع ثمن الباقة على عدة دفعات.                                       |
| `Patient`          | 1 → N    | `PatientPayment`          | المريض لديه سجل مدفوعات.                                                 |

### **تصور مختصر للعلاقات**

هذا مخطط Mermaid مبسط. يمكنك نسخه إلى محرر Mermaid أو الاحتفاظ به كمرجع أثناء بناء Prisma Schema.

\#chatgpt-mermaid-\_r_vl\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_vl\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_vl\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_vl\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_vl\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_vl\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_vl\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_vl\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_vl\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_vl\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_vl\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_vl\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_vl\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_vl\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;font-size:16px;}#chatgpt-mermaid-\_r_vl\_ p{margin:0;}#chatgpt-mermaid-\_r_vl\_ .entityBox{fill:rgb(36, 22, 63);stroke:rgb(120, 73, 209);}#chatgpt-mermaid-\_r_vl\_ .relationshipLabelBox{fill:rgb(48, 48, 48);opacity:0.7;background-color:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_vl\_ .relationshipLabelBox rect{opacity:0.5;}#chatgpt-mermaid-\_r_vl\_ .labelBkg{background-color:rgba(48, 48, 48, 0.5);}#chatgpt-mermaid-\_r_vl\_ .edgeLabel{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_vl\_ .edgeLabel .label rect{fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_vl\_ .edgeLabel .label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_vl\_ .edgeLabel .label{fill:rgb(120, 73, 209);font-size:14px;}#chatgpt-mermaid-\_r_vl\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_vl\_ .edge-pattern-dashed{stroke-dasharray:8,8;}#chatgpt-mermaid-\_r_vl\_ .node rect,#chatgpt-mermaid-\_r_vl\_ .node circle,#chatgpt-mermaid-\_r_vl\_ .node ellipse,#chatgpt-mermaid-\_r_vl\_ .node polygon{fill:rgb(36, 22, 63);stroke:rgb(120, 73, 209);stroke-width:1px;}#chatgpt-mermaid-\_r_vl\_ .relationshipLine{stroke:rgb(175, 175, 175);stroke-width:1px;fill:none;}#chatgpt-mermaid-\_r_vl\_ .marker{fill:none!important;stroke:rgb(175, 175, 175)!important;stroke-width:1;}#chatgpt-mermaid-\_r_vl\_ [data-look=neo].labelBkg{background-color:rgba(48, 48, 48, 0.5);}#chatgpt-mermaid-\_r_vl\_ .node .neo-node{stroke:rgb(120, 73, 209);}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_vl\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_vl\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node .neo-line path{stroke:rgb(120, 73, 209);filter:none;}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_vl\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_vl\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_vl\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_vl\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_vl\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;}GUARDIANPATIENTPATIENT_MEDICAL_PROFILEPATIENT_DOCUMENTASSESSMENTASSESSMENT_SESSIONSESSIONASSESSMENT_SECTIONASSESSMENT_TESTASSESSMENT_FINDINGASSESSMENT_DIAGNOSISCLINICAL_DOCUMENTCLINICAL_DOCUMENT_VERSIONCLINICAL_DOMAINCLINICAL_DIFFICULTYCLINICAL_SKILLTHERAPY_PLANTHERAPY_GOALTHERAPY_PLAN_REVISIONAPPOINTMENTSESSION_NOTETHERAPY_PACKAGEPATIENT_PACKAGEPACKAGE_TRANSACTIONPATIENT_PAYMENTresponsible_forhasownsundergoesincludeslinked_tocontainsincludesidentifiesconcludesgeneratesversionsgroupsgroupshasinformscontainstracksbooksattendsresults_inhaspurchased_asreceivestrackspaid_bymakesconsumes

## **4. تقسيم التطوير إلى مجموعات صغيرة**

أقترح الحفاظ على المراحل الأربع الكبرى التي وضعتها، لكن تقسيم كل مرحلة إلى مجموعات صغيرة. لا تنتقل إلى المجموعة التالية حتى تنهي اختبار المجموعة الحالية من الواجهة إلى قاعدة البيانات.

**Phase 1 — Clinic foundation**

ابدأ هنا

إدارة العيادة والمستخدمين والصلاحيات

1. **Group 1: Clinic Profile & Settings** — بيانات العيادة وإعداداتها وساعات العمل.
2. **Group 2: Team & Memberships** — إضافة المستخدمين وإدارة عضويتهم.
3. **Group 3: Roles & Permissions** — الأدوار والصلاحيات، واختبار منع الوصول غير المصرح به.

**اختبار المرحلة:** الدخول بحسابات مختلفة والتأكد أن كل مستخدم يرى وينفذ ما تسمح به صلاحياته فقط.

**Phase 2 — Clinic management**

إدارة المرضى والملفات الطبية والتقييمات والعلاج والمواعيد والحصص والماليات

1. **Group 4: Patients & Guardians** — إنشاء ولي الأمر والمريض من نفس واجهة الاستقبال، وتعديل بياناتهما وعرض ملف المريض.
2. **Group 5: Appointments** — التقويم، إنشاء الموعد، تعديله، إلغاؤه، وتسجيل عدم الحضور.
3. **Group 6: Sessions** — تسجيل الحصص الفعلية وربطها بالمواعيد، مع ملاحظات الأخصائي.
4. **Group 7: Assessments** — فتح تقييم، متابعة عدة زيارات، إضافة الاختبارات والنتائج والملاحظات.
5. **Group 8: Clinical Documents** — إنشاء Compte rendu، حفظ نسخه، وتصدير التقرير عند الحاجة.
6. **Group 9: Clinical Reference Data** — المجالات والصعوبات والمهارات.
7. **Group 10: Therapy Plans & Goals** — إنشاء الخطط والأهداف ومتابعة تطورها.
8. **Group 11: Packages & Payments** — تعريف الباقات، تخصيصها للمريض، التخفيضات، الدفعات، الحصص المجانية والاستهلاك.
9. **Group 12: Clinic Dashboard** — ملخص مواعيد اليوم، المرضى، الحصص، والدفعات.

**اختبار المرحلة:** محاكاة رحلة مريض حقيقية، من أول اتصال واستقبال إلى التقييم والتقرير والخطة العلاجية وشراء الباقة وحضور الحصص والدفع.

**Phase 3 — Global Activity Library**

مكتبة الأنشطة المركزية التي يديرها صاحب المنصة

1. **Group 13: Clinical Taxonomy** — إعداد التصنيفات والمهارات والصعوبات المرجعية.
2. **Group 14: Activity Library** — إنشاء الأنشطة والمحتوى والوسائط.
3. **Group 15: Interactive Templates** — بناء قوالب الألعاب القابلة لإعادة الاستخدام.
4. **Group 16: Activity Publishing & Versions** — المراجعة والنشر والأرشفة وحفظ الإصدارات.

**اختبار المرحلة:** إنشاء نشاط تفاعلي ونشره وتجربته، والتأكد من أن تغيير النشاط الأصلي لا يغيّر نسخة نشاط سبق تخصيصه لمريض.

**Phase 4 — Patient & Guardian Experience**

ربط الأنشطة بالمرضى وإطلاق حساباتهم

1. **Group 17: Activity Assignment** — اختيار نشاط وربطه بمريض وهدف علاجي وتعليمات محددة.
2. **Group 18: Guardian Authentication** — دعوة ولي الأمر وإنشاء حسابه وتسجيل دخوله.
3. **Group 19: Patient & Guardian Portal** — عرض المواعيد والأنشطة والمعلومات المسموح بمشاركتها.
4. **Group 20: Activity Attempts & Progress** — تنفيذ الأنشطة وتسجيل المحاولات والنتائج.
5. **Group 21: Parent Feedback** — استقبال ملاحظات ولي الأمر ومتابعة الأنشطة المنزلية.

**اختبار المرحلة:** تخصيص نشاط لمريض، دخوله أو دخول ولي أمره، تنفيذ النشاط، ثم ظهور المحاولة والنتيجة للأخصائي.

## **5. الموديلات المستقبلية لمكتبة الأنشطة والبوابة**

هذه ليست ضمن الـ25 موديل الأساسية أعلاه، لكنها مهمة في تصميم المشروع الكامل.

| Model                | الغرض                                                  |
| -------------------- | ------------------------------------------------------ |
| `Activity`           | تعريف النشاط الأساسي.                                  |
| `ActivityVersion`    | حفظ نسخ النشاط ومحتواه عند التعديل.                    |
| `ActivityMedia`      | الصور والصوت والفيديو والملفات المرتبطة بالنشاط.       |
| `ActivitySkill`      | ربط النشاط بالمهارات التي يستهدفها.                    |
| `ActivityAssignment` | تخصيص نشاط معين لمريض.                                 |
| `AssignmentAttempt`  | تسجيل كل محاولة لتنفيذ النشاط.                         |
| `AttemptResponse`    | حفظ إجابات المريض وتفاعلاته.                           |
| `GuardianAuth`       | بيانات دخول ولي الأمر، منفصلة عن حسابات موظفي العيادة. |
| `ParentFeedback`     | ملاحظات ولي الأمر حول الأنشطة المنزلية.                |

ملاحظة: `ActivitySkill` جدول ربط بين الأنشطة والمهارات؛ لأن النشاط الواحد قد يخدم أكثر من مهارة، والمهارة قد ترتبط بعدة أنشطة.

## **6. ملاحظات يجب حسمها قبل كتابة Prisma Schema**

هذه أهم النقاط التي لا أريد أن تتحول إلى أخطاء يصعب إصلاحها لاحقاً:

| النقطة                                                  | اقتراحي                                                                                                                                        |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ClinicalDomain`, `ClinicalDifficulty`, `ClinicalSkill` | نحتاج أن نحسم هل هي بيانات مركزية يديرها Owner، أم بيانات مستقلة لكل عيادة، أم تصنيف مركزي مع إمكانية تخصيص العيادة. أميل إلى التصنيف المركزي. |
| `PatientPackage.packageId`                              | جعله اختيارياً يسمح بتسجيل اتفاق خاص مع المريض، حتى لو لم تكن هناك باقة جاهزة في كتالوج العيادة.                                               |
| الحصص المجانية                                          | تسجل كإضافة رصيد في `PackageTransaction`، وليس كدفعة مالية وهمية.                                                                              |
| التخفيض                                                 | نحفظ الثمن الأصلي والتخفيض والثمن النهائي المتفق عليه بوضوح.                                                                                   |
| الدفع الجزئي                                            | كل دفعة تكون سجلاً مستقلاً في `PatientPayment`.                                                                                                |
| `PatientPayment.status`                                 | لا نحتاج قيمة `PARTIAL` لكل دفعة؛ الجزئية تتحقق من مجموع الدفعات مقارنة بالثمن المتفق عليه.                                                    |
| استهلاك الباقة                                          | سجل `PackageTransaction` هو مرجع استهلاك الحصص، ويمكن حساب الرصيد منه.                                                                         |
| عدم الحضور `NO_SHOW`                                    | لا تنشأ حصة ولا يخصم رصيد افتراضياً.                                                                                                           |
| التقارير                                                | أضيف `visibleToGuardian` في `ClinicalDocument`، افتراضياً `false`، ليقرر الأخصائي مشاركة التقرير لاحقاً.                                       |
| حساب ولي الأمر                                          | يؤجل إلى Phase 4؛ لا نخلط حسابه بحساب موظف العيادة.                                                                                            |

**ملاحظة تقنية مهمة:** في كل عملية، لا يكفي أن نتحقق من `patientId` وحده. يجب أن نتحقق أيضاً من أن المريض والموعد والتقييم والباقة وكل السجلات المرتبطة تنتمي إلى العيادة نفسها. كما يجب أن تكون عمليات خصم الحصص وتسجيل الدفعات ذرّية باستخدام Transactions في قاعدة البيانات.

## **7. كيف يجب أن تكون الواجهة؟**

أتفق معك تماماً: لا يجب أن تتحول كل هذه الموديلات إلى صفحات مستقلة.

الـ Models هي طريقة تنظيم البيانات في Backend، وليست خريطة لصفحات Frontend.

مثلاً:

**مثال: تسجيل مريض جديد**

صفحة واحدة

Reception → New Patient

**معلومات ولي الأمر**

الاسمFatima

النسبEl Amrani

الهاتف06 XX XX XX XX

صلة القرابةMother

**معلومات المريض**

الاسمYassine

النسبEl Amrani

تاريخ الميلاد12/03/2019

الجنسMale

Enregistrer le patient

تصور توضيحي لتجميع إدخال ولي الأمر والمريض في عملية واحدة، وليس تصميماً نهائياً للواجهة.

عند الضغط على الحفظ، يقوم Backend بإنشاء `Guardian` ثم `Patient` وربطهما داخل Database Transaction واحدة. إذا فشل إنشاء المريض، لا نترك ولي أمر مضافاً بالخطأ دون إكمال العملية.

وبالمثل، صفحة المريض يمكن أن تحتوي على Tabs أو أقسام داخلية:

- Overview
- Informations
- Dossier médical
- Bilans
- Rendez-vous
- Séances
- Plans thérapeutiques
- Packages & Payments
- Documents

كلها ضمن صفحة ملف المريض، دون الحاجة إلى فتح صفحة مستقلة لكل Model.

## **8. من أين تبدأ فعلياً؟**

توصيتي النهائية

ابدأ بـ **Group 1 → Group 2 → Group 3**: إعداد العيادة، الفريق، الأدوار والصلاحيات. بعد ذلك انتقل إلى المرضى وأولياء الأمور، ثم المواعيد والحصص، ثم التقييمات والتقارير، ثم الخطط والباقات والمدفوعات.

لا أنصحك بإنشاء جميع الموديلات دفعة واحدة قبل اختبار أي شيء، ولا أنصحك أيضاً بالبدء بكتابة Models عشوائياً دون تصور شامل. التصميم الذي وضعناه هو الخريطة العامة، لكن التنفيذ يكون مجموعة بمجموعة.

**قبل كل مجموعة:**

1. راجع العلاقات التي تحتاجها المجموعة مع المجموعات السابقة.
2. أنشئ Prisma Models وMigrations الخاصة بها.
3. أنشئ Backend services وvalidation والصلاحيات.
4. أنشئ الواجهة المناسبة.
5. اختبر السيناريو الحقيقي من البداية إلى النهاية.
6. انتقل للمجموعة التالية بعد نجاح الاختبار.

بهذه الطريقة ستكون لديك قاعدة بيانات منظمة وقابلة للتوسع، وفي الوقت نفسه لن تضطر إلى بناء كل النظام قبل أن ترى أول نتيجة تعمل أمامك.



-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------



واضح الآن، والصورة صححت نقطة مهمة في التصميم. بعد مراجعة قاعدة بياناتك الحالية، أتفق معك: **لا نحتاج إلى&#x20;**`Cabinet`**&#x20;ولا&#x20;**`CabinetSettings`**&#x20;إطلاقاً**؛ لأن الكيان الأساسي عندك هو `Clinic`، ومعلومات العيادة موجودة بالفعل في جدول `clinics`.

سأعتمد قاعدة بياناتك الحالية كنقطة انطلاق، ولن أعيد تصميم نظام الـ Multi-tenancy أو المستخدمين والأدوار والصلاحيات.

## **1. الجداول الموجودة حالياً**

حسب الصورة، هذه هي الجداول الموجودة في قاعدة بياناتك:

| الجدول             | وظيفته                                | وضعه  |
| ------------------ | ------------------------------------- | ----- |
| `clinics`          | معلومات العيادات وإعداداتها           | موجود |
| `users`            | حسابات المستخدمين ومالك المنصة        | موجود |
| `clinic_users`     | ربط المستخدمين بالعيادات وتحديد دورهم | موجود |
| `roles`            | الأدوار الخاصة بالعيادة               | موجود |
| `permissions`      | قائمة الصلاحيات                       | موجود |
| `role_permissions` | ربط الأدوار بالصلاحيات                | موجود |
| `plans`            | خطط اشتراك العيادات في OrthoConnect   | موجود |
| `subscriptions`    | اشتراكات العيادات في المنصة           | موجود |
| `payments`         | مدفوعات اشتراكات العيادات للمنصة      | موجود |

أما `_prisma_migrations` فهو جدول تقني خاص بإدارة Prisma migrations، وليس جزءاً من موديلات العمل.

### **ملاحظات مهمة على الموجود**

من الصورة، جدول `clinics` يحتوي بالفعل على:

- `name`, `slug`
- `logo_path`
- `phone`, `email`
- `address`, `city`
- `timezone`
- `opening_hours`
- `is_active`
- `deleted_at`

إذن لا نحتاج إلى جدول إعدادات منفصل في التصميم الحالي. يمكننا إضافة معلومات جديدة إلى `clinics` مستقبلاً إذا ظهرت حاجة فعلية إليها.

كذلك `clinic_users` هو جدول العضوية بين المستخدم والعيادة، ويجب أن نستعمله لتحديد صلاحيات الوصول إلى بيانات العيادة.

## **2. الجداول الجديدة التي سنضيفها لإدارة العيادة**

كل الجداول التالية ستستعمل `clinicId` مرتبطاً بـ `clinics.id`، وليس `cabinetId`.

| #  | الموديل                   | الغرض                              |
| -- | ------------------------- | ---------------------------------- |
| 1  | `Guardian`                | معلومات ولي الأمر وبيانات التواصل  |
| 2  | `Patient`                 | ملف المريض الأساسي                 |
| 3  | `PatientMedicalProfile`   | المعلومات والتاريخ الطبي           |
| 4  | `PatientDocument`         | الوثائق والملفات المرفقة           |
| 5  | `Assessment`              | عملية التقييم السريري Bilan        |
| 6  | `AssessmentSession`       | ربط جلسات التقييم بعملية Bilan     |
| 7  | `AssessmentSection`       | أقسام ومحتوى التقييم               |
| 8  | `AssessmentTest`          | الاختبارات ونتائجها                |
| 9  | `AssessmentFinding`       | الصعوبات والملاحظات ونقاط القوة    |
| 10 | `AssessmentDiagnosis`     | الاستنتاج أو التشخيص المهني        |
| 11 | `ClinicalDocument`        | التقارير والوثائق الطبية           |
| 12 | `ClinicalDocumentVersion` | نسخ التقارير وتاريخ تعديلها        |
| 13 | `ClinicalDomain`          | المجالات السريرية                  |
| 14 | `ClinicalDifficulty`      | الصعوبات المرتبطة بالمجالات        |
| 15 | `ClinicalSkill`           | المهارات المستهدفة علاجياً         |
| 16 | `TherapyPlan`             | الخطة العلاجية                     |
| 17 | `TherapyGoal`             | الأهداف العلاجية                   |
| 18 | `TherapyPlanRevision`     | تاريخ تغييرات الخطة                |
| 19 | `Appointment`             | المواعيد                           |
| 20 | `Session`                 | الحصص التي تمت فعلياً              |
| 21 | `SessionNote`             | ملاحظات الأخصائي بعد الحصص         |
| 22 | `TherapyPackage`          | نماذج الباقات التي تقترحها العيادة |
| 23 | `PatientPackage`          | الباقة التي اقتناها المريض         |
| 24 | `PackageTransaction`      | سجل استهلاك وإضافة وإرجاع الحصص    |
| 25 | `PatientPayment`          | مدفوعات المرضى والباقات            |

25 جدولاً جديداً مقترحاً

ويوجد جدول إضافي مستقبلي:

| الموديل        | الغرض                                  |
| -------------- | -------------------------------------- |
| `GuardianAuth` | حساب دخول ولي الأمر إلى منصته مستقبلاً |

لا نحتاج إلى تنفيذه في المرحلة الحالية.

## **3. كيف ترتبط الجداول الجديدة بقاعدة بياناتك الحالية؟**

هذه أهم نقطة في التصحيح:

**نظام العيادة الحالي**

`clinics`

العيادة وبياناتها الأساسية

`clinic_users`

أعضاء العيادة

`roles`**&#x20;/&#x20;**`permissions`

الأدوار والصلاحيات

**إدارة المرضى**

`Patient`

المريض — مرتبط بعيادة واحدة وولي أمر واحد

`Guardian`

ولي الأمر

`PatientMedicalProfile`

الملف الطبي

**التقييم والعلاج**

`Assessment`

التقييم السريري Bilan

`TherapyPlan`

الخطة العلاجية والأهداف

**المواعيد والحصص والجانب المالي**

`Appointment`

المواعيد

`Session`

الحصص الفعلية

`PatientPackage`

باقة المريض

`PatientPayment`

مدفوعات المريض

هذا مخطط توضيحي للتقسيم، وليس ERD نهائياً لكل العلاقات.

## **4. نقطة مهمة جداً: لا نخلط بين مدفوعات المنصة ومدفوعات المرضى**

لديك الآن جدول `payments`، لكنه خاص بالمال الذي تدفعه العيادة إلى OrthoConnect مقابل الاشتراك.

أما `PatientPayment` فهو خاص بالمال الذي يدفعه المريض أو ولي أمره إلى العيادة.

| الجدول           | من يدفع؟           | لمن؟         |
| ---------------- | ------------------ | ------------ |
| `payments`       | العيادة            | OrthoConnect |
| `PatientPayment` | المريض / ولي الأمر | العيادة      |

وكذلك:

- `plans` = خطط اشتراك العيادات في OrthoConnect.
- `TherapyPackage` = الباقات العلاجية التي تقدمها العيادة للمرضى.

لا نعيد استعمال أي من هذه الجداول للغرض الآخر.

## **5. ملاحظات تقنية أريد تثبيتها قبل كتابة Prisma Models**

هناك ثلاثة أمور مهمة:

1\. **جميع البيانات الطبية والمالية للمرضى يجب أن تكون مرتبطة بـ&#x20;**`clinicId`**.** لا يكفي الاعتماد على معرف المريض وحده في عمليات القراءة والتعديل؛ يجب التأكد من أن المريض تابع للعيادة التي ينتمي إليها المستخدم.

2\. **العمليات السريرية تسجل صاحب الإجراء.** سنستعمل `createdById` و`recordedById` وغيرها، مرتبطة بـ `users.id`، مع التحقق من عضوية المستخدم وصلاحيته عبر نظامك الحالي. لا نحتاج إلى إضافة جدول أخصائيين مستقل أو دعم عدة أخصائيين.

3\. **لا نخلط بين&#x20;**`Appointment`**&#x20;و**`Session`**.** الموعد هو حجز مستقبلي أو زيارة مجدولة، بينما الحصة هي ما حدث فعلياً. قد يحضر المريض دون موعد، وقد لا يحضر الموعد دون أن تُنشأ حصة.

هناك أيضاً تفصيل يستحق المراجعة قبل اعتماد العلاقات النهائية: يجب أن نضمن أن `Guardian` و`Patient` و`Assessment` و`Session` والوثائق لا يمكن ربطها عرضياً بسجلات تابعة لعيادة أخرى، حتى لو كانت المعرفات صحيحة.

## **6. خطة التطوير التي أقترحها**

أوصي أن نطور النظام بهذا الترتيب:

| المجموعة | ما سنطوره                                   | النتيجة التي نختبرها                                           |
| -------- | ------------------------------------------- | -------------------------------------------------------------- |
| 1        | المرضى وأولياء الأمور والملف الطبي والوثائق | استقبال مريض جديد بسرعة وإدارة ملفه                            |
| 2        | المواعيد والحصص                             | حجز موعد، الحضور، الغياب، وتسجيل الحصة                         |
| 3        | التقييمات والاختبارات والصعوبات والتقارير   | إتمام Bilan على عدة زيارات وإصدار Compte rendu                 |
| 4        | الخطط العلاجية والأهداف                     | تحويل نتائج التقييم إلى خطة وأهداف قابلة للمتابعة              |
| 5        | الباقات والمدفوعات                          | شراء باقة، الدفع بالتقسيط أو لكل حصة، الخصومات والحصص المجانية |
| 6        | مكتبة الأنشطة المركزية                      | إدارة الأنشطة والقوالب من لوحة مالك المنصة                     |
| 7        | تعيين الأنشطة وبوابة المريض وولي الأمر      | ربط الأنشطة بالمرضى وإتاحة تنفيذها ومتابعتها                   |

يمكننا تقديم بعض المجموعات أو دمج واجهاتها حسب التبعيات، لكن لا أنصح بالانتقال إلى المكتبة قبل أن تصبح لدينا مفاهيم المريض والتقييم والصعوبة والمهارة والهدف العلاجي واضحة.

**الخلاصة:** قاعدة بياناتك الحالية تبقى كما هي، ونبني فوقها إدارة العيادة باستخدام `clinicId` و`clinics` و`users` الموجودين بالفعل. الخطوة التالية الصحيحة هي إعداد ERD كامل ومصحح يربط الجداول الـ25 الجديدة بالجداول الموجودة، ثم مراجعة العلاقات والقيود قبل كتابة Prisma Schema.