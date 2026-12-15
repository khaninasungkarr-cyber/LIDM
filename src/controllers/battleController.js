const isUuid = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const getErrorMessage = (error) =>
  error?.message || "Terjadi kesalahan pada server.";

exports.getQuizList = async (req, res) => {
  try {
    const userId = req.user.id;

    const { data: workspaces, error: workspaceError } = await req.supabase
      .from("Workspace")
      .select("id")
      .eq("User Id", userId);

    if (workspaceError) throw workspaceError;

    const workspaceIds = (workspaces || []).map((item) => item.id);

    if (workspaceIds.length === 0) {
      return res.status(200).json({ success: true, quizzes: [] });
    }

    const { data, error } = await req.supabase
      .from("quisis")
      .select("id, workspace_id, title, questions, created_at")
      .in("workspace_id", workspaceIds)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const quizzes = (data || []).map((quiz) => ({
      id: quiz.id,
      workspace_id: quiz.workspace_id,
      title: quiz.title || "Untitled Quiz",
      created_at: quiz.created_at,
      question_count: Array.isArray(quiz.questions) ? quiz.questions.length : 0,
    }));

    return res.status(200).json({ success: true, quizzes });
  } catch (err) {
    console.error("GET QUIZ LIST ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar quiz",
    });
  }
};

exports.searchUsers = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const keyword = String(req.query.q || "")
      .trim()
      .slice(0, 100);

    let query = req.supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .neq("id", currentUserId)
      .order("full_name")
      .limit(30);

    if (keyword) {
      query = query.ilike("full_name", `%${keyword}%`);
    }

    const { data, error } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      users: data || [],
    });
  } catch (err) {
    console.error("SEARCH USER ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Gagal mencari user",
    });
  }
};

exports.createBattle = async (req, res) => {
  try {
    const hostId = req.user.id;
    const { guestId, quizId } = req.body;

    if (!isUuid(guestId) || !isUuid(quizId)) {
      return res.status(400).json({
        success: false,
        message: "Guest atau quiz ID tidak valid.",
      });
    }

    if (guestId === hostId) {
      return res.status(400).json({
        success: false,
        message: "Kamu tidak bisa mengundang diri sendiri.",
      });
    }

    const { data: guest, error: guestError } = await req.supabase
      .from("profiles")
      .select("id")
      .eq("id", guestId)
      .maybeSingle();

    if (guestError) throw guestError;

    if (!guest) {
      return res.status(404).json({
        success: false,
        message: "User yang ingin diundang tidak ditemukan.",
      });
    }

    const { data: quiz, error: quizError } = await req.supabase
      .from("quisis")
      .select("id, workspace_id")
      .eq("id", quizId)
      .maybeSingle();

    if (quizError) throw quizError;

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz tidak ditemukan.",
      });
    }

    const { data: workspace, error: workspaceError } = await req.supabase
      .from("Workspace")
      .select("id")
      .eq("id", quiz.workspace_id)
      .eq("User Id", hostId)
      .maybeSingle();

    if (workspaceError) throw workspaceError;

    if (!workspace) {
      return res.status(403).json({
        success: false,
        message: "Kamu tidak memiliki akses ke quiz tersebut.",
      });
    }

    const { data, error } = await req.supabase
      .from("battle_sessions")
      .insert({
        host_id: hostId,
        guest_id: guestId,
        quiz_id: quizId,
        status: "waiting",
        host_submitted: false,
        guest_submitted: false,
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      session: data,
    });
  } catch (err) {
    console.error("CREATE BATTLE ERROR:", err);
    return res.status(500).json({
      success: false,
      message: getErrorMessage(err),
    });
  }
};

exports.getPendingBattles = async (req, res) => {
  try {
    const { data, error } = await req.supabase.rpc(
      "get_pending_battle_sessions",
    );

    if (error) throw error;

    return res.status(200).json({
      success: true,
      battles: data || [],
    });
  } catch (err) {
    console.error("GET PENDING BATTLES ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil undangan battle",
    });
  }
};

exports.acceptBattle = async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (!isUuid(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Battle session ID tidak valid.",
      });
    }

    const { data, error } = await req.supabase.rpc("accept_battle_session", {
      p_session_id: sessionId,
    });

    if (error) {
      console.error("ACCEPT BATTLE RPC ERROR:", error);

      return res.status(404).json({
        success: false,
        message: "Undangan tidak ditemukan atau sudah diproses.",
      });
    }

    return res.status(200).json({
      success: true,
      session: data,
    });
  } catch (err) {
    console.error("ACCEPT BATTLE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal menerima undangan battle.",
    });
  }
};

exports.getBattleSession = async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (!isUuid(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Battle session ID tidak valid.",
      });
    }

    const { data, error } = await req.supabase.rpc("get_battle_session", {
      p_session_id: sessionId,
    });

    if (error) {
      console.error("GET BATTLE RPC ERROR:", error);

      return res.status(404).json({
        success: false,
        message: "Battle tidak ditemukan atau akses ditolak.",
      });
    }

    return res.status(200).json({
      success: true,
      session: data.session,
      quiz: data.quiz,
    });
  } catch (err) {
    console.error("GET BATTLE SESSION ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil battle session",
    });
  }
};

exports.submitBattle = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;
    const { answers } = req.body;

    if (!isUuid(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Battle session ID tidak valid.",
      });
    }

    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "Format jawaban tidak valid.",
      });
    }

    const { data, error } = await req.supabase.rpc("submit_battle_session", {
      p_session_id: sessionId,
      p_answers: answers,
    });

    if (error) {
      console.error("SUBMIT BATTLE RPC ERROR:", error);

      return res.status(400).json({
        success: false,
        message: "Jawaban gagal dikirim. Silakan coba lagi.",
      });
    }

    const score = data.host_id === userId ? data.host_score : data.guest_score;

    return res.status(200).json({
      success: true,
      score,
      session: data,
    });
  } catch (err) {
    console.error("SUBMIT BATTLE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengirim jawaban battle.",
    });
  }
};
