import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import "./index.css";
import App from "./App.jsx";
import ToastProvider from "./components/ui/Toast.jsx";
import { store } from "./redux/store.js";
import { ModeProvider } from "./services/mode.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <ToastProvider>
        <ModeProvider>
          <App />
        </ModeProvider>
      </ToastProvider>
    </Provider>
  </StrictMode>,
);
