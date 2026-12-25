import { createSlice } from "@reduxjs/toolkit";

const userSlice = createSlice({
  name: "user",
  initialState: {
    userData: null,
    status: "loading",
  },
  reducers: {
    setUser(state, action) {
      state.userData = action.payload;
      state.status = "authenticated";
    },
    clearSession(state) {
      state.userData = null;
      state.status = "anonymous";
    },
    updateUser(state, action) {
      if (!state.userData) return;
      state.userData = { ...state.userData, ...action.payload };
    },
  },
});

export const { setUser, clearSession, updateUser } = userSlice.actions;
export default userSlice.reducer;
