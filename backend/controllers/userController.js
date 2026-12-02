import * as userServices from "../services/userServices.js";

export const createAccount = async (req, res) => {
  try {
    const user = await userServices.createAccount(req.body || {});
    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      user,
    });
  } catch (error) {
    console.error(error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error.message || "Unable to create account." });
  }
};

export const login = async (req, res) => {
  try {
    const result = await userServices.login(req.body || {});
    if (!result?.token || !result?.user?.email || !result?.user?.system) {
      console.error(
        "Login service returned an incomplete authentication result.",
      );
      return res
        .status(500)
        .json({
          error:
            "The server could not load your account's assigned system. Check the users table and backend version.",
        });
    }
    return res.status(200).json({
      success: true,
      token: result.token,
      user: {
        name: result.user.name,
        email: result.user.email,
        system: result.user.system,
      },
    });
  } catch (error) {
    if (!error.statusCode || error.statusCode >= 500) console.error(error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error.message || "Unable to log in." });
  }
};

export const currentUser = (req, res) => {
  if (!req.user?.email || !req.user?.system) {
    return res
      .status(401)
      .json({
        error:
          "Your session does not contain an assigned system. Please log in again.",
      });
  }
  return res.status(200).json({ user: req.user });
};

export const listAccounts = async (_req, res) => {
  try {
    const users = await userServices.listAccounts();
    return res.status(200).json({ success: true, users });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to load user accounts." });
  }
};
