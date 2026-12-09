"use client";

import { DOCUMENT_TYPES, DOCUMENT_VISIBILITIES, type DocumentType, type DocumentVisibility } from "@acadia/types";
import { allowedUploadVisibilities } from "@acadia/permissions";
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Pagination, Select, Table, TableWrap, Td, Textarea, Th, useToast } from "@acadia/ui";
import { Download, FileUp, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Async, CardSkeleton, Require, StatusBadge } from "@/components/common";
import { SubjectSelect, useSubjects } from "@/components/pickers";
import {
  useDeleteDocumentMutation,
  useDocumentsQuery,
  useReindexDocumentMutation,
  useUpdateDocumentMutation,
  useUploadDocumentMutation,
} from "@/hooks/queries";
import { type ApiError } from "@/lib/api";
import { fmtBytes, fmtDate, humanize } from "@/lib/format";
import { useSession } from "@/lib/session";

interface DocRow {
  id: string;
  title: string;
  type: DocumentType;
  visibility: DocumentVisibility;
  subjectId: string;
  semesterNumber: number | null;
  topic: string | null;
  description: string | null;
  originalFilename: string;
  sizeBytes: number;
  status: string;
  statusDetail: string | null;
  warnings: string[];
  chunkCount: number;
  pageCount: number | null;
  createdAt: string;
  processedAt: string | null;
}

const TYPE_LABEL: Record<DocumentType, string> = { syllabus: "Syllabus", lecture_notes: "Lecture notes", study_material: "Study material", lab_manual: "Lab manual", pyq: "Previous-year questions", other: "Other" };
const VISIBILITY_LABEL: Record<DocumentVisibility, string> = {
  institution: "Everyone at the institution",
  department: "My department",
  course: "Students and faculty of the course",
  subject: "Students and faculty of the subject",
  staff_only: "Faculty and administrators only",
};
const SHORT_VISIBILITY: Record<DocumentVisibility, string> = { institution: "Institution", department: "Department", course: "Course", subject: "Subject", staff_only: "Staff only" };

const PAGE_SIZE = 15;

