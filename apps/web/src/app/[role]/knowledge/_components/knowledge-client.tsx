"use client";

import type { KnowledgeNodeLevel } from "@acadia/types";
import { Alert, Badge, Button, Card, CardBody, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Textarea, useToast } from "@acadia/ui";
import { ChevronRight, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Async, CardSkeleton, Require } from "@/components/common";
import { SubjectSelect, useSubjects } from "@/components/pickers";
import { useKnowledgeMutation, useKnowledgeTreeQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

interface TreeNode {
  id: string;
  parentId: string | null;
  level: KnowledgeNodeLevel;
  title: string;
  summary: string | null;
  source: "extracted" | "ai_suggested" | "faculty";
  approved: boolean;
  chunkCount: number;
  children: TreeNode[];
}
interface Tree {
  subject: { id: string; name: string; code: string; semesterNumber: number };
  roots: TreeNode[];
  nodeCount: number;
  pendingApproval: number;
}

const CHILD_LEVEL: Record<KnowledgeNodeLevel, KnowledgeNodeLevel | null> = { subject: "module", module: "topic", topic: "subtopic", subtopic: null };
const LEVEL_LABEL: Record<KnowledgeNodeLevel, string> = { subject: "Subject", module: "Module", topic: "Topic", subtopic: "Subtopic" };
const SOURCE_LABEL = { extracted: "From documents", ai_suggested: "AI-suggested", faculty: "Added by faculty" } as const;

export function KnowledgePage() {
  const { can } = useSession();
  const subjects = useSubjects();
  const toast = useToast();
  const [selectedSubjectId, setSubjectId] = useState("");
  const subjectId = selectedSubjectId || subjects.data?.[0]?.id || "";
  const canEdit = can("knowledge_map:edit");

  const tree = useKnowledgeTreeQuery<Tree>(subjectId || null);
  const [adding, setAdding] = useState<TreeNode | null>(null);
  const [editing, setEditing] = useState<TreeNode | null>(null);
  const [doomed, setDoomed] = useState<TreeNode | null>(null);

  const suggest = useKnowledgeMutation<{ created: number; alreadyPresent: number; rejectedUnsupported: number; note: string }>(
    async () => {
      const r = await api.post<{ created: number; alreadyPresent: number; rejectedUnsupported: number; note: string }>(`/knowledge/subjects/${subjectId}/suggest`);
      toast.success(`${r.data.created} topic${r.data.created === 1 ? "" : "s"} suggested`, r.data.note);
      return r;
    },
    subjectId,
  );
  const approveAll = useKnowledgeMutation(async () => {
    const r = await api.post(`/knowledge/subjects/${subjectId}/approve-suggestions`);
    toast.success("Suggestions approved", "Students can now see them.");
    return r;
  }, subjectId);
  const approveOne = useKnowledgeMutation<unknown, TreeNode>((n) => api.post(`/knowledge/nodes/${n.id}/approve`), subjectId);
  const remove = useKnowledgeMutation<unknown, TreeNode>(async (n) => {
    const r = await api.del(`/knowledge/nodes/${n.id}`);
    toast.success(`${LEVEL_LABEL[n.level]} deleted`);
    setDoomed(null);
    return r;
  }, subjectId);

  return (
    <Require permission="knowledge_map:read">
      <PageHeader
        title="Knowledge map"
        description={canEdit ? "The subject’s modules and topics. The Copilot, assessments and learning analytics all hang off this structure, so keep it accurate." : "How your subject is organised. Assessments map the questions you miss back to these topics."}
        actions={
          canEdit && subjectId ? (
            <>
              <Button variant="secondary" onClick={() => void suggest.run()} loading={suggest.busy}>
                Suggest structure from documents
              </Button>
              {tree.data && tree.data.pendingApproval > 0 ? (
                <Button onClick={() => void approveAll.run()} loading={approveAll.busy}>
                  Approve all {tree.data.pendingApproval} suggestions
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      />
      <div className="mb-5 max-w-sm">
        <SubjectSelect value={subjectId} onChange={setSubjectId} />
      </div>
      {suggest.error ? <Alert tone="danger" className="mb-4">{suggest.error.message}</Alert> : null}
      {approveAll.error ? <Alert tone="danger" className="mb-4">{approveAll.error.message}</Alert> : null}

      {!subjectId ? (
        <Card>
          <EmptyState title="Choose a subject">Pick one above to see its knowledge map.</EmptyState>
        </Card>
      ) : (
        <Card>
          <Async state={tree} skeleton={<CardSkeleton rows={6} />}>
            {(t) => (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3 text-[13px] text-ink-2">
                  <span>
                    {t.subject.code} · semester {t.subject.semesterNumber} · {t.nodeCount} node{t.nodeCount === 1 ? "" : "s"}
                  </span>
                  {canEdit && t.pendingApproval > 0 ? <Badge tone="warn">{t.pendingApproval} waiting for approval, hidden from students</Badge> : null}
                </div>
                {t.roots.length === 0 || (t.roots.length === 1 && t.roots[0]!.children.length === 0) ? (
                  <EmptyState
                    title="Nothing mapped yet"
                    action={
                      canEdit ? (
                        <Button onClick={() => void suggest.run()} loading={suggest.busy}>
                          Suggest structure from documents
                        </Button>
                      ) : undefined
                    }
                  >
                    {canEdit ? "Upload and process a document with headings first, then ask for a suggested structure. You review it before students see anything." : "Topics appear here once your faculty have uploaded and organised the material."}
                  </EmptyState>
                ) : (
                  <CardBody>
                    <ul role="tree" aria-label={`Knowledge map for ${t.subject.name}`}>
                      {t.roots.map((r) => (
                        <NodeRow key={r.id} node={r} depth={0} canEdit={canEdit} onAdd={setAdding} onEdit={setEditing} onDelete={setDoomed} onApprove={(n) => void approveOne.run(n)} />
                      ))}
                    </ul>
                  </CardBody>
                )}
              </>
            )}
          </Async>
        </Card>
      )}

      {adding && tree.data ? <NodeDialog mode="add" parent={adding} subjectId={subjectId} onClose={() => setAdding(null)} onDone={() => (setAdding(null), tree.reload())} /> : null}
      {editing ? <NodeDialog mode="edit" node={editing} subjectId={subjectId} onClose={() => setEditing(null)} onDone={() => (setEditing(null), tree.reload())} /> : null}
      <ConfirmDialog open={!!doomed} danger title={`Delete this ${doomed ? LEVEL_LABEL[doomed.level].toLowerCase() : "node"}?`} confirmLabel="Delete" busy={remove.busy} onClose={() => setDoomed(null)} onConfirm={() => doomed && void remove.run(doomed)}>
        “{doomed?.title}” {doomed && doomed.children.length > 0 ? "and everything under it " : ""}will be removed. Past quiz results that mention it keep their text.
        {remove.error ? <Alert tone="danger" className="mt-3">{remove.error.message}</Alert> : null}
      </ConfirmDialog>
    </Require>
  );
}

function NodeRow({ node, depth, canEdit, onAdd, onEdit, onDelete, onApprove }: { node: TreeNode; depth: number; canEdit: boolean; onAdd: (n: TreeNode) => void; onEdit: (n: TreeNode) => void; onDelete: (n: TreeNode) => void; onApprove: (n: TreeNode) => void }) {
  const [open, setOpen] = useState(depth < 2);
  const hasKids = node.children.length > 0;
  const child = CHILD_LEVEL[node.level];
  return (
    <li role="treeitem" aria-expanded={hasKids ? open : undefined} aria-selected={false}>
      <div className="group flex flex-wrap items-center gap-2 rounded-md py-1.5 pr-2 hover:bg-surface-2" style={{ paddingLeft: depth * 22 + 4 }}>
        {hasKids ? (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-label={open ? `Collapse ${node.title}` : `Expand ${node.title}`} className="grid h-6 w-6 shrink-0 place-items-center rounded text-ink-3 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand">
            <ChevronRight size={15} aria-hidden className={open ? "rotate-90 transition-transform" : "transition-transform"} />
          </button>
        ) : (
          // A leaf has nothing to expand: a dot, not a disabled unnamed button.
          <span className="grid h-6 w-6 shrink-0 place-items-center" aria-hidden>
            <span className="h-1 w-1 rounded-full bg-line-strong" />
          </span>
        )}
        <span className={node.level === "subject" ? "font-display text-[17px] font-semibold" : node.level === "module" ? "font-medium" : "text-sm"}>{node.title}</span>
        <span className="text-xs text-ink-3">{LEVEL_LABEL[node.level]}</span>
        {node.chunkCount > 0 ? <Badge>{node.chunkCount} passage{node.chunkCount === 1 ? "" : "s"}</Badge> : node.level !== "subject" ? <Badge tone="neutral">No document coverage</Badge> : null}
        {node.source !== "extracted" ? <Badge tone={node.source === "ai_suggested" ? "sea" : "brand"}>{SOURCE_LABEL[node.source]}</Badge> : null}
        {!node.approved ? <Badge tone="warn">Awaiting approval</Badge> : null}
        {canEdit ? (
          <span className="ml-auto flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            {!node.approved ? (
              <Button size="sm" variant="secondary" onClick={() => onApprove(node)}>
                Approve
              </Button>
            ) : null}
            {child ? (
              <Button size="sm" variant="ghost" onClick={() => onAdd(node)} aria-label={`Add a ${child} under ${node.title}`}>
                <Plus size={14} aria-hidden /> {LEVEL_LABEL[child]}
              </Button>
            ) : null}
            {node.level !== "subject" ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => onEdit(node)} aria-label={`Edit ${node.title}`}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onDelete(node)} aria-label={`Delete ${node.title}`}>
                  Delete
                </Button>
              </>
            ) : null}
          </span>
        ) : null}
      </div>
      {node.summary ? <p className="max-w-prose pb-1 text-[13px] text-ink-2" style={{ paddingLeft: depth * 22 + 36 }}>{node.summary}</p> : null}
      {hasKids && open ? (
        <ul role="group">
          {node.children.map((c) => (
            <NodeRow key={c.id} node={c} depth={depth + 1} canEdit={canEdit} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} onApprove={onApprove} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function NodeDialog(props: { mode: "add"; parent: TreeNode; subjectId: string; onClose: () => void; onDone: () => void } | { mode: "edit"; node: TreeNode; subjectId: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const level = props.mode === "add" ? CHILD_LEVEL[props.parent.level]! : props.node.level;
  const [title, setTitle] = useState(props.mode === "edit" ? props.node.title : "");
  const [summary, setSummary] = useState(props.mode === "edit" ? (props.node.summary ?? "") : "");
  const save = useKnowledgeMutation(async () => {
    const r = props.mode === "add"
      ? await api.post("/knowledge/nodes", { subjectId: props.subjectId, parentId: props.parent.id, level, title: title.trim(), ...(summary.trim() ? { summary: summary.trim() } : {}) })
      : await api.patch(`/knowledge/nodes/${props.node.id}`, { title: title.trim(), summary: summary.trim() });
    toast.success(props.mode === "add" ? `${LEVEL_LABEL[level]} added` : `${LEVEL_LABEL[level]} updated`);
    props.onDone();
    return r;
  }, props.subjectId);
  return (
    <Modal
      open
      onClose={props.onClose}
      title={props.mode === "add" ? `Add a ${level} under “${props.parent.title}”` : `Edit ${level}`}
      footer={
        <>
          <Button variant="secondary" onClick={props.onClose} disabled={save.busy}>
            Cancel
          </Button>
          <Button onClick={() => void save.run()} loading={save.busy} disabled={title.trim().length < 2}>
            {props.mode === "add" ? `Add ${level}` : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Input label="Title" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} error={save.error?.fieldErrors.title} />
        <Textarea label="Summary (optional)" rows={3} maxLength={500} value={summary} onChange={(e) => setSummary(e.target.value)} hint="One or two sentences on what this covers." />
        {save.error && !save.error.fieldErrors.title ? <Alert tone="danger">{save.error.message}</Alert> : null}
      </div>
    </Modal>
  );
}
