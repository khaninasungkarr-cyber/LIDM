const supabase = require("../config/supabase");
const createUserSupabaseClient = require("../config/supabaseUser");

const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: "Authorization header is missing.",
      });
    }

    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization format.",
      });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access token is missing.",
      });
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired access token.",
      });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role || user.app_metadata?.role || "authenticated",
    };

    req.supabase = createUserSupabaseClient(token);

    next();
  } catch (err) {
    console.error("Authentication middleware error:", err.message);

    return res.status(401).json({
      success: false,
      message: "Unauthorized.",
    });
  }
};

module.exports = authenticateUser;
