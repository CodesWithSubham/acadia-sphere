import { USER_ROLES } from "@acadia/types";
import { Schema } from "mongoose";
import { cleanJson, defineModel } from "./util";

const ObjectId = Schema.Types.ObjectId;

/**
 * Application profile for a Better Auth user. Better Auth owns the `user`, `session`,
 * `account` and `verification` collections; `userId` here is that user's id (string).
 * The ROLE LIVES ONLY HERE and is read from the database on every request, so a role
 * change or deactivation takes effect immediately and a stale cookie cannot keep old powers.
 */
const userProfileSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, enum: USER_ROLES, default: "student", required: true },
    departmentId: { type: ObjectId, ref: "Department" },
    courseId: { type: ObjectId, ref: "Course" },
    rollNumber: { type: String, trim: true, maxlength: 40 },
    semester: { type: Number, min: 1, max: 16 },
    phone: { type: String, trim: true, maxlength: 20 },
    bio: { type: String, maxlength: 500 },
    active: { type: Boolean, default: true },
    lastSeenAt: { type: Date },
  },
  { timestamps: true },
);
userProfileSchema.index({ role: 1, active: 1 });
userProfileSchema.index({ departmentId: 1, role: 1 });
userProfileSchema.index({ rollNumber: 1 }, { unique: true, partialFilterExpression: { rollNumber: { $type: "string" } } });
cleanJson(userProfileSchema);
export const UserProfile = defineModel("UserProfile", userProfileSchema);

const departmentSchema = new Schema(
  { name: { type: String, required: true, trim: true, unique: true }, code: { type: String, required: true, uppercase: true, trim: true, unique: true } },
  { timestamps: true },
);
cleanJson(departmentSchema);
export const Department = defineModel("Department", departmentSchema);

const courseSchema = new Schema(
  {
    departmentId: { type: ObjectId, ref: "Department", required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true, unique: true },
    durationSemesters: { type: Number, default: 8, min: 1, max: 16 },
  },
  { timestamps: true },
);
cleanJson(courseSchema);
export const Course = defineModel("Course", courseSchema);

const academicSessionSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, match: /^\d{4}-\d{2,4}$/ },
    startDate: { type: Date },
    endDate: { type: Date },
    current: { type: Boolean, default: false },
  },
  { timestamps: true },
);
academicSessionSchema.index({ current: 1 }, { unique: true, partialFilterExpression: { current: true } });
cleanJson(academicSessionSchema);
export const AcademicSession = defineModel("AcademicSession", academicSessionSchema);

const subjectSchema = new Schema(
  {
    courseId: { type: ObjectId, ref: "Course", required: true, index: true },
    departmentId: { type: ObjectId, ref: "Department", index: true },
    semesterNumber: { type: Number, required: true, min: 1, max: 16 },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    code: { type: String, required: true, uppercase: true, trim: true, unique: true },
    credits: { type: Number, required: true, min: 0, max: 12 },
    kind: { type: String, enum: ["theory", "lab", "project"], default: "theory" },
  },
  { timestamps: true },
);
subjectSchema.index({ courseId: 1, semesterNumber: 1 });
cleanJson(subjectSchema);
export const Subject = defineModel("Subject", subjectSchema);

const enrollmentSchema = new Schema(
  {
    studentId: { type: String, required: true },
    courseId: { type: ObjectId, ref: "Course", required: true },
    semesterNumber: { type: Number, required: true },
    academicSession: { type: String, required: true },
    subjectIds: { type: [{ type: ObjectId, ref: "Subject" }], validate: [(v: unknown[]) => v.length <= 30, "At most 30 subjects per enrolment"] },
  },
  { timestamps: true },
);
enrollmentSchema.index({ studentId: 1, academicSession: 1, semesterNumber: 1 }, { unique: true });
enrollmentSchema.index({ subjectIds: 1 });
cleanJson(enrollmentSchema);
export const Enrollment = defineModel("Enrollment", enrollmentSchema);

const facultyAssignmentSchema = new Schema(
  {
    facultyId: { type: String, required: true },
    subjectId: { type: ObjectId, ref: "Subject", required: true },
    academicSession: { type: String, required: true },
  },
  { timestamps: true },
);
facultyAssignmentSchema.index({ facultyId: 1, subjectId: 1, academicSession: 1 }, { unique: true });
facultyAssignmentSchema.index({ subjectId: 1 });
cleanJson(facultyAssignmentSchema);
export const FacultyAssignment = defineModel("FacultyAssignment", facultyAssignmentSchema);
