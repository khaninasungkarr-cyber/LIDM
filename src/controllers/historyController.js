exports.getHistory = async (req, res) => {
  try {
    const userId = req.user.id;

    const { data, error } = await req.supabase
      .from("study_history")
      .select("*")
      .eq("user_id", userId)
      .order("completed_at", { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    console.error("Get History Error:", err.message);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

exports.createHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { workspace_id, title, score, total_question, percentage } = req.body;

    if (
      !title ||
      !Number.isInteger(score) ||
      !Number.isInteger(total_question) ||
      !Number.isInteger(percentage) ||
      total_question <= 0 ||
      score < 0 ||
      score > total_question ||
      percentage < 0 ||
      percentage > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Data riwayat belajar tidak valid.",
      });
    }

    const { data, error } = await req.supabase
      .from("study_history")
      .insert([
        {
          user_id: userId,
          workspace_id,
          title,
          score,
          total_question,
          percentage,
        },
      ])
      .select();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      data,
    });
  } catch (err) {
    console.error("Create History Error:", err.message);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};
