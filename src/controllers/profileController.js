exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, email } = req.query;

    const { count: workspaceCount, error: workspaceError } = await req.supabase
      .from("Workspace")
      .select("*", {
        count: "exact",
        head: true,
      })
      .eq("User Id", userId);

    if (workspaceError) throw workspaceError;

    const { data: historyData, error: historyError } = await req.supabase
      .from("study_history")
      .select("percentage")
      .eq("user_id", userId);

    if (historyError) throw historyError;

    const learningPoint =
      historyData?.reduce((total, item) => total + (item.percentage || 0), 0) ||
      0;

    return res.status(200).json({
      success: true,
      data: {
        name,
        email,
        workspaceCount: workspaceCount || 0,
        learningPoint,
      },
    });
  } catch (err) {
    console.error("Get Profile Error:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil profile.",
      error: err.message,
    });
  }
};
