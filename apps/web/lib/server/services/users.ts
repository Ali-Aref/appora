import 'server-only';
import type { WorkspaceRole } from '@appora/contracts';
import { createId } from '@appora/design-document';
import { users, workspaceMembers, workspaces } from '@appora/database';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { adminEmails } from '../../env';
import { db } from '../db';
import { AuthorizationError, ConflictError } from '../errors';

export type PlatformRole = 'member' | 'admin';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
};

export type WorkspaceSummary = {
  id: string;
  name: string;
  role: WorkspaceRole;
};

export async function findUserByEmail(email: string): Promise<SessionUser | null> {
  const database = await db();
  const rows = await database.select().from(users).where(eq(users.email, email)).limit(1);
  const row = rows[0];
  return row
    ? { id: row.id, email: row.email, name: row.name, platformRole: row.platformRole }
    : null;
}

export async function findUserWithPassword(
  email: string,
): Promise<(SessionUser & { passwordHash: string }) | null> {
  const database = await db();
  const rows = await database.select().from(users).where(eq(users.email, email)).limit(1);
  const row = rows[0];
  return row
    ? {
        id: row.id,
        email: row.email,
        name: row.name,
        platformRole: row.platformRole,
        passwordHash: row.passwordHash,
      }
    : null;
}

export async function findUserById(id: string): Promise<SessionUser | null> {
  const database = await db();
  const rows = await database.select().from(users).where(eq(users.id, id)).limit(1);
  const row = rows[0];
  return row
    ? { id: row.id, email: row.email, name: row.name, platformRole: row.platformRole }
    : null;
}

export async function createUserWithWorkspace(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: SessionUser; workspace: WorkspaceSummary }> {
  const database = await db();
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new ConflictError('An account with this email already exists.');
  }

  const userId = createId('usr');
  const workspaceId = createId('ws');
  const passwordHash = await bcrypt.hash(input.password, 12);
  const firstName = input.name.trim().split(/\s+/)[0] ?? input.name;
  const workspaceName = `${firstName}'s workspace`.slice(0, 80);
  const platformRole: PlatformRole = adminEmails.has(input.email.toLowerCase())
    ? 'admin'
    : 'member';

  try {
    await database.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        email: input.email,
        name: input.name,
        passwordHash,
        platformRole,
      });
      await tx.insert(workspaces).values({
        id: workspaceId,
        name: workspaceName,
        ownerId: userId,
      });
      await tx.insert(workspaceMembers).values({
        workspaceId,
        userId,
        role: 'owner',
      });
    });
  } catch (error) {
    if (String(error).includes('users_email_unique') || String(error).includes('duplicate key')) {
      throw new ConflictError('An account with this email already exists.');
    }
    throw error;
  }

  return {
    user: { id: userId, email: input.email, name: input.name, platformRole },
    workspace: { id: workspaceId, name: workspaceName, role: 'owner' },
  };
}

export async function listWorkspacesForUser(userId: string): Promise<WorkspaceSummary[]> {
  const database = await db();
  const rows = await database
    .select({
      id: workspaces.id,
      name: workspaces.name,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(workspaces.createdAt);
  return rows.map((row) => ({ id: row.id, name: row.name, role: row.role }));
}

export async function requireWorkspaceMembership(
  userId: string,
  workspaceId: string,
  roles: WorkspaceRole[] = ['owner', 'admin', 'editor', 'viewer'],
): Promise<WorkspaceSummary> {
  const database = await db();
  const rows = await database
    .select({ id: workspaces.id, name: workspaces.name, role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .limit(100);
  const membership = rows.find((row) => row.id === workspaceId);
  if (!membership || !roles.includes(membership.role)) {
    throw new AuthorizationError('Workspace not found or you do not have access.');
  }
  return membership;
}

export type AdminUserSummary = {
  id: string;
  name: string;
  email: string;
  platformRole: PlatformRole;
  createdAt: Date;
  workspaceCount: number;
};

export async function isPlatformAdmin(userId: string): Promise<boolean> {
  const user = await findUserById(userId);
  return user?.platformRole === 'admin';
}

export async function listUsersForAdmin(): Promise<AdminUserSummary[]> {
  const database = await db();
  const rows = await database
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      platformRole: users.platformRole,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.createdAt);
  const memberships = await database
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers);
  const counts = new Map<string, number>();
  for (const membership of memberships) {
    counts.set(membership.userId, (counts.get(membership.userId) ?? 0) + 1);
  }
  return rows.map((row) => ({
    ...row,
    workspaceCount: counts.get(row.id) ?? 0,
  }));
}

export async function updatePlatformRole(input: {
  actorId: string;
  userId: string;
  platformRole: PlatformRole;
}): Promise<SessionUser> {
  if (input.actorId === input.userId && input.platformRole !== 'admin') {
    throw new ConflictError('You cannot remove your own administrator role.');
  }
  const database = await db();
  const rows = await database
    .update(users)
    .set({ platformRole: input.platformRole, updatedAt: new Date() })
    .where(eq(users.id, input.userId))
    .returning();
  const row = rows[0];
  if (!row) throw new AuthorizationError('User not found.');
  return { id: row.id, email: row.email, name: row.name, platformRole: row.platformRole };
}
