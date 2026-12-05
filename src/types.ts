export type Language = 'es' | 'en' | 'fr' | 'pt';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'student' | 'instructor';
export type CurrencyCode = 'DOP' | 'USD' | 'EUR' | 'MXN';
export type PaymentGateway = 'lemonsqueezy' | 'stripe' | 'mercadopago' | 'paypal' | 'free' | 'gift_card';
export type CloudProvider = 'none' | 'google_drive' | 'dropbox' | 'aws_s3' | 'gcs';

export type AppView =
  | 'landing'
  | 'catalog'
  | 'course-detail'
  | 'learning'
  | 'instructor'
  | 'landing-editor'
  | 'forums'
  | 'certificates'
  | 'calendar'
  | 'security'
  | 'integrations'
  | 'gift-store'
  | 'partners'
  | 'account'
  | 'legal'
  | 'themes';

export type CourseMaterialType = 'pdf' | 'video' | 'doc' | 'spreadsheet' | 'image' | 'zip' | 'other';

export interface CourseMaterial {
  id: string;
  name: string;        // nombre de archivo original
  url: string;         // URL de descarga (Firebase Storage o enlace externo)
  type: CourseMaterialType;
  description?: string; // descripción técnica o pie explicativo para galería
  sizeByte: number;    // tamaño en bytes, 0 si es enlace externo
  uploadedAt: string;  // ISO 8601
}

export type CourseLessonType = 'text' | 'video' | 'excel' | 'quiz';

export interface LessonAssignmentConfig {
  enabled: boolean;
  title?: string;
  instructions?: string;
  dueDate?: string; // ISO string
  maxScore?: number; // default 100
  allowedFileTypes?: string | string[]; // e.g. '.xlsx,.pdf,.docx,.zip' or ['.xlsx', '.pdf']
}

export interface TheoryCardDefinition {
  term: string;
  definition: string;
}

export interface TheoryCardExample {
  title?: string;
  content: string;
}

export interface TheoryCardData {
  id: string;
  title: string;
  content: string;
  keyDefinitions?: TheoryCardDefinition[];
  examples?: TheoryCardExample[];
}

export interface FlashcardData {
  id: string;
  front: string;
  back: string;
  category?: string;
}

// ── Lesson Activities (configurable, no-code) ──────────────────────────────
export type LessonActivityType =
  | 'quiz'            // 2. Quiz a tu ritmo
  | 'true-false'      // 3. Ronda relámpago V/F
  | 'cloze'           // 4. Completar la palabra
  | 'code-fill'       // 5. Completar código
  | 'drag-drop'       // 6. Arrastrar y soltar
  | 'flashcards'      // 7. Tarjetas de memoria
  | 'word-game'       // 8. Crucigrama y sopa de letras
  | 'memory-match'    // 9. Juego de memoria
  | 'gamification';   // 12. Retos/puntos (config layer)

export interface ActivityBase {
  id: string;
  type: LessonActivityType;
  title: string;
  instructions?: string;
  xp?: number;
  passingScore?: number; // 0-100
  attemptsAllowed?: number | 'unlimited';
  showAnswerAfter?: boolean;
}

export interface QuizActivityQuestion {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
}

export interface QuizActivityConfig {
  questions: QuizActivityQuestion[];
  questionsPerAttempt?: number;
  shuffle?: boolean;
  timePerQuestionSec?: number | null;
  pointsPerCorrect?: number;
  streakBonusEvery?: number;
  streakBonusPoints?: number;
  passingScore?: number;
}

export interface TrueFalseItem {
  id: string;
  statement: string;
  correct: boolean;
  explanation: string;
}

export interface TrueFalseActivityConfig {
  durationSec?: 30 | 60 | 90;
  items: TrueFalseItem[];
  pointsPerCorrect?: number;
  streakBonusEvery?: number;
  streakBonusPoints?: number;
  shuffle?: boolean;
  allowRepeat?: boolean;
}

export interface ClozeBlank {
  id: string;
  answer: string;
  alternatives?: string[];
  hint?: string;
  explanation?: string;
}

export interface ClozeActivityConfig {
  text: string; // use {{blankId}} placeholders
  blanks: ClozeBlank[];
  mode?: 'write' | 'bank';
  pointsPerBlank?: number;
  hintPenalty?: number;
}

export interface CodeFillBlank {
  id: string;
  answer: string;
  alternatives?: string[];
  hint?: string;
}

