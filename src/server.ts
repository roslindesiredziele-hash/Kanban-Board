import { app } from "./app.ts";

const port = Number(process.env.PORT) || 2001;
app.listen(port, () => {
  console.log(`Kanban Board API listening at http://localhost:${port}/`);
});
