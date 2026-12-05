import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Code,
  Compass,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  GitBranch,
  HelpCircle,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Lightbulb,
  Lock,
  Maximize2,
  Minimize2,
  Paperclip,
  Pencil,
  PlayCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  User,
  Video,
  ZoomIn,
  Gift,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { EXCEL_CURRICULUM } from '../data/excelCurriculum';
import { getDownloadablePracticesForLesson } from '../data/excelDownloadablePractices';
import type { Certificate, CourseMaterial, CourseMaterialType } from '../types';
import { formatFileSize } from '../services/storageService';
import { exportCertificatePdf } from '../utils/export';
import { AuthGateNotice } from './AuthGateNotice';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import { ImageLightboxModal, TheoryImageGallery } from './TheoryImageGallery';
import { LessonVideoPlayer } from './LessonVideoPlayer';
import { extractYouTubeId, extractVimeoId } from '../utils/courseEditor';
import { normalizarUrlImagen } from '../utils/imageUtils';
import { ExcelGridBasicsViewer } from './ExcelGridBasicsViewer';
import { ExcelScreenInterfaceViewer } from './ExcelScreenInterfaceViewer';
import { ExcelF4ReferenceViewer } from './ExcelF4ReferenceViewer';
import { ExcelFormulaEditor } from './ExcelFormulaEditor';
import { ModuleQuizPanel } from './ModuleQuizPanel';
import { getAppSheetFallbackQuiz } from '../data/appsheetModuleQuizzes';
import { getTopicSimulatorMeta } from './ExcelTopicSimulator';
import { getSqlPlaygroundConfig } from '../data/sqlPlaygroundConfigs';
import type { FormulaMode, SimulatorExternalPreset } from './ExcelSimulator3D';
import { CourseProgressBar } from './ui/CourseProgressBar';
import { AssignmentSubmitPanel } from './AssignmentSubmitPanel';
import { GradesPanel } from './GradesPanel';
import { StudentReferralsCard } from './StudentReferralsCard';
import { FormattedTheoryContent } from './FormattedTheoryContent';
import { TheoryCard } from './TheoryCard';
import { FlashcardDeck } from './InteractiveFlashcard';
import {
  isAdvancedPromptsLabSource,
  isAgentPromptLabSource,
  isCapstoneArchitectSource,
  isComparisonSimulatorSource,
  isExcelChallengeSimulatorSource,
  isHtmlContent,
  isNoCodeWorkflowSource,
  isRealWorldAgentSource,
  isAIAgentSimulatorSource,
  getAIAgentSimulatorMode,
  isSiChallengeSimulatorSource,
  sanitizeHtml,
} from '../utils/richText';
import { RichLessonContent } from './RichLessonContent';
import { CncsExamPlayer } from './CncsExamPlayer';
import { isAnyExamLesson, parseAnyExam } from '../utils/cncsExamParser';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase/client';
import { InteractivePins } from './InteractivePins';
import { InlineLessonQuiz } from './InlineLessonQuiz';
import { InteractiveDiagram } from './InteractiveDiagram';
import { GuidedLab } from './GuidedLab';
import { HotspotImage } from './HotspotImage';
import { NarrativeCarousel } from './NarrativeCarousel';
import { FlipCardGroup } from './FlipCard';
import { getLessonInteractions } from '../data/lessonInteractions';
import { CyberInteractiveLesson } from './CyberInteractiveLesson';
import { ActivityRenderer } from './activities/ActivityRenderer';
import { LogicOperatorSimulator } from './LogicOperatorSimulator';
import { CompletionCelebration, type CelebrationEvent } from './CompletionCelebration';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  UnifiedAiSimulatorWorkspace,
  resolveCourseSimulatorProfile,
  type AiSimulatorToolId,
  type PlayerWorkspaceMode,
} from './simulators';

const IfChallengeSimulator3D = lazyWithRetry(() =>
  import('./IfChallengeSimulator3D').then((m) => ({ default: m.IfChallengeSimulator3D }))
);

const ExcelChallengeSimulator = lazyWithRetry(() =>
  import('./ExcelChallengeSimulator').then((m) => ({ default: m.ExcelChallengeSimulator }))
);

const AgentPromptLabSimulator = lazyWithRetry(() =>
  import('./AgentPromptLabSimulator').then((m) => ({ default: m.AgentPromptLabSimulator }))
);

const NoCodeWorkflowSimulator = lazyWithRetry(() =>
  import('./NoCodeWorkflowSimulator').then((m) => ({ default: m.NoCodeWorkflowSimulator }))
);

const AdvancedPromptStudioSimulator = lazyWithRetry(() =>
  import('./AdvancedPromptStudioSimulator').then((m) => ({ default: m.AdvancedPromptStudioSimulator }))
);

const RealWorldAgentSimulator = lazyWithRetry(() =>
  import('./RealWorldAgentSimulator').then((m) => ({ default: m.RealWorldAgentSimulator }))
);

const CapstoneAgentArchitectSimulator = lazyWithRetry(() =>
  import('./CapstoneAgentArchitectSimulator').then((m) => ({ default: m.CapstoneAgentArchitectSimulator }))
);

const AIAgentSimulator = lazyWithRetry(() =>
  import('./AIAgentSimulator').then((m) => ({ default: m.AIAgentSimulator }))
);

const AI_AGENTS_MODULE_SIMULATOR_META: Record<
  string,
  {
    moduleNum: number;
    shortTitle: string;
    simulatorName: string;
    toolsLabel: string;
    simulatorLessonId: string;
    simKey: 'prompt-lab' | 'nocode-workflow' | 'advanced-prompts' | 'real-world' | 'capstone';
  }
> = {
  'mod-ia-1': {
    moduleNum: 1,
    shortTitle: 'Introducción',
    simulatorName: 'Laboratorio 5 Pilares',
    toolsLabel: 'ChatGPT · Gemini',
    simulatorLessonId: 'les-ia-1-2',
    simKey: 'prompt-lab',
  },
  'mod-ia-2': {
    moduleNum: 2,
    shortTitle: 'Make y n8n',
    simulatorName: 'Constructor de Flujos (10 retos)',
    toolsLabel: 'Make · n8n',
    simulatorLessonId: 'les-ia-2-2',
    simKey: 'nocode-workflow',
  },
  'mod-ia-3': {
    moduleNum: 3,
    shortTitle: 'Prompts Avanzados',
    simulatorName: 'Estudio GPT / Gemini',
    toolsLabel: 'ChatGPT · Gemini',
    simulatorLessonId: 'les-ia-3-2',
    simKey: 'advanced-prompts',
  },
  'mod-ia-4': {
    moduleNum: 4,
    shortTitle: 'Mundo Real',
    simulatorName: 'Simulador ROI y Confianza',
    toolsLabel: 'WhatsApp · Make · n8n',
    simulatorLessonId: 'les-ia-4-2',
    simKey: 'real-world',
  },
  'mod-ia-5': {
    moduleNum: 5,
    shortTitle: 'Proyecto Final',
    simulatorName: 'Arquitecto 6 Capas',
    toolsLabel: 'Make · n8n · GPT · Gemini',
    simulatorLessonId: 'les-ia-5-2',
    simKey: 'capstone',
  },
};
const ExcelTopicSimulator = lazyWithRetry(() =>
  import('./ExcelTopicSimulator').then((m) => ({ default: m.ExcelTopicSimulator }))
);
const SqlPlayground = lazyWithRetry(() =>
  import('./SqlPlayground').then((m) => ({ default: m.SqlPlayground }))
);

const InteractiveExcelLab = lazyWithRetry(() =>
  import('./InteractiveExcelLab').then((m) => ({ default: m.InteractiveExcelLab }))
);

const LearningProgressDashboard = lazyWithRetry(() =>
  import('./LearningProgressDashboard').then((m) => ({ default: m.LearningProgressDashboard }))
);

const ExcelSimulator3D = lazyWithRetry(() =>
  import('./ExcelSimulator3D').then((m) => ({ default: m.ExcelSimulator3D }))
);

const LabSkeleton: React.FC = () => (
  <div className="space-y-3 animate-pulse py-2" aria-busy="true" aria-label="Cargando laboratorio">
    <div className="h-24 rounded-xl bg-slate-200/80 dark:bg-slate-800/70" />
    <div className="h-52 rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
  </div>
);

/* ------------------------------------------------------------------ */
/*  MaterialsTab — pestaña de descarga de materiales                   */
/* ------------------------------------------------------------------ */
function getMaterialIcon(type: CourseMaterialType): React.ReactNode {
  const cls = 'w-4 h-4 shrink-0';
  const map: Record<CourseMaterialType, React.ReactNode> = {
    pdf: <FileText className={cls} />,
    video: <Video className={cls} />,
    doc: <FileText className={cls} />,
    spreadsheet: <FileSpreadsheet className={cls} />,
    image: <ImageIcon className={cls} />,
    zip: <Archive className={cls} />,
    other: <Paperclip className={cls} />,
  };
  return map[type] ?? <Paperclip className={cls} />;
}

const typeLabel: Record<CourseMaterialType, string> = {
  pdf: 'PDF',
  video: 'Video',
  doc: 'Documento',
  spreadsheet: 'Hoja de cálculo',
  image: 'Imagen',
  zip: 'Archivo comprimido',
  other: 'Archivo',
};

const InteractiveGuideMaterial: React.FC<{ material: CourseMaterial }> = ({ material }) => {
  const safeUrl = (material.url || '').trim();
  if (!safeUrl) return null;
  return (
    <div className="w-full h-[60vh] min-h-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1624] overflow-hidden">
      <iframe
        src={safeUrl}
        title={material.name}
        className="h-full w-full"
        loading="lazy"
      />
    </div>
  );
};

