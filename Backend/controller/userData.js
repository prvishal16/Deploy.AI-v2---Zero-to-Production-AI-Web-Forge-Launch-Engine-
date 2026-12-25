import { publicUser } from "../utils/serialize.js";

const currentUser = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Not signed in.", success: false, user: null });
    }
    const user = publicUser(req.user);
    return res.status(200).json({ message: "Current user", success: true, user, sabdata: user });
  } catch {
    return res.status(500).json({ message: "Could not load your account.", success: false });
  }
};

export default currentUser;
