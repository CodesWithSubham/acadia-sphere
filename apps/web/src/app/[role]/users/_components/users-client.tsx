"use client";

import { USER_ROLES, type UserRole } from "@acadia/types";
import { Alert, Badge, Button, Card, Checkbox, EmptyState, Input, Modal, PageHeader, Pagination, Select, Table, TableWrap, Td, Th, useToast } from "@acadia/ui";
import { Pencil, UserPlus } from "lucide-react";
import { useState } from "react";
import { Async, CardSkeleton, Require } from "@/components/common";
import { useAdminMutation, useDepartmentsQuery, useUsersQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDate, timeAgo } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/roles";
import { useSession } from "@/lib/session";

const PAGE_SIZE = 20;

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  departmentId: string | null;
  rollNumber: string | null;
  semester: number | null;
  lastSeenAt: string | null;
  createdAt: string | null;
}
interface Department {
  id: string;
  name: string;
  code: string;
}

export function UsersPage() {
  const { user } = useSession();
  const departments = useDepartmentsQuery<Department[]>();
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);

  const list = useUsersQuery<UserRow[]>({ page, pageSize: PAGE_SIZE, role, active, q });
  const deptName = new Map(departments.data?.map((d) => [d.id, d.code]) ?? []);
  const reset = () => setPage(1);

  return (
    <Require permission="user:manage">
      <PageHeader
        title="Users and roles"
        description="Create accounts and decide who can do what. Role and access changes take effect immediately and end the person’s current sessions."
        actions={
          <Button onClick={() => setCreating(true)}>
            <UserPlus size={16} aria-hidden /> Add a user
          </Button>
        }
      />

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_12rem_12rem]">
        <Input
          label="Search"
          type="search"
          placeholder="Name, email or roll number"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            reset();
          }}
        />
        <Select
          label="Role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            reset();
          }}
        >
          <option value="">All roles</option>
          {USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <Select
          label="Access"
          value={active}
          onChange={(e) => {
            setActive(e.target.value);
            reset();
          }}
        >
          <option value="">Active and disabled</option>
          <option value="true">Active only</option>
          <option value="false">Disabled only</option>
        </Select>
      </Card>

      <Async state={list} skeleton={<CardSkeleton rows={6} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title="No users match those filters">Try a different search or clear a filter.</EmptyState>
            </Card>
          ) : (
            <>
              <TableWrap>
                <Table>
                  <caption className="sr-only">Users</caption>
                  <thead>
                    <tr>
                      <Th>Name</Th>
                      <Th>Role</Th>
                      <Th>Department</Th>
                      <Th>Last active</Th>
                      <Th>Access</Th>
                      <Th>
                        <span className="sr-only">Actions</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((u) => (
                      <tr key={u.id}>
                        <Td>
                          <div className="font-medium text-ink">
                            {u.name}
                            {u.id === user.id ? <span className="ml-2 text-xs font-normal text-ink-3">(you)</span> : null}
                          </div>
                          <div className="text-[13px] text-ink-3">
                            {u.email}
                            {u.rollNumber ? ` · ${u.rollNumber}` : ""}
                          </div>
                        </Td>
                        <Td>{ROLE_LABEL[u.role]}</Td>
                        <Td>{u.departmentId ? (deptName.get(u.departmentId) ?? "—") : "—"}</Td>
                        <Td className="whitespace-nowrap text-ink-2">{u.lastSeenAt ? timeAgo(u.lastSeenAt) : <span className="text-ink-3">Never</span>}</Td>
                        <Td>{u.active ? <Badge tone="ok">Active</Badge> : <Badge tone="danger">Disabled</Badge>}</Td>
                        <Td className="text-right">
                          <Button variant="secondary" size="sm" onClick={() => setEditing(u)}>
                            <Pencil size={14} aria-hidden /> Edit
                            <span className="sr-only"> {u.name}</span>
                          </Button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
              <div className="mt-4">
                <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta?.total ?? rows.length} onPage={setPage} />
              </div>
            </>
          )
        }
      </Async>

      <CreateDialog
        open={creating}
        departments={departments.data ?? []}
        onClose={() => setCreating(false)}
        onDone={() => {
          setCreating(false);
          list.reload();
        }}
      />
      <EditDialog
        user={editing}
        self={user.id}
        departments={departments.data ?? []}
        onClose={() => setEditing(null)}
        onDone={() => {
          setEditing(null);
          list.reload();
        }}
      />
    </Require>
  );
}

