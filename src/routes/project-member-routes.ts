import { Router, Request, Response } from "express";
import { db } from "../db.ts";

export const projectMemberRouterDb = Router();

projectMemberRouterDb.get('/:projectId/members',
    async (req: Request, res: Response) => {

    const projectId = Number(req.params.projectId);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        res.status(400).json({ error: 'Invalid project ID' });
        return;
    }

    const project = await db.get(
        'SELECT id FROM projects WHERE id = ?',
        projectId
    );

    if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
    }

    const members = await db.all(
        `
        SELECT
            u.id,
            u.name,
            u.username,
            pm.role
        FROM project_members pm
        JOIN users u ON pm.user_id = u.id
        WHERE pm.project_id = ?
        ORDER BY u.name
        `,
        projectId
    );

    res.json(members);
});

projectMemberRouterDb.post('/:projectId/members',
    async (req: Request, res: Response) =>
{
    const projectId = Number(req.params.projectId);

    // Validate project ID
    if (!Number.isInteger(projectId) || projectId <= 0)
    {
        res.status(400).json({
            error: 'Invalid project ID'
        });
        return;
    }

    const { userId, role } = req.body;

    // Validate user ID
    if (typeof userId !== 'number' ||
        !Number.isInteger(userId) ||
        userId <= 0)
    {
        res.status(400).json({
            error: 'Invalid user ID'
        });
        return;
    }

    // Validate membership role
    if (role !== 'Owner' &&
        role !== 'Manager' &&
        role !== 'Member')
    {
        res.status(400).json({
            error: 'Invalid membership role'
        });
        return;
    }

    // Check whether project exists
    const project = await db.get(
        'SELECT id, owner_id FROM projects WHERE id = ?',
        projectId
    );

    if (!project)
    {
        res.status(404).json({
            error: `Project with id ${projectId} not found`
        });
        return;
    }

    // Check whether user exists
    const user = await db.get(
        'SELECT id FROM users WHERE id = ?',
        userId
    );

    if (!user)
    {
        res.status(404).json({
            error: `User with id ${userId} not found`
        });
        return;
    }

    // Keep project ownership consistent
    if (role === 'Owner' && project.owner_id !== userId)
    {
        res.status(409).json({
            error: 'Only the project owner can have the Owner role'
        });
        return;
    }

    if (userId === project.owner_id && role !== 'Owner')
    {
        res.status(409).json({
            error: 'The project owner must have the Owner role'
        });
        return;
    }

    // Check for existing membership
    const existingMember = await db.get(
        `SELECT 1
         FROM project_members
         WHERE project_id = ? AND user_id = ?`,
        [projectId, userId]
    );

    if (existingMember)
    {
        res.status(409).json({
            error: 'User is already a member of this project'
        });
        return;
    }

    // Insert membership
    const member = await db.get(
        `
        INSERT INTO project_members
            (project_id, user_id, role)
        VALUES (?, ?, ?)
        RETURNING
            project_id AS projectId,
            user_id AS userId,
            role
        `,
        [projectId, userId, role]
    );

    res.status(201).json(member);
});

projectMemberRouterDb.put('/:projectId/members/:userId',
    async (req: Request, res: Response) =>
{
    const projectId = Number(req.params.projectId);
    const userId = Number(req.params.userId);

    // Validate project ID
    if (!Number.isInteger(projectId) || projectId <= 0)
    {
        res.status(400).json({
            error: 'Invalid project ID'
        });
        return;
    }

    // Validate user ID
    if (!Number.isInteger(userId) || userId <= 0)
    {
        res.status(400).json({
            error: 'Invalid user ID'
        });
        return;
    }

    const { role } = req.body;

    // Validate membership role
    if (
        role !== 'Owner' &&
        role !== 'Manager' &&
        role !== 'Member'
    )
    {
        res.status(400).json({
            error: 'Invalid membership role'
        });
        return;
    }

    // Check whether project exists
    const project = await db.get<{ owner_id: number }>(
        'SELECT owner_id FROM projects WHERE id = ?',
        projectId
    );

    if (!project)
    {
        res.status(404).json({
            error: `Project with id ${projectId} not found`
        });
        return;
    }

    // Protect project ownership
    if (userId === project.owner_id && role !== 'Owner')
    {
        res.status(409).json({
            error: 'The project owner cannot be demoted'
        });
        return;
    }

    if (userId !== project.owner_id && role === 'Owner')
    {
        res.status(409).json({
            error: 'Only the project owner can have the Owner role'
        });
        return;
    }

    // Update existing membership
    const updatedMember = await db.get<{
        projectId: number;
        userId: number;
        role: string;
    }>(
        `
        UPDATE project_members
        SET role = ?
        WHERE project_id = ?
          AND user_id = ?
        RETURNING
            project_id AS projectId,
            user_id AS userId,
            role
        `,
        [role, projectId, userId]
    );

    if (!updatedMember)
    {
        res.status(404).json({
            error: 'Project membership not found'
        });
        return;
    }

    res.json(updatedMember);
});

projectMemberRouterDb.delete('/:projectId/members/:userId',
    async (req: Request, res: Response) =>
{
    const projectId = Number(req.params.projectId);
    const userId = Number(req.params.userId);

    // Validate project ID
    if (!Number.isInteger(projectId) || projectId <= 0)
    {
        res.status(400).json({
            error: 'Invalid project ID'
        });
        return;
    }

    // Validate user ID
    if (!Number.isInteger(userId) || userId <= 0)
    {
        res.status(400).json({
            error: 'Invalid user ID'
        });
        return;
    }

    // Check whether the project exists
    const project = await db.get<{ owner_id: number }>(
        'SELECT owner_id FROM projects WHERE id = ?',
        projectId
    );

    if (!project)
    {
        res.status(404).json({
            error: `Project with id ${projectId} not found`
        });
        return;
    }

    // Protect the project owner
    if (project.owner_id === userId)
    {
        res.status(409).json({
            error: 'Cannot remove the project owner'
        });
        return;
    }

    // Delete membership
    const deletedMember = await db.get<{
        projectId: number;
        userId: number;
        role: string;
    }>(
        `
        DELETE FROM project_members
        WHERE project_id = ?
          AND user_id = ?
        RETURNING
            project_id AS projectId,
            user_id AS userId,
            role
        `,
        [projectId, userId]
    );

    // Check whether membership existed
    if (!deletedMember)
    {
        res.status(404).json({
            error: 'Project membership not found'
        });
        return;
    }

    console.log(
        `User ${userId} removed from project ${projectId}`
    );

    res.status(200).json({
        message: 'Project member removed successfully',
        member: deletedMember
    });
});
