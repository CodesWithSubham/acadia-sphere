import type { UserRole } from "@acadia/types";
import type { Loaded } from "@/lib/api";
import type { Me } from "@/lib/session";
import type { SubjectOption } from "@/components/pickers";
import type { AssessmentRow } from "@/app/[role]/assessments/_components/shared";
import type { GrievanceRow } from "@/app/[role]/grievances/_components/shared";

/** Helper to wrap static frontend-only data in the same `Loaded<T>` contract used by `<Async>`. */
export function mockLoaded<T>(data: T, reload?: () => void): Loaded<T> {
  return {
    data,
    meta: {
      page: 1,
      pageSize: 20,
      total: Array.isArray(data) ? data.length : 1,
      totalPages: 1,
    },
    error: undefined,
    loading: false,
    refreshing: false,
    reload:
      reload ??
      (() => {
        // TODO: <Refetch live endpoint when backend API is wired>
      }),
    set: () => {
      // TODO: <Update local cache state after backend mutation>
    },
  };
}

// personas
export const MOCK_USERS: Record<UserRole, Me> = {
  student: {
    id: "usr-student-1",
    email: "student@bitcollege.in",
    name: "Subham",
    role: "student",
    rollNumber: "BIT-CS-2023-042",
    semester: 6,
    phone: "+91 98300 11223",
    bio: "Final-year B.Tech Computer Science student focusing on distributed systems and backend engineering.",
    department: {
      id: "dept-cse",
      name: "Computer Science & Engineering",
      code: "CSE",
    },
    course: {
      id: "course-btech-cse",
      name: "B.Tech Computer Science & Engineering",
      code: "BTECH-CSE",
    },
  },
  faculty: {
    id: "usr-faculty-1",
    email: "meera.banerjee@bitcollege.in",
    name: "Dr. Meera Banerjee",
    role: "faculty",
    rollNumber: null,
    semester: null,
    phone: "+91 98301 44556",
    bio: "Associate Professor in CSE teaching Operating Systems and Database Management Systems.",
    department: {
      id: "dept-cse",
      name: "Computer Science & Engineering",
      code: "CSE",
    },
    course: null,
  },
  institution_admin: {
    id: "usr-admin-1",
    email: "admin@bitcollege.in",
    name: "Subhajit Chakraborty",
    role: "institution_admin",
    rollNumber: null,
    semester: null,
    phone: "+91 98302 77889",
    bio: "Academic operations and institutional governance administrator.",
    department: {
      id: "dept-admin",
      name: "Academic Administration",
      code: "ADMIN",
    },
    course: null,
  },
  placement_officer: {
    id: "usr-officer-1",
    email: "placements@bitcollege.in",
    name: "Rohan Chatterjee",
    role: "placement_officer",
    rollNumber: null,
    semester: null,
    phone: "+91 98303 99001",
    bio: "Training and Placement Cell coordinator for engineering cohorts.",
    department: {
      id: "dept-tpo",
      name: "Training & Placement Cell",
      code: "TPO",
    },
    course: null,
  },
};

// notifications
export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    kind: "assessment_published",
    title: "Practice quiz published in Operating Systems",
    body: "Deadlocks & CPU Scheduling (10 questions) is ready for practice.",
    link: "/assessments",
    read: false,
    createdAt: "2026-12-07T02:15:00+05:30",
  },
  {
    id: "notif-2",
    kind: "grievance_update",
    title: "Complaint GRV-2026-108 moved to In progress",
    body: "Lab 3 network drop complaint has been assigned to IT support.",
    link: "/grievances",
    read: false,
    createdAt: "2026-12-06T18:40:00+05:30",
  },
  {
    id: "notif-3",
    kind: "document_ready",
    title: "DBMS Unit 4 Lecture Notes indexed",
    body: "You can now ask Academic Copilot questions grounded in this document.",
    link: "/documents",
    read: true,
    createdAt: "2026-12-05T14:20:00+05:30",
  },
];

// student dashboard
export const MOCK_TWIN_OVERVIEW = {
  term: { academicSession: "2026-27", semesterNumber: 6, subjectCount: 5 },
  academics: {
    cgpa: 7.84,
    backlogs: 0,
    creditsEarned: 118,
    semesters: [
      { semester: 1, sgpa: 7.4 },
      { semester: 2, sgpa: 7.6 },
      { semester: 3, sgpa: 7.9 },
      { semester: 4, sgpa: 8.1 },
      { semester: 5, sgpa: 8.2 },
    ],
  },
  attendance: {
    thresholdPercent: 75,
    overall: { percent: 82.4, status: "safe" },
    shortageSubjects: [] as string[],
  },
  risks: {
    overall: "low",
    count: 2,
    top: [
      {
        kind: "attendance_shortage",
        level: "medium",
        title: "CS602 Computer Networks attendance is 76%",
        explanation: "Close to the 75% minimum attendance threshold.",
        recommendation:
          "Attend the next 3 scheduled lectures to keep a safe buffer above 75%.",
      },
      {
        kind: "repeated_weak_topics",
        level: "low",
        title: "Normalization & BCNF needs revision",
        explanation:
          "Scored below 50% in two recent Database Management practice attempts.",
        recommendation:
          "Review Unit 3 notes in Copilot and retry the DBMS practice quiz.",
      },
    ],
  },
  forecast: {
    available: true,
    predictedSgpa: 8.1,
    lower: 7.8,
    upper: 8.4,
    nextSemester: 6,
  },
  placement: { score: 68, band: "Almost ready", roleKey: "backend_developer" },
};