export interface CodeFillActivityConfig {
  language: 'sql' | 'python' | 'excel';
  code: string; // use {{blankId}} placeholders
  blanks: CodeFillBlank[];
  // SQL verification
  dbSql?: string;
  referenceQuery?: string;
  expectedResult?: unknown;
  // Python/Excel verification
  expectedOutput?: string;
  hintsPerBlank?: boolean;
}

export interface DragDropPair { id: string; left: string; right: string; }
export interface DragDropCategory { id: string; name: string; color?: string; }
export interface DragDropCard { id: string; text: string; categoryId: string; }

export interface DragDropActivityConfig {
  variant: 'match' | 'order' | 'classify';
  pairs?: DragDropPair[]; // match
  steps?: { id: string; text: string }[]; // order (in correct order)
  categories?: DragDropCategory[]; // classify
  cards?: DragDropCard[]; // classify
}

export interface FlashcardsActivityConfig {
  cards: { id: string; front: string; back: string }[];
  shuffle?: boolean;
  sessionSize?: number;
  masteredAfter?: number;
}

export interface WordGameActivityConfig {
  mode: 'crossword' | 'wordsearch';
  words: { id: string; word: string; clue: string }[];
  directions?: ('horizontal' | 'vertical' | 'diagonal')[];
  timeLimitSec?: number | null;
  allowLetterHint?: boolean;
}

export interface MemoryMatchActivityConfig {
  pairs: { id: string; concept: string; example: string }[];
  showAttempts?: boolean;
  showTimer?: boolean;
  shuffleOnRetry?: boolean;
}

export interface GamificationLevel { id: string; name: string; minXp: number; icon?: string; }
export interface GamificationBadge { id: string; name: string; description: string; icon?: string; rule?: string; }

export interface GamificationActivityConfig {
  levels?: GamificationLevel[];
  badges?: GamificationBadge[];
  weeklyChallenge?: { title: string; targetActivities: number; bonusXp: number } | null;
  leaderboardEnabled?: boolean;
}

export type LessonActivity =
  | (ActivityBase & { type: 'quiz'; config: QuizActivityConfig })
  | (ActivityBase & { type: 'true-false'; config: TrueFalseActivityConfig })
  | (ActivityBase & { type: 'cloze'; config: ClozeActivityConfig })
  | (ActivityBase & { type: 'code-fill'; config: CodeFillActivityConfig })
  | (ActivityBase & { type: 'drag-drop'; config: DragDropActivityConfig })
  | (ActivityBase & { type: 'flashcards'; config: FlashcardsActivityConfig })
  | (ActivityBase & { type: 'word-game'; config: WordGameActivityConfig })
  | (ActivityBase & { type: 'memory-match'; config: MemoryMatchActivityConfig })
  | (ActivityBase & { type: 'gamification'; config: GamificationActivityConfig });

export interface ActivityAttemptResult {
  activityId: string;
  userId: string;
  courseId: string;
  lessonId: string;
  status: 'completed' | 'in-progress' | 'failed';
  bestScore: number; // 0-100
  attempts: number;
  xpEarned: number;
  completedAt?: string;
  updatedAt: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  durationMinutes: number;
  summary: string;
  content: string;
  materials?: CourseMaterial[]; // ← archivos adjuntos a la lección
  type?: CourseLessonType; // ← opcional para compatibilidad con cursos existentes
  videoUrl?: string;
  allowSeeking?: boolean;
  requiredWatchPercent?: number;
  allowSpeedChange?: boolean;
  status?: 'draft' | 'published';
  tags?: string[];
  assignmentConfig?: LessonAssignmentConfig;
  theoryCards?: TheoryCardData[];
  flashcards?: FlashcardData[];
  activities?: LessonActivity[];
}

export interface CourseQuizOption {
  id: string;
  text: string;
}

export interface CourseQuizQuestion {
  id: string;
  prompt: string;
  explanation: string;
  multiple: boolean;
  options: CourseQuizOption[];
  correctIndexes: number[];
}

