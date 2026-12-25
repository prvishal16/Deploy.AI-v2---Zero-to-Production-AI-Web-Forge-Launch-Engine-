import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useMode } from "../src/services/mode.jsx";
import { clearSession, setUser } from "../src/redux/userSlice.js";

function Fetchdata() {
  const dispatch = useDispatch();
  const { services, checking, mode } = useMode();

  useEffect(() => {
    let active = true;
    const boot = async () => {
      try {
        const result = await services.auth.me();
        if (!active) return;
        if (result?.user) dispatch(setUser(result.user));
        else if (!checking) dispatch(clearSession());
      } catch {
        if (active && !checking) dispatch(clearSession());
      }
    };
    boot();
    return () => {
      active = false;
    };
  }, [dispatch, services, checking, mode]);

  return null;
}

export default Fetchdata;
