import { Router, Request, Response } from "express";
import { UserDb } from "../models/user_model.ts";
import { db } from "../db.ts";
import bcrypt from 'bcrypt';

export const userRouterDb = Router();

function validateUser(name: unknown, email: unknown, username: unknown, passwordHash: unknown, role: unknown, requirePasswordHash: boolean = true): string | null {
    if (typeof name !== 'string' || name.trim() === '') {
        return 'wrong name';
    }

    if (typeof email !== 'string' || email.trim() === '' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return 'wrong email';
    }

    if (typeof username !== 'string' || username.trim() === '' || username.length < 3 || username.length > 20 || !/^[A-Za-z0-9._-]+$/.test(username)) {
        return 'wrong username';
    }

    if (
        requirePasswordHash &&
        (
            typeof passwordHash !== 'string' ||
            passwordHash.trim() === ''
        )
    ) {
        return 'wrong password hash';
    }

    if (role !== 'Administrator' && role !== 'Manager' && role !== 'Member') {
        return 'wrong role';
    }

    return null;
};

function validatePassword(password: unknown): string | null {
    if (typeof password !== 'string') {
        return 'Password must be a string';
    }

    if (password.length < 12) {
        return 'Password must contain at least 12 characters';
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
        return 'Password must not exceed 72 UTF-8 bytes';
    }

    return null;
}

userRouterDb.get('/', async (req: Request, res: Response) => {
    const userList = await db.all<UserDb[]>('SELECT id, name, email, username, role FROM users ORDER BY role');
    res.json(userList);
});

userRouterDb.get('/:id', async (req: Request, res: Response) => {
    const num = Number(req.params.id);

    if (!Number.isInteger(num) || num <= 0) {
        console.log(`wrong id requested: ${req.params.id}`);
        res.status(400).json({ error: `wrong id requested: ${req.params.id}` });
    } else {
        const user = await db.get<UserDb>('SELECT id, name, email, username, role FROM users WHERE id = ?', num);
        if (!user) {
            res.status(404).json({ error: `user with id ${num} not found` });
        } else {
            res.json(user);
        }
    }
});

userRouterDb.post('/', async (req: Request, res: Response) => {
    const { name, email, username, password } = req.body;

    const role = 'Member';

    const error = validateUser(name, email, username, undefined, role, false);

    if (error) {
        res.status(400).json({ error });
        return;
    }

    const passwordError = validatePassword(password);

    if (passwordError) {
        res.status(400).json({
            error: passwordError
        });
        return;
    }

    const cleanedUsername = username.trim();

    const existingEmail = await db.get(
        'SELECT id FROM users WHERE email = ?',
        email
    );

    if (existingEmail) {
        res.status(409).json({
            error: 'Email already exists'
        });
        return;
    }

    const existingUsername = await db.get(
        'SELECT id FROM users WHERE username = ?',
        cleanedUsername
    );

    if (existingUsername) {
        res.status(409).json({
            error: 'Username already exists'
        });
        return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await db.get<UserDb>(
        'INSERT INTO users (name, email, username, passwordHash, role) VALUES (?, ?, ?, ?, ?) RETURNING id, name, email, username, role',
        [name, email, cleanedUsername, passwordHash, role]
    );

    res.status(201).json(user);
});

userRouterDb.put('/:id', async (req: Request, res: Response) => {
    const num = Number(req.params.id);

    if (!Number.isInteger(num) || num <= 0) {
        res.status(400).json({
            error: `wrong id requested: ${req.params.id}`
        });
        return;
    }

    const { name, email, username, role } = req.body;

    const error = validateUser(name, email, username, undefined, role, false);

    if (error) {
        res.status(400).json({ error });
        return;
    }

    const cleanedUsername = username.trim();

    const existingEmail = await db.get(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [email, num]
    );

    if (existingEmail) {
        res.status(409).json({
            error: 'Email already exists'
        });
        return;
    }

    const existingUsername = await db.get(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [cleanedUsername, num]
    );

    if (existingUsername) {
        res.status(409).json({
            error: 'Username already exists'
        });
        return;
    }

    const updatedUser = await db.get<UserDb>(
        `
        UPDATE users
        SET
            name = ?,
            email = ?,
            username = ?,
            role = ?
        WHERE id = ?
        RETURNING
            id,
            name,
            email,
            username,
            role
        `,
        [name, email, cleanedUsername, role, num]);

    if (!updatedUser) {
        res.status(404).json({
            error: `user with id ${num} not found`
        });
        return;
    }

    res.json(updatedUser);
});

userRouterDb.delete('/:id', async (req: Request, res: Response) => {
    const num = Number(req.params.id);

    if (!Number.isInteger(num) || num <= 0) {
        res.status(400).json({
            error: `wrong id requested: ${req.params.id}`
        });
        return;
    }

    const ownedProject = await db.get(
        'SELECT id FROM projects WHERE owner_id = ? LIMIT 1',
        num
    );

    if (ownedProject) {
        res.status(409).json({
            error: 'Cannot delete user because they own one or more projects'
        });
        return;
    }

    const user = await db.get<UserDb>(
        `
        SELECT
            id,
            name,
            email,
            username,
            role
        FROM users
        WHERE id = ?
        `,
        num
    );

    if (!user) {
        res.status(404).json({
            error: `user with id ${num} not found`
        });
        return;
    }

    await db.run('DELETE FROM users WHERE id = ?', num);

    console.log(`User with id ${num} deleted successfully`);
    res.json({ message: `user with id ${num} deleted successfully` });
});