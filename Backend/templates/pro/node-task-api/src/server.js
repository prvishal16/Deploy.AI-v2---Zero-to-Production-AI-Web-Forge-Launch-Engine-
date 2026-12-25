import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 4101;
const app = createApp();

app.listen(port, () => {
  console.log(`trailmark-task-api listening on http://localhost:${port}`);
});
