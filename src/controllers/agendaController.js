exports.createAgenda = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, description, start_time, end_time } = req.body;

    if (!title || !start_time) {
      return res.status(400).json({
        success: false,
        message: "Judul dan waktu mulai wajib diisi.",
      });
    }

    const { data, error } = await req.supabase
      .from("study_agenda")
      .insert([
        {
          user_id: userId,
          title,
          description,
          start_time,
          end_time,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      data,
    });
  } catch (err) {
    console.error("Create Agenda Error:", err.message);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

exports.getAgenda = async (req, res) => {
  try {
    const userId = req.user.id;

    const { data, error } = await req.supabase
      .from("study_agenda")
      .select("*")
      .eq("user_id", userId)
      .order("start_time", { ascending: true });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    console.error("Get Agenda Error:", err.message);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

exports.deleteAgenda = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const { error } = await req.supabase
      .from("study_agenda")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: "Agenda deleted successfully.",
    });
  } catch (err) {
    console.error("Delete Agenda Error:", err.message);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};