export interface CourseModule {
  id: string;
  title: string;
  durationMinutes: number;
  lessons: CourseLesson[];
  quizQuestion: string;
  quizOptions: string[];
  quizCorrectIndex: number;
  // ← Evaluación ampliada (opcional). Si existe, el editor la usa; si no,
  // se migra desde quizQuestion/quizOptions/quizCorrectIndex.
  questions?: CourseQuizQuestion[];
  quizEnabled?: boolean;
}

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  priceCents: number;
  currency: CurrencyCode;
  coverImage: string;
  instructorId: string;
  instructorName: string;
  published: boolean;
  modulesCount: number;
  totalLessons: number;
  modules: CourseModule[];
  prerequisites?: string[];
  technologies?: string[];
  tags?: string[];
  whatsappChannelUrl?: string;
  surveyUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CourseSyncStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

export interface CourseSyncState {
  courseId: string | null;
  status: CourseSyncStatus;
  dirtyRevision: number;
  savedRevision: number;
  lastSavedAt: number | null;
  error: string | null;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  preferredLanguage: Language;
  preferredTheme: ThemeMode;
  e2eeKeyFingerprint?: string;
  activeDevicesCount?: number;
  referralCode?: string;
  referredBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  pushEnabled: boolean;
  notifyDeadlines: boolean;
  notifyForumReplies: boolean;
  notifyPayments: boolean;
  notifyCertificates: boolean;
  deadlineLeadMinutes: number;
  quietHoursStart: string;
  quietHoursEnd: string;
  cloudProvider: CloudProvider;
  cloudFolder: string;
  cloudAutoBackup: boolean;
  cloudLastSyncedAt: string;
  updatedAt?: unknown;
}

export interface Enrollment {
  id: string;
  courseId: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  instructorId: string;
  completedModuleIds: string[];
  completedLessonIds: string[];
  progressPercent: number;
  studyMinutes: number;
  status: 'active' | 'completed';
  enrolledAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  courseId: string;
  courseTitle: string;
  studentId: string;
  instructorId: string;
  amountCents: number;
  originalAmountCents?: number;
  discountCents?: number;
  couponCode?: string;
  discountSource?: 'none' | 'coupon' | 'referral_welcome' | 'gift_card';
  currency: CurrencyCode;
  gateway: PaymentGateway;
  status: 'succeeded' | 'refunded';
  transactionRef: string;
  createdAt?: unknown;
}

export interface Certificate {
  id: string;
  verificationCode: string;
  courseId: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  instructorId: string;
  instructorName: string;
  instructorSignatureUrl?: string;
  completionPercent: number;
  hashSignature: string;
  issuedAt?: unknown;
}

