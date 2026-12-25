import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 4106;
const app = createApp();

app.listen(port, () => {
  console.log(`chai-poll-api listening on http://localhost:${port}`);
});