function MaterialsTab({
  materials,
  onPreviewImage,
}: {
  materials: CourseMaterial[];
  onPreviewImage?: (img: CourseMaterial) => void;
}) {
  if (materials.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-600 dark:text-slate-300">
        <Paperclip className="w-8 h-8 opacity-60" />
        <p className="text-sm font-medium">Esta lección no tiene materiales adjuntos.</p>
        <p className="text-xs text-slate-500 dark:text-slate-300">
          El instructor puede agregar archivos desde el panel de administración.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 font-medium">
        <Paperclip className="w-3.5 h-3.5 text-blue-500" />
        <span>{materials.length} material{materials.length !== 1 ? 'es' : ''} disponible{materials.length !== 1 ? 's' : ''} para esta lección</span>
      </div>
      <div className="space-y-2">
        {materials.map((mat) => {
          const matUrl = mat.url ?? '';
          const isHtml = matUrl.endsWith('.html') || matUrl.endsWith('.htm');
          if (isHtml) {
            return <InteractiveGuideMaterial key={mat.id} material={mat} />;
          }
          if (mat.type === 'image') {
            const matImgSrc = normalizarUrlImagen(matUrl);
            return (
              <div
                key={mat.id}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2.5"
              >
                {matImgSrc ? (
                  <button
                    type="button"
                    onClick={() => onPreviewImage?.(mat)}
                    className="shrink-0 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    title="Ampliar imagen"
                  >
                    <img
                      src={matImgSrc}
                      alt={mat.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-16 h-11 object-cover"
                    />
                  </button>
                ) : (
                  <div className="w-16 h-11 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                    {getMaterialIcon(mat.type)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {mat.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {typeLabel[mat.type]}
                    {mat.sizeByte > 0 && ` · ${formatFileSize(mat.sizeByte)}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onPreviewImage && (
                    <button
                      type="button"
                      onClick={() => onPreviewImage(mat)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Ver</span>
                    </button>
                  )}
                  {matUrl ? (
                    <a
                      href={matUrl}
                      download={mat.name}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Descargar imagen"
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  ) : null}
                </div>
              </div>
            );
          }
          const hasUrl = matUrl.trim().length > 0;
          if (!hasUrl) {
            return (
              <div
                key={mat.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-4 py-3 opacity-75"
              >
                <span className="text-slate-400 dark:text-slate-500">
                  {getMaterialIcon(mat.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                    {mat.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {typeLabel[mat.type] ?? 'Archivo'} · URL no disponible
                  </p>
                </div>
              </div>
            );
          }
          return (
          <a
            key={mat.id}
            href={matUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-4 py-3 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-all"
            download={!isHtml ? mat.name : undefined}
          >
            <span className={isHtml ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}>
              {getMaterialIcon(mat.type)}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">
                {mat.name}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {typeLabel[mat.type] ?? 'Archivo'}
                {mat.sizeByte > 0 && ` · ${formatFileSize(mat.sizeByte)}`}
                {mat.sizeByte === 0 && (isHtml ? ' · Guía interactiva HTML' : ' · Enlace externo')}
              </p>
            </div>
            {isHtml ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold shrink-0">
                <ExternalLink className="w-3 h-3" />
                Abrir guía
              </span>
            ) : (
              <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0" />
            )}
          </a>
          );
        })}
      </div>
    </div>
  );
}

export const CoursePlayerView: React.FC = () => {
  const {
    user,
    isAdmin,
    theme,
    courses,
    enrollments,
    certificates,
    customExercises,
    selectedCourseId,
    setSelectedCourseId,
    setActiveView,
    setWorkspaceRole,
    zenMode,
    setZenMode,
    toggleZenMode,
    completeLesson,
    updateCourse,
    t,
    assignmentSubmissions,
  } = usePlatform();

  const shouldReduceMotion = useReducedMotion();
  const [viewAsStudent, setViewAsStudent] = useState(false);
  const [openCourseMenuId, setOpenCourseMenuId] = useState<string | null>(null);
  const [referralOpenCourseId, setReferralOpenCourseId] = useState<string | null>(null);
  const [showDashboard, setShowDashboard] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('dbacademy_learning_dashboard');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const toggleDashboard = () => {
    setShowDashboard((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('dbacademy_learning_dashboard', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const enrolledCourses = useMemo(() => {
    // Modo estudiante: ignora el bypass de administrador y filtra como alumno normal
    if (isAdmin && !viewAsStudent) return courses;
    return courses.filter((c) => enrollments.some((e) => e.courseId === c.id));
  }, [courses, enrollments, isAdmin, viewAsStudent]);

  const activeCourse = useMemo(() => {
    if (selectedCourseId) {
      const found = courses.find((c) => c.id === selectedCourseId);
      if (found) return found;
    }
    return null;
  }, [courses, selectedCourseId]);

  const activeEnrollment = useMemo(() => {
    if (!activeCourse) return null;
    const real = enrollments.find((e) => e.courseId === activeCourse.id);
    if (real) return real;
    // Admin/instructor puede previsualizar en modo estudiante con inscripción sintética
    // (los permisos de estudiante se aplican vía viewAsStudent en los checks de acceso)
    if (isAdmin) {
      return {
        id: `preview_${activeCourse.id}`,
        courseId: activeCourse.id,
        courseTitle: activeCourse.title,
        studentId: user?.uid || 'admin-preview',
        studentName: user?.displayName || user?.email || 'Administrador',
        instructorId: activeCourse.instructorId,
        completedModuleIds: [],
        completedLessonIds: [],
        progressPercent: 0,
        studyMinutes: 0,
        status: 'active' as const,
      };
    }
    return null;
  }, [enrollments, activeCourse, isAdmin, user, viewAsStudent]);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newlyIssuedCert, setNewlyIssuedCert] = useState<Certificate | null>(null);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [lightboxImage, setLightboxImage] = useState<CourseMaterial | null>(null);
  const [savingTheoryImg, setSavingTheoryImg] = useState(false);
  const [theoryImgError, setTheoryImgError] = useState<string | null>(null);
  const [theoryImgNotice, setTheoryImgNotice] = useState<string | null>(null);
  const [showSimulator, setShowSimulator] = useState(false);
  const [expandedAiModuleSim, setExpandedAiModuleSim] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<PlayerWorkspaceMode>('content');
  const [activeAiTool, setActiveAiTool] = useState<AiSimulatorToolId>('make-workflow');
  const [externalPreset, setExternalPreset] = useState<SimulatorExternalPreset | null>(null);
  const [activeTab, setActiveTab] = useState<'reader' | 'practice' | 'lab' | 'materials' | 'screen'>('reader');
  const [basicsViewMode, setBasicsViewMode] = useState<'screen' | 'grid'>('screen');
  const [screenViewerMode, setScreenViewerMode] = useState<'component' | 'html-guide'>('component');
  const [requestedExampleId, setRequestedExampleId] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [searchTopic, setSearchTopic] = useState('');
  const [lockWarning, setLockWarning] = useState<string | null>(null);
  const [previewCompletedByCourse, setPreviewCompletedByCourse] = useState<Record<string, string[]>>({});
  const [quickNotes, setQuickNotes] = useState<string>(() => {
    try {
      return localStorage.getItem('dbacademy_reader_notes') || '';
    } catch {
      return '';
    }
  });

  const inFlightLessonsRef = useRef<Set<string>>(new Set());
  const simulatorWrapRef = useRef<HTMLDivElement | null>(null);
  const stageTopRef = useRef<HTMLDivElement | null>(null);

  // Restore saved active lesson per course when course changes
  useEffect(() => {
    if (!activeCourse) return;
    try {
      const savedLesson = localStorage.getItem(`dbacademy_last_lesson_v1_${activeCourse.id}`);
      if (savedLesson) {
        setActiveLessonId(savedLesson);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeCourse?.id]);

  useEffect(() => {
    setTheoryImgError(null);
    setTheoryImgNotice(null);
  }, [activeLessonId]);

  const isSyntheticPreview = Boolean(activeEnrollment?.id.startsWith('preview_'));

  const effectiveCompletedLessonIds = useMemo(() => {
    if (!activeCourse || !activeEnrollment) return [] as string[];
    if (!isSyntheticPreview) return activeEnrollment.completedLessonIds;
    return Array.from(
      new Set([
        ...activeEnrollment.completedLessonIds,
        ...(previewCompletedByCourse[activeCourse.id] ?? []),
      ])
    );
  }, [activeCourse, activeEnrollment, isSyntheticPreview, previewCompletedByCourse]);

  const completedLessonSet = useMemo(
    () => new Set(effectiveCompletedLessonIds),
    [effectiveCompletedLessonIds]
  );

  const allLessons = useMemo(
    () =>
      activeCourse
        ? activeCourse.modules.flatMap((m, mIdx) =>
            m.lessons.map((l, lIdx) => ({
              ...l,
              module: m,
              moduleIndex: mIdx,
              lessonInModuleIndex: lIdx,
            }))
          )
        : [],
    [activeCourse]
  );

  const moduleProgression = useMemo(() => {
    if (!activeCourse) {
      return {
        firstIncompleteModuleIndex: 0,
        firstIncompleteLessonIndex: 0,
        moduleIndexById: new Map<string, number>(),
        lessonModuleIndexById: new Map<string, number>(),
        lessonGlobalIndexById: new Map<string, number>(),
        moduleMetaById: new Map<
          string,
          { doneCount: number; totalCount: number; isCompleted: boolean; remainingCount: number }
        >(),
      };
    }

    const moduleIndexById = new Map<string, number>();
    const lessonModuleIndexById = new Map<string, number>();
    const lessonGlobalIndexById = new Map<string, number>();
    const moduleMetaById = new Map<
      string,
      { doneCount: number; totalCount: number; isCompleted: boolean; remainingCount: number }
    >();

    let firstIncompleteModuleIndex = activeCourse.modules.length;
    let globalCounter = 0;

    activeCourse.modules.forEach((mod, mIdx) => {
      moduleIndexById.set(mod.id, mIdx);
      let doneCount = 0;
      mod.lessons.forEach((lesson) => {
        lessonModuleIndexById.set(lesson.id, mIdx);
        lessonGlobalIndexById.set(lesson.id, globalCounter);
        globalCounter += 1;
        if (completedLessonSet.has(lesson.id)) {
          doneCount += 1;
        }
      });
      const totalCount = mod.lessons.length;
      const isCompleted = totalCount === 0 || doneCount === totalCount;
      const remainingCount = Math.max(0, totalCount - doneCount);
      moduleMetaById.set(mod.id, { doneCount, totalCount, isCompleted, remainingCount });

      if (!isCompleted && firstIncompleteModuleIndex === activeCourse.modules.length) {
        firstIncompleteModuleIndex = mIdx;
      }
    });

    const firstIncompleteIdx = allLessons.findIndex((l) => !completedLessonSet.has(l.id));
    const firstIncompleteLessonIndex =
      firstIncompleteIdx >= 0 ? firstIncompleteIdx : allLessons.length;

    return {
      firstIncompleteModuleIndex,
      firstIncompleteLessonIndex,
      moduleIndexById,
      lessonModuleIndexById,
      lessonGlobalIndexById,
      moduleMetaById,
    };
  }, [activeCourse, allLessons, completedLessonSet]);

  const effectiveCompletedModuleIds = useMemo(() => {
    if (!activeCourse) return [] as string[];
    return activeCourse.modules
      .filter((m) => moduleProgression.moduleMetaById.get(m.id)?.isCompleted)
      .map((m) => m.id);
  }, [activeCourse, moduleProgression]);

  const effectiveProgressPercent = useMemo(() => {
    if (!activeCourse || !activeEnrollment) return 0;
    if (!isSyntheticPreview) return activeEnrollment.progressPercent;
    const total = activeCourse.modules.reduce((acc, m) => acc + m.lessons.length, 0) || 1;
    return Math.min(100, Math.round((effectiveCompletedLessonIds.length / total) * 100));
  }, [activeCourse, activeEnrollment, isSyntheticPreview, effectiveCompletedLessonIds.length]);

  const isModuleUnlocked = useCallback(
    (moduleId: string) => {
      if (isAdmin && !viewAsStudent) return true;
      const idx = moduleProgression.moduleIndexById.get(moduleId) ?? 0;
      return idx <= moduleProgression.firstIncompleteModuleIndex;
    },
    [moduleProgression, isAdmin, viewAsStudent]
  );

  const isLessonUnlocked = useCallback(
    (lessonId: string) => {
      if (isAdmin && !viewAsStudent) return true;
      const globalIdx = moduleProgression.lessonGlobalIndexById.get(lessonId);
      if (globalIdx === undefined) return false;
      return globalIdx <= moduleProgression.firstIncompleteLessonIndex;
    },
    [moduleProgression, isAdmin, viewAsStudent]
  );

  const defaultUnlockedLessonIndex = useMemo(() => {
    if (allLessons.length === 0) return -1;
    if (isAdmin && !viewAsStudent) return 0;
    const firstIncompleteUnlocked = allLessons.findIndex(
      (l) => isLessonUnlocked(l.id) && !completedLessonSet.has(l.id)
    );
    if (firstIncompleteUnlocked >= 0) return firstIncompleteUnlocked;
    const firstUnlocked = allLessons.findIndex((l) => isLessonUnlocked(l.id));
    return firstUnlocked >= 0 ? firstUnlocked : 0;
  }, [allLessons, isLessonUnlocked, completedLessonSet, isAdmin, viewAsStudent]);

  const currentLessonIndex = useMemo(() => {
    if (allLessons.length === 0) return -1;
    if (activeLessonId) {
      const idx = allLessons.findIndex((l) => l.id === activeLessonId);
      if (idx >= 0 && (isLessonUnlocked(allLessons[idx].id) || (isAdmin && !viewAsStudent))) {
        return idx;
      }
    }
    return defaultUnlockedLessonIndex;
  }, [allLessons, activeLessonId, isLessonUnlocked, defaultUnlockedLessonIndex, isAdmin, viewAsStudent]);

  const currentLesson = currentLessonIndex >= 0 ? allLessons[currentLessonIndex] : null;
  const isLessonDone = Boolean(
    currentLesson && completedLessonSet.has(currentLesson.id)
  );
  const blockingLesson =
    isAdmin && !viewAsStudent
      ? null
      : allLessons[moduleProgression.firstIncompleteLessonIndex] ?? null;

  const isExcelCourse = activeCourse?.id === 'excel-basico-05';
  const isAiAgentsCourse = activeCourse?.id === 'agentes-ia-sin-codigo-01';
  const isSqlCourse = activeCourse?.id === 'sql-bases-datos-desde-cero-01';
  const isCyberCourse = activeCourse?.id === 'introduccion-ciberseguridad-01';
  const sqlPlaygroundConfig = useMemo(
    () => (isSqlCourse ? getSqlPlaygroundConfig(currentLesson?.module?.id) : null),
    [isSqlCourse, currentLesson?.module?.id]
  );
  const simulatorProfile = useMemo(
    () =>
      resolveCourseSimulatorProfile(
        activeCourse,
        currentLesson,
        currentLesson?.module?.id
      ),
    [activeCourse, currentLesson]
  );
  const activeAiModuleMeta = useMemo(
    () =>
      isAiAgentsCourse && currentLesson?.module?.id
        ? AI_AGENTS_MODULE_SIMULATOR_META[currentLesson.module.id] ?? null
        : null,
    [isAiAgentsCourse, currentLesson?.module?.id]
  );

  const prereqCourses = useMemo(() => {
    if (!activeCourse?.prerequisites || activeCourse.prerequisites.length === 0) return [];
    return courses.filter((c) => activeCourse.prerequisites?.includes(c.id));
  }, [activeCourse, courses]);

  const prereqsMet = useMemo(() => {
    if (prereqCourses.length === 0) return true;
    if (isAdmin && !viewAsStudent) return true;
    return prereqCourses.every((p) => {
      const enr = enrollments.find((e) => e.courseId === p.id);
      const hasCert = certificates.some((c) => c.courseId === p.id);
      return (enr && enr.progressPercent >= 100) || hasCert;
    });
  }, [prereqCourses, enrollments, certificates, isAdmin, viewAsStudent]);
  const isSiLesson =
    currentLesson?.id === 'les-excel-4-12' ||
    currentLesson?.id === 'les-excel-4-13' ||
    currentLesson?.id === 'les-excel-1-13';
  const isGridBasicsLesson =
    currentLesson?.id === 'les-excel-1-1' ||
    currentLesson?.id === 'les-excel-1-2' ||
    currentLesson?.id === 'les-excel-1-3' ||
    currentLesson?.id === 'les-excel-0-0';
  const isF4Lesson =
    currentLesson?.id === 'les-excel-3-2' ||
    currentLesson?.id === 'les-excel-3-4' ||
    currentLesson?.id === 'les-excel-0-2';
  const simulatorMeta = useMemo(
    () => getTopicSimulatorMeta(currentLesson?.id),
    [currentLesson?.id]
  );
  const hasRequiresSimulatorTag = useMemo(() => {
    const candidates = [
      ...(activeCourse?.tags ?? []),
      ...(activeCourse?.technologies ?? []),
      ...(currentLesson?.tags ?? []),
    ];
    return candidates.some(
      (tag) => String(tag || '').trim().toLowerCase() === 'requires-simulator'
    );
  }, [activeCourse?.tags, activeCourse?.technologies, currentLesson?.tags]);
  const topicHtmlGuide = useMemo(() => {
    const id = currentLesson?.id;
    if (id === 'les-excel-0-0') {
      return {
        url: '/excel-basico/00_Conceptos_Basicos.html',
        title: 'Guía Visual 2D: Columnas, Filas y Celdas',
      };
    }
    if (id === 'les-excel-0-4' || id === 'les-excel-3-5') {
      return {
        url: '/excel-basico/0.4 Operadores (aritméticos, comparación, concatenación, referencia.html',
        title: 'Tutorial Animado 2D: Operadores en Excel',
      };
    }
    return null;
  }, [currentLesson?.id]);
  const lessonExerciseCount = useMemo(() => {
    if (!isExcelCourse || !currentLesson) return 0;
    const base = (EXCEL_CURRICULUM[currentLesson.id] || EXCEL_CURRICULUM['les-excel-0-1'])?.exercises.length ?? 0;
    const downloadable = getDownloadablePracticesForLesson(currentLesson.id).length;
    const custom = customExercises.filter((ce) => ce.lessonId === currentLesson.id).length;
    return base + downloadable + custom;
  }, [isExcelCourse, currentLesson, customExercises]);

  const selectLesson = useCallback(
    (targetLessonId: string) => {
      if (!activeCourse) return;
      if (!isLessonUnlocked(targetLessonId)) {
        const targetModIdx = moduleProgression.lessonModuleIndexById.get(targetLessonId) ?? 0;
        const blockingMod =
          activeCourse.modules[moduleProgression.firstIncompleteModuleIndex] ??
          activeCourse.modules[0];
        if (targetModIdx > moduleProgression.firstIncompleteModuleIndex) {
          setLockWarning(
            `Módulo y capítulo bloqueados: completa primero "${blockingLesson?.title ?? 'la lección actual'}" (${blockingMod?.title ?? 'módulo anterior'}) para desbloquear este contenido.`
          );
        } else {
          setLockWarning(
            `Capítulo bloqueado: completa primero "${blockingLesson?.title ?? 'el capítulo anterior'}" para desbloquear este capítulo.`
          );
        }
        return;
      }
      setLockWarning(null);
      setActiveLessonId(targetLessonId);
    },
    [activeCourse, isLessonUnlocked, moduleProgression, blockingLesson]
  );

  // Guard: if activeLessonId ever points to a locked chapter/module, snap to unlocked lesson
  useEffect(() => {
    if (!activeLessonId || !currentLesson) return;
    if (activeLessonId !== currentLesson.id) {
      setActiveLessonId(currentLesson.id);
    }
  }, [activeLessonId, currentLesson]);

  const handleDismissCelebration = useCallback(() => {
    setCelebration(null);
  }, []);

  const handleViewCelebrationCert = useCallback((cert: Certificate) => {
    setPreviewCert(cert);
  }, []);

  const triggerCompletionCelebration = useCallback(
    (
      lessonId: string,
      lessonTitle: string,
      durationMinutes: number,
      issuedCert?: Certificate,
      serverProgressPercent?: number
    ) => {
      if (!activeCourse) return;
      const updatedCompleted = new Set(completedLessonSet);
      updatedCompleted.add(lessonId);

      const courseCompleted =
        Boolean(issuedCert) ||
        (typeof serverProgressPercent === 'number' && serverProgressPercent >= 100) ||
        (allLessons.length > 0 && allLessons.every((l) => updatedCompleted.has(l.id)));

      const parentModule = activeCourse.modules.find((m) =>
        m.lessons.some((l) => l.id === lessonId)
      );
      const moduleCompleted = Boolean(
        parentModule && parentModule.lessons.every((l) => updatedCompleted.has(l.id))
      );

      if (courseCompleted) {
        setCelebration({
          id: Date.now(),
          kind: 'course',
          title: activeCourse.title,
          subtitle: issuedCert
            ? `Certificado emitido (${issuedCert.verificationCode})`
            : 'Has completado el 100% de las lecciones del programa.',
          certificate: issuedCert ?? null,
        });
      } else if (moduleCompleted && parentModule) {
        setCelebration({
          id: Date.now(),
          kind: 'module',
          title: parentModule.title,
          subtitle: `Capítulo "${lessonTitle}" completado · +${durationMinutes} min`,
        });
      } else {
        setCelebration({
          id: Date.now(),
          kind: 'lesson',
          title: lessonTitle,
          subtitle: `Progreso guardado · +${durationMinutes} min de estudio`,
        });
      }
    },
    [activeCourse, allLessons, completedLessonSet]
  );

  const markSubModuleComplete = useCallback(
    async (lessonId: string, lessonTitle: string, durationMinutes: number) => {
      if (!activeCourse || !activeEnrollment) return;
      if (completedLessonSet.has(lessonId)) return;

      const triggerHaptic = () => {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(20);
          } catch {
            // Ignore vibrate restrictions
          }
        }
      };

      if (isSyntheticPreview) {
        setPreviewCompletedByCourse((prev) => ({
          ...prev,
          [activeCourse.id]: Array.from(new Set([...(prev[activeCourse.id] ?? []), lessonId])),
        }));
        setLockWarning(null);
        triggerHaptic();
        triggerCompletionCelebration(lessonId, lessonTitle, durationMinutes);
        return;
      }

      if (inFlightLessonsRef.current.has(lessonId)) return;

      inFlightLessonsRef.current.add(lessonId);
      setSaving(true);
      try {
        const res = await completeLesson(activeCourse, lessonId, durationMinutes);
        setLockWarning(null);
        triggerHaptic();
        if (res.certificateIssued) {
          setNewlyIssuedCert(res.certificateIssued);
        }
        triggerCompletionCelebration(
          lessonId,
          lessonTitle,
          durationMinutes,
          res.certificateIssued,
          res.progressPercent
        );
      } finally {
        inFlightLessonsRef.current.delete(lessonId);
        setSaving(false);
      }
    },
    [
      activeCourse,
      activeEnrollment,
      completedLessonSet,
      isSyntheticPreview,
      completeLesson,
      triggerCompletionCelebration,
    ]
  );

  // Reset tab, clear stale example selection, persist active lesson, and restore saved scroll position
  useEffect(() => {
    setActiveTab('reader');
    setWorkspaceMode('content');
    setActiveAiTool(simulatorProfile.defaultToolId);
    setScreenViewerMode('component');
    setBasicsViewMode(currentLesson?.id === 'les-excel-1-1' ? 'screen' : 'grid');
    setRequestedExampleId(null);
    setLockWarning(null);
    setExpandedAiModuleSim(false);
    const isSi =
      currentLesson?.id === 'les-excel-4-12' ||
      currentLesson?.id === 'les-excel-4-13' ||
      currentLesson?.id === 'les-excel-1-13';
    setShowSimulator(isSi);
    if (currentLesson?.module?.id) {
      setExpandedModules((prev) => ({
        ...prev,
        [currentLesson.module.id]: true,
      }));
    }
    if (activeCourse?.id && currentLesson?.id) {
      try {
        localStorage.setItem(`dbacademy_last_lesson_v1_${activeCourse.id}`, currentLesson.id);
      } catch {
        // Ignore storage errors
      }
    }
  }, [activeCourse?.id, currentLesson?.id, currentLesson?.module?.id]);

  // Save and restore lesson scroll position cleanly
  useEffect(() => {
    if (!activeCourse?.id || !currentLesson?.id) return;
    const key = `dbacademy_lesson_scroll_v1_${activeCourse.id}_${currentLesson.id}`;
    const scrollHost =
      (stageTopRef.current?.closest('.lg\\:overflow-y-auto') as HTMLElement | null) || null;
    const isDesktopScroll = Boolean(scrollHost && window.matchMedia('(min-width: 1024px)').matches);

    try {
      const savedY = Number(localStorage.getItem(key) || '0');
      if (savedY > 24) {
        window.requestAnimationFrame(() => {
          if (isDesktopScroll && scrollHost) {
            scrollHost.scrollTo({ top: savedY, behavior: 'auto' });
          } else {
            window.scrollTo({ top: savedY, behavior: 'auto' });
          }
        });
      }
    } catch {
      // Ignore storage errors
    }

    let timer: number | undefined;
    const handleScroll = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        try {
          const currentY = isDesktopScroll && scrollHost ? scrollHost.scrollTop : window.scrollY;
          localStorage.setItem(key, String(Math.round(currentY)));
        } catch {
          // Ignore storage errors
        }
      }, 180);
    };

    const target: Window | HTMLElement = isDesktopScroll && scrollHost ? scrollHost : window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (timer) window.clearTimeout(timer);
      target.removeEventListener('scroll', handleScroll);
    };
  }, [activeCourse?.id, currentLesson?.id]);

  // Esc key exits Zen Mode cleanly and leaving view resets Zen Mode
  useEffect(() => {
    if (!zenMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zenMode, setZenMode]);

  useEffect(() => {
    return () => setZenMode(false);
  }, [setZenMode]);

  if (!user) return <AuthGateNotice />;

  if (activeCourse && prereqCourses.length > 0 && !prereqsMet && (!isAdmin || viewAsStudent)) {
    const unmetPrereq = prereqCourses[0];
    const unmetEnrollment = enrollments.find((e) => e.courseId === unmetPrereq?.id);
    const progress = unmetEnrollment?.progressPercent ?? 0;

    return (
      <div className="max-w-2xl mx-auto py-12 px-4 sm:px-6">
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-white dark:bg-[#0F172A] p-8 sm:p-10 text-center shadow-lg">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 flex items-center justify-center mx-auto text-amber-700 dark:text-amber-400">
            <Lock className="w-8 h-8" />
          </div>

          <h2 className="mt-5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Acceso bloqueado por prerrequisito
          </h2>

          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto">
            Para acceder a las lecciones de{' '}
            <strong className="text-slate-900 dark:text-white">{activeCourse.title}</strong>, debes
            completar y aprobar primero el 100% del nivel anterior:
          </p>

          {unmetPrereq && (
            <div className="mt-6 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-left">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  Prerrequisito obligatorio
                </span>
                <span className="font-mono">{progress}% completado</span>
              </div>
              <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100 text-sm">
                {unmetPrereq.title}
              </p>
              <div className="mt-3 w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-amber-500 h-2 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            {unmetPrereq && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCourseId(unmetPrereq.id);
                  setActiveView('learning');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--dba-accent)] hover:bg-[var(--dba-accent-hover)] px-5 py-2.5 text-sm font-semibold text-[var(--dba-accent-foreground)] transition-colors min-h-[44px]"
              >
                <span>Ir a {unmetPrereq.title.split(':')[0]}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveView('catalog')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors min-h-[44px]"
            >
              <span>Volver al catálogo</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (enrolledCourses.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center max-w-xl mx-auto my-8">
        <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
          {t('myCoursesTitle')}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{t('noEnrollments')}</p>
        <button
          type="button"
          onClick={() => setActiveView('catalog')}
          className="mt-5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
        >
          {t('exploreCatalog')}
        </button>
      </div>
    );
  }

  if (!activeCourse) {
    return (
      <div className="space-y-5 w-full max-w-[1600px] mx-auto">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">{t('myCoursesTitle')}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Selecciona un curso para continuar tu aprendizaje.</p>
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {enrolledCourses.length} {enrolledCourses.length === 1 ? 'curso inscrito' : 'cursos inscritos'}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {enrolledCourses.map((course) => {
            const enr = enrollments.find((e) => e.courseId === course.id);
            const progress = Math.max(0, Math.min(100, Math.round(enr?.progressPercent || 0)));
            const cert = certificates.find((c) => c.courseId === course.id);
            const isCertified = Boolean(cert);
            const isMenuOpen = openCourseMenuId === course.id;
            const isReferralOpen = referralOpenCourseId === course.id;
            const levelLabel = course.level === 'beginner' ? 'Básico' : course.level === 'intermediate' ? 'Intermedio' : 'Avanzado';
            const courseCode = (course.id || '').split('-').slice(0, 2).join('-').toUpperCase().slice(0, 14);
            const whatsappUrl =
              (course as any).whatsappChannelUrl ||
              (course as any).whatsappUrl ||
              'https://whatsapp.com/channel/0029VbEe4472UPBA5WQqiZ2t';
            const surveyUrl = (course as any).surveyUrl || (course as any).encuestaUrl || '';

            return (
              <article key={course.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col">
                <div className="relative aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  {course.coverImage ? (
                    <img src={course.coverImage} alt={course.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400"><BookOpen className="w-8 h-8" /></div>
                  )}
                  <span className="absolute top-2 left-2 rounded bg-slate-900/80 text-white text-[10px] font-bold px-2 py-1 uppercase tracking-wide max-w-[140px] truncate">{courseCode}</span>
                  <span className="absolute top-2 right-2 rounded bg-emerald-600 text-white text-[10px] font-bold px-2 py-1">Activo</span>
                  <span className="absolute bottom-2 right-2 rounded bg-slate-900/80 text-white text-[10px] font-bold px-2 py-1">{progress}% completado</span>
                </div>

                <div className="p-4 flex flex-col gap-3 flex-1">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">{course.title}</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {course.category && <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">{course.category}</span>}
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">{levelLabel}</span>
                    </div>
                    {(course.subtitle || course.description) && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{course.subtitle || course.description}</p>
                    )}
                  </div>

                  <div className="mt-auto space-y-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCourseId(course.id)}
                      className="w-full rounded-lg bg-[#0B2545] hover:bg-[#12355f] text-white text-sm font-semibold py-2.5 px-3 transition-colors min-h-[44px]"
                    >
                      Ver Curso
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => { setOpenCourseMenuId(isMenuOpen ? null : course.id); if (isMenuOpen) setReferralOpenCourseId(null); }}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold py-2.5 px-3 transition-colors min-h-[44px] inline-flex items-center justify-center gap-2"
                        aria-expanded={isMenuOpen}
                      >
                        <span>Más opciones</span>
                        <ChevronDown className={`w-4 h-4 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {isMenuOpen && (
                        <div className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 space-y-1">
                          {isCertified && (
                            <div className="px-2 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5" />
                              <span>Ya estás certificado en este curso.</span>
                            </div>
                          )}

                          {whatsappUrl ? (
                            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-2 py-2 rounded-md text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                              <MessageCircle className="w-4 h-4 text-emerald-600" />
                              <span>Canal de WhatsApp</span>
                            </a>
                          ) : (
                            <button type="button" disabled className="w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm text-slate-400 dark:text-slate-500 cursor-not-allowed">
                              <MessageCircle className="w-4 h-4" />
                              <span>Canal de WhatsApp</span>
                              <span className="ml-auto text-[10px]">No configurado</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setReferralOpenCourseId(isReferralOpen ? null : course.id)}
                            className="w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Share2 className="w-4 h-4 text-[var(--dba-accent-ink)]" />
                            <span>Referir</span>
                            <ChevronDown className={`w-4 h-4 ml-auto transition-transform ${isReferralOpen ? 'rotate-180' : ''}`} />
                          </button>
                          {isReferralOpen && (
                            <div className="px-1 py-1">
                              <StudentReferralsCard variant="course" course={course} />
                            </div>
                          )}

                          {surveyUrl ? (
                            <a href={surveyUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-2 py-2 rounded-md text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                              <FileText className="w-4 h-4 text-blue-600" />
                              <span>Encuesta</span>
                            </a>
                          ) : (
                            <button type="button" disabled className="w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm text-slate-400 dark:text-slate-500 cursor-not-allowed">
                              <FileText className="w-4 h-4" />
                              <span>Encuesta</span>
                              <span className="ml-auto text-[10px]">No configurada</span>
                            </button>
                          )}

                          {isCertified && cert ? (
                            <button
                              type="button"
                              onClick={() => void exportCertificatePdf(cert)}
                              className="w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <Download className="w-4 h-4 text-amber-600" />
                              <span>Descargar Certificado</span>
                            </button>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div id="invita-y-gana" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <Gift className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Invita y gana</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Comparte tu enlace personal, da seguimiento a tus referidos y gana recompensas.</p>
            </div>
          </div>
          <StudentReferralsCard variant="full" />
        </div>
      </div>
    );
  }

  if (!activeEnrollment || !currentLesson) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center max-w-xl mx-auto my-8">
        <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">No se pudo cargar la lección</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Selecciona otro curso o recarga la página.</p>
        <button type="button" onClick={() => setSelectedCourseId(null)} className="mt-5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]">Volver a mis cursos</button>
      </div>
    );
  }

  const earnedCert =
    newlyIssuedCert || certificates.find((c) => c.courseId === activeCourse.id) || null;

  const launchDecisionSimulation = (mode: FormulaMode, presetId: string) => {
    setActiveTab('reader');
    setShowSimulator(true);
    setExternalPreset({ mode, presetId, nonce: Date.now() });
    window.setTimeout(() => {
      simulatorWrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const prevLesson = currentLessonIndex > 0 ? allLessons[currentLessonIndex - 1] : null;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < allLessons.length - 1
      ? allLessons[currentLessonIndex + 1]
      : null;
  const isNextLessonLocked = Boolean(
    nextLesson && (!isAdmin || viewAsStudent) && !isLessonUnlocked(nextLesson.id)
  );
  const currentModuleMeta = moduleProgression.moduleMetaById.get(currentLesson.module.id);

  const handleCompleteLesson = async () => {
    await markSubModuleComplete(
      currentLesson.id,
      currentLesson.title,
      currentLesson.durationMinutes
    );
  };

  const handleNavigateLesson = async (targetLessonId: string, completeCurrentFirst: boolean) => {
    if (completeCurrentFirst && !isLessonDone) {
      await markSubModuleComplete(
        currentLesson.id,
        currentLesson.title,
        currentLesson.durationMinutes
      );
    }
    selectLesson(targetLessonId);
  };

  return (
    <div className="space-y-4">
      {/* Persistent Sticky Real-Time Course Progress Bar */}
      <div
        className={`sticky z-20 -mx-4 min-[480px]:mx-0 min-[480px]:rounded-xl border-b min-[480px]:border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md px-4 py-2.5 shadow-xs ${
          zenMode ? 'top-0' : 'top-[54px]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                effectiveProgressPercent >= 100
                  ? 'bg-emerald-500'
                  : 'bg-blue-600 dark:bg-blue-400'
              }`}
            />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeCourse.title}
            </span>
            <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500">·</span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
              {currentLesson.module.title}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 text-xs">
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {effectiveCompletedLessonIds.length}/{allLessons.length || activeCourse.totalLessons} capítulos
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono tabular-nums font-bold ${
                effectiveProgressPercent >= 100
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
              }`}
            >
              {effectiveProgressPercent}%
              {effectiveProgressPercent >= 100 && (
                <span className="hidden sm:inline font-sans font-semibold">· Completado</span>
              )}
            </span>
          </div>
        </div>
        <CourseProgressBar
          percent={effectiveProgressPercent}
          label={`Progreso en ${activeCourse.title}`}
          size="md"
          showHeader={false}
        />
      </div>

      {/* Zen Mode Minimal Focus Bar vs Compact Integrated Course Header */}
      {zenMode ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeCourse.title} · {currentLesson.title}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('zenActiveHint')} ·{' '}
              <span className="font-mono tabular-nums">{effectiveProgressPercent}%</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap min-h-[36px]"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{t('exitZenMode')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Compact Integrated Student Header + Controls (edge-to-edge on <480px) */}
          <section className="-mx-4 min-[480px]:mx-0 rounded-none min-[480px]:rounded-xl border-y border-x-0 min-[480px]:border border-zinc-800/90 bg-[var(--dba-bg-hero)] text-zinc-100 px-4 py-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-amber-300">
                    <span>Panel · {user.displayName || user.email}</span>
                    <span className="text-zinc-500">·</span>
                    <span className="font-mono tabular-nums text-zinc-300">
                      {activeEnrollment.studyMinutes} {t('studyMinutes')}
                    </span>
                  </div>
                  <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                    {activeCourse.title}
                  </h1>
                </div>

                {/* Compact Inline KPIs */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                  <div className="rounded-lg border border-zinc-800 bg-[var(--dba-bg-hero-surface)] px-2.5 py-1 text-center">
                    <span className="text-[10px] text-zinc-300 mr-1.5">Cursos</span>
                    <span className="text-xs font-bold font-mono tabular-nums text-white">
                      {enrolledCourses.length}
                    </span>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-[var(--dba-bg-hero-surface)] px-2.5 py-1 text-center">
                    <span className="text-[10px] text-zinc-300 mr-1.5">Progreso</span>
                    <span className="text-xs font-bold font-mono tabular-nums text-amber-300">
                      {effectiveProgressPercent}%
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0D1930] px-2.5 py-1 text-center">
                    <span className="text-[10px] text-slate-300 mr-1.5">Lecciones</span>
                    <span className="text-xs font-bold font-mono tabular-nums text-white">
                      {effectiveCompletedLessonIds.length}/{activeCourse.totalLessons}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0D1930] px-2.5 py-1 text-center">
                    <span className="text-[10px] text-slate-300 mr-1.5">Certificados</span>
                    <span className="text-xs font-bold font-mono tabular-nums text-emerald-400">
                      {certificates.length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Controls & Course Switcher */}
              <div className="flex flex-wrap items-center gap-2 min-w-0 xl:shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceRole('instructor');
                      setSelectedCourseId(activeCourse.id);
                      setActiveView('instructor');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap min-h-[36px]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar curso</span>
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setViewAsStudent((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
                      viewAsStudent
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-[#0D1930] text-slate-200 hover:bg-slate-800'
                    }`}
                    title={viewAsStudent ? 'Desactivar modo estudiante' : 'Ver como estudiante'}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>{viewAsStudent ? 'Modo estudiante: ON' : 'Modo estudiante: OFF'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleDashboard}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                    showDashboard
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-700 bg-[#0D1930] text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>{showDashboard ? 'Ocultar gráficos' : 'Ver gráficos'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!showDashboard) {
                      setShowDashboard(true);
                      try { localStorage.setItem('dbacademy_learning_dashboard', 'true'); } catch { /* ignore */ }
                    }
                    window.requestAnimationFrame(() => {
                      window.setTimeout(() => {
                        document.getElementById('invita-y-gana')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 120);
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>Invita y gana</span>
                </button>

                <button
                  type="button"
                  onClick={toggleZenMode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1930] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[36px]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('zenMode')}</span>
                </button>

                <select
                  value={activeCourse.id}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setActiveLessonId(null);
                    setLockWarning(null);
                    setNewlyIssuedCert(null);
                    setCelebration(null);
                  }}
                  aria-label={t('myCoursesTitle')}
                  className="rounded-lg border border-slate-700 bg-[#0D1930] px-3 py-2 text-base sm:text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px] sm:min-h-[36px] max-w-full sm:max-w-[230px]"
                >
                  {enrolledCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {showDashboard && (
            <Suspense
              fallback={
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] h-[340px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  Cargando gráficos de progreso...
                </div>
              }
            >
              <LearningProgressDashboard
                courses={enrolledCourses}
                enrollments={enrollments}
                certificates={certificates}
                activeCourseId={activeCourse.id}
                previewCompletedByCourse={previewCompletedByCourse}
                theme={theme}
                onSelectCourse={(courseId) => {
                  setSelectedCourseId(courseId);
                  setActiveLessonId(null);
                  setLockWarning(null);
                  setNewlyIssuedCert(null);
                }}
              />
            </Suspense>
          )}

          {/* Student grades panel */}
          {!isAdmin && assignmentSubmissions.filter((s) => s.studentId === (user?.uid ?? '')).length > 0 && (
            <div className="mt-6">
              <GradesPanel />
            </div>
          )}

          {prereqCourses.length > 0 && !prereqsMet && (
            <div className="rounded-xl border border-amber-200/90 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    Ruta formativa recomendada
                  </p>
                  <p className="text-amber-800 dark:text-amber-300/80 mt-0.5">
                    Este curso asume conocimientos previos de{' '}
                    <strong>{prereqCourses.map((p) => p.title).join(', ')}</strong>. Puedes repasarlo si encuentras conceptos nuevos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (prereqCourses[0]) {
                    setSelectedCourseId(prereqCourses[0].id);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-amber-900/40 px-3 py-1.5 font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100/70 dark:hover:bg-amber-800/50 transition-colors whitespace-nowrap self-start sm:self-auto shrink-0 min-h-[32px]"
              >
                <span>Ver curso previo</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Auto Certificate Banner when course is completed */}
      {!zenMode && earnedCert && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('certificatesTitle')}
              </p>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {earnedCert.verificationCode}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewCert(earnedCert)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-white/80 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap min-h-[40px]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Vista previa</span>
            </button>
            <button
              type="button"
              onClick={() => void exportCertificatePdf(earnedCert)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 transition-colors whitespace-nowrap min-h-[40px]"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{t('downloadPdf')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 5-Module Structured Architecture & Simulator Hub for AI Agents Course */}
      {!zenMode && isAiAgentsCourse && (
        <section
          aria-label="Ruta de 5 módulos y simuladores prácticos"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Arquitectura del Curso · 5 Módulos Progresivos con Simulador Práctico
              </h2>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Módulo activo: {activeAiModuleMeta ? `${activeAiModuleMeta.moduleNum}/5` : '—'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {activeCourse.modules.map((mod, mIdx) => {
              const meta = AI_AGENTS_MODULE_SIMULATOR_META[mod.id];
              const modProg = moduleProgression.moduleMetaById.get(mod.id);
              const isCurrentMod = currentLesson.module.id === mod.id;
              const isLockedMod = !isModuleUnlocked(mod.id);
              const firstLessonId = mod.lessons[0]?.id;
              const targetSimLessonId = meta?.simulatorLessonId || firstLessonId;
              const simLessonUnlocked = targetSimLessonId ? isLessonUnlocked(targetSimLessonId) : false;

              return (
                <div
                  key={mod.id}
                  className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                    isCurrentMod
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/25'
                      : isLockedMod
                      ? 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 opacity-80'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => firstLessonId && selectLesson(firstLessonId)}
                    className="text-left space-y-1 focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span
                        className={`font-bold ${
                          isCurrentMod
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        M{mIdx + 1} · {meta?.shortTitle || `Módulo ${mIdx + 1}`}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {modProg?.doneCount ?? 0}/{modProg?.totalCount ?? mod.lessons.length}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                      {meta?.simulatorName || mod.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {meta?.toolsLabel || `${(Number(mod.durationMinutes) || 0) > 0 ? mod.durationMinutes : (mod.lessons || []).reduce((acc, l) => acc + (Number(l.durationMinutes) || 0), 0)} min`}
                    </p>
                  </button>

                  {targetSimLessonId && (
                    <button
                      type="button"
                      onClick={() => {
                        selectLesson(targetSimLessonId);
                        if (isLessonUnlocked(targetSimLessonId)) {
                          window.setTimeout(() => {
                            setActiveAiTool('module-lab');
                            setWorkspaceMode('simulator');
                          }, 0);
                        }
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors min-h-[30px] ${
                        currentLesson.id === targetSimLessonId && workspaceMode === 'simulator'
                          ? 'bg-amber-600 text-white'
                          : isLockedMod || !simLessonUnlocked
                          ? 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                          : 'border border-amber-300 dark:border-amber-700/70 bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                      }`}
                    >
                      {isLockedMod || !simLessonUnlocked ? (
                        <Lock className="w-3 h-3 shrink-0" />
                      ) : (
                        <Terminal className="w-3 h-3 shrink-0" />
                      )}
                      <span className="truncate">
                        {currentLesson.id === targetSimLessonId && workspaceMode === 'simulator'
                          ? 'Simulador abierto'
                          : 'Abrir simulador'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Cybersecurity Module Roadmap Hub */}
      {!zenMode && isCyberCourse && activeCourse.modules.length > 0 && (
        <section
          aria-label="Ruta del programa de Ciberseguridad"
          className="rounded-xl border border-cyan-200/80 dark:border-cyan-900/50 bg-gradient-to-br from-white via-cyan-50/30 to-slate-50 dark:from-[#0B1120] dark:via-[#0F172A] dark:to-cyan-950/20 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Ruta de Ciberseguridad · Módulos Interactivos, Laboratorios y Evaluación CNCS
              </h2>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {activeCourse.modules.findIndex((m) => m.id === currentLesson.module.id) + 1}/{activeCourse.modules.length} módulos
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {activeCourse.modules.map((mod, mIdx) => {
              const modProg = moduleProgression.moduleMetaById.get(mod.id);
              const isCurrentMod = currentLesson.module.id === mod.id;
              const isLockedMod = !isModuleUnlocked(mod.id);
              const firstLessonId = mod.lessons[0]?.id;
              const doneCount = modProg?.doneCount ?? 0;
              const totalCount = modProg?.totalCount ?? mod.lessons.length;
              const modPct = Math.round((doneCount / Math.max(1, totalCount)) * 100);

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => firstLessonId && selectLesson(firstLessonId)}
                  className={`rounded-lg border p-2.5 text-left flex flex-col justify-between gap-1.5 transition-colors ${
                    isCurrentMod
                      ? 'border-cyan-500 bg-cyan-50/80 dark:bg-cyan-950/35 shadow-xs'
                      : isLockedMod
                      ? 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 opacity-75'
                      : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 hover:border-cyan-300 dark:hover:border-cyan-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] w-full">
                    <span
                      className={`font-mono font-bold ${
                        isCurrentMod
                          ? 'text-cyan-700 dark:text-cyan-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      M{mIdx}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                      {isLockedMod && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                      {doneCount}/{totalCount}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                    {mod.title}
                  </p>
                  <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-0.5">
                    <div
                      className={`h-full rounded-full transition-all ${
                        modPct === 100
                          ? 'bg-emerald-500'
                          : isCurrentMod
                          ? 'bg-cyan-500'
                          : 'bg-slate-400 dark:bg-slate-600'
                      }`}
                      style={{ width: `${modPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Two-Zone Course Stage + Syllabus (Syllabus hidden & stage maximized in Zen Mode) */}
      <div
        ref={stageTopRef}
        className={`grid grid-cols-1 ${zenMode ? '' : 'lg:grid-cols-[minmax(0,1fr)_290px] xl:grid-cols-[minmax(0,1fr)_320px]'} gap-4 xl:gap-5 items-start`}
      >
        <div className="min-w-0 space-y-4">
          <div className="-mx-4 min-[480px]:mx-0 rounded-none min-[480px]:rounded-xl border-y border-x-0 min-[480px]:border border-[var(--dba-border)] bg-[var(--dba-bg-surface)] overflow-hidden">
            {/* Compact Lesson Header */}
            <div className="relative bg-[var(--dba-bg-hero)] border-b border-zinc-800 px-4 py-4 sm:p-5 overflow-hidden">
              {normalizarUrlImagen(activeCourse.coverImage) && (
                <img
                  src={normalizarUrlImagen(activeCourse.coverImage)}
                  alt={currentLesson.title}
                  width={1280}
                  height={714}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute inset-y-0 right-0 w-1/2 h-full object-cover opacity-20 pointer-events-none select-none"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[var(--dba-bg-hero)] via-[var(--dba-bg-hero)]/95 to-[var(--dba-bg-hero)]/60 pointer-events-none" />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-semibold">
                    <PlayCircle className="w-4 h-4 shrink-0" />
                    <span className="min-w-0">{currentLesson.module.title}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-zinc-200">
                      {currentLesson.durationMinutes} min
                    </span>
                    {isExcelCourse && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold">
                        Simulador: {simulatorMeta.shortBadge}
                      </span>
                    )}
                    {isAiAgentsCourse && activeAiModuleMeta && (
                      <span className="text-amber-200/95 text-[11px] font-semibold">
                        · Simulador {activeAiModuleMeta.moduleNum}: {activeAiModuleMeta.simulatorName}
                      </span>
                    )}
                    {isCyberCourse && (
                      <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px] font-semibold inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-cyan-300" />
                        <span>{isAnyExamLesson(currentLesson.content || '') ? 'Evaluación CNCS' : 'Cyber Lab Interactivo'}</span>
                      </span>
                    )}
                    {(currentLesson.videoUrl || currentLesson.type === 'video') && (
                      <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-400/40 text-red-200 text-[11px] font-semibold flex items-center gap-1">
                        <Video className="w-3 h-3 text-red-400" />
                        Video
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-snug">
                    {currentLesson.title}
                  </h2>
                </div>
                {isLessonDone && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 shrink-0 self-start sm:self-center">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Lección completada</span>
                  </span>
                )}
              </div>
            </div>

            {/* Unified Content vs Simulator Mode Bar for AI / No-Code Courses */}
            {simulatorProfile.supportsUnifiedAiWorkspace && (
              <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="tablist"
                  aria-label="Modo del espacio de aprendizaje"
                  className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-1 gap-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={workspaceMode === 'content'}
                    onClick={() => setWorkspaceMode('content')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors min-h-[36px] ${
                      workspaceMode === 'content'
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Contenido del curso</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={workspaceMode === 'simulator'}
                    onClick={() => setWorkspaceMode('simulator')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors min-h-[36px] ${
                      workspaceMode === 'simulator'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Cpu className="w-3.5 h-3.5 shrink-0" />
                    <span>Herramienta de simulación</span>
                  </button>
                </div>

                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Make · n8n · ChatGPT · Gemini
                </span>
              </div>
            )}

            {/* Scroll-Snap Concise Lesson Tabs with visible active indicator */}
            {(!simulatorProfile.supportsUnifiedAiWorkspace || workspaceMode === 'content') && (
            <div className="relative border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
              <div
                role="tablist"
                aria-label="Secciones de la lección"
                className="flex items-center overflow-x-auto no-scrollbar snap-x snap-mandatory px-3 sm:px-4 gap-1 text-xs font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'reader'}
                  onClick={() => setActiveTab('reader')}
                  className={`snap-start min-h-[44px] py-2.5 px-3 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'reader'
                      ? 'border-blue-600 dark:border-cyan-400 text-blue-700 dark:text-cyan-300 bg-white/70 dark:bg-[#111827]/70'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Teoría</span>
                </button>

                {isExcelCourse && (
                  <>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'practice'}
                      onClick={() => setActiveTab('practice')}
                      className={`snap-start min-h-[44px] py-2.5 px-3 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === 'practice'
                          ? 'border-[#107C41] dark:border-emerald-400 text-[#107C41] dark:text-emerald-300 bg-white/70 dark:bg-[#111827]/70'
                          : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      <span>Práctica</span>
                      {lessonExerciseCount > 0 && (
                        <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-[#107C41] dark:text-emerald-300 font-mono text-[11px] font-bold">
                          {lessonExerciseCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'screen'}
                      onClick={() => setActiveTab('screen')}
                      className={`snap-start min-h-[44px] py-2.5 px-3 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === 'screen'
                          ? 'border-[#107C41] dark:border-emerald-400 text-[#107C41] dark:text-emerald-300 bg-white/70 dark:bg-[#111827]/70'
                          : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Layers className="w-4 h-4 shrink-0" />
                      <span>Simulador</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-[#107C41] dark:text-emerald-300 text-[10px] font-bold">
                        {simulatorMeta.shortBadge}
                      </span>
                    </button>
                  </>
                )}
                {isSqlCourse && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'practice'}
                    onClick={() => setActiveTab('practice')}
                    className={`snap-start min-h-[44px] py-2.5 px-3 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'practice'
                        ? 'border-blue-600 dark:border-cyan-400 text-blue-700 dark:text-cyan-300 bg-white/70 dark:bg-[#111827]/70'
                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Database className="w-4 h-4 shrink-0" />
                    <span>Práctica SQL</span>
                  </button>
                )}

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'lab'}
                  onClick={() => setActiveTab('lab')}
                  className={`snap-start min-h-[44px] py-2.5 px-3 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'lab'
                      ? 'border-blue-600 dark:border-cyan-400 text-blue-700 dark:text-cyan-300 bg-white/70 dark:bg-[#111827]/70'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Code className="w-4 h-4 shrink-0" />
                  <span>Apuntes</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'materials'}
                  onClick={() => setActiveTab('materials')}
                  className={`snap-start min-h-[44px] py-2.5 px-3 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 relative ${
                    activeTab === 'materials'
                      ? 'border-blue-600 dark:border-cyan-400 text-blue-700 dark:text-cyan-300 bg-white/70 dark:bg-[#111827]/70'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Paperclip className="w-4 h-4 shrink-0" />
                  <span>Materiales</span>
                  {(currentLesson.materials?.length ?? 0) > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                      {currentLesson.materials!.length}
                    </span>
                  )}
                </button>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-slate-100/90 dark:from-slate-900/90 to-transparent sm:hidden"
              />
            </div>
            )}

            <div className="px-4 py-4 sm:p-5 space-y-4 min-w-0">
              {simulatorProfile.supportsUnifiedAiWorkspace && workspaceMode === 'simulator' ? (
                <UnifiedAiSimulatorWorkspace
                  activeTool={activeAiTool}
                  onSelectTool={setActiveAiTool}
                  moduleSimKey={activeAiModuleMeta?.simKey ?? null}
                  moduleSimLabel={activeAiModuleMeta?.simulatorName ?? null}
                  lessonTitle={currentLesson.title}
                  moduleTitle={currentLesson.module.title}
                  onBackToContent={() => setWorkspaceMode('content')}
                  onInteract={() => {
                    if (!isLessonDone) {
                      void markSubModuleComplete(
                        currentLesson.id,
                        currentLesson.title,
                        currentLesson.durationMinutes
                      );
                    }
                  }}
                />
              ) : (
                <>
              {/* Tab 1: Theory & Practical Examples (+ 3D Simulator ONLY on 1.13 SI) */}
              {activeTab === 'reader' && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentLesson.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                    className="lesson-content space-y-4"
                  >
                    <div
                      className={`border-l-2 pl-3.5 pr-3 py-2.5 rounded-r-lg ${
                        isCyberCourse
                          ? 'border-cyan-600 dark:border-cyan-400 bg-cyan-50/60 dark:bg-cyan-950/25'
                          : 'border-blue-600 dark:border-cyan-400 bg-blue-50/50 dark:bg-blue-950/20'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-2 text-xs font-semibold mb-1 ${
                          isCyberCourse
                            ? 'text-cyan-700 dark:text-cyan-300'
                            : 'text-blue-700 dark:text-cyan-300'
                        }`}
                      >
                        {isCyberCourse ? (
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                        ) : (
                          <Lightbulb className="w-4 h-4 shrink-0" />
                        )}
                        <span>Objetivo de la lección</span>
                      </div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug">
                        {currentLesson.summary}
                      </p>
                    </div>

                    {/* Video principal si está configurado en videoUrl */}
                    {(() => {
                      const vUrl = currentLesson.videoUrl?.trim();
                      if (!vUrl) return null;
                      return (
                        <LessonVideoPlayer
                          videoUrl={vUrl}
                          title={currentLesson.title}
                        />
                      );
                    })()}

                    {/* Contenido teórico (HTML enriquecido o Markdown legado) + Simulador Lógico condicional */}
                    {(() => {
                      const content = currentLesson.content || '';
                      const cncsExam = isAnyExamLesson(content)
                        ? parseAnyExam(content, currentLesson.title)
                        : null;
                      const lessonInteractions = !cncsExam ? getLessonInteractions(activeCourse.id, currentLesson.id) : [];
                      const replaceMiniEval = lessonInteractions.some((x) => x.placement === 'replace-minievaluacion');
                      const displayContent = replaceMiniEval
                        ? content.replace(/(^|\n)###\s*(?:Repasa:\s*)?Mini-evaluaci[oó]n[\s\S]*$/i, '\n').trimEnd()
                        : content;
                      const hasInlineComparisonSim = isComparisonSimulatorSource(content);
                      const hasInlineSiChallengeSim = isSiChallengeSimulatorSource(content);
                      const hasInlineExcelChallengeSim = isExcelChallengeSimulatorSource(content);
                      const hasInlineAgentLabSim = isAgentPromptLabSource(content);
                      const hasInlineWorkflowSim = isNoCodeWorkflowSource(content);
                      const hasInlineAdvancedPromptsSim = isAdvancedPromptsLabSource(content);
                      const hasInlineRealWorldSim = isRealWorldAgentSource(content);
                      const hasInlineCapstoneSim = isCapstoneArchitectSource(content);
                      const hasInlineAIAgentSim = isAIAgentSimulatorSource(content);
                      const isSiChallengeLesson =
                        currentLesson.id === 'm1-l1' ||
                        /repaso\s+de\s+si/i.test(currentLesson.title || '');
                      const isComparisonLesson =
                        !isSiChallengeLesson &&
                        /operadores\s+de\s+comparaci[oó]n/i.test(currentLesson.title || '');
                      const shouldShowSiChallenge3D =
                        isSiChallengeLesson && !hasInlineSiChallengeSim;
                      const shouldShowExcelChallengeSim =
                        isSiChallengeLesson && !hasInlineExcelChallengeSim;
                      const shouldShowAgentLabFallback =
                        currentLesson.id === 'les-ia-1-2' && !hasInlineAgentLabSim;
                      const shouldShowWorkflowFallback =
                        (currentLesson.id === 'les-ia-2-2' || currentLesson.id === 'les-ia-3-2') &&
                        currentLesson.module.id === 'mod-ia-2' &&
                        !hasInlineWorkflowSim;
                      const shouldShowAdvancedPromptsFallback =
                        currentLesson.id === 'les-ia-3-2' &&
                        currentLesson.module.id === 'mod-ia-3' &&
                        !hasInlineAdvancedPromptsSim;
                      const shouldShowRealWorldFallback =
                        currentLesson.id === 'les-ia-4-2' && !hasInlineRealWorldSim;
                      const shouldShowCapstoneFallback =
                        currentLesson.id === 'les-ia-5-2' && !hasInlineCapstoneSim;
                      const hasAnyInlineAiSim =
                        hasInlineAgentLabSim ||
                        hasInlineWorkflowSim ||
                        hasInlineAdvancedPromptsSim ||
                        hasInlineRealWorldSim ||
                        hasInlineCapstoneSim ||
                        hasInlineAIAgentSim ||
                        shouldShowAgentLabFallback ||
                        shouldShowWorkflowFallback ||
                        shouldShowAdvancedPromptsFallback ||
                        shouldShowRealWorldFallback ||
                        shouldShowCapstoneFallback;
                      const shouldShowExpandableModuleSim = Boolean(
                        isAiAgentsCourse && activeAiModuleMeta && !hasAnyInlineAiSim
                      );
                      const shouldShowAIAgentFallback =
                        isAiAgentsCourse &&
                        !hasInlineAIAgentSim &&
                        !shouldShowAgentLabFallback &&
                        !shouldShowWorkflowFallback &&
                        !shouldShowAdvancedPromptsFallback &&
                        !shouldShowRealWorldFallback &&
                        !shouldShowCapstoneFallback &&
                        !shouldShowExpandableModuleSim;
                      const shouldShowTagSimulator =
                        !isSiChallengeLesson &&
                        (hasRequiresSimulatorTag || isComparisonLesson) &&
                        !hasInlineComparisonSim;

                      if (
                        !displayContent.trim() &&
                        !cncsExam &&
                        !lessonInteractions.length &&
                        !shouldShowTagSimulator &&
                        !shouldShowSiChallenge3D &&
                        !shouldShowExcelChallengeSim &&
                        !shouldShowAIAgentFallback &&
                        !shouldShowAgentLabFallback &&
                        !shouldShowWorkflowFallback &&
                        !shouldShowAdvancedPromptsFallback &&
                        !shouldShowRealWorldFallback &&
                        !shouldShowCapstoneFallback &&
                        !shouldShowExpandableModuleSim
                      ) {
                        return null;
                      }

                      const handleSimulatorInteract = () => {
                        if (!isLessonDone) {
                          void markSubModuleComplete(
                            currentLesson.id,
                            currentLesson.title,
                            currentLesson.durationMinutes
                          );
                        }
                      };

                      const renderAiSimulatorByKey = (
                        simKey: 'prompt-lab' | 'nocode-workflow' | 'advanced-prompts' | 'real-world' | 'capstone'
                      ) => {
                        if (simKey === 'prompt-lab') {
                          return <AgentPromptLabSimulator onInteract={handleSimulatorInteract} />;
                        }
                        if (simKey === 'nocode-workflow') {
                          return <NoCodeWorkflowSimulator onInteract={handleSimulatorInteract} />;
                        }
                        if (simKey === 'advanced-prompts') {
                          return <AdvancedPromptStudioSimulator onInteract={handleSimulatorInteract} />;
                        }
                        if (simKey === 'real-world') {
                          return <RealWorldAgentSimulator onInteract={handleSimulatorInteract} />;
                        }
                        return <CapstoneAgentArchitectSimulator onInteract={handleSimulatorInteract} />;
                      };

                      return (
                        <div className="space-y-5">
                          {lessonInteractions.filter((x) => x.placement === 'before-content').map((cfg, idx) => {
                            const sk = `${activeCourse.id}__${currentLesson.id}__b-${idx}`;
                            const it = cfg.interaction;
                            if (it.type === 'pins') return <InteractivePins key={sk} config={it} storageKey={sk} />;
                            if (it.type === 'inline-quiz') return <InlineLessonQuiz key={sk} config={it} storageKey={sk} />;
                            if (it.type === 'diagram') return <InteractiveDiagram key={sk} config={it} storageKey={sk} />;
                            if (it.type === 'guided-lab') return <GuidedLab key={sk} config={it} storageKey={sk} courseId={activeCourse.id} lessonId={currentLesson.id} lessonTitle={currentLesson.title} />;
                            if (it.type === 'hotspot') return <HotspotImage key={sk} image={it.image} imageAlt={it.imageAlt} hotspots={it.hotspots} storageKey={sk} title={it.title} instruction={it.instruction} />;
                            if (it.type === 'narrative') return <NarrativeCarousel key={sk} slides={it.slides} storageKey={sk} title={it.title} />;
                            if (it.type === 'flip-cards') return <FlipCardGroup key={sk} items={it.cards.map(c => ({ id: c.id, front: c.front, back: c.back, frontLabel: c.frontLabel, backLabel: c.backLabel }))} storageKey={sk} title={it.title} />;
                            return null;
                          })}
                          {cncsExam && (
                            <CncsExamPlayer
                              exam={cncsExam}
                              examKey={`${activeCourse.id}__${currentLesson.id}`}
                              studentName={user?.displayName || user?.email || 'Estudiante'}
                              onAttemptSaved={(attempt) => {
                                if (attempt.passed && !isLessonDone) {
                                  void markSubModuleComplete(
                                    currentLesson.id,
                                    currentLesson.title,
                                    currentLesson.durationMinutes
                                  );
                                }
                                if (isSupabaseConfigured() && user?.uid) {
                                  void (async () => {
                                    try {
                                      const sb = getSupabaseClient();
                                      await sb.from('quiz_attempts').insert({
                                        user_uid: user.uid,
                                        course_id: activeCourse.id,
                                        lesson_id: currentLesson.id,
                                        exam_key: attempt.examKey,
                                        score: attempt.score,
                                        total: attempt.total,
                                        passed: attempt.passed,
                                        answers: attempt.answers,
                                        marked: attempt.marked,
                                        started_at: attempt.startedAt,
                                        finished_at: attempt.finishedAt,
                                        duration_seconds: attempt.durationSeconds,
                                      });
                                    } catch { /* localStorage is source of truth for now */ }
                                  })();
                                }
                              }}
                            />
                          )}
                          {!cncsExam && displayContent.trim() && (isHtmlContent(displayContent) ? (
                            <RichLessonContent
                              content={displayContent}
                              className="dba-rich-content text-slate-700 dark:text-slate-200 leading-relaxed text-sm max-w-none"
                              onInteract={handleSimulatorInteract}
                              lessonId={currentLesson.id}
                              moduleId={currentLesson.module.id}
                            />
                          ) : (
                            (() => {
                              // Curso Intro Ciberseguridad: render interactivo (acordeón + narrativa + lectura continua)
                              if (activeCourse.id === 'introduccion-ciberseguridad-01') {
                                const hasSimOrIframe = /(\[\[?simulador:|<iframe\b)/i.test(displayContent);
                                if (!hasSimOrIframe) {
                                  const hasExternalFlipCards = lessonInteractions.some(
                                    (x) => x.interaction.type === 'flip-cards'
                                  );
                                  return (
                                    <CyberInteractiveLesson
                                      content={displayContent}
                                      lessonId={currentLesson.id}
                                      storageKey={`${activeCourse.id}__${currentLesson.id}`}
                                      hasExternalFlipCards={hasExternalFlipCards}
                                      onPreviewImage={(img) =>
                                        setLightboxImage({
                                          id: `cyber-img-${currentLesson.id}`,
                                          name: img.alt || currentLesson.title,
                                          url: img.url,
                                          type: 'image',
                                          sizeByte: 0,
                                          uploadedAt: '',
                                        })
                                      }
                                    />
                                  );
                                }
                              }
                              // Compatibilidad con contenido Markdown legado
                              const mainYtId = currentLesson.videoUrl ? extractYouTubeId(currentLesson.videoUrl) : null;
                              const mainVimeoId = currentLesson.videoUrl ? extractVimeoId(currentLesson.videoUrl) : null;
                              const renderedContentVideoIds = new Set<string>();
                              if (mainYtId) renderedContentVideoIds.add(`yt:${mainYtId}`);
                              if (mainVimeoId) renderedContentVideoIds.add(`vim:${mainVimeoId}`);

                              const rawSegments = displayContent
                                .split(/(\[\[?simulador:operadores-comparacion\]\]?|\[\[?simulador:desafio-si\]\]?|\[\[?simulador:(?:retos-si|excel-challenge)\]\]?|\[\[?simulador:agente-prompt-lab\]\]?|\[\[?simulador:flujo-agentes-nocode\]\]?|\[\[?simulador:prompts-avanzados-ia\]\]?|\[\[?simulador:agentes-mundo-real\]\]?|\[\[?simulador:proyecto-final-ia\]\]?|\[\[?simulador:ia-agente(?::(?:chat|flow))?\]\]?|<iframe\b[^>]*>[\s\S]*?<\/iframe>|!\[[^\]]*\]\([^)\s]+\))/gi)
                                .filter(Boolean);

                              if (rawSegments.length === 0) return null;

                              return (
                                <div className="space-y-3 text-slate-700 dark:text-slate-200 leading-relaxed text-sm">
                                  {rawSegments.map((segment, segIdx) => {
                                    const trimmedSegment = segment.trim();
                                    if (isSiChallengeSimulatorSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-si-3d-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <IfChallengeSimulator3D
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isExcelChallengeSimulatorSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-excel-chal-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <ExcelChallengeSimulator
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isAgentPromptLabSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-agent-lab-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <AgentPromptLabSimulator
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isNoCodeWorkflowSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-workflow-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <NoCodeWorkflowSimulator
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isAdvancedPromptsLabSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-adv-prompts-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <AdvancedPromptStudioSimulator
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isRealWorldAgentSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-real-world-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <RealWorldAgentSimulator
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isCapstoneArchitectSource(trimmedSegment)) {
                                      return (
                                        <React.Suspense
                                          key={`md-capstone-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <CapstoneAgentArchitectSimulator
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isAIAgentSimulatorSource(trimmedSegment)) {
                                      const forcedMode = getAIAgentSimulatorMode(trimmedSegment);
                                      return (
                                        <React.Suspense
                                          key={`md-ia-agent-${segIdx}`}
                                          fallback={
                                            <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                          }
                                        >
                                          <AIAgentSimulator
                                            lessonId={currentLesson.id}
                                            moduleId={currentLesson.module.id}
                                            mode={forcedMode}
                                            onInteract={handleSimulatorInteract}
                                            className="my-3"
                                          />
                                        </React.Suspense>
                                      );
                                    }
                                    if (isComparisonSimulatorSource(trimmedSegment)) {
                                      return (
                                        <LogicOperatorSimulator
                                          key={`md-op-comp-${segIdx}`}
                                          onInteract={handleSimulatorInteract}
                                          className="my-3"
                                        />
                                      );
                                    }

                                    if (/^<iframe\b/i.test(trimmedSegment)) {
                                      const safeIframeHtml = sanitizeHtml(trimmedSegment);
                                      if (!safeIframeHtml) return null;
                                      return (
                                        <div
                                          key={`md-iframe-${segIdx}`}
                                          className="dba-embed-block my-3"
                                          dangerouslySetInnerHTML={{ __html: safeIframeHtml }}
                                        />
                                      );
                                    }

                                    const imgMatch = segment.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
                            if (imgMatch) {
                              const [, altText, imgSrc] = imgMatch;
                              const normalizedImgSrc = normalizarUrlImagen(imgSrc);
                              const isSafeSrc =
                                Boolean(normalizedImgSrc) &&
                                (/^https?:\/\//i.test(normalizedImgSrc) ||
                                  normalizedImgSrc.startsWith('/') ||
                                  /^data:image\//i.test(normalizedImgSrc));
                              if (!isSafeSrc) return null;
                              return (
                                <figure
                                  key={`md-img-${segIdx}`}
                                  className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden my-3"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        id: `md-img-${segIdx}`,
                                        name: altText || 'Imagen de la lección',
                                        url: normalizedImgSrc,
                                        type: 'image',
                                        sizeByte: 0,
                                        uploadedAt: '',
                                      })
                                    }
                                    className="group relative block w-full bg-white text-left focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  >
                                    <img
                                      src={normalizedImgSrc}
                                      alt={altText || 'Imagen de la lección'}
                                      loading="lazy"
                                      decoding="async"
                                      referrerPolicy="no-referrer"
                                      className="w-full h-auto max-h-[540px] object-contain mx-auto block"
                                    />
                                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5">
                                      <ZoomIn className="w-3.5 h-3.5" />
                                      Ampliar
                                    </span>
                                  </button>
                                  {altText && (
                                    <figcaption className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800">
                                      {altText}
                                    </figcaption>
                                  )}
                                </figure>
                              );
                            }

                            const lines = segment.split('\n');
                            const nodes: React.ReactNode[] = [];
                            let textBuf: string[] = [];

                            const flushTextBuf = () => {
                              if (textBuf.length > 0) {
                                const txt = textBuf.join('\n').trim();
                                if (txt) {
                                  nodes.push(
                                    <FormattedTheoryContent
                                      key={`txt-${segIdx}-${nodes.length}`}
                                      text={txt}
                                      zenMode={zenMode}
                                    />
                                  );
                                }
                                textBuf = [];
                              }
                            };

                            for (let i = 0; i < lines.length; i++) {
                              const rawLine = lines[i];
                              const trimmed = rawLine.trim();
                              const isCandidate =
                                trimmed.startsWith('http://') ||
                                trimmed.startsWith('https://') ||
                                trimmed.startsWith('<iframe') ||
                                (trimmed.startsWith('[') && (trimmed.includes('youtu') || trimmed.includes('vimeo')));

                              const ytid = isCandidate ? extractYouTubeId(trimmed) : null;
                              const vimeoId = isCandidate ? extractVimeoId(trimmed) : null;

                              if (ytid || vimeoId) {
                                const key = ytid ? `yt:${ytid}` : `vim:${vimeoId}`;
                                if (!renderedContentVideoIds.has(key)) {
                                  renderedContentVideoIds.add(key);
                                  flushTextBuf();
                                  const customTitle = trimmed.startsWith('[')
                                    ? trimmed.match(/\[([^\]]+)\]/)?.[1]
                                    : undefined;
                                  nodes.push(
                                    <LessonVideoPlayer
                                      key={`vid-${segIdx}-${nodes.length}`}
                                      videoUrl={trimmed}
                                      title={customTitle}
                                    />
                                  );
                                  continue;
                                }
                              }

                              textBuf.push(rawLine);
                            }

                                    flushTextBuf();
                                    return <React.Fragment key={`seg-${segIdx}`}>{nodes}</React.Fragment>;
                                  })}
                                </div>
                              );
                            })()
                          ))}

                          {shouldShowSiChallenge3D && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <IfChallengeSimulator3D onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {shouldShowExcelChallengeSim && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <ExcelChallengeSimulator onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {shouldShowAIAgentFallback && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <AIAgentSimulator
                                lessonId={currentLesson.id}
                                moduleId={currentLesson.module.id}
                                onInteract={handleSimulatorInteract}
                              />
                            </React.Suspense>
                          )}

                          {shouldShowAgentLabFallback && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <AgentPromptLabSimulator onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {shouldShowWorkflowFallback && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <NoCodeWorkflowSimulator onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {shouldShowAdvancedPromptsFallback && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <AdvancedPromptStudioSimulator onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {shouldShowRealWorldFallback && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <RealWorldAgentSimulator onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {shouldShowCapstoneFallback && (
                            <React.Suspense
                              fallback={
                                <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                              }
                            >
                              <CapstoneAgentArchitectSimulator onInteract={handleSimulatorInteract} />
                            </React.Suspense>
                          )}

                          {Array.isArray(currentLesson.theoryCards) && currentLesson.theoryCards.length > 0 && (
                            <section className="space-y-4" aria-label="Contenido teórico">
                              <div className="flex items-center gap-2">
                                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Teoría de la lección</span>
                                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                              </div>
                              {currentLesson.theoryCards.map((card, idx) => (
                                <TheoryCard key={card.id || `theory-${idx}`} card={card} index={idx} />
                              ))}
                            </section>
                          )}

                          {Array.isArray(currentLesson.flashcards) && currentLesson.flashcards.length > 0 && (
                            <FlashcardDeck
                              cards={currentLesson.flashcards}
                              title="Tarjetas de repaso"
                              className="my-1"
                            />
                          )}

                          {shouldShowExpandableModuleSim && activeAiModuleMeta && (
                            <div className="rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                                    Simulador Práctico · Módulo {activeAiModuleMeta.moduleNum} ({activeAiModuleMeta.toolsLabel})
                                  </p>
                                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {activeAiModuleMeta.simulatorName}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setExpandedAiModuleSim((v) => !v)}
                                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px] ${
                                    expandedAiModuleSim
                                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                                  }`}
                                >
                                  <Terminal className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {expandedAiModuleSim ? 'Ocultar simulador' : 'Desplegar simulador del módulo'}
                                  </span>
                                </button>
                              </div>

                              {expandedAiModuleSim && (
                                <React.Suspense
                                  fallback={
                                    <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
                                  }
                                >
                                  {renderAiSimulatorByKey(activeAiModuleMeta.simKey)}
                                </React.Suspense>
                              )}
                            </div>
                          )}

                          {shouldShowTagSimulator && (
                            <LogicOperatorSimulator onInteract={handleSimulatorInteract} />
                          )}

                          {lessonInteractions.filter((x) => x.placement !== 'before-content').map((cfg, idx) => {
                            const sk = `${activeCourse.id}__${currentLesson.id}__a-${idx}`;
                            const it = cfg.interaction;
                            if (it.type === 'pins') return <InteractivePins key={sk} config={it} storageKey={sk} />;
                            if (it.type === 'inline-quiz') return <InlineLessonQuiz key={sk} config={it} storageKey={sk} />;
                            if (it.type === 'diagram') return <InteractiveDiagram key={sk} config={it} storageKey={sk} />;
                            if (it.type === 'guided-lab') return <GuidedLab key={sk} config={it} storageKey={sk} courseId={activeCourse.id} lessonId={currentLesson.id} lessonTitle={currentLesson.title} />;
                            if (it.type === 'hotspot') return <HotspotImage key={sk} image={it.image} imageAlt={it.imageAlt} hotspots={it.hotspots} storageKey={sk} title={it.title} instruction={it.instruction} />;
                            if (it.type === 'narrative') return <NarrativeCarousel key={sk} slides={it.slides} storageKey={sk} title={it.title} />;
                            if (it.type === 'flip-cards') return <FlipCardGroup key={sk} items={it.cards.map(c => ({ id: c.id, front: c.front, back: c.back, frontLabel: c.frontLabel, backLabel: c.backLabel }))} storageKey={sk} title={it.title} />;
                            return null;
                          })}
                        </div>
                      );
                    })()}

                    {/* Actividades interactivas configurables */}
                    {Array.isArray(currentLesson.activities) && currentLesson.activities.length > 0 && (
                      <div className="space-y-4">
                        {currentLesson.activities.map((activity) => (
                          <ActivityRenderer
                            key={activity.id}
                            activity={activity}
                            userId={user?.uid || 'anon'}
                            courseId={activeCourse.id}
                            lessonId={currentLesson.id}
                          />
                        ))}
                      </div>
                    )}

                    {/* Videos complementarios adjuntos a la lección */}
                    {(() => {
                      const mainYtId = currentLesson.videoUrl ? extractYouTubeId(currentLesson.videoUrl) : null;
                      const mainVimeoId = currentLesson.videoUrl ? extractVimeoId(currentLesson.videoUrl) : null;
                      const contentText = currentLesson.content || '';

                      const complementaryVideos = (currentLesson.materials ?? []).filter((m) => {
                        const mUrl = m.url?.trim() ?? '';
                        if (!mUrl) return false;
                        const ytid = extractYouTubeId(mUrl);
                        const vimeoId = extractVimeoId(mUrl);
                        const isVideo = m.type === 'video' || Boolean(ytid || vimeoId);
                        if (!isVideo) return false;
                        if (ytid && (ytid === mainYtId || contentText.includes(ytid))) return false;
                        if (vimeoId && (vimeoId === mainVimeoId || contentText.includes(vimeoId))) return false;
                        if (mUrl === currentLesson.videoUrl) return false;
                        return true;
                      });

                      if (complementaryVideos.length === 0) return null;

                      return (
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                            <Video className="w-4 h-4 text-red-500 shrink-0" />
                            <span>Videos complementarios</span>
                          </div>
                          <div className="space-y-3">
                            {complementaryVideos.map((vm) => (
                              <LessonVideoPlayer
                                key={vm.id}
                                videoUrl={vm.url}
                                title={vm.name}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Assignment panel */}
                    {currentLesson.assignmentConfig?.enabled && activeCourse && (
                      <AssignmentSubmitPanel
                        courseId={activeCourse.id}
                        lessonId={currentLesson.id}
                        lessonTitle={currentLesson.title}
                        config={currentLesson.assignmentConfig}
                      />
                    )}

                    {(() => {
                      const canManageTheoryImages = isAdmin && !viewAsStudent && Boolean(activeCourse);
                      const allMaterials = currentLesson.materials ?? [];
                      const theoryImages = allMaterials.filter((m) => m.type === 'image');
                      const otherMaterials = allMaterials.filter((m) => m.type !== 'image');

                      const persistLessonMaterials = async (
                        nextMaterials: CourseMaterial[],
                        successMsg: string
                      ) => {
                        if (!activeCourse) return;
                        setSavingTheoryImg(true);
                        setTheoryImgError(null);
                        setTheoryImgNotice(null);
                        try {
                          const nextModules = activeCourse.modules.map((mod) =>
                            mod.id !== currentLesson.module.id
                              ? mod
                              : {
                                  ...mod,
                                  lessons: mod.lessons.map((les) =>
                                    les.id !== currentLesson.id
                                      ? les
                                      : { ...les, materials: nextMaterials }
                                  ),
                                }
                          );
                          await updateCourse(activeCourse.id, { modules: nextModules });
                          setTheoryImgNotice(successMsg);
                          setTimeout(() => setTheoryImgNotice(null), 3500);
                        } catch (err) {
                          const raw = err instanceof Error ? err.message : '';
                          let msg = 'No se pudo actualizar la galería. Intenta de nuevo.';
                          try {
                            const parsed = JSON.parse(raw) as { error?: string };
                            if (parsed?.error) msg = parsed.error;
                          } catch {
                            if (raw && !raw.includes('"authInfo"') && raw.length < 180) msg = raw;
                          }
                          setTheoryImgError(msg);
                        } finally {
                          setSavingTheoryImg(false);
                        }
                      };

                      return (
                        <TheoryImageGallery
                          courseId={activeCourse?.id ?? 'general'}
                          lessonId={currentLesson.id}
                          lessonTitle={currentLesson.title}
                          images={theoryImages}
                          canManage={canManageTheoryImages}
                          saving={savingTheoryImg}
                          notice={theoryImgNotice}
                          error={theoryImgError}
                          onAddImages={(added, msg) =>
                            persistLessonMaterials([...theoryImages, ...added, ...otherMaterials], msg)
                          }
                          onUpdateImages={(nextImages, msg) =>
                            persistLessonMaterials([...nextImages, ...otherMaterials], msg)
                          }
                        />
                      );
                    })()}

                    {!isExcelCourse && (
                      <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-100 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold block mb-0.5">
                              {simulatorProfile.supportsUnifiedAiWorkspace
                                ? 'Buenas Prácticas de Agentes Sin Código:'
                                : 'Recomendación de Aprendizaje:'}
                            </span>
                            <span>
                              {simulatorProfile.supportsUnifiedAiWorkspace
                                ? 'Define restricciones negativas claras, solicita salida JSON para Make/n8n y activa escalado Human-in-the-Loop antes de enviar respuestas automáticas.'
                                : 'Registra tus notas clave en la pestaña Apuntes y revisa los materiales de apoyo antes de pasar al siguiente módulo.'}
                            </span>
                          </div>
                        </div>
                        {simulatorProfile.supportsUnifiedAiWorkspace && (
                          <button
                            type="button"
                            onClick={() => setWorkspaceMode('simulator')}
                            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-[11px] font-bold text-white transition-colors"
                          >
                            <Cpu className="w-3.5 h-3.5" />
                            <span>Abrir Simulador</span>
                          </button>
                        )}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              )}

              {activeTab === 'reader' && isExcelCourse && (
                <div className="space-y-5 min-w-0">
                  {isGridBasicsLesson && (
                    <div className="space-y-4">
                      {currentLesson.id === 'les-excel-1-1' ? (
                        <ExcelScreenInterfaceViewer />
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setBasicsViewMode('grid')}
                                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                  basicsViewMode === 'grid'
                                    ? 'bg-[#107C41] text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                                }`}
                              >
                                📐 Cuadrícula 2D (Columnas, Filas, Celdas)
                              </button>
                              <button
                                type="button"
                                onClick={() => setBasicsViewMode('screen')}
                                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                  basicsViewMode === 'screen'
                                    ? 'bg-[#107C41] text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                                }`}
                              >
                                🖥️ Vista de Pantalla
                              </button>
                            </div>
                          </div>
                          {basicsViewMode === 'screen' ? (
                            <ExcelScreenInterfaceViewer />
                          ) : (
                            <ExcelGridBasicsViewer />
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {isF4Lesson && (
                    <div className="space-y-3">
                      <ExcelF4ReferenceViewer />
                    </div>
                  )}

                  {/* Acceso directo al simulador interactivo específico de esta lección */}
                  {!isGridBasicsLesson && !isF4Lesson && (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#107C41] flex items-center justify-center shrink-0">
                          <FileSpreadsheet className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                            {simulatorMeta.topicLabel}
                          </p>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                            {simulatorMeta.subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveTab('screen')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#107C41] hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                        >
                          <span>Abrir simulador</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        {topicHtmlGuide && (
                          <a
                            href={topicHtmlGuide.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Guía 2D
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  <Suspense fallback={<LabSkeleton />}>
                    <InteractiveExcelLab
                      lessonId={currentLesson.id}
                      lessonTitle={currentLesson.title}
                      mode="guide"
                      onRequestExamplePractice={(exId) => {
                        setRequestedExampleId(exId);
                        setActiveTab('practice');
                      }}
                      onGoToPractice={() => {
                        setRequestedExampleId(null);
                        setActiveTab('practice');
                      }}
                    />
                  </Suspense>

                  {/* Práctica interactiva de fórmulas adaptada por lección */}
                  {activeCourse?.id === 'excel-basico-05' &&
                    !['les-excel-0-0', 'les-excel-1-1', 'les-excel-1-2', 'les-excel-1-3', 'les-excel-2-1', 'les-excel-2-2', 'les-excel-2-3'].includes(currentLesson.id) && (
                    <div className="mt-4">
                      <ExcelFormulaEditor lessonId={currentLesson.id} />
                    </div>
                  )}

                  {/* Simulador 3D interactivo: EXCLUSIVO de 1.13 SI (Función lógica de decisión) */}
                  {isSiLesson && (
                    <div ref={simulatorWrapRef} className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                            <GitBranch className="w-4 h-4" />
                            <span>Simulador 3D de =SI() y Toma de Decisiones</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowSimulator((v) => !v)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors min-h-[34px] ${
                              showSimulator
                                ? 'bg-[#107C41] text-white'
                                : 'border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-800 text-[#107C41] dark:text-emerald-300 hover:bg-emerald-50'
                            }`}
                          >
                            <Box className="w-3.5 h-3.5" />
                            <span>{showSimulator ? t('simHideLab') : t('simOpenLab')}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          <button
                            type="button"
                            onClick={() => launchDecisionSimulation('SI', 'si-aprobado')}
                            className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3 py-2 text-left hover:border-[#107C41] transition-colors"
                          >
                            <span className="block font-mono text-[11px] font-bold text-[#107C41] dark:text-emerald-400">
                              =SI(Caja&gt;=60)
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Nota Aprobatoria
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => launchDecisionSimulation('SI.ANIDADO', 'si-anidado-3-vias')}
                            className="rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-2 text-left hover:border-amber-500 transition-colors"
                          >
                            <span className="block font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              =SI() Anidado (3 vías)
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Clasificación 3 niveles
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => launchDecisionSimulation('Y', 'si-y-envio')}
                            className="rounded-lg border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 px-3 py-2 text-left hover:border-sky-500 transition-colors"
                          >
                            <span className="block font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                              =SI(Y(...))
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Doble condición (Peso)
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => launchDecisionSimulation('O', 'si-o-express')}
                            className="rounded-lg border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 px-3 py-2 text-left hover:border-indigo-500 transition-colors"
                          >
                            <span className="block font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                              =SI(O(...))
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Prioridad Express / VIP
                            </span>
                          </button>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {showSimulator && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.28, ease: 'easeOut' }}
                            className="overflow-hidden"
                          >
                            <Suspense
                              fallback={
                                <div className="h-[420px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                                  Cargando Simulador 3D...
                                </div>
                              }
                            >
                              <ExcelSimulator3D
                                compact
                                externalMode="SI"
                                externalPreset={externalPreset}
                                onInteract={() => {
                                  if (!isLessonDone) {
                                    void markSubModuleComplete(
                                      currentLesson.id,
                                      currentLesson.title,
                                      currentLesson.durationMinutes
                                    );
                                  }
                                }}
                              />
                            </Suspense>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2 (Excel): Dedicated Interactive Spreadsheet Exercises Workspace */}
              {activeTab === 'practice' && isExcelCourse && (
                <Suspense fallback={<LabSkeleton />}>
                  <InteractiveExcelLab
                    lessonId={currentLesson.id}
                    lessonTitle={currentLesson.title}
                    mode="practice"
                    requestedExampleId={requestedExampleId}
                    onSolved={() => {
                      if (!isLessonDone) {
                        void markSubModuleComplete(
                          currentLesson.id,
                          currentLesson.title,
                          currentLesson.durationMinutes
                        );
                      }
                    }}
                  />
                </Suspense>
              )}

              {/* Tab 2 (SQL): Playground SQL en vivo */}
              {activeTab === 'practice' && isSqlCourse && (
                <Suspense fallback={<LabSkeleton />}>
                  {sqlPlaygroundConfig ? (
                    <SqlPlayground
                      config={sqlPlaygroundConfig}
                      lessonId={currentLesson.id}
                      onExercisePass={() => {
                        if (!isLessonDone) {
                          void markSubModuleComplete(
                            currentLesson.id,
                            currentLesson.title,
                            currentLesson.durationMinutes
                          );
                        }
                      }}
                    />
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-900/40 dark:border-slate-700 p-4 text-sm text-slate-700 dark:text-slate-200">
                      <p className="font-semibold">Este módulo no tiene prácticas SQL interactivas</p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        {['smod-1', 'smod-2'].includes(currentLesson?.module?.id || '')
                          ? 'En los módulos 1 y 2 el curso se enfoca en conceptos, instalación y modelado. Todavía no se escriben consultas SQL; el playground se activa a partir del módulo 3.'
                          : 'Este módulo aún no tiene ejercicios SQL configurados para el curso en vivo.'}
                      </p>
                    </div>
                  )}
                </Suspense>
              )}

              {/* Tab 3: Field Engineering Notes */}
              {activeTab === 'lab' && (
                <div className="lesson-content space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 font-medium">
                      <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      Cuaderno de Laboratorio del Alumno (Guardado local automático)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-300">
                      Persistente en tu navegador
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={quickNotes}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuickNotes(val);
                      try {
                        localStorage.setItem('dbacademy_reader_notes', val);
                      } catch {
                        // Ignore storage errors
                      }
                    }}
                    placeholder={
                      isExcelCourse
                        ? 'Escribe aquí tus observaciones, pruebas de fórmulas o dudas antes del examen modular...'
                        : 'Escribe aquí tus apuntes, prompts, ideas clave o dudas antes de la evaluación...'
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-3.5 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono"
                  />
                </div>
              )}

              {/* Tab: Materiales descargables */}
              {activeTab === 'materials' && (
                <MaterialsTab
                  materials={currentLesson.materials ?? []}
                  onPreviewImage={(img) => setLightboxImage(img)}
                />
              )}

              {/* Tab: Simulador Interactivo del Tema Actual */}
              {activeTab === 'screen' && isExcelCourse && (
                <div className="space-y-4">
                  {topicHtmlGuide && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setScreenViewerMode('component')}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            screenViewerMode === 'component'
                              ? 'bg-[#107C41] text-white shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                          }`}
                        >
                          Simulador Interactivo
                        </button>
                        <button
                          type="button"
                          onClick={() => setScreenViewerMode('html-guide')}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            screenViewerMode === 'html-guide'
                              ? 'bg-[#107C41] text-white shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                          }`}
                        >
                          {topicHtmlGuide.title}
                        </button>
                      </div>
                      {screenViewerMode === 'html-guide' && (
                        <a
                          href={topicHtmlGuide.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Abrir en nueva pestaña
                        </a>
                      )}
                    </div>
                  )}

                  {screenViewerMode === 'html-guide' && topicHtmlGuide?.url?.trim() ? (
                    <div className="rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-800 shadow-md">
                      <div className="bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 flex items-center justify-between border-b border-emerald-200 dark:border-emerald-800">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                          <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                            {topicHtmlGuide.title}
                          </span>
                        </div>
                      </div>
                      <iframe
                        src={topicHtmlGuide.url.trim()}
                        title={topicHtmlGuide.title}
                        className="w-full border-0"
                        style={{ height: '70vh', minHeight: '500px' }}
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    <Suspense fallback={<LabSkeleton />}>
                      <ExcelTopicSimulator
                        lessonId={currentLesson.id}
                        onInteract={() => {
                          if (!isLessonDone) {
                            void markSubModuleComplete(
                              currentLesson.id,
                              currentLesson.title,
                              currentLesson.durationMinutes
                            );
                          }
                        }}
                      />
                    </Suspense>
                  )}
                </div>
              )}
                </>
              )}
            </div>

            {/* Sticky Bottom Action Bar (always reachable with safe-area padding & legible locked contrast) */}
            <div
              className={`sticky z-20 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-4 pt-3 space-y-2.5 ${
                zenMode
                  ? 'bottom-0 pb-[calc(12px+env(safe-area-inset-bottom))]'
                  : 'bottom-[calc(3.5rem+env(safe-area-inset-bottom))] lg:bottom-0 pb-3 lg:pb-[calc(12px+env(safe-area-inset-bottom))]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">{currentLesson.durationMinutes} min</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Módulo: {currentModuleMeta?.doneCount ?? 0}/{currentModuleMeta?.totalCount ?? 0} completadas
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  {prevLesson && (
                    <button
                      type="button"
                      onClick={() => void handleNavigateLesson(prevLesson.id, false)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[44px]"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span>{t('prevSubModule')}</span>
                    </button>
                  )}

                  <motion.button
                    type="button"
                    disabled={saving || isLessonDone}
                    whileTap={shouldReduceMotion || isLessonDone || saving ? undefined : { scale: 0.96 }}
                    onClick={() => void handleCompleteLesson()}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors min-h-[44px] ${
                      !prevLesson && !nextLesson ? 'col-span-2' : ''
                    } ${
                      isLessonDone
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                        : 'bg-[var(--dba-accent)] hover:bg-[var(--dba-accent-hover)] text-[var(--dba-accent-foreground)]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isLessonDone ? t('lessonCompleted') : t('completeLesson')}</span>
                  </motion.button>

                  {nextLesson && (
                    isNextLessonLocked ? (
                      <button
                        type="button"
                        disabled
                        title={
                          nextLesson.module.id !== currentLesson.module.id
                            ? `Completa "${currentLesson.title}" y todo ${currentLesson.module.title} para desbloquear ${nextLesson.module.title}`
                            : `Completa "${currentLesson.title}" para desbloquear "${nextLesson.title}"`
                        }
                        className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-not-allowed min-h-[44px]"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
                        <span className="truncate">
                          {nextLesson.module.id !== currentLesson.module.id
                            ? 'Siguiente módulo bloqueado'
                            : 'Siguiente capítulo bloqueado'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleNavigateLesson(nextLesson.id, false)}
                        className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity min-h-[44px]"
                      >
                        <span>{t('nextSubModule')}</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    )
                  )}
                </div>
              </div>

              {(!isAdmin || viewAsStudent) && (isNextLessonLocked || lockWarning) && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-100">
                  <div className="flex items-start gap-2 min-w-0">
                    <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                    <span className="min-w-0 leading-snug">
                      {lockWarning
                        ? lockWarning
                        : !isLessonDone
                          ? `Completa "${currentLesson.title}" para desbloquear "${nextLesson?.title}".`
                          : blockingLesson
                            ? `Para desbloquear "${nextLesson?.title}", primero completa "${blockingLesson.title}".`
                            : `No puedes avanzar a "${nextLesson?.module.title}" sin terminar "${currentLesson.module.title}".`}
                    </span>
                  </div>
                  {blockingLesson && blockingLesson.id !== currentLesson.id && (
                    <button
                      type="button"
                      onClick={() => selectLesson(blockingLesson.id)}
                      className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors shrink-0 min-h-[36px]"
                    >
                      Ir a pendiente: {blockingLesson.title}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Module checkpoint quiz - only available after completing all module lessons */}
          {(() => {
            const moduleLessons = currentLesson.module.lessons ?? [];
            const isCurrentModuleCompleted =
              moduleLessons.length > 0 && moduleLessons.every((l) => completedLessonSet.has(l.id));
            const canShowModuleQuiz = (isAdmin && !viewAsStudent) || isCurrentModuleCompleted;
            const quizEnabled = currentLesson.module.quizEnabled !== false;
            const hasQuizQuestions =
              (currentLesson.module.questions ?? []).length > 0 ||
              getAppSheetFallbackQuiz(currentLesson.module.id).length > 0 ||
              Boolean((currentLesson.module as any).quizQuestion?.trim?.());

            if (!quizEnabled || !hasQuizQuestions) return null;

            if (!canShowModuleQuiz) {
              const remaining = moduleLessons.filter((l) => !completedLessonSet.has(l.id)).length;
              return (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 p-2 text-amber-700 dark:text-amber-300 shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                        Evaluación del módulo bloqueada
                      </p>
                      <p className="text-sm text-amber-800 dark:text-amber-200/90">
                        La evaluación de <span className="font-medium">{currentLesson.module.title}</span> estará disponible cuando completes todas las lecciones del módulo.
                      </p>
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Lecciones pendientes en este módulo: {remaining}.
                      </p>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <ModuleQuizPanel
                module={currentLesson.module}
                courseId={activeCourse.id}
                userId={user?.uid}
                sectionTitle={t('moduleQuiz')}
                onPassed={() => {
                  /* Quiz approval is tracked by ModuleQuizPanel; do not auto-complete lessons. */
                }}
              />
            );
          })()}
        </div>

        {/* Right Syllabus Tree (Module Explorer) */}
        {!zenMode && (
          <aside className="min-w-0 lg:sticky lg:top-[128px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            {/* Syllabus Search Header */}
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTopic}
                  onChange={(e) => setSearchTopic(e.target.value)}
                  placeholder="Buscar tema en el temario..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-2 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 min-h-[44px] sm:min-h-[36px]"
                />
              </div>
              {lockWarning && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{lockWarning}</span>
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[calc(100dvh-10.5rem)] overflow-y-auto">
            {activeCourse.modules.map((mod, mIdx) => {
              const modDone = effectiveCompletedModuleIds.includes(mod.id);
              const doneInModule = mod.lessons.filter((l) =>
                completedLessonSet.has(l.id)
              ).length;
              const modPct = Math.round((doneInModule / (mod.lessons.length || 1)) * 100);
              const isModuleLocked = !isModuleUnlocked(mod.id);
              const blockingModule = isModuleLocked
                ? activeCourse.modules[moduleProgression.firstIncompleteModuleIndex] ??
                  activeCourse.modules[mIdx - 1]
                : null;

              const filteredLessons = mod.lessons.filter(
                (l) =>
                  !searchTopic ||
                  l.title.toLowerCase().includes(searchTopic.toLowerCase()) ||
                  l.summary.toLowerCase().includes(searchTopic.toLowerCase())
              );

              if (searchTopic && filteredLessons.length === 0) return null;

              const isExpanded = Boolean(searchTopic) || Boolean(expandedModules[mod.id]);

              return (
                <div
                  key={mod.id}
                  className={`p-3 space-y-2 ${isModuleLocked ? 'bg-slate-50/50 dark:bg-slate-900/30' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedModules((prev) => ({ ...prev, [mod.id]: !isExpanded }))
                    }
                    className="w-full text-left space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            isExpanded ? 'rotate-0' : '-rotate-90'
                          }`}
                        />
                        {isModuleLocked && (
                          <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                        )}
                        <h4
                          className={`text-xs font-bold uppercase tracking-tight transition-colors ${
                            isModuleLocked
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                          }`}
                        >
                          {mod.title}
                        </h4>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {doneInModule}/{mod.lessons.length}
                        {modDone && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          modDone ? 'bg-emerald-600' : isModuleLocked ? 'bg-slate-300 dark:bg-slate-700' : 'bg-blue-600'
                        }`}
                        style={{ width: `${modPct}%` }}
                      />
                    </div>
                    {isModuleLocked && blockingModule && (!isAdmin || viewAsStudent) && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300/90 flex items-center gap-1 pt-0.5">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          Bloqueado · Completa {blockingModule.title}
                        </span>
                      </p>
                    )}
                  </button>
                  {isExpanded && (
                  <div className="space-y-1 pt-1">
                    {filteredLessons.map((lesson) => {
                      const done = completedLessonSet.has(lesson.id);
                      const active = currentLesson.id === lesson.id;
                      const lessonLocked = (!isAdmin || viewAsStudent) && !isLessonUnlocked(lesson.id);
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          aria-disabled={lessonLocked}
                          onClick={() => selectLesson(lesson.id)}
                          title={
                            lessonLocked
                              ? isModuleLocked
                                ? `Completa ${blockingModule?.title ?? 'el módulo anterior'} para desbloquear este capítulo`
                                : `Completa "${blockingLesson?.title ?? 'el capítulo anterior'}" para desbloquear este capítulo`
                              : undefined
                          }
                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors min-h-[44px] sm:min-h-[36px] ${
                            lessonLocked
                              ? 'text-slate-500 dark:text-slate-300 opacity-75 cursor-not-allowed hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                              : active
                                ? 'bg-blue-600 text-white font-medium shadow-xs'
                                : done
                                  ? 'text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {lessonLocked ? (
                              <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-300" />
                            ) : done ? (
                              <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`} />
                            ) : lesson.type === 'video' || lesson.videoUrl ? (
                              <Video className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-red-200' : 'text-red-500 dark:text-red-400'}`} />
                            ) : (
                              <Circle className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-blue-200' : 'text-slate-400'}`} />
                            )}
                            <span className="truncate">{lesson.title}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {isExcelCourse && (lesson.id === 'les-excel-4-13' || lesson.id === 'les-excel-1-13') && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  lessonLocked
                                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                    : active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-[#107C41] dark:text-emerald-300'
                                }`}
                              >
                                3D
                              </span>
                            )}
                            {isAiAgentsCourse &&
                              ['les-ia-1-2', 'les-ia-2-2', 'les-ia-3-2', 'les-ia-4-2', 'les-ia-5-2'].includes(lesson.id) && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    lessonLocked
                                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                      : active
                                        ? 'bg-white/20 text-white'
                                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  SIM
                                </span>
                              )}
                            {isCyberCourse && (() => {
                              const lInteractions = getLessonInteractions(activeCourse.id, lesson.id);
                              const isExam = isAnyExamLesson(lesson.content || '');
                              const hasLab = lInteractions.some((x) => x.interaction.type === 'guided-lab');
                              const hasMapOrDiagram = lInteractions.some(
                                (x) =>
                                  x.interaction.type === 'hotspot' ||
                                  x.interaction.type === 'diagram' ||
                                  x.interaction.type === 'pins'
                              );
                              const badgeLabel = isExam ? 'EXAM' : hasLab ? 'LAB' : hasMapOrDiagram ? 'INTERACT' : null;
                              if (!badgeLabel) return null;
                              return (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    lessonLocked
                                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                      : active
                                        ? 'bg-white/20 text-white'
                                        : isExam
                                          ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300'
                                          : 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300'
                                  }`}
                                >
                                  {badgeLabel}
                                </span>
                              );
                            })()}
                            <span className={`font-mono tabular-nums text-[10px] ${active && !lessonLocked ? 'text-blue-100' : 'text-slate-400'}`}>
                              {lesson.durationMinutes}m
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  )}
                </div>
              );
            })}
            </div>
          </aside>
        )}
      </div>

      {previewCert && (
        <CertificatePreviewModal
          certificate={previewCert}
          onClose={() => setPreviewCert(null)}
        />
      )}

      <ImageLightboxModal
        singleImage={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />

      <CompletionCelebration
        event={celebration}
        onDismiss={handleDismissCelebration}
        onViewCertificate={handleViewCelebrationCert}
      />
    </div>
  );
};
