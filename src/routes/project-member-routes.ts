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