function CreateDialog({ open, departments, onClose, onDone }: { open: boolean; departments: Department[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [departmentId, setDepartmentId] = useState("");
  const [rollNumber, setRollNumber] = useState("");

  const create = useAdminMutation(async () => {
    const r = await api.post("/users", {
      name: name.trim(),
      email: email.trim(),
      role,
      ...(departmentId ? { departmentId } : {}),
      ...(role === "student" && rollNumber.trim() ? { rollNumber: rollNumber.trim() } : {}),
    });
    toast.success(`${name.trim()} was added. They’ll get an email to choose a password.`);
    setName("");
    setEmail("");
    setRole("student");
    setDepartmentId("");
    setRollNumber("");
    onDone();
    return r;
  });
  const errs = create.error?.fieldErrors ?? {};
  const close = () => {
    create.clear();
    onClose();
  };
  const ready = name.trim().length >= 2 && /.+@.+\..+/.test(email.trim());

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add a user"
      description="The person gets an email with a link to set their own password. You never see or choose it."
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button onClick={() => void create.run()} loading={create.busy} disabled={!ready}>
            Add user
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !create.busy) void create.run();
        }}
      >
        {create.error && !Object.keys(errs).length ? <Alert tone="danger">{create.error.message}</Alert> : null}
        <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} autoComplete="off" required />
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} autoComplete="off" required />
        <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as UserRole)} error={errs.role}>
          {USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <Select label="Department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} error={errs.departmentId}>
          <option value="">None</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        {role === "student" ? <Input label="Roll number" hint="Optional." value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} error={errs.rollNumber} /> : null}
        <button type="submit" className="hidden" tabIndex={-1} aria-hidden />
      </form>
    </Modal>
  );
}

function EditDialog({ user, self, departments, onClose, onDone }: { user: UserRow | null; self: string; departments: Department[]; onClose: () => void; onDone: () => void }) {
  return (
    <Modal open={user !== null} onClose={onClose} title={user ? `Edit ${user.name}` : "Edit user"} description={user?.email}>
      {user ? <EditForm key={user.id} user={user} isSelf={user.id === self} departments={departments} onClose={onClose} onDone={onDone} /> : null}
    </Modal>
  );
}

function EditForm({ user, isSelf, departments, onClose, onDone }: { user: UserRow; isSelf: boolean; departments: Department[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [role, setRole] = useState<UserRole>(user.role);
  const [departmentId, setDepartmentId] = useState(user.departmentId ?? "");
  const [active, setActive] = useState(user.active);

  const changes: Record<string, unknown> = {};
  if (role !== user.role) changes.role = role;
  if (active !== user.active) changes.active = active;
  if (departmentId !== (user.departmentId ?? "")) changes.departmentId = departmentId || null;
  const dirty = Object.keys(changes).length > 0;
  const endsSessions = "role" in changes || changes.active === false;

  const save = useAdminMutation(async () => {
    const r = await api.patch(`/users/${user.id}`, changes);
    toast.success("Changes saved");
    onDone();
    return r;
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && !save.busy) void save.run();
      }}
    >
      {save.error ? <Alert tone="danger">{save.error.message}</Alert> : null}
      <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as UserRole)} hint={isSelf ? "You can’t take administrator access away from yourself." : undefined} disabled={isSelf}>
        {USER_ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABEL[r]}
          </option>
        ))}
      </Select>
      <Select label="Department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
        <option value="">None</option>
        {departments.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </Select>
      <Checkbox label="Can sign in" hint="Turn this off to lock the account without deleting any of its records." checked={active} onChange={(e) => setActive(e.target.checked)} disabled={isSelf} />
      {endsSessions ? (
        <Alert tone="warn">{user.name} will be signed out of every device as soon as you save.</Alert>
      ) : null}
      <p className="text-[13px] text-ink-3">Added {fmtDate(user.createdAt)}.</p>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={save.busy} disabled={!dirty}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
