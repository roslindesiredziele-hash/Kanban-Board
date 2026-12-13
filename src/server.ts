import express from "express";
import morgan from "morgan";
import { Express } from "express";
import { userRouterDb } from "./routes/user-routes.ts";
import { projectRouterDb } from "./routes/project-routes.ts";
import { projectMemberRouterDb } from "./routes/project-member-routes.ts";

const app: Express = express();
const port: number = 2001;

app.use(express.json());
app.use(morgan("dev"));
app.use(express.static("./public"));

app.use('/api/users', userRouterDb);
app.use('/api/projects', projectRouterDb);
app.use('/api/projects', projectMemberRouterDb);

app.listen(port, () =>
{
    console.log(`My server is running at http://localhost:${port}/api/`);
});