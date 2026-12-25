import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 4103;
const app = createApp();

app.listen(port, () => {
  console.log(`khata-expense-api listening on http://localhost:${port}`);
});