export const MOCK_MY_ANALYTICS = {
  assessments: {
    attempts: 7,
    averagePercent: 74,
    recent: [
      {
        assessment: "OS Scheduling Quiz",
        percent: 80,
        at: "2026-12-05T10:00:00+05:30",
      },
      {
        assessment: "DBMS Normalization Practice",
        percent: 55,
        at: "2026-12-03T15:30:00+05:30",
      },
    ],
    weakestTopics: [
      { topic: "BCNF & Functional Dependencies", latest: 38, attempts: 2 },
      { topic: "TCP Congestion Control", latest: 52, attempts: 2 },
      { topic: "Page Replacement Algorithms", latest: 60, attempts: 1 },
    ],
  },
  grievances: { total: 3, open: 1, resolved: 2 },
  copilot: { conversations: 14 },
};

// faculty dashboard
export const MOCK_SUBJECTS: SubjectOption[] = [
  {
    id: "sub-os",
    name: "Operating Systems",
    code: "CS601",
    semesterNumber: 6,
    credits: 4,
    courseId: "course-btech-cse",
  },
  {
    id: "sub-dbms",
    name: "Database Management Systems",
    code: "CS502",
    semesterNumber: 5,
    credits: 4,
    courseId: "course-btech-cse",
  },
];

export const MOCK_SUBJECT_ANALYTICS: Record<
  string,
  {
    academicSession: string | null;
    enrolledStudents: number;
    attendance: {
      recorded: number;
      averagePercent: number | null;
      shortage: number;
      watch: number;
      thresholdPercent: number;
    };
    assessments: {
      published: number;
      attempts: number;
      averagePercent: number | null;
    };
    weakestTopics: { topic: string; averageScore: number; students: number }[];
    strongestTopics: {
      topic: string;
      averageScore: number;
      students: number;
    }[];
    privacy: string;
  }
> = {
  "sub-os": {
    academicSession: "2026-27",
    enrolledStudents: 64,
    attendance: {
      recorded: 24,
      averagePercent: 84.2,
      shortage: 4,
      watch: 6,
      thresholdPercent: 75,
    },
    assessments: { published: 3, attempts: 148, averagePercent: 73.5 },
    weakestTopics: [
      {
        topic: "Banker's Algorithm & Deadlock Avoidance",
        averageScore: 54,
        students: 42,
      },
      { topic: "Virtual Memory & Thrashing", averageScore: 61, students: 39 },
      { topic: "Semaphore Synchronization", averageScore: 64, students: 45 },
    ],
    strongestTopics: [
      { topic: "Process States & PCB", averageScore: 86, students: 50 },
    ],
    privacy: "Aggregated cohort metrics only.",
  },
  "sub-dbms": {
    academicSession: "2026-27",
    enrolledStudents: 61,
    attendance: {
      recorded: 22,
      averagePercent: 81.0,
      shortage: 5,
      watch: 4,
      thresholdPercent: 75,
    },
    assessments: { published: 2, attempts: 109, averagePercent: 69.8 },
    weakestTopics: [
      { topic: "BCNF Decomposition", averageScore: 49, students: 38 },
      {
        topic: "Two-Phase Locking & Serializability",
        averageScore: 58,
        students: 41,
      },
      { topic: "B+ Tree Index Splits", averageScore: 63, students: 36 },
    ],
    strongestTopics: [
      { topic: "ER Modelling", averageScore: 84, students: 48 },
    ],
    privacy: "Aggregated cohort metrics only.",
  },
};

export const MOCK_FACULTY_DRAFTS: AssessmentRow[] = [
  {
    id: "asm-draft-1",
    title: "Unit 4: Virtual Memory & Paging",
    kind: "quiz",
    subjectId: "sub-os",
    status: "draft",
    practice: false,
    difficulty: "medium",
    questionType: "mcq",
    bloomLevels: ["understand", "apply"],
    nodeIds: [],
    topicText: "Virtual Memory",
    requestedCount: 10,
    questionCount: 10,
    durationMinutes: 20,
    showAnswersAfterSubmit: true,
    dueAt: null,
    publishedAt: null,
    createdBy: "usr-faculty-1",
    createdAt: "2026-12-06T11:00:00+05:30",
    generation: { error: null },
  },
  {
    id: "asm-draft-2",
    title: "Transactions & Recovery Viva",
    kind: "viva",
    subjectId: "sub-dbms",
    status: "draft",
    practice: true,
    difficulty: "hard",
    questionType: "viva",
    bloomLevels: ["analyze", "evaluate"],
    nodeIds: [],
    topicText: "ACID & Recovery",
    requestedCount: 6,
    questionCount: 6,
    durationMinutes: null,
    showAnswersAfterSubmit: true,
    dueAt: null,
    publishedAt: null,
    createdBy: "usr-faculty-1",
    createdAt: "2026-12-05T16:30:00+05:30",
    generation: { error: null },
  },
];