export interface ForumThread {
  id: string;
  courseId: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  pinned: boolean;
  resolved: boolean;
  upvotesCount: number;
  repliesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ForumReply {
  id: string;
  threadId: string;
  courseId: string;
  authorId: string;
  authorName: string;
  body: string;
  isInstructorAnswer: boolean;
  createdAt?: unknown;
}

export interface CalendarEvent {
  id: string;
  ownerId: string;
  courseId?: string;
  courseTitle?: string;
  title: string;
  type: 'deadline' | 'live_session' | 'task' | 'exam';
  dueAtIso: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  reminderMinutes: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EncryptedNote {
  id: string;
  ownerId: string;
  courseId?: string;
  titleHint: string;
  ciphertext: string;
  iv: string;
  algorithm: 'AES-GCM-256';
  keyFingerprint: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApiIntegrationKey {
  id: string;
  ownerId: string;
  label: string;
  keyPrefix: string;
  keyHash: string;
  webhookUrl?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface InAppNotification {
  id: string;
  category: 'deadline' | 'forum' | 'payment' | 'certificate' | 'sync';
  title: string;
  message: string;
  createdAtIso: string;
  read: boolean;
}

export interface CustomExcelExercise {
  id: string;
  ownerId: string;
  authorName: string;
  lessonId: string;
  functionTag: string;
  title: string;
  prompt: string;
  hint: string;
  targetCell: string;
  solutionFormula: string;
  expectedResult: string;
  initialSheet: Record<string, string | number>;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CouponType = 'percent' | 'fixed';
export type CouponAppliesTo = 'all' | 'courses';
export type CouponRedemptionStatus = 'pending' | 'confirmed' | 'refunded';
export type ReferralStatus = 'pending' | 'qualified' | 'rewarded' | 'rejected' | 'refunded';
export type RewardType = 'welcome_discount' | 'referrer_credit';

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  currency: CurrencyCode;
  appliesTo: CouponAppliesTo;
  courseIds: string[];
  startsAt?: unknown;
  expiresAt?: unknown;
  maxRedemptions?: number;
  maxPerUser: number;
  minPurchaseCents?: number;
  redemptionCount: number;
  active: boolean;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CouponRedemption {
  id: string;
  couponCode: string;
  redemptionNumber?: number;
  userId: string;
  courseId: string;
  orderId?: string;
  discountCents: number;
  status: CouponRedemptionStatus;
  createdAt: unknown;
}

export interface Referral {
  id: string;
  referrerId: string;
  referredId: string;
  orderId?: string;
  courseId?: string;
  status: ReferralStatus;
  rewardType: RewardType;
  rewardValue: number;
  createdAt: unknown;
  qualifiedAt?: unknown;
  rewardedAt?: unknown;
}

export interface ReferralSettings {
  id: string;
  welcomeDiscountPercent: number;
  referrerRewardPercent: number;
  referrerRewardMinCents?: number;
  retentionDays: number;
  maxRewardsPerReferrerPerMonth: number;
  active: boolean;
  updatedAt: unknown;
}

export interface CouponValidationResult {
  valid: boolean;
  originalPriceCents: number;
  discountCents: number;
  finalPriceCents: number;
  currency: CurrencyCode;
  reason?: string;
  coupon?: Coupon;
}

export type AssignmentSubmissionStatus = 'submitted' | 'graded' | 'resubmit_requested';

export interface AssignmentSubmission {
  id: string;
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  submittedAt: string; // ISO date string
  comment?: string;
  status: AssignmentSubmissionStatus;
  grade?: number; // e.g. 95 (out of maxScore)
  maxScore: number; // default 100
  feedback?: string;
  gradedAt?: string; // ISO date string
  gradedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GiftCardStatus = 'active' | 'redeemed' | 'disabled';

export interface GiftCard {
  id: string;
  code: string;
  initialAmountCents: number;
  remainingAmountCents: number;
  currency: CurrencyCode;
  courseId?: string;
  courseTitle?: string;
  singleUse: boolean;
  status: GiftCardStatus;
  active: boolean;
  redemptionCount: number;
  expiresAt?: unknown;
  note?: string;
  redeemedBy?: string;
  redeemedAt?: unknown;
  purchasedByEmail?: string;
  purchasedByName?: string;
  purchaseOrderId?: string;
  purchaseCaptureId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GiftCardRedemption {
  id: string;
  cardCode: string;
  redemptionNumber: number;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  courseId: string;
  courseTitle: string;
  amountAppliedCents: number;
  coursePriceCents: number;
  remainingPaidCents: number;
  currency: CurrencyCode;
  paymentId: string;
  redeemedAt?: unknown;
}

export type GiftCardValidationErrorCode =
  | 'not_found'
  | 'used'
  | 'expired'
  | 'disabled'
  | 'invalid_format'
  | 'course_mismatch'
  | 'currency_mismatch'
  | 'already_enrolled'
  | 'free_course'
  | 'auth_required'
  | 'network';

export interface GiftCardValidationResult {
  valid: boolean;
  card?: GiftCard;
  coveredCents: number;
  remainingToPayCents: number;
  remainingCardBalanceAfterCents: number;
  coversFullCourse: boolean;
  reason?: string;
  errorCode?: GiftCardValidationErrorCode;
}

export interface LemonSqueezyStatus {
  configured: boolean;
  webhookConfigured: boolean;
  testMode: boolean;
  providerUrl: string;
  storeCurrency: string;
  missingKeys: string[];
}

export interface LemonSqueezyCheckoutSession {
  freeBypass?: boolean;
  checkoutUrl?: string;
  checkoutId?: string;
  paymentId: string;
  courseId: string;
  amountCents: number;
  originalAmountCents: number;
  discountCents: number;
  currency: CurrencyCode;
  couponCode?: string;
  giftCardCode?: string;
  testMode?: boolean;
}

export interface LemonSqueezyVerificationResult {
  verified: boolean;
  status: 'paid' | 'pending' | 'refunded';
  paymentId: string;
  courseId: string;
  courseTitle?: string;
  instructorId?: string;
  transactionRef?: string;
  amountCents?: number;
  originalAmountCents?: number;
  discountCents?: number;
  discountSource?: 'none' | 'coupon' | 'gift_card';
  couponCode?: string;
  giftCardCode?: string;
  currency?: CurrencyCode;
  receiptUrl?: string;
  message?: string;
}

