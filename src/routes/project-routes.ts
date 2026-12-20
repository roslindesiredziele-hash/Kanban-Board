import { Router, Request, Response } from "express";
import { ProjectDb } from "../models/project_model.ts";
import { db } from "../db.ts";

export const projectRouterDb = Router();

function isValidDate(value: unknown): value is string {
    if (typeof value !== 'string') {
        return false;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);

    const date = new Date(Date.UTC(year, month - 1, day));

    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

function validateProject(name: unknown, description: unknown, status: unknown, start_date: unknown, end_date: unknown, owner_id: unknown): string | null {
    if (typeof name !== 'string' || name.trim() === '' || name.length < 5) {
        return 'wrong project name';
    }

    if (typeof description !== 'string' || description.trim() === '' || description.length < 20) {
        return 'wrong description';
    }

    if (status !== 'Active' && status !== 'Pending' && status !== 'Completed' && status !== 'Archived') {
        return 'wrong status';
    }

    if (!isValidDate(start_date)) {
        return 'wrong start date';
    }

    if (!isValidDate(end_date)) {
        return 'wrong end date';
    }

    if (end_date < start_date) {
        return 'end date cannot be earlier than start date';
    }

    if (typeof owner_id !== 'number' || !Number.isInteger(owner_id) || owner_id <= 0) {
        return 'wrong owner id';
    }

    return null;
}

projectRouterDb.get('/', async (req: Request, res: Response) => {
    const projectList = await db.all<ProjectDb[]>('SELECT id, name, description, status, start_date AS startDate, end_date AS endDate, owner_id AS ownerId FROM projects ORDER BY name');
    res.json(projectList);
});

projectRouterDb.get('/:id', async (req: Request, res: Response) => {
    const num = Number(req.params.id);

    if (!Number.isInteger(num) || num <= 0) {
        console.log(`wrong id requested: ${req.params.id}`);
        res.status(400).json({ error: `wrong id requested: ${req.params.id}` });
    } else {
        const project = await db.get<ProjectDb>('SELECT id, name, description, status, start_date AS startDate, end_date AS endDate, owner_id AS ownerId FROM projects WHERE id = ?', num);
        if (!project) {
            res.status(404).json({ error: `project with id ${num} not found` });
        } else {
            res.json(project);
        }
    }
});

projectRouterDb.post('/', async (req: Request, res: Response) => {
    const {
        name,
        description,
        status,
        start_date,
        end_date,
        owner_id
    } = req.body;

    const error = validateProject(
        name,
        description,
        status,
        start_date,
        end_date,
        owner_id
    );

    if (error) {
        res.status(400).json({ error });
        return;
    }

    // Check whether the owner exists
    const owner = await db.get(
        'SELECT id FROM users WHERE id = ?',
        owner_id
    );

    if (!owner) {
        res.status(404).json({
            error: `User with id ${owner_id} not found`
        });
        return;
    }

    try {
        await db.exec('BEGIN TRANSACTION');

        // Create the project
        const project = await db.get<ProjectDb>(
            `
            INSERT INTO projects
                (name, description, status, start_date, end_date, owner_id)
            VALUES (?, ?, ?, ?, ?, ?)
            RETURNING
                id,
                name,
                description,
                status,
                start_date AS startDate,
                end_date AS endDate,
                owner_id AS ownerId
            `,
            [
                name.trim(),
                description.trim(),
                status,
                start_date,
                end_date,
                owner_id
            ]
        );

        if (!project) {
            throw new Error('Project creation failed');
        }

        // Automatically register the owner as a member
        await db.run(
            `
            INSERT INTO project_members
                (project_id, user_id, role)
            VALUES (?, ?, ?)
            `,
            [project.id, owner_id, 'Owner']
        );

        // Save both operations
        await db.exec('COMMIT');

        res.status(201).json(project);
    }
    catch (error) {
        await db.exec('ROLLBACK').catch(() => { });

        console.error('Project creation failed:', error);

        res.status(500).json({
            error: 'Failed to create project'
        });
    }
});

projectRouterDb.put('/:id', async (req: Request, res: Response) => {
    const num = Number(req.params.id);

    if (!Number.isInteger(num) || num <= 0) {
        res.status(400).json({
            error: `wrong id requested: ${req.params.id}`
        });
        return;
    }

    const existingProject = await db.get<{ owner_id: number }>(
        'SELECT owner_id FROM projects WHERE id = ?',
        num);

    if (!existingProject) {
        res.status(404).json({
            error: `Project with id ${num} not found`
        });
        return;
    }

    if (
        req.body.owner_id !== undefined &&
        req.body.owner_id !== existingProject.owner_id
    ) {
        res.status(409).json({
            error: 'Project ownership cannot be changed through PUT'
        });
        return;
    }

    const { name, description, status, start_date, end_date } = req.body;

    const error = validateProject(name, description, status, start_date, end_date, existingProject.owner_id);

    if (error) {
        res.status(400).json({ error });
        return;
    }

    const updatedproject = await db.get<ProjectDb>(
        `
        UPDATE projects
        SET
            name = ?,
            description = ?,
            status = ?,
            start_date = ?,
            end_date = ?
        WHERE id = ?
        RETURNING id, name, description, status, start_date AS startDate, end_date AS endDate, owner_id AS ownerId
        `,
        [name.trim(), description.trim(), status, start_date, end_date, num]);

    if (!updatedproject) {
        res.status(404).json({
            error: `project with id ${num} not found`
        });
        return;
    }

    res.json(updatedproject);
});

projectRouterDb.delete('/:id', async (req: Request, res: Response) => {
    const num = Number(req.params.id);

    if (!Number.isInteger(num) || num <= 0) {
        res.status(400).json({
            error: `wrong id requested: ${req.params.id}`
        });
        return;
    }

    const project = await db.get<ProjectDb>(
        `
        SELECT name, description, status, start_date AS startDate, end_date AS endDate, owner_id AS ownerId
        FROM projects
        WHERE id = ?
        `,
        num
    );

    if (!project) {
        res.status(404).json({
            error: `project with id ${num} not found`
        });
        return;
    }

    await db.run('DELETE FROM projects WHERE id = ?', num);

    console.log(`project with id ${num} deleted successfully`);
    res.json({ message: `project with id ${num} deleted successfully` });
});