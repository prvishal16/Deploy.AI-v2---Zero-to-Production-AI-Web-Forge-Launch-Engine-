import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 4105;
const app = createApp();

app.listen(port, () => {
  console.log(`pipeline-leads-api listening on http://localhost:${port}`);
});