export const MOCK_FACULTY_GRIEVANCES: GrievanceRow[] = [
  {
    id: "grv-1",
    referenceId: "GRV-2026-112",
    description:
      "Internal lab marks for CS601 Experiment 4 appear missing in the portal sheet.",
    location: "CSE Lab 2",
    status: "assigned",
    hasAttachment: false,
    assignedDepartment: "CSE",
    createdAt: "2026-12-06T09:15:00+05:30",
    updatedAt: "2026-12-06T12:00:00+05:30",
    resolvedAt: null,
    category: "academic",
    priority: "high",
    summary: "Missing lab evaluation entry for CS601 Experiment 4.",
  },
  {
    id: "grv-2",
    referenceId: "GRV-2026-104",
    description:
      "Need updated DBMS assignment submission deadline reflected after semester calendar change.",
    location: null,
    status: "in_progress",
    hasAttachment: false,
    assignedDepartment: "CSE",
    createdAt: "2026-12-04T14:20:00+05:30",
    updatedAt: "2026-12-05T10:10:00+05:30",
    resolvedAt: null,
    category: "academic",
    priority: "medium",
    summary: "Clarification requested on CS502 assignment submission cutoff.",
  },
];

// officer & admin dashboard
export const MOCK_DEPARTMENTS = [
  { id: "dept-cse", name: "Computer Science & Engineering", code: "CSE" },
  { id: "dept-ece", name: "Electronics & Communication", code: "ECE" },
  { id: "dept-it", name: "Information Technology", code: "IT" },
  { id: "dept-me", name: "Mechanical Engineering", code: "ME" },
];

export const MOCK_OFFICER_ANALYTICS = {
  students: 412,
  assessed: 348,
  averageScore: 67.4,
  bands: {
    "Placement ready": 96,
    "Almost ready": 124,
    Developing: 88,
    "Early stage": 40,
    "Not assessed": 64,
  },
  topMissingSkills: [
    { skill: "System Design Basics", students: 162, percentOfAssessed: 47 },
    { skill: "SQL Query Optimization", students: 138, percentOfAssessed: 40 },
    { skill: "Docker & CI/CD", students: 121, percentOfAssessed: 35 },
    { skill: "Unit Testing", students: 105, percentOfAssessed: 30 },
    { skill: "REST API Security", students: 92, percentOfAssessed: 26 },
  ],
  byDepartment: [
    {
      departmentId: "dept-cse",
      students: 140,
      assessed: 128,
      averageScore: 73.2,
    },
    {
      departmentId: "dept-it",
      students: 112,
      assessed: 98,
      averageScore: 70.1,
    },
    {
      departmentId: "dept-ece",
      students: 96,
      assessed: 78,
      averageScore: 61.5,
    },
    { departmentId: "dept-me", students: 64, assessed: 44, averageScore: 54.8 },
  ],
  note: "Readiness scores combine verified CGPA, skill proficiency self-reports, and assessment performance against active role templates.",
};

export const MOCK_ADMIN_INSTITUTION = {
  scope: "institution" as const,
  users: {
    student: 1240,
    faculty: 78,
    institution_admin: 6,
    placement_officer: 4,
  },
  students: 1240,
  documents: {
    ready: 184,
    processing: 3,
    queued: 2,
    failed: 1,
  },
  assessments: {
    published: 62,
    draft: 9,
    generating: 1,
  },
  grievances: {
    total: 84,
    byStatus: {
      submitted: 4,
      pending_review: 5,
      assigned: 8,
      in_progress: 11,
      resolved: 42,
      closed: 14,
    },
    open: 28,
    averageResolutionHours: 36,
  },
  attendance: {
    academicSession: "2026-27",
    studentsWithData: 1180,
    belowThreshold: 74,
    thresholdPercent: 75,
  },
  academics: {
    studentsWithResults: 1150,
    averageCgpa: 7.62,
    studentsWithBacklogs: 86,
    byDepartment: [
      {
        departmentId: "dept-cse",
        students: 380,
        averageCgpa: 7.91,
        studentsWithBacklogs: 18,
      },
      {
        departmentId: "dept-it",
        students: 310,
        averageCgpa: 7.74,
        studentsWithBacklogs: 19,
      },
      {
        departmentId: "dept-ece",
        students: 260,
        averageCgpa: 7.45,
        studentsWithBacklogs: 24,
      },
      {
        departmentId: "dept-me",
        students: 200,
        averageCgpa: 7.18,
        studentsWithBacklogs: 25,
      },
    ],
  },
};

export const MOCK_ADMIN_JOBS = {
  jobs: [],
  summary: { queued: 2, active: 1, completed: 312, failed: 2 },
};

export const MOCK_ADMIN_SYSTEM = {
  dependencies: { mongodb: true, redis: true, qdrant: true, minio: true },
  ai: {
    ollamaReachable: true,
    chatModelInstalled: true,
    embeddingModelInstalled: true,
  },
};
