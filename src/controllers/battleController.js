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
    const guestId = req.user.id;

    const { data, error } = await req.supabase
      .from("battle_sessions")
      .select(
        `
        *,
        quisis (
          id,
          title
        ),
        host:profiles!battle_sessions_host_id_fkey (
          id,
          full_name,
          username
        )
      `,
      )
      .eq("guest_id", guestId)
      .eq("status", "waiting")
      .order("created_at", { ascending: false });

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
    const guestId = req.user.id;

    if (!isUuid(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Battle session ID tidak valid.",
      });
    }

    const { data, error } = await req.supabase
      .from("battle_sessions")
      .update({
        status: "playing",
        started_at: new Date().toISOString(),
      })
      .eq("id", sessionId)
      .eq("guest_id", guestId)
      .eq("status", "waiting")
      .select()
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        success: false,
        message:
          "Undangan tidak ditemukan, bukan milikmu, atau sudah diproses.",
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
      message: getErrorMessage(err),
    });
  }
};

exports.getBattleSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    if (!isUuid(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Battle session ID tidak valid.",
      });
    }

    const { data, error } = await req.supabase
      .from("battle_sessions")
      .select(
        `
        *,
        quisis:battle_sessions_quiz_id_fkey (
          id,
          title,
          questions
        )
      `,
      )
      .eq("id", sessionId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Battle tidak ditemukan.",
      });
    }

    if (data.host_id !== userId && data.guest_id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Kamu bukan peserta battle ini.",
      });
    }

    const { quisis, ...safeSession } = data;
    const quiz = quisis;

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz untuk battle ini tidak ditemukan.",
      });
    }

    // Jangan pernah kirim correctAnswer kepada pemain.
    const safeQuestions = (quiz.questions || []).map(
      ({ correctAnswer, ...question }) => question,
    );

    return res.status(200).json({
      success: true,
      session: safeSession,
      quiz: {
        id: quiz.id,
        title: quiz.title,
        questions: safeQuestions,
      },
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

    const { data: session, error: sessionError } = await req.supabase
      .from("battle_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionError) throw sessionError;

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Battle tidak ditemukan.",
      });
    }

    const isHost = session.host_id === userId;
    const isGuest = session.guest_id === userId;

    if (!isHost && !isGuest) {
      return res.status(403).json({
        success: false,
        message: "Kamu bukan peserta battle ini.",
      });
    }

    if (session.status !== "playing") {
      return res.status(400).json({
        success: false,
        message: "Battle tidak sedang berlangsung.",
      });
    }

    const submittedField = isHost ? "host_submitted" : "guest_submitted";

    if (session[submittedField] === true) {
      return res.status(409).json({
        success: false,
        message: "Kamu sudah mengirim jawaban.",
      });
    }

    const { data: quiz, error: quizError } = await req.supabase
      .from("quisis")
      .select("questions")
      .eq("id", session.quiz_id)
      .single();

    if (quizError) throw quizError;

    const questions = quiz.questions;

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Quiz tidak memiliki pertanyaan.",
      });
    }

    const validQuestionIds = new Set(
      questions.map((question) => String(question.id)),
    );

    const invalidAnswer = Object.entries(answers).some(
      ([questionId, answer]) =>
        !validQuestionIds.has(questionId) ||
        !["A", "B", "C", "D"].includes(answer),
    );

    if (invalidAnswer) {
      return res.status(400).json({
        success: false,
        message: "Terdapat jawaban atau ID pertanyaan yang tidak valid.",
      });
    }

    let score = 0;

    for (const question of questions) {
      if (answers[String(question.id)] === question.correctAnswer) {
        score++;
      }
    }

    const updateData = isHost
      ? { host_score: score, host_submitted: true }
      : { guest_score: score, guest_submitted: true };

    // NULL dan false sama-sama dianggap belum submit.
    const { data: updated, error: updateError } = await req.supabase
      .from("battle_sessions")
      .update(updateData)
      .eq("id", sessionId)
      .eq("status", "playing")
      .or(`${submittedField}.is.null,${submittedField}.eq.false`)
      .select()
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Jawaban sudah dikirim atau battle sudah berubah.",
      });
    }

    // Ambil kondisi terbaru setelah penyimpanan skor.
    const { data: latest, error: latestError } = await req.supabase
      .from("battle_sessions")
      .select("*")
      .eq("id", sessionId)
      .single();

    if (latestError) throw latestError;

    let finalSession = latest;

    if (latest.host_submitted && latest.guest_submitted) {
      let winnerId = null;

      if (latest.host_score > latest.guest_score) {
        winnerId = latest.host_id;
      } else if (latest.guest_score > latest.host_score) {
        winnerId = latest.guest_id;
      }

      const { data: finished, error: finishError } = await req.supabase
        .from("battle_sessions")
        .update({
          status: "finished",
          winner_id: winnerId,
          finished_at: new Date().toISOString(),
        })
        .eq("id", sessionId)
        .eq("status", "playing")
        .eq("host_submitted", true)
        .eq("guest_submitted", true)
        .select()
        .maybeSingle();

      if (finishError) throw finishError;

      if (finished) {
        finalSession = finished;
      } else {
        const { data: refreshed, error: refreshError } = await req.supabase
          .from("battle_sessions")
          .select("*")
          .eq("id", sessionId)
          .single();

        if (refreshError) throw refreshError;
        finalSession = refreshed;
      }
    }

    return res.status(200).json({
      success: true,
      score,
      session: finalSession,
    });
  } catch (err) {
    console.error("SUBMIT BATTLE ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Gagal mengirim jawaban battle.",
    });
  }
};