export function DocumentsPage() {
  const { user, can } = useSession();
  const toast = useToast();
  const subjects = useSubjects();
  const [subjectId, setSubjectId] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState<DocRow | null>(null);
  const [doomed, setDoomed] = useState<DocRow | null>(null);
  const canUpload = can("document:upload");
  const canManage = can("document:manage");

  const list = useDocumentsQuery<DocRow[]>({ page, pageSize: PAGE_SIZE, subjectId, type, status: user.role === "student" ? undefined : status, q });
  const subjectName = useMemo(() => new Map(subjects.data?.map((s) => [s.id, `${s.code} · ${s.name}`]) ?? []), [subjects.data]);
  const reindexMut = useReindexDocumentMutation();
  const deleteMut = useDeleteDocumentMutation();

  const reindex = {
    busy: reindexMut.busy,
    error: reindexMut.error,
    run: async (d: DocRow) => {
      if (await reindexMut.run(d.id)) toast.success("Re-indexing started", d.title);
    },
  };
  const remove = {
    busy: deleteMut.busy,
    error: deleteMut.error,
    run: async (d: DocRow) => {
      if (await deleteMut.run(d.id)) {
        toast.success("Document deleted", "Its text is removed from search and from future Copilot answers.");
        setDoomed(null);
      }
    },
  };

  return (
    <Require permission="document:read">
      <PageHeader
        title="Documents"
        description={canUpload ? "Notes, syllabi and lab manuals that feed the Copilot. Each one is split into passages, indexed, and only shown to the people you choose." : "Course material you can read. The Copilot answers from these and cites them."}
        actions={
          canUpload ? (
            <Button onClick={() => setUploading(true)}>
              <FileUp size={16} aria-hidden /> Upload a document
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Search by title" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
          <SubjectSelect value={subjectId} onChange={(v) => (setSubjectId(v), setPage(1))} allLabel="All subjects" />
          <Select label="Type" value={type} onChange={(e) => (setType(e.target.value), setPage(1))}>
            <option value="">All types</option>
            {DOCUMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
          {user.role !== "student" ? (
            <Select label="Status" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
              <option value="">Any status</option>
              {["uploaded", "queued", "processing", "ready", "failed"].map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </Select>
          ) : null}
        </div>

        <Async state={list} skeleton={<CardSkeleton rows={5} />}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState
                title={q || subjectId || type || status ? "No documents match those filters" : "No documents yet"}
                action={canUpload && !(q || subjectId || type || status) ? <Button onClick={() => setUploading(true)}>Upload the first document</Button> : undefined}
              >
                {canUpload ? "Upload a PDF, Word, text or Markdown file up to 25 MB." : "Your faculty will add study material here."}
              </EmptyState>
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th>Document</Th>
                        <Th>Subject</Th>
                        <Th>Who can read it</Th>
                        <Th>Status</Th>
                        <Th>Added</Th>
                        <Th>
                          <span className="sr-only">Actions</span>
                        </Th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((d) => (
                        <tr key={d.id}>
                          <Td className="min-w-[14rem]">
                            <p className="font-medium">{d.title}</p>
                            <p className="mt-0.5 text-xs text-ink-3">
                              {TYPE_LABEL[d.type]} · {d.originalFilename} · {fmtBytes(d.sizeBytes)}
                              {d.pageCount ? ` · ${d.pageCount} pages` : ""}
                            </p>
                            {d.topic ? <p className="mt-0.5 text-xs text-ink-3">Topic: {d.topic}</p> : null}
                          </Td>
                          <Td className="min-w-[10rem] text-[13px]">{subjectName.get(d.subjectId) ?? "—"}</Td>
                          <Td>
                            <Badge tone={d.visibility === "staff_only" ? "warn" : "neutral"}>{SHORT_VISIBILITY[d.visibility]}</Badge>
                          </Td>
                          <Td>
                            <StatusBadge status={d.status} />
                            {d.status === "ready" ? <p className="mt-0.5 text-xs text-ink-3">{d.chunkCount} passage{d.chunkCount === 1 ? "" : "s"}</p> : null}
                            {d.status === "failed" && d.statusDetail ? <p className="mt-1 max-w-[16rem] text-xs text-danger-text">{d.statusDetail}</p> : null}
                            {d.warnings.length > 0 ? <p className="mt-1 max-w-[16rem] text-xs text-warn-text">{d.warnings[0]}</p> : null}
                          </Td>
                          <Td className="whitespace-nowrap text-[13px]">{fmtDate(d.createdAt)}</Td>
                          <Td className="whitespace-nowrap text-right">
                            <a href={`/api/v1/documents/${d.id}/download`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand" aria-label={`Download ${d.title}`} title="Download">
                              <Download size={16} aria-hidden />
                            </a>
                            {canManage ? (
                              <>
                                <Button size="sm" variant="ghost" aria-label={`Edit ${d.title}`} title="Edit details" onClick={() => setEditing(d)}>
                                  <Pencil size={15} aria-hidden />
                                </Button>
                                <Button size="sm" variant="ghost" aria-label={`Re-index ${d.title}`} title="Re-index" onClick={() => void reindex.run(d)} disabled={["queued", "processing"].includes(d.status)}>
                                  <RefreshCw size={15} aria-hidden />
                                </Button>
                                <Button size="sm" variant="ghost" aria-label={`Delete ${d.title}`} title="Delete" onClick={() => setDoomed(d)}>
                                  <Trash2 size={15} aria-hidden />
                                </Button>
                              </>
                            ) : null}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta?.total ?? rows.length} onPage={setPage} />
              </>
            )
          }
        </Async>
      </Card>
      {reindex.error ? <Alert tone="danger" className="mt-4">{reindex.error.message}</Alert> : null}

      {uploading ? <UploadDialog onClose={() => setUploading(false)} onDone={() => (setUploading(false), list.reload())} /> : null}
      {editing ? <EditDialog doc={editing} onClose={() => setEditing(null)} onDone={() => (setEditing(null), list.reload())} /> : null}
      <ConfirmDialog open={!!doomed} danger title="Delete this document?" confirmLabel="Delete document" busy={remove.busy} onClose={() => setDoomed(null)} onConfirm={() => doomed && void remove.run(doomed)}>
        “{doomed?.title}” will be removed, along with its indexed passages. Past Copilot answers keep their text but can no longer show this source.
        {remove.error ? <Alert tone="danger" className="mt-3">{remove.error.message}</Alert> : null}
      </ConfirmDialog>
    </Require>
  );
}

// dialogs
function UploadDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { user } = useSession();
  const toast = useToast();
  const visibilities = allowedUploadVisibilities({ id: user.id, role: user.role, email: user.email, name: user.name });
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<DocumentType>("lecture_notes");
  const [visibility, setVisibility] = useState<DocumentVisibility>(visibilities.includes("subject") ? "subject" : (visibilities[0] ?? "subject"));
  const [subjectId, setSubjectId] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const uploadMut = useUploadDocumentMutation();
  const submit = {
    busy: uploadMut.busy,
    error: uploadMut.error,
    run: async () => {
      const f = new FormData();
      f.set("file", file!);
      f.set("title", title.trim());
      f.set("type", type);
      f.set("visibility", visibility);
      f.set("subjectId", subjectId);
      if (topic.trim()) f.set("topic", topic.trim());
      if (description.trim()) f.set("description", description.trim());
      if (await uploadMut.run(f)) {
        toast.success("Upload received", "It will show as Ready once it has been indexed.");
        onDone();
      }
    },
  };
  const fieldErrors = submit.error?.fieldErrors ?? {};
  const tooBig = !!file && file.size > 25 * 1024 * 1024;

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title="Upload a document"
      description="PDF, Word, text or Markdown, up to 25 MB. Scanned PDFs are read with OCR when it is available."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submit.busy}>
            Cancel
          </Button>
          <Button onClick={() => void submit.run()} loading={submit.busy} disabled={!file || tooBig || title.trim().length < 2 || !subjectId}>
            Upload
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (file && subjectId && title.trim().length >= 2) void submit.run();
        }}
      >
        <div className="sm:col-span-2">
          <Input
            label="File"
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
            }}
            error={tooBig ? "This file is over 25 MB." : fieldErrors.file}
          />
        </div>
        <div className="sm:col-span-2">
          <Input label="Title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} error={fieldErrors.title} />
        </div>
        <SubjectSelect value={subjectId} onChange={setSubjectId} required />
        <Select label="Type" value={type} onChange={(e) => setType(e.target.value as DocumentType)}>
          {DOCUMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
        <div className="sm:col-span-2">
          <Select label="Who can read it" value={visibility} onChange={(e) => setVisibility(e.target.value as DocumentVisibility)} hint="Restricted documents never reach the Copilot for people outside this group.">
            {DOCUMENT_VISIBILITIES.filter((v) => visibilities.includes(v)).map((v) => (
              <option key={v} value={v}>
                {VISIBILITY_LABEL[v]}
              </option>
            ))}
          </Select>
        </div>
        <Input label="Topic (optional)" value={topic} maxLength={150} onChange={(e) => setTopic(e.target.value)} />
        <div className="sm:col-span-2">
          <Textarea label="Description (optional)" rows={2} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {submit.error && Object.keys(fieldErrors).length === 0 ? (
          <div className="sm:col-span-2">
            <Alert tone="danger">{submit.error.message}</Alert>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

function EditDialog({ doc, onClose, onDone }: { doc: DocRow; onClose: () => void; onDone: () => void }) {
  const { user } = useSession();
  const toast = useToast();
  const visibilities = allowedUploadVisibilities({ id: user.id, role: user.role, email: user.email, name: user.name });
  const [title, setTitle] = useState(doc.title);
  const [type, setType] = useState<DocumentType>(doc.type);
  const [visibility, setVisibility] = useState<DocumentVisibility>(doc.visibility);
  const [topic, setTopic] = useState(doc.topic ?? "");
  const [description, setDescription] = useState(doc.description ?? "");
  const updateMut = useUpdateDocumentMutation();
  const save = {
    busy: updateMut.busy,
    error: updateMut.error,
    run: async () => {
      if (await updateMut.run({ id: doc.id, body: { title: title.trim(), type, visibility, topic: topic.trim(), description: description.trim() } })) {
        toast.success("Document updated");
        onDone();
      }
    },
  };
  const err: ApiError | undefined = save.error;
  const options = DOCUMENT_VISIBILITIES.filter((v) => visibilities.includes(v) || v === doc.visibility);
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit document details"
      description="Changing who can read it takes effect immediately for search and the Copilot."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.busy}>
            Cancel
          </Button>
          <Button onClick={() => void save.run()} loading={save.busy} disabled={title.trim().length < 2}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Input label="Title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} error={err?.fieldErrors.title} />
        <Select label="Type" value={type} onChange={(e) => setType(e.target.value as DocumentType)}>
          {DOCUMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
        <Select label="Who can read it" value={visibility} onChange={(e) => setVisibility(e.target.value as DocumentVisibility)}>
          {options.map((v) => (
            <option key={v} value={v} disabled={!visibilities.includes(v)}>
              {VISIBILITY_LABEL[v]}
            </option>
          ))}
        </Select>
        <Input label="Topic" value={topic} maxLength={150} onChange={(e) => setTopic(e.target.value)} />
        <Textarea label="Description" rows={2} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
        {err && Object.keys(err.fieldErrors).length === 0 ? <Alert tone="danger">{err.message}</Alert> : null}
      </div>
    </Modal>
  );
}